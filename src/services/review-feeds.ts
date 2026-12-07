import { isRolloutStatusPost } from './activity-sync.js';
import { activitySectionRef } from './activity-visibility.js';
import { errorCode } from './firebase-types.js';
import type { DocumentData, Query, QueryConstraint, QueryDocumentSnapshot } from 'firebase/firestore';
import type { ActivityPost } from '../domain/models.js';
import { newest } from '../domain/feed-order.js';
import { rankableReactions } from './review-popularity.js';
import type { CollectionReference, FirestoreApi } from './firebase-types.js';

export type FeedTab = 'Friends' | 'Popular' | 'Global';
export const popularActivitySampleSize = 30;
export const isFriendFeedPost = (post: ActivityPost) => post.type === 'review' || isRolloutStatusPost(post);
export const pageSize = { Friends: 20, Global: 15, Popular: 10 };
type Snapshot = QueryDocumentSnapshot<DocumentData>;

export function activityPost(doc: Snapshot): ActivityPost {
  return { ...doc.data(), postId: doc.id } as ActivityPost;
}

class Cursor {
  private last?: Snapshot;
  private rows: Snapshot[] = [];
  private ended = false;

  constructor(private fs: FirestoreApi, private query: Query, private size: number, private restricted = false) {}

  async peek() {
    if (!this.rows.length && !this.ended) {
      const { fs } = this;
      const after = this.last ? [fs.startAfter(this.last)] : [];
      const page = await fs.getDocsFromServer(fs.query(this.query, ...after, fs.limit(this.size))).catch(error => {
        if (this.restricted && errorCode(error) === 'permission-denied') return null;
        throw error;
      });
      if (!page) {
        this.ended = true;
        return;
      }
      this.rows = page.docs;
      this.last = page.docs.at(-1) ?? this.last;
      this.ended = page.size < this.size;
    }
    return this.rows[0];
  }

  take() {
    return this.rows.shift()!;
  }
}

async function inGroups<T>(items: T[], work: (item: T) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += 12) {
    await Promise.all(items.slice(i, i + 12).map(work));
  }
}

export class ReviewPager {
  private global?: Cursor;
  private authors: Cursor[] = [];
  private heads: ActivityPost[] = [];
  private older = new Map<Cursor, ActivityPost>();
  private friendsReady = false;


  constructor(private tab: FeedTab, private fs: FirestoreApi, private activity: CollectionReference,
    private uid: string | null, private following: ReadonlySet<string>, private followers: ReadonlySet<string> = new Set()) {}

  private chronological(author?: string) {
    const { fs } = this;
    const filters: QueryConstraint[] = author ? [fs.where('authorId', '==', author), fs.where('type', 'in', ['review', 'status'])] : [];
    return fs.query(this.activity, ...filters, fs.orderBy('time', 'desc'));
  }

  private async primeFriends() {
    const authors = [...this.following].filter(uid => uid !== this.uid);
    const cursors: Cursor[] = [];
    const heads: ActivityPost[] = [];
    await inGroups(authors, async uid => {
      const { fs } = this;
      const streams = [new Cursor(fs, this.chronological(uid), 1)];
      if (this.followers.has(uid)) {
        for (const section of ['reviews', 'activity'] as const) {
          const archive = fs.collection(activitySectionRef(fs, this.activity.firestore, uid, section), 'posts');
          streams.push(new Cursor(fs, fs.query(archive, fs.orderBy('time', 'desc')), 1, true));
        }
      }
      const candidates = await Promise.all(streams.map(async cursor => {
        const post = await cursor.peek();
        return post ? { cursor, row: activityPost(post) } : null;
      }));
      const head = candidates.filter(row => row !== null).sort((a, b) => newest(a.row, b.row))[0];
      if (head) {
        head.cursor.take();
        heads.push(head.row);
      }
      cursors.push(...streams);
    });
    this.authors = cursors;
    this.heads = heads.sort(newest);
    this.friendsReady = true;
  }

  get friendHeadsDone() {
    return this.friendsReady && !this.heads.length;
  }

  private async friend() {
    if (!this.friendsReady) await this.primeFriends();
    if (this.heads.length) return this.heads.shift();
    await inGroups(this.authors.filter(cursor => !this.older.has(cursor)), async cursor => {
      const next = await cursor.peek();
      if (next) this.older.set(cursor, activityPost(next));
    });
    let next: [Cursor, ActivityPost] | undefined;
    for (const entry of this.older) {
      if (!next || newest(entry[1], next[1]) < 0) next = entry;
    }
    if (!next) return;
    next[0].take();
    this.older.delete(next[0]);
    return next[1];
  }

  private async next() {
    if (this.tab === 'Friends') {
      while (true) {
        const row = await this.friend();
        if (!row || isFriendFeedPost(row)) return row;
      }
    }
    this.global ??= new Cursor(this.fs, this.chronological(), pageSize.Global);
    while (await this.global.peek()) {
      const row = activityPost(this.global.take());
      if (row.type === 'review' && row.authorId !== this.uid) return row;
    }
  }

  async page(rows: Map<string, ActivityPost>, onRow: (row: ActivityPost) => boolean) {
    if (this.tab === 'Popular') {
      const snapshot = await this.fs.getDocsFromServer(this.fs.query(this.chronological(), this.fs.limit(popularActivitySampleSize)));
      const sample = snapshot.docs.map(activityPost)
        .filter(row => row.type === 'review' && row.authorId !== this.uid && onRow(row));
      for (const row of await rankableReactions(sample)) rows.set(row.postId!, row);
      return false;
    }
    for (let added = 0; added < pageSize[this.tab];) {
      const row = await this.next();
      if (!row) return false;
      if (rows.has(row.postId!)) continue;
      if (!onRow(row)) continue;
      rows.set(row.postId!, row);
      added++;
    }
    return true;
  }
}
