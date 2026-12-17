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
export const homeAuthorTypeLimit = 5;
const homeAuthorKey = (post: ActivityPost) => JSON.stringify([post.authorId, post.type]);
export const pageSize = { Friends: 20, Global: 15, Popular: 10 };
type Snapshot = QueryDocumentSnapshot<DocumentData>;
const publicAuthorBatch = 12;
const publicReviewPage = 4;
const unindexedPublicBatches = new WeakSet<object>();

/** For explicit new-post refresh only: keep the latest eligible five without
 * letting a bulk arrival bypass the pager quota. Normal paging never prunes. */
export function trimHomeFeedRows(rows: Map<string, ActivityPost>) {
  const count = new Map<string, number>();
  for (const row of [...rows.values()].sort(newest)) {
    const key = homeAuthorKey(row);
    const prior = count.get(key) ?? 0;
    if (prior >= homeAuthorTypeLimit) rows.delete(row.postId!);
    else count.set(key, prior + 1);
  }
}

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
  /** The first pre-window row is already paid for; reuse it for Home fallback. */
  historicalHead?: Snapshot;

  constructor(private fs: FirestoreApi, private query: Query, private size: number, private restricted = false,
    private stillVisible?: () => Promise<boolean>, private cutoff?: number) {}

  async peek(take = this.size) {
    if (!this.rows.length && !this.ended) {
      const { fs } = this;
      const after = this.last ? [fs.startAfter(this.last)] : [];
      const page = await fs.getDocsFromServer(fs.query(this.query, ...after, fs.limit(take))).catch(error => {
        if (this.restricted && errorCode(error) === 'permission-denied') return null;
        throw error;
      });
      if (!page || (page.size > 0 && this.stillVisible && !await this.stillVisible())) {
        this.ended = true;
        return;
      }
      this.rows = this.cutoff === undefined ? page.docs :
        page.docs.filter(doc => doc.data().time >= this.cutoff!);
      if (this.rows.length < page.docs.length) this.historicalHead = page.docs[this.rows.length];
      this.last = page.docs.at(-1) ?? this.last;
      this.ended = page.size < take || this.rows.length < page.size;
    }
    return this.rows[0];
  }

  take() {
    return this.rows.shift()!;
  }
}

async function inGroups<T>(items: T[], work: (item: T) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += 12) {
    // Drain the in-flight cohort before a retry; otherwise survivors can race
    // against the next attempt and advance the same cursor twice.
    const results = await Promise.allSettled(items.slice(i, i + 12).map(work));
    const failure = results.find(result => result.status === 'rejected');
    if (failure?.status === 'rejected') throw failure.reason;
  }
}

export class ReviewPager {
  private global?: Cursor;
  private authors: Cursor[] = [];
  private readonly homeStreams = new Map<Cursor, string>();
  private readonly globalDeferred = new Map<string, ActivityPost>();
  private heads: ActivityPost[] = [];
  private older = new Map<Cursor, ActivityPost>();
  private friendsReady = false;
  private fallbackReady = false;
  private readonly pendingHomeDecks = new Map<string, ActivityPost>();
  private readonly recentReviewAuthors = new Set<string>();
  private readonly homeAuthorCursors = new Map<string, Cursor[]>();
  private readonly homeStatusReady = new Set<string>();


  constructor(private tab: FeedTab, private fs: FirestoreApi, private activity: CollectionReference,
    private uid: string | null, private following: ReadonlySet<string>, private followers: ReadonlySet<string> = new Set(),
    private includeSharedStatuses = false, private homeCutoff?: number, private homePaging = false, readonly reviewStackCutoff?: number) {}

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
    if (audience === 'public') return new Cursor(fs, this.chronological(author, 'status'), this.homePaging ? 1 : 4, true,
      async () => await readAudience() === 'public', this.homeCutoff);
    if (audience === 'friends' && this.followers.has(author)) {
      const archive = fs.collection(activitySectionRef(fs, db, author, 'activity'), 'posts');
      return new Cursor(fs, fs.query(archive, fs.orderBy('time', 'desc')), this.homePaging ? 1 : 4, true,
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
    const registerHome = (cursor: Cursor, authorId: string, type: string) => {
      this.homeStreams.set(cursor, JSON.stringify([authorId, type]));
      return cursor;
    };
    const privateAndStatusWork = inGroups(authors, async uid => {
      const { fs } = this;
      const publicReview = () => new Cursor(fs, this.chronological(uid), 1, false, undefined, this.homeCutoff);
      if (this.homePaging && this.homeStatusReady.has(uid)) return;
      const streams = this.homePaging ? this.homeAuthorCursors.get(uid) ?? [registerHome(publicReview(), uid, 'review')] :
        this.includeSharedStatuses ? [] : [publicReview()];
      if (this.followers.has(uid) && !this.homeAuthorCursors.has(uid)) {
        const archive = fs.collection(activitySectionRef(fs, this.activity.firestore, uid, 'reviews'), 'posts');
        const archived = new Cursor(fs, fs.query(archive, fs.orderBy('time', 'desc')), 1, true, undefined, this.homeCutoff);
        streams.push(this.homePaging ? registerHome(archived, uid, 'review') : archived);
      }
      if (this.includeSharedStatuses || this.homeCutoff !== undefined) {
        // Home keeps independent streams when enforcing per-author caps.
        if (this.homePaging) {
          this.homeAuthorCursors.set(uid, streams);
          // The public/archived review heads need not wait on status audience.
          const outcomes = await Promise.allSettled([
            this.includeSharedStatuses ? this.statusCursor(uid) : Promise.resolve(null),
            ...streams.map(cursor => cursor.peek()),
          ]);
          const failed = outcomes.find(result => result.status === 'rejected');
          const status = outcomes[0];
          if (status.status === 'fulfilled') {
            if (status.value) streams.push(registerHome(status.value as Cursor, uid, 'status'));
            this.homeStatusReady.add(uid);
          }
          if (failed?.status === 'rejected') throw failed.reason;
        } else {
          const status = this.includeSharedStatuses && await this.statusCursor(uid);
          if (status) streams.push(status);
          cursors.push(...streams);
        }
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
      this.includeSharedStatuses && !this.homePaging ? this.mixedPublicReviews(authors) : [],
      privateAndStatusWork,
    ]);
    cursors.push(...publicStreams);
    this.authors = this.homePaging ? [...this.homeAuthorCursors.values()].flat() : cursors;
    this.heads = heads.sort(newest);
    this.friendsReady = true;
  }

  private async latestHistoricalReviews() {
    const { fs, activity } = this;
    const missing = [...this.following].filter(uid => uid !== this.uid && !this.recentReviewAuthors.has(uid));
    const fallback: ActivityPost[] = [];
    if (this.homePaging) {
      for (const uid of missing) {
        const latest = (this.homeAuthorCursors.get(uid) ?? [])
          .flatMap(cursor => cursor.historicalHead ? [activityPost(cursor.historicalHead)] : [])
          .filter(post => post.type === 'review' && post.authorId === uid).sort(newest)[0];
        if (latest) fallback.push(latest);
      }
      return fallback.sort(newest);
    }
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

  private async friend(counts?: ReadonlyMap<string, number>, authorCounts?: ReadonlyMap<string, number>) {
    if (!this.friendsReady) await this.primeFriends();
    if (this.heads.length) return this.heads.shift();
    const capped = (cursor: Cursor) => (counts?.get(this.homeStreams.get(cursor) ?? '') ?? 0) >= homeAuthorTypeLimit;
    await inGroups(this.authors.filter(cursor => !capped(cursor) && !this.older.has(cursor)), async cursor => {
      const next = await cursor.peek();
      if (next) this.older.set(cursor, activityPost(next));
    });
    let next: [Cursor, ActivityPost] | undefined;
    for (const entry of this.older) {
      if (capped(entry[0])) continue;
      const row = entry[1];
      if (this.reviewStackCutoff !== undefined && row.type === 'review' && row.time < this.reviewStackCutoff &&
          row.authorId && this.recentReviewAuthors.has(row.authorId)) continue;
      const priority = (post: ActivityPost) => authorCounts?.get(post.authorId ?? '') ?? 0;
      if (!next || priority(entry[1]) < priority(next[1]) ||
          (priority(entry[1]) === priority(next[1]) && newest(entry[1], next[1]) < 0)) next = entry;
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

  /** Complete one admitted author's visible deck before its first paint.
   * Retain cursor heads between reads and never walk the older library. */
  private async completeHomeReviewDeck(first: ActivityPost, rows: Map<string, ActivityPost>, eligible: (post: ActivityPost) => boolean,
    admit: (post: ActivityPost) => void) {
    if (first.type !== 'review' || this.reviewStackCutoff === undefined || first.time < this.reviewStackCutoff) return;
    const streams = this.authors.filter(cursor => this.homeStreams.get(cursor) === homeAuthorKey(first));
    let visited = 0;
    const present = () => [...rows.values()].filter(post => post.type === 'review' && post.authorId === first.authorId).length;
    for (let missing = homeAuthorTypeLimit - present(); missing > 0 && visited++ < homeAuthorTypeLimit * 2;
      missing = homeAuthorTypeLimit - present()) {
      await inGroups(streams.filter(cursor => !this.older.has(cursor)), async cursor => {
        // Once admitted, a single bounded read fills the rest of the deck.
        // When reconciling two timelines, don't prefetch both at full size.
        const doc = await cursor.peek(streams.length === 1 ? missing : 1);
        if (doc) this.older.set(cursor, activityPost(doc));
      });
      const next = streams.flatMap(cursor => {
        const post = this.older.get(cursor);
        return post ? [{ cursor, post }] : [];
      }).sort((a, b) => newest(a.post, b.post))[0];
      if (!next || next.post.time < this.reviewStackCutoff) break;
      next.cursor.take();
      this.older.delete(next.cursor);
      if (eligible(next.post)) admit(next.post);
    }
  }

  private async homePage(rows: Map<string, ActivityPost>, onRow: (row: ActivityPost) => boolean, target: number) {
    const counts = new Map<string, number>();
    const byAuthor = new Map<string, number>();
    const increment = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);
    const track = (post: ActivityPost) => {
      increment(counts, homeAuthorKey(post));
      increment(byAuthor, post.authorId ?? '');
    };
    rows.forEach(track);
    const admit = (post: ActivityPost) => {
      rows.set(post.postId!, post);
      track(post);
    };
    let added = 0;
    let scanned = 0;
    const eligible = (post: ActivityPost) => !rows.has(post.postId!) && onRow(post) &&
      (counts.get(homeAuthorKey(post)) ?? 0) < homeAuthorTypeLimit;
    let exhausted = false;
    if (this.tab === 'Friends') {

      while (added < target && scanned++ < 60) {
        const post = await this.friend(counts, byAuthor);
        if (!post) {
          exhausted = true;
          break;
        }
        if (!eligible(post) || (this.includeSharedStatuses && post.type !== 'review' && !isSharedHomeStatus(post))) continue;
        admit(post);
        if (post.type === 'review' && post.authorId && !this.pendingHomeDecks.has(post.authorId)) this.pendingHomeDecks.set(post.authorId, post);
        added++;
      }
      await inGroups([...this.pendingHomeDecks.values()], async post => {
        await this.completeHomeReviewDeck(post, rows, eligible, admit);
        this.pendingHomeDecks.delete(post.authorId!);
      });
      return !exhausted;
    }
    // Global has only a chronological query in production. Look ahead within an existing
    // 20-candidate budget, deferring repeat authors before filling with repeats.
    const represented = new Set(byAuthor.keys());
    try {
      while (added < target && scanned++ < 20) {
        const post = await this.next();
        if (!post) {
          exhausted = true;
          break;
        }
        if (!eligible(post) || !isGlobalHomeReview(post, this.uid, this.following)) continue;
        if (represented.has(post.authorId!)) {
          // Keep only the newest remaining contribution per eligible slot.
          const buffered = [...this.globalDeferred.values()].filter(row => row.authorId === post.authorId).length;
          if (buffered + (counts.get(homeAuthorKey(post)) ?? 0) < homeAuthorTypeLimit)
            this.globalDeferred.set(post.postId!, post);
          if (this.globalDeferred.size >= 20) break;
        } else {
          admit(post);
          represented.add(post.authorId!);
          added++;
        }
      }
    } finally {
      for (const [id, post] of this.globalDeferred) {
        if (!eligible(post)) {
          this.globalDeferred.delete(id);
        } else if (added < target) {
          this.globalDeferred.delete(id);
          admit(post);
          added++;
        }
      }
    }
    return !exhausted || this.globalDeferred.size > 0;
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
    if (this.homePaging) return this.homePage(rows, onRow, remaining ?? homeFeedPageSize);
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
