import { sharedActivityWithoutHours } from './activity-sync.js';
import { activitySectionRef, readActivityAudience } from './activity-visibility.js';
import { errorCode } from './firebase-types.js';
import { newest } from '../domain/feed-order.js';
import { isSharedHomeStatus } from '../domain/home-activity.js';
export const popularActivitySampleSize = 30;
export const homeFeedPageSize = 5;
export const homeAuthorTypeLimit = 5;
const homeAuthorKey = (post) => JSON.stringify([post.authorId, post.type]);
export const pageSize = { Friends: 20, Global: 15, Popular: 10 };
const publicAuthorBatch = 12;
const publicReviewPage = 4;
const unindexedPublicBatches = new WeakSet();
/** For explicit new-post refresh only: keep the latest eligible five without
 * letting a bulk arrival bypass the pager quota. Normal paging never prunes. */
export function trimHomeFeedRows(rows) {
    const count = new Map();
    for (const row of [...rows.values()].sort(newest)) {
        const key = homeAuthorKey(row);
        const prior = count.get(key) ?? 0;
        if (prior >= homeAuthorTypeLimit)
            rows.delete(row.postId);
        else
            count.set(key, prior + 1);
    }
}
export function activityPost(doc) {
    return { ...sharedActivityWithoutHours(doc.data()), postId: doc.id };
}
export function isGlobalHomeReview(post, viewer, following) {
    return post.type === 'review' && !!post.authorId && post.authorId !== viewer && !following?.has(post.authorId);
}
class Cursor {
    fs;
    query;
    size;
    restricted;
    stillVisible;
    cutoff;
    last;
    rows = [];
    ended = false;
    /** The first pre-window row is already paid for; reuse it for Home fallback. */
    historicalHead;
    constructor(fs, query, size, restricted = false, stillVisible, cutoff) {
        this.fs = fs;
        this.query = query;
        this.size = size;
        this.restricted = restricted;
        this.stillVisible = stillVisible;
        this.cutoff = cutoff;
    }
    async peek(take = this.size) {
        if (!this.rows.length && !this.ended) {
            const { fs } = this;
            const after = this.last ? [fs.startAfter(this.last)] : [];
            const page = await fs.getDocsFromServer(fs.query(this.query, ...after, fs.limit(take))).catch(error => {
                if (this.restricted && errorCode(error) === 'permission-denied')
                    return null;
                throw error;
            });
            if (!page || (page.size > 0 && this.stillVisible && !await this.stillVisible())) {
                this.ended = true;
                return;
            }
            this.rows = this.cutoff === undefined ? page.docs :
                page.docs.filter(doc => doc.data().time >= this.cutoff);
            if (this.rows.length < page.docs.length)
                this.historicalHead = page.docs[this.rows.length];
            this.last = page.docs.at(-1) ?? this.last;
            this.ended = page.size < take || this.rows.length < page.size;
        }
        return this.rows[0];
    }
    take() {
        return this.rows.shift();
    }
}
async function inGroups(items, work) {
    for (let i = 0; i < items.length; i += 12) {
        // Drain the in-flight cohort before a retry; otherwise survivors can race
        // against the next attempt and advance the same cursor twice.
        const results = await Promise.allSettled(items.slice(i, i + 12).map(work));
        const failure = results.find(result => result.status === 'rejected');
        if (failure?.status === 'rejected')
            throw failure.reason;
    }
}
export class ReviewPager {
    tab;
    fs;
    activity;
    uid;
    following;
    followers;
    includeSharedStatuses;
    homeCutoff;
    homePaging;
    reviewStackCutoff;
    global;
    authors = [];
    homeStreams = new Map();
    globalDeferred = new Map();
    heads = [];
    older = new Map();
    friendsReady = false;
    fallbackReady = false;
    pendingHomeDecks = new Map();
    recentReviewAuthors = new Set();
    homeAuthorCursors = new Map();
    homeStatusReady = new Set();
    constructor(tab, fs, activity, uid, following, followers = new Set(), includeSharedStatuses = false, homeCutoff, homePaging = false, reviewStackCutoff) {
        this.tab = tab;
        this.fs = fs;
        this.activity = activity;
        this.uid = uid;
        this.following = following;
        this.followers = followers;
        this.includeSharedStatuses = includeSharedStatuses;
        this.homeCutoff = homeCutoff;
        this.homePaging = homePaging;
        this.reviewStackCutoff = reviewStackCutoff;
    }
    chronological(author, type = 'review') {
        const { fs } = this;
        const filters = author ? [fs.where('authorId', '==', author), fs.where('type', '==', type)] : [];
        return fs.query(this.activity, ...filters, fs.orderBy('time', 'desc'));
    }
    async statusCursor(author) {
        const { fs } = this;
        const db = this.activity.firestore;
        const readAudience = async () => {
            try {
                const { audience, moving } = await readActivityAudience(fs, db, author, 'activity');
                return moving || audience === 'private' ? null : audience;
            }
            catch (error) {
                if (errorCode(error) === 'permission-denied')
                    return null;
                throw error;
            }
        };
        const audience = await readAudience();
        if (audience === 'public')
            return new Cursor(fs, this.chronological(author, 'status'), this.homePaging ? 1 : 4, true, async () => await readAudience() === 'public', this.homeCutoff);
        if (audience === 'friends' && this.followers.has(author)) {
            const archive = fs.collection(activitySectionRef(fs, db, author, 'activity'), 'posts');
            return new Cursor(fs, fs.query(archive, fs.orderBy('time', 'desc')), this.homePaging ? 1 : 4, true, async () => await readAudience() === 'friends', this.homeCutoff);
        }
        return null;
    }
    async mixedPublicReviews(authors) {
        const { fs, activity } = this;
        const individual = (ids) => ids.map(uid => new Cursor(fs, this.chronological(uid), 1, false, undefined, this.homeCutoff));
        if (authors.length < 2 || unindexedPublicBatches.has(activity.firestore))
            return individual(authors);
        const groups = [];
        for (let i = 0; i < authors.length; i += publicAuthorBatch)
            groups.push(authors.slice(i, i + publicAuthorBatch));
        const streams = [];
        await inGroups(groups, async (ids) => {
            if (ids.length === 1 || unindexedPublicBatches.has(activity.firestore)) {
                streams.push(...individual(ids));
                return;
            }
            const cursor = new Cursor(fs, fs.query(activity, fs.where('authorId', 'in', ids), fs.where('type', '==', 'review'), fs.orderBy('time', 'desc')), publicReviewPage, false, undefined, this.homeCutoff);
            try {
                // Prime at most one page; the normal merge consumes this buffered head.
                await cursor.peek();
                streams.push(cursor);
            }
            catch (error) {
                // If an existing index is unavailable, retain the original query shape.
                // Never reinterpret permission or transport errors as an empty feed.
                if (errorCode(error) !== 'failed-precondition')
                    throw error;
                unindexedPublicBatches.add(activity.firestore);
                streams.push(...individual(ids));
            }
        });
        return streams;
    }
    async primeFriends() {
        const authors = [...this.following].filter(uid => uid !== this.uid);
        const cursors = [];
        const heads = [];
        const registerHome = (cursor, authorId, type) => {
            this.homeStreams.set(cursor, JSON.stringify([authorId, type]));
            return cursor;
        };
        const privateAndStatusWork = inGroups(authors, async (uid) => {
            const { fs } = this;
            const publicReview = () => new Cursor(fs, this.chronological(uid), 1, false, undefined, this.homeCutoff);
            if (this.homePaging && this.homeStatusReady.has(uid))
                return;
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
                        if (status.value)
                            streams.push(registerHome(status.value, uid, 'status'));
                        this.homeStatusReady.add(uid);
                    }
                    if (failed?.status === 'rejected')
                        throw failed.reason;
                }
                else {
                    const status = this.includeSharedStatuses && await this.statusCursor(uid);
                    if (status)
                        streams.push(status);
                    cursors.push(...streams);
                }
                return;
            }
            const candidates = await Promise.all(streams.map(async (cursor) => {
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
    async latestHistoricalReviews() {
        const { fs, activity } = this;
        const missing = [...this.following].filter(uid => uid !== this.uid && !this.recentReviewAuthors.has(uid));
        const fallback = [];
        if (this.homePaging) {
            for (const uid of missing) {
                const latest = (this.homeAuthorCursors.get(uid) ?? [])
                    .flatMap(cursor => cursor.historicalHead ? [activityPost(cursor.historicalHead)] : [])
                    .filter(post => post.type === 'review' && post.authorId === uid).sort(newest)[0];
                if (latest)
                    fallback.push(latest);
            }
            return fallback.sort(newest);
        }
        await inGroups(missing, async (uid) => {
            const streams = [new Cursor(fs, this.chronological(uid), 1)];
            if (this.followers.has(uid)) {
                const archive = fs.collection(activitySectionRef(fs, activity.firestore, uid, 'reviews'), 'posts');
                streams.push(new Cursor(fs, fs.query(archive, fs.orderBy('time', 'desc')), 1, true));
            }
            const heads = await Promise.all(streams.map(cursor => cursor.peek()));
            const latest = heads.flatMap(doc => doc ? [activityPost(doc)] : [])
                .filter(post => post.type === 'review' && post.authorId === uid && post.time < this.homeCutoff).sort(newest)[0];
            if (latest)
                fallback.push(latest);
        });
        return fallback.sort(newest);
    }
    get friendHeadsDone() {
        return this.friendsReady && !this.heads.length;
    }
    async friend(counts, authorCounts) {
        if (!this.friendsReady)
            await this.primeFriends();
        if (this.heads.length)
            return this.heads.shift();
        const capped = (cursor) => (counts?.get(this.homeStreams.get(cursor) ?? '') ?? 0) >= homeAuthorTypeLimit;
        await inGroups(this.authors.filter(cursor => !capped(cursor) && !this.older.has(cursor)), async (cursor) => {
            const next = await cursor.peek();
            if (next)
                this.older.set(cursor, activityPost(next));
        });
        let next;
        for (const entry of this.older) {
            if (capped(entry[0]))
                continue;
            const row = entry[1];
            if (this.reviewStackCutoff !== undefined && row.type === 'review' && row.time < this.reviewStackCutoff &&
                row.authorId && this.recentReviewAuthors.has(row.authorId))
                continue;
            const priority = (post) => authorCounts?.get(post.authorId ?? '') ?? 0;
            if (!next || priority(entry[1]) < priority(next[1]) ||
                (priority(entry[1]) === priority(next[1]) && newest(entry[1], next[1]) < 0))
                next = entry;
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
        if (next[1].type === 'review' && next[1].authorId)
            this.recentReviewAuthors.add(next[1].authorId);
        return next[1];
    }
    async next() {
        if (this.tab === 'Friends')
            return this.friend();
        this.global ??= new Cursor(this.fs, this.chronological(), this.homePaging ? homeFeedPageSize : pageSize.Global);
        if (await this.global.peek())
            return activityPost(this.global.take());
    }
    /** Complete one admitted author's visible deck before its first paint.
     * Retain cursor heads between reads and never walk the older library. */
    async completeHomeReviewDeck(first, rows, eligible, admit) {
        if (first.type !== 'review' || this.reviewStackCutoff === undefined || first.time < this.reviewStackCutoff)
            return;
        const streams = this.authors.filter(cursor => this.homeStreams.get(cursor) === homeAuthorKey(first));
        let visited = 0;
        const present = () => [...rows.values()].filter(post => post.type === 'review' && post.authorId === first.authorId).length;
        for (let missing = homeAuthorTypeLimit - present(); missing > 0 && visited++ < homeAuthorTypeLimit * 2; missing = homeAuthorTypeLimit - present()) {
            await inGroups(streams.filter(cursor => !this.older.has(cursor)), async (cursor) => {
                // Once admitted, a single bounded read fills the rest of the deck.
                // When reconciling two timelines, don't prefetch both at full size.
                const doc = await cursor.peek(streams.length === 1 ? missing : 1);
                if (doc)
                    this.older.set(cursor, activityPost(doc));
            });
            const next = streams.flatMap(cursor => {
                const post = this.older.get(cursor);
                return post ? [{ cursor, post }] : [];
            }).sort((a, b) => newest(a.post, b.post))[0];
            if (!next || next.post.time < this.reviewStackCutoff)
                break;
            next.cursor.take();
            this.older.delete(next.cursor);
            if (eligible(next.post))
                admit(next.post);
        }
    }
    async homePage(rows, onRow, target) {
        const counts = new Map();
        const byAuthor = new Map();
        const increment = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
        const track = (post) => {
            increment(counts, homeAuthorKey(post));
            increment(byAuthor, post.authorId ?? '');
        };
        rows.forEach(track);
        const admit = (post) => {
            rows.set(post.postId, post);
            track(post);
        };
        let added = 0;
        let scanned = 0;
        const eligible = (post) => !rows.has(post.postId) && onRow(post) &&
            (counts.get(homeAuthorKey(post)) ?? 0) < homeAuthorTypeLimit;
        let exhausted = false;
        if (this.tab === 'Friends') {
            while (added < target && scanned++ < 60) {
                const post = await this.friend(counts, byAuthor);
                if (!post) {
                    exhausted = true;
                    break;
                }
                if (!eligible(post) || (this.includeSharedStatuses && post.type !== 'review' && !isSharedHomeStatus(post)))
                    continue;
                admit(post);
                if (post.type === 'review' && post.authorId && !this.pendingHomeDecks.has(post.authorId))
                    this.pendingHomeDecks.set(post.authorId, post);
                added++;
            }
            await inGroups([...this.pendingHomeDecks.values()], async (post) => {
                await this.completeHomeReviewDeck(post, rows, eligible, admit);
                this.pendingHomeDecks.delete(post.authorId);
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
                if (!eligible(post) || !isGlobalHomeReview(post, this.uid, this.following))
                    continue;
                if (represented.has(post.authorId)) {
                    // Keep only the newest remaining contribution per eligible slot.
                    const buffered = [...this.globalDeferred.values()].filter(row => row.authorId === post.authorId).length;
                    if (buffered + (counts.get(homeAuthorKey(post)) ?? 0) < homeAuthorTypeLimit)
                        this.globalDeferred.set(post.postId, post);
                    if (this.globalDeferred.size >= 20)
                        break;
                }
                else {
                    admit(post);
                    represented.add(post.authorId);
                    added++;
                }
            }
        }
        finally {
            for (const [id, post] of this.globalDeferred) {
                if (!eligible(post)) {
                    this.globalDeferred.delete(id);
                }
                else if (added < target) {
                    this.globalDeferred.delete(id);
                    admit(post);
                    added++;
                }
            }
        }
        return !exhausted || this.globalDeferred.size > 0;
    }
    async page(rows, onRow, remaining) {
        if (this.tab === 'Popular') {
            const { rankableReactions } = await import('./review-popularity.js');
            const snapshot = await this.fs.getDocsFromServer(this.fs.query(this.chronological(), this.fs.limit(popularActivitySampleSize)));
            const sample = snapshot.docs.map(activityPost)
                .filter(row => row.type === 'review' && row.authorId !== this.uid && onRow(row));
            for (const row of await rankableReactions(sample))
                rows.set(row.postId, row);
            return false;
        }
        if (this.homePaging)
            return this.homePage(rows, onRow, remaining ?? homeFeedPageSize);
        let scanned = 0;
        const target = remaining ?? (this.homePaging ? homeFeedPageSize : pageSize[this.tab]);
        const scanBudget = this.homePaging && this.tab === 'Global' ? 20 : 60;
        for (let added = 0; added < target;) {
            const row = await this.next();
            if (!row)
                return false;
            const outsideGlobal = this.tab === 'Global' && !isGlobalHomeReview(row, this.uid, this.homePaging ? this.following : undefined);
            const unsharedStatus = this.tab === 'Friends' && this.includeSharedStatuses &&
                row.type !== 'review' && !isSharedHomeStatus(row);
            if (outsideGlobal || unsharedStatus || rows.has(row.postId) || !onRow(row)) {
                if (++scanned >= scanBudget)
                    return true;
                continue;
            }
            rows.set(row.postId, row);
            added++;
        }
        return true;
    }
}
