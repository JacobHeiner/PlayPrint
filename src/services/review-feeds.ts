import { sharedActivityWithoutHours } from './activity-sync.js';
import { activitySectionRef, readActivityAudience } from './activity-visibility.js';
import { errorCode } from './firebase-types.js';
import type { DocumentData, Query, QueryConstraint, QueryDocumentSnapshot } from 'firebase/firestore';
import type { ActivityPost } from '../domain/models.js';
import { newest } from '../domain/feed-order.js';
import { isSharedHomeStatus } from '../domain/home-activity.js';
import type { CollectionReference, FirestoreApi } from './firebase-types.js';

export type FeedTab = 'Friends' | 'Popular' | 'Global';
export const popularActivitySampleSize = 30;
export const homeFeedPageSize = 5;
export const pageSize = { Friends: 20, Global: 15, Popular: 10 };
type Snapshot = QueryDocumentSnapshot<DocumentData>;
const publicAuthorBatch = 12;
const publicReviewPage = 4;
const unindexedPublicBatches = new WeakSet<object>();

export function activityPost(doc: Snapshot): ActivityPost {
  return { ...sharedActivityWithoutHours(doc.data()), postId: doc.id } as ActivityPost;
}

export function isGlobalHomeReview(post: ActivityPost, viewer: string | null, following?: ReadonlySet<string>) {
  return post.type === 'review' && !!post.authorId && post.authorId !== viewer && !following?.has(post.authorId);
}

class Cursor {
  private last?: Snapshot;
  private rows: Snapshot[] = [];
  private ended = false;

  constructor(private fs: FirestoreApi, private query: Query, private size: number, private restricted = false,
    private stillVisible?: () => Promise<boolean>, private cutoff?: number) {}

  async peek() {
    if (!this.rows.length && !this.ended) {
      const { fs } = this;
      const after = this.last ? [fs.startAfter(this.last)] : [];
      const page = await fs.getDocsFromServer(fs.query(this.query, ...after, fs.limit(this.size))).catch(error => {
        if (this.restricted && errorCode(error) === 'permission-denied') return null;
        throw error;
      });
      if (!page || (page.size > 0 && this.stillVisible && !await this.stillVisible())) {
        this.ended = true;
        return;
      }
      this.rows = this.cutoff === undefined ? page.docs :
        page.docs.filter(doc => doc.data().time >= this.cutoff!);
      this.last = page.docs.at(-1) ?? this.last;
      this.ended = page.size < this.size || this.rows.length < page.size;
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
  private fallbackReady = false;
  private readonly recentReviewAuthors = new Set<string>();


  constructor(private tab: FeedTab, private fs: FirestoreApi, private activity: CollectionReference,
    private uid: string | null, private following: ReadonlySet<string>, private followers: ReadonlySet<string> = new Set(),
    private includeSharedStatuses = false, private homeCutoff?: number, private homePaging = false) {}

  private chronological(author?: string, type = 'review') {
    const { fs } = this;
    const filters: QueryConstraint[] = author ? [fs.where('authorId', '==', author), fs.where('type', '==', type)] : [];
    return fs.query(this.activity, ...filters, fs.orderBy('time', 'desc'));
  }

  private async statusCursor(author: string): Promise<Cursor | null> {
    const { fs } = this;
    const db = this.activity.firestore;
    const readAudience = async () => {
      try {
        const { audience, moving } = await readActivityAudience(fs, db, author, 'activity');
        return moving || audience === 'private' ? null : audience;
      } catch (error) {
        if (errorCode(error) === 'permission-denied') return null;
        throw error;
      }
    };
    const audience = await readAudience();
    if (audience === 'public') return new Cursor(fs, this.chronological(author, 'status'), 4, true,
      async () => await readAudience() === 'public', this.homeCutoff);
    if (audience === 'friends' && this.followers.has(author)) {
      const archive = fs.collection(activitySectionRef(fs, db, author, 'activity'), 'posts');
      return new Cursor(fs, fs.query(archive, fs.orderBy('time', 'desc')), 4, true,
        async () => await readAudience() === 'friends', this.homeCutoff);
    }
    return null;
  }

  private async mixedPublicReviews(authors: string[]) {
    const { fs, activity } = this;
    const individual = (ids: string[]) => ids.map(uid => new Cursor(fs, this.chronological(uid), 1, false, undefined, this.homeCutoff));
    if (authors.length < 2 || unindexedPublicBatches.has(activity.firestore)) return individual(authors);
    const groups: string[][] = [];
    for (let i = 0; i < authors.length; i += publicAuthorBatch)
      groups.push(authors.slice(i, i + publicAuthorBatch));
    const streams: Cursor[] = [];
    await inGroups(groups, async ids => {
      if (ids.length === 1 || unindexedPublicBatches.has(activity.firestore)) {
        streams.push(...individual(ids));
        return;
      }
      const cursor = new Cursor(fs, fs.query(activity, fs.where('authorId', 'in', ids),
        fs.where('type', '==', 'review'), fs.orderBy('time', 'desc')), publicReviewPage, false, undefined, this.homeCutoff);
      try {
        // Prime at most one page; the normal merge consumes this buffered head.
        await cursor.peek();
        streams.push(cursor);
      } catch (error) {
        // If an existing index is unavailable, retain the original query shape.
        // Never reinterpret permission or transport errors as an empty feed.
        if (errorCode(error) !== 'failed-precondition') throw error;
        unindexedPublicBatches.add(activity.firestore);
        streams.push(...individual(ids));
      }
    });
    return streams;
  }

  private async primeFriends() {
    const authors = [...this.following].filter(uid => uid !== this.uid);
    const cursors: Cursor[] = [];
    const heads: ActivityPost[] = [];
    const privateAndStatusWork = inGroups(authors, async uid => {
      const { fs } = this;
      const streams = this.includeSharedStatuses ? [] : [new Cursor(fs, this.chronological(uid), 1, false, undefined, this.homeCutoff)];
      if (this.followers.has(uid)) {
        const archive = fs.collection(activitySectionRef(fs, this.activity.firestore, uid, 'reviews'), 'posts');
        streams.push(new Cursor(fs, fs.query(archive, fs.orderBy('time', 'desc')), 1, true, undefined, this.homeCutoff));
      }
      if (this.includeSharedStatuses || this.homeCutoff !== undefined) {
        // Mixed Home uses a strict chronological merge, not one review per author first.
        const status = this.includeSharedStatuses && await this.statusCursor(uid);
        if (status) streams.push(status);
        cursors.push(...streams);
        return;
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
    const [publicStreams] = await Promise.all([
      this.includeSharedStatuses ? this.mixedPublicReviews(authors) : [],
      privateAndStatusWork,
    ]);
    cursors.push(...publicStreams);
    this.authors = cursors;
    this.heads = heads.sort(newest);
    this.friendsReady = true;
  }

  private async latestHistoricalReviews() {
    const { fs, activity } = this;
    const missing = [...this.following].filter(uid => uid !== this.uid && !this.recentReviewAuthors.has(uid));
    const fallback: ActivityPost[] = [];
    await inGroups(missing, async uid => {
      const streams = [new Cursor(fs, this.chronological(uid), 1)];
      if (this.followers.has(uid)) {
        const archive = fs.collection(activitySectionRef(fs, activity.firestore, uid, 'reviews'), 'posts');
        streams.push(new Cursor(fs, fs.query(archive, fs.orderBy('time', 'desc')), 1, true));
      }
      const heads = await Promise.all(streams.map(cursor => cursor.peek()));
      const latest = heads.flatMap(doc => doc ? [activityPost(doc)] : [])
        .filter(post => post.type === 'review' && post.authorId === uid && post.time < this.homeCutoff!).sort(newest)[0];
      if (latest) fallback.push(latest);
    });
    return fallback.sort(newest);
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
    if (!next) {
      if (this.homeCutoff !== undefined && !this.fallbackReady) {
        this.heads = await this.latestHistoricalReviews();
        this.fallbackReady = true;
        return this.heads.shift();
      }
      return;
    }
    next[0].take();
    this.older.delete(next[0]);
    if (next[1].type === 'review' && next[1].authorId) this.recentReviewAuthors.add(next[1].authorId);
    return next[1];
  }

  private async next() {
    if (this.tab === 'Friends') return this.friend();
    this.global ??= new Cursor(this.fs, this.chronological(), this.homePaging ? homeFeedPageSize : pageSize.Global);
    if (await this.global.peek()) return activityPost(this.global.take());
  }

  async page(rows: Map<string, ActivityPost>, onRow: (row: ActivityPost) => boolean, remaining?: number) {
    if (this.tab === 'Popular') {
      const { rankableReactions } = await import('./review-popularity.js');
      const snapshot = await this.fs.getDocsFromServer(this.fs.query(this.chronological(), this.fs.limit(popularActivitySampleSize)));
      const sample = snapshot.docs.map(activityPost)
        .filter(row => row.type === 'review' && row.authorId !== this.uid && onRow(row));
      for (const row of await rankableReactions(sample)) rows.set(row.postId!, row);
      return false;
    }
    let scanned = 0;
    const target = remaining ?? (this.homePaging ? homeFeedPageSize : pageSize[this.tab]);
    const scanBudget = this.homePaging && this.tab === 'Global' ? 20 : 60;
    for (let added = 0; added < target;) {
      const row = await this.next();
      if (!row) return false;
      const outsideGlobal = this.tab === 'Global' && !isGlobalHomeReview(row, this.uid,
        this.homePaging ? this.following : undefined);
      const unsharedStatus = this.tab === 'Friends' && this.includeSharedStatuses &&
        row.type !== 'review' && !isSharedHomeStatus(row);
      if (outsideGlobal || unsharedStatus || rows.has(row.postId!) || !onRow(row)) {
        if (++scanned >= scanBudget) return true;
        continue;
      }
      rows.set(row.postId!, row);
      added++;
    }
    return true;
  }
}
