import { newest } from './feed-order.js';
import { friendsFirstHomeActivity } from './home-activity.js';
export function homeStackKey(row) {
    return row.type === 'status' ? 'status:' + row.authorId : row.authorId;
}
/** An account-scoped session projection of the authorized in-memory Home page.
 * Never store copies of posts: every placement is rebuilt from the current inputs. */
export class HomeReviewStacks {
    viewer;
    primarySeen = new Set();
    explored = new Set();
    opened = new Map();
    available = new Map();
    decks = new Map();
    frontByAuthor = new Map();
    shuffledSeen = new Set();
    appended = [];
    hidden = [];
    layout(rows, viewer, cutoff, reviewCutoff = cutoff) {
        if (this.viewer !== viewer) {
            this.viewer = viewer;
            this.primarySeen.clear();
            this.explored.clear();
            this.opened.clear();
            this.frontByAuthor.clear();
            this.shuffledSeen.clear();
            this.appended = [];
        }
        const windowed = cutoff !== undefined;
        const topped = new Set();
        const ordered = friendsFirstHomeActivity(rows, viewer).filter(row => {
            if (!windowed)
                return true;
            if (row.type === 'status')
                return row.time >= cutoff;
            const first = !topped.has(row.authorId);
            topped.add(row.authorId);
            return first || row.time >= (reviewCutoff ?? cutoff);
        });
        const authorized = new Map(ordered.map(row => [row.postId, row]));
        this.appended = this.appended.filter(id => {
            const row = authorized.get(id);
            return !!row && row.type === 'review' && !row.local && row.authorId !== viewer;
        });
        const appendedIds = new Set(this.appended);
        const heads = new Map();
        const primary = [];
        const stacks = new Map();
        const hidden = [];
        this.available.clear();
        this.decks.clear();
        for (const row of ordered) {
            const id = row.postId, author = homeStackKey(row);
            if (appendedIds.has(id))
                continue;
            const stackable = !row.local && row.authorId !== viewer && (windowed || row.type === 'review');
            if (!stackable || !heads.has(author)) {
                primary.push(row);
                if (row.type === 'review')
                    this.primarySeen.add(id);
                if (stackable)
                    heads.set(author, row);
                continue;
            }
            // A card that was a lead is not new again when a newer review arrives.
            const open = this.opened.get(author);
            const isOpen = open?.has(id);
            if (!windowed && !isOpen && (this.primarySeen.has(id) || this.explored.has(id)))
                continue;
            let stack = stacks.get(author);
            if (!stack)
                stacks.set(author, stack = { available: [], expanded: [] });
            if (isOpen)
                stack.expanded.push(row);
            else {
                stack.available.push(row);
                if (row.type === 'review' && !this.shuffledSeen.has(id) && !this.primarySeen.has(id) && !this.explored.has(id))
                    hidden.push(row);
            }
        }
        for (const [author, stack] of stacks) {
            const leader = heads.get(author);
            const rows = [leader, ...(stack.expanded.length ? stack.expanded : stack.available)].sort(newest);
            const ids = rows.map(row => row.postId);
            const selected = this.frontByAuthor.get(author);
            const found = selected && selected.leader === leader.postId ? ids.indexOf(selected.id) : -1;
            const index = Math.max(0, found);
            if (found < 0)
                this.frontByAuthor.delete(author);
            stack.front = rows[index];
            if (stack.expanded.length) {
                stack.expanded = rows.filter(row => row !== stack.front);
            }
            else if (stack.available.length) {
                stack.index = index;
                stack.deck = rows;
                stack.next = rows[(index + 1) % rows.length];
                stack.previous = rows[(index + rows.length - 1) % rows.length];
                this.decks.set(author, { leader: leader.postId, ids });
                this.available.set(author, ids.filter(id => id !== stack.front?.postId));
            }
        }
        for (const author of this.frontByAuthor.keys()) {
            if (!stacks.has(author))
                this.frontByAuthor.delete(author);
        }
        // Drop stale IDs and IDs that moved to a primary placement. Do not
        // reinstate them if the old layout returns after a privacy/data refresh.
        for (const [author] of this.opened) {
            const current = stacks.get(author)?.expanded.map(row => row.postId);
            if (current?.length)
                this.opened.set(author, new Set(current));
            else
                this.opened.delete(author);
        }
        hidden.sort(newest);
        this.hidden = hidden.map(row => row.postId);
        return { primary, stacks, appended: this.appended.map(id => authorized.get(id)), hidden };
    }
    rotate(author, expectedFront, step = 1) {
        const deck = this.decks.get(author);
        if (!deck || deck.ids.length < 2 || this.opened.has(author))
            return false;
        const current = this.frontByAuthor.get(author)?.id ?? deck.leader;
        if (expectedFront !== current)
            return false;
        const index = deck.ids.indexOf(current);
        if (index < 0)
            return false;
        return this.select(author, expectedFront, (index + step + deck.ids.length) % deck.ids.length);
    }
    select(author, expectedFront, index) {
        const deck = this.decks.get(author);
        if (!deck || this.opened.has(author) || (this.frontByAuthor.get(author)?.id ?? deck.leader) !== expectedFront)
            return false;
        const next = deck.ids[index];
        if (!next || next === expectedFront)
            return false;
        this.frontByAuthor.set(author, { leader: deck.leader, id: next });
        this.shuffledSeen.add(next);
        this.hidden = this.hidden.filter(id => id !== next);
        return true;
    }
    continuationIds(author, expectedFront) {
        const deck = this.decks.get(author);
        if (deck && deck.ids.length >= 2 && deck.ids.length <= 5 && deck.ids.at(-1) === expectedFront &&
            this.frontByAuthor.get(author)?.id === expectedFront)
            return deck.ids.slice();
    }
    open(author) {
        const ids = this.available.get(author);
        if (!ids?.length)
            return false;
        // Keep the displayed card stationary for the existing dealing animation.
        const deck = this.decks.get(author);
        if (!deck)
            return false;
        this.opened.set(author, new Set(deck.ids.filter(id => id !== deck.leader)));
        for (const id of deck.ids)
            this.explored.add(id);
        const opened = new Set(deck.ids);
        this.hidden = this.hidden.filter(id => !opened.has(id));
        this.available.delete(author);
        this.decks.delete(author);
        return true;
    }
    close(author) {
        this.frontByAuthor.delete(author);
        return this.opened.delete(author);
    }
    collapseAll() {
        this.opened.clear();
        // Do not present already swiped reviews as a new stack on route remount.
        for (const id of this.shuffledSeen)
            this.explored.add(id);
        this.frontByAuthor.clear();
    }
    reveal() {
        const ids = this.hidden;
        this.hidden = [];
        this.available.clear();
        for (const id of ids) {
            this.appended.push(id);
            this.explored.add(id);
        }
        return ids.length;
    }
}
