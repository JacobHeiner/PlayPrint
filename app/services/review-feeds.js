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
    constructor(fs, query, size, restricted = false, stillVisible, cutoff) {
        this.fs = fs;
        this.query = query;
        this.size = size;
        this.restricted = restricted;
        this.stillVisible = stillVisible;
        this.cutoff = cutoff;
    }
    async peek() {
        if (!this.rows.length && !this.ended) {
            const { fs } = this;
            const after = this.last ? [fs.startAfter(this.last)] : [];
            const page = await fs.getDocsFromServer(fs.query(this.query, ...after, fs.limit(this.size))).catch(error => {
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
            this.last = page.docs.at(-1) ?? this.last;
            this.ended = page.size < this.size || this.rows.length < page.size;
        }
        return this.rows[0];
    }
    take() {
        return this.rows.shift();
    }
}
async function inGroups(items, work) {
    for (let i = 0; i < items.length; i += 12) {
        await Promise.all(items.slice(i, i + 12).map(work));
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
    global;
    authors = [];
    homeStreams = new Map();
    globalDeferred = new Map();
    heads = [];
    older = new Map();
    friendsReady = false;
    fallbackReady = false;
    recentReviewAuthors = new Set();
    constructor(tab, fs, activity, uid, following, followers = new Set(), includeSharedStatuses = false, homeCutoff, homePaging = false) {
        this.tab = tab;
        this.fs = fs;
        this.activity = activity;
        this.uid = uid;
        this.following = following;
        this.followers = followers;
        this.includeSharedStatuses = includeSharedStatuses;
        this.homeCutoff = homeCutoff;
        this.homePaging = homePaging;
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
            const streams = this.homePaging ? [registerHome(publicReview(), uid, 'review')] :
                this.includeSharedStatuses ? [] : [publicReview()];
            if (this.followers.has(uid)) {
                const archive = fs.collection(activitySectionRef(fs, this.activity.firestore, uid, 'reviews'), 'posts');
                const archived = new Cursor(fs, fs.query(archive, fs.orderBy('time', 'desc')), 1, true, undefined, this.homeCutoff);
                streams.push(this.homePaging ? registerHome(archived, uid, 'review') : archived);
            }
            if (this.includeSharedStatuses || this.homeCutoff !== undefined) {
                // Home keeps independent streams when enforcing per-author caps.
                const status = this.includeSharedStatuses && await this.statusCursor(uid);
                if (status)
                    streams.push(this.homePaging ? registerHome(status, uid, 'status') : status);
                cursors.push(...streams);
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
        this.authors = cursors;
        this.heads = heads.sort(newest);
        this.friendsReady = true;
    }
    async latestHistoricalReviews() {
        const { fs, activity } = this;
        const missing = [...this.following].filter(uid => uid !== this.uid && !this.recentReviewAuthors.has(uid));
        const fallback = [];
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
        if (this.tab === 'Friends') {
            while (added < target && scanned++ < 60) {
                const post = await this.friend(counts, byAuthor);
                if (!post)
                    return false;
                if (!eligible(post) || (this.includeSharedStatuses && post.type !== 'review' && !isSharedHomeStatus(post)))
                    continue;
                admit(post);
                added++;
            }
            return true;
        }
        // Global has only a chronological query in production. Look ahead within an existing
        // 20-candidate budget, deferring repeat authors before filling with repeats.
        let exhausted = false;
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
