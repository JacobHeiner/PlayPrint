import type { DocumentData, Query, QueryConstraint, QueryDocumentSnapshot } from 'firebase/firestore';
import type { ActivityPost } from '../domain/models.js';
import { newest, reviewWeek } from '../domain/feed-order.js';
import { errorCode } from './firebase-types.js';
import type { CollectionReference, FirestoreApi } from './firebase-types.js';

export type FeedTab = 'Friends' | 'Popular' | 'Global';
export const pageSize = { Friends: 20, Global: 15, Popular: 10 };
type Snapshot = QueryDocumentSnapshot<DocumentData>;

export function activityPost(doc: Snapshot): ActivityPost {
  return { ...doc.data(), postId: doc.id } as ActivityPost;
}

class Cursor {
  private last?: Snapshot;
  private rows: Snapshot[] = [];
  private ended = false;

  constructor(private fs: FirestoreApi, private query: Query, private size: number) {}

  async peek() {
    if (!this.rows.length && !this.ended) {
      const { fs } = this;
      const after = this.last ? [fs.startAfter(this.last)] : [];
      const page = await fs.getDocsFromServer(fs.query(this.query, ...after, fs.limit(this.size)));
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
  private recent?: Cursor;
  private historical?: Cursor;
  private recentFallback?: ActivityPost[];
  private hasRankings = false;
  get usesRecentFallback() { return this.recentFallback !== undefined; }
  readonly cutoff = Date.now() - reviewWeek;

  constructor(private tab: FeedTab, private fs: FirestoreApi, private activity: CollectionReference,
    private ranks: CollectionReference, private uid: string | null, private following: ReadonlySet<string>) {}

  private chronological(author?: string) {
    const { fs } = this;
    const filters: QueryConstraint[] = author ? [fs.where('authorId', '==', author), fs.where('type', '==', 'review')] : [];
    return fs.query(this.activity, ...filters, fs.orderBy('time', 'desc'));
  }

  private async primeFriends() {
    const authors = [...this.following].filter(uid => uid !== this.uid);
    const cursors = authors.map(uid => new Cursor(this.fs, this.chronological(uid), 1));
    const heads: ActivityPost[] = [];
    await inGroups(cursors, async cursor => {
      if (await cursor.peek()) heads.push(activityPost(cursor.take()));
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

  private async popular() {
    const { fs } = this;
    const ranked = (recent: boolean) => new Cursor(fs, fs.query(this.ranks,
      fs.where('time', recent ? '>=' : '<', this.cutoff),
      fs.orderBy('likes', 'desc'), fs.orderBy('time', 'desc')), pageSize.Popular);
    this.recent ??= ranked(true);
    this.historical ??= ranked(false);
    for (const cursor of [this.recent, this.historical]) {
      for (let rank = await cursor.peek(); rank; rank = await cursor.peek()) {
        if (rank.data().authorId === this.uid) {
          cursor.take();
          continue;
        }
        const doc = await fs.getDoc(fs.doc(this.activity, rank.id));
        cursor.take();
        if (doc.exists() && doc.data().type === 'review' && doc.data().authorId !== this.uid) {
          return { ...activityPost(doc), time: rank.data().time, feedLikes: rank.data().likes };
        }
      }
    }
  }

  private async next() {
    if (this.tab === 'Friends') return this.friend();
    if (this.tab === 'Popular') {
      if (!this.recentFallback) {
        try {
          const ranked = await this.popular();
          if (ranked) {
            this.hasRankings = true;
            return ranked;
          }
          if (this.hasRankings) return;
        } catch (error) {
          if (this.hasRankings || !['permission-denied', 'failed-precondition'].includes(errorCode(error) || ''))
            throw error;
        }
        const snapshot = await this.fs.getDocsFromServer(this.fs.query(this.chronological(), this.fs.limit(30)));
        this.recentFallback = snapshot.docs.map(activityPost)
          .filter(row => row.type === 'review' && row.authorId !== this.uid);
      }
      return this.recentFallback.shift();
    }
    this.global ??= new Cursor(this.fs, this.chronological(), pageSize.Global);
    while (await this.global.peek()) {
      const row = activityPost(this.global.take());
      if (row.type === 'review' && row.authorId !== this.uid) return row;
    }
  }

  async page(rows: Map<string, ActivityPost>, onRow: (row: ActivityPost) => boolean) {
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
