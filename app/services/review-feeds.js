import { newest, reviewWeek } from '../domain/feed-order.js';
import { errorCode } from './firebase-types.js';
export const pageSize = { Friends: 20, Global: 15, Popular: 10 };
export function activityPost(doc) {
    return { ...doc.data(), postId: doc.id };
}
class Cursor {
    fs;
    query;
    size;
    last;
    rows = [];
    ended = false;
    constructor(fs, query, size) {
        this.fs = fs;
        this.query = query;
        this.size = size;
    }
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
    ranks;
    uid;
    following;
    global;
    authors = [];
    heads = [];
    older = new Map();
    friendsReady = false;
    recent;
    historical;
    recentFallback;
    hasRankings = false;
    get usesRecentFallback() { return this.recentFallback !== undefined; }
    cutoff = Date.now() - reviewWeek;
    constructor(tab, fs, activity, ranks, uid, following) {
        this.tab = tab;
        this.fs = fs;
        this.activity = activity;
        this.ranks = ranks;
        this.uid = uid;
        this.following = following;
    }
    chronological(author) {
        const { fs } = this;
        const filters = author ? [fs.where('authorId', '==', author), fs.where('type', '==', 'review')] : [];
        return fs.query(this.activity, ...filters, fs.orderBy('time', 'desc'));
    }
    async primeFriends() {
        const authors = [...this.following].filter(uid => uid !== this.uid);
        const cursors = authors.map(uid => new Cursor(this.fs, this.chronological(uid), 1));
        const heads = [];
        await inGroups(cursors, async (cursor) => {
            if (await cursor.peek())
                heads.push(activityPost(cursor.take()));
        });
        this.authors = cursors;
        this.heads = heads.sort(newest);
        this.friendsReady = true;
    }
    get friendHeadsDone() {
        return this.friendsReady && !this.heads.length;
    }
    async friend() {
        if (!this.friendsReady)
            await this.primeFriends();
        if (this.heads.length)
            return this.heads.shift();
        await inGroups(this.authors.filter(cursor => !this.older.has(cursor)), async (cursor) => {
            const next = await cursor.peek();
            if (next)
                this.older.set(cursor, activityPost(next));
        });
        let next;
        for (const entry of this.older) {
            if (!next || newest(entry[1], next[1]) < 0)
                next = entry;
        }
        if (!next)
            return;
        next[0].take();
        this.older.delete(next[0]);
        return next[1];
    }
    async popular() {
        const { fs } = this;
        const ranked = (recent) => new Cursor(fs, fs.query(this.ranks, fs.where('time', recent ? '>=' : '<', this.cutoff), fs.orderBy('likes', 'desc'), fs.orderBy('time', 'desc')), pageSize.Popular);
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
    async next() {
        if (this.tab === 'Friends')
            return this.friend();
        if (this.tab === 'Popular') {
            if (!this.recentFallback) {
                try {
                    const ranked = await this.popular();
                    if (ranked) {
                        this.hasRankings = true;
                        return ranked;
                    }
                    if (this.hasRankings)
                        return;
                }
                catch (error) {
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
            if (row.type === 'review' && row.authorId !== this.uid)
                return row;
        }
    }
    async page(rows, onRow) {
        for (let added = 0; added < pageSize[this.tab];) {
            const row = await this.next();
            if (!row)
                return false;
            if (rows.has(row.postId))
                continue;
            if (!onRow(row))
                continue;
            rows.set(row.postId, row);
            added++;
        }
        return true;
    }
}
