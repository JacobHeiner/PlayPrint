import { currentlyPlayingGames, isPlayingRegularlyStatus, isPlayingStatus, latestActivityByGame } from '../domain/currently-playing.js';
import { publishedPrimaryEventId, verifiedPrimaryGame } from '../domain/primary-game.js';
import { catalogCanonicalId } from './catalog.js';
import { isDeletionAwareStatusPost } from './activity-sync.js';
import { keepSharedCurrentStatus } from './current-status-policy.js';
import { errorCode } from './firebase-types.js';
export const friendsArePlayingBatch = 4;
/** Rank already known Home authors first, but retain every followed candidate in the queue. */
export function friendsArePlayingCandidates(friends, preferredAuthors = []) {
    const eligible = new Set(friends);
    return [...new Set([...preferredAuthors.filter(uid => eligible.has(uid)), ...[...eligible].sort()])];
}
/** One tile per verified game identity, with every authorized player retained under its cover. */
export function groupPlayingByGame(groups) {
    const result = new Map();
    for (const group of groups)
        for (const game of group.games) {
            const gameId = catalogCanonicalId(game.gameId, game.name);
            const tile = result.get(gameId);
            const player = { uid: group.uid, player: group.player, primary: game.primary, time: game.time,
                ...(game.regularly ? { regularly: true } : {}) };
            if (tile) {
                if (!tile.name || (game.name && game.time > tile.time))
                    tile.name = game.name;
                tile.primary ||= game.primary;
                if (tile.regularly && !game.regularly)
                    tile.time = game.time;
                else if (Boolean(tile.regularly) === Boolean(game.regularly))
                    tile.time = Math.max(tile.time, game.time);
                if (!game.regularly)
                    delete tile.regularly;
                if (!tile.players.some(item => item.uid === group.uid))
                    tile.players.push(player);
            }
            else
                result.set(gameId, { ...game, gameId, players: [player] });
        }
    return [...result.values()].sort((a, b) => Number(Boolean(a.regularly)) - Number(Boolean(b.regularly)) || Number(b.primary) - Number(a.primary) || b.time - a.time ||
        a.gameId.localeCompare(b.gameId)).map(tile => ({
        ...tile,
        players: tile.players.sort((a, b) => Number(Boolean(a.regularly)) - Number(Boolean(b.regularly)) || Number(b.primary) - Number(a.primary) || b.time - a.time || a.uid.localeCompare(b.uid)),
    }));
}
/** Shared games lead; one recent game per remaining friend comes before extras. */
export function rankFriendsPlaying(games) {
    const newest = (game) => Math.max(game.time, ...game.players.map(player => player.time));
    const recent = [...games].sort((a, b) => newest(b) - newest(a) || a.gameId.localeCompare(b.gameId));
    const shared = recent.filter(game => game.players.length > 1)
        .sort((a, b) => b.players.length - a.players.length);
    const represented = new Set(shared.flatMap(game => game.players.map(player => player.uid)));
    const distinct = [], extra = [];
    for (const game of recent) {
        if (game.players.length > 1)
            continue;
        const uid = game.players[0]?.uid;
        if (!uid || represented.has(uid))
            extra.push(game);
        else {
            represented.add(uid);
            distinct.push(game);
        }
    }
    return [...shared, ...distinct, ...extra];
}
function selectPlayingStatuses(uid, rows, primary, guards) {
    const source = rows.filter(row => row.type === 'status' && row.authorId === uid);
    const identity = (row) => catalogCanonicalId(row.gameId, row.name);
    const exact = latestActivityByGame(source, identity);
    // At a same-time tie there is no trustworthy newer record. Suppress a game
    // if any tied row would not itself be valid evidence of active play.
    const eligible = (row) => isDeletionAwareStatusPost(row) &&
        (isPlayingStatus(row) || isPlayingRegularlyStatus(row)) &&
        keepSharedCurrentStatus(row, undefined, guards) &&
        !guards?.has(publishedPrimaryEventId(uid, row.postId));
    const conflictingTimes = new Map();
    for (const row of source) {
        if (!Number.isFinite(row.time) || eligible(row))
            continue;
        const set = conflictingTimes.get(identity(row)) ?? new Set();
        set.add(row.time);
        conflictingTimes.set(identity(row), set);
    }
    const playing = exact.filter(row => eligible(row) && !conflictingTimes.get(identity(row))?.has(row.time));
    const main = verifiedPrimaryGame(exact, primary, post => publishedPrimaryEventId(uid, post.postId));
    const hasUnverifiedPlaying = currentlyPlayingGames(exact, row => !isDeletionAwareStatusPost(row)).length > 0;
    return { playing, hasUnverifiedPlaying, main: main && isDeletionAwareStatusPost(main) && playing.includes(main) && isPlayingStatus(main) ? main : undefined };
}
/** Keep filling an empty or short rail; request another packet before the horizontal end. */
export function shouldScanFriendsPlaying(more, rail) {
    return more && (!rail || (rail.viewport > 0 && rail.width - rail.offset - rail.viewport <= 40));
}
function boundedRead(milliseconds, run) {
    const controller = new AbortController();
    let timer;
    const expired = new Promise((_, reject) => {
        timer = setTimeout(() => {
            const error = new Error('Friends activity read exceeded its time budget');
            controller.abort(error);
            reject(error);
        }, milliseconds);
    });
    return Promise.race([Promise.resolve().then(() => run(controller.signal)), expired])
        .finally(() => clearTimeout(timer));
}
/** Data stays within the mounted Friends shelf. Every next batch is
 * bounded, while round-robin cursors permit older pages without a total cap. */
export class FriendsArePlayingPages {
    sources;
    statusTimeoutMs;
    profileTimeoutMs;
    pending;
    groups = new Map();
    failed = new Set();
    unverified = new Map();
    loading;
    constructor(candidates, sources, statusTimeoutMs = 8000, profileTimeoutMs = 1200) {
        this.sources = sources;
        this.statusTimeoutMs = statusTimeoutMs;
        this.profileTimeoutMs = profileTimeoutMs;
        this.pending = [...new Set(candidates)].map(uid => ({ uid }));
    }
    get more() { return !!this.pending.length; }
    get hasFailures() { return this.failed.size > 0; }
    get hasUnverifiedPlaying() {
        return [...this.unverified].some(([uid, audience]) => this.sources.canView(uid, audience));
    }
    /** Retry from the first page; carrying pre-error rows forward could revive stale activity. */
    retryFailed() {
        const retry = [...this.failed].filter(uid => this.sources.canView(uid, 'public'));
        this.failed.clear();
        this.pending.unshift(...retry.map(uid => ({ uid })));
    }
    visibleGroups() {
        return [...this.groups.values()].filter(group => this.sources.canView(group.uid, group.audience))
            .sort((a, b) => Math.max(...b.games.map(game => game.time)) - Math.max(...a.games.map(game => game.time)));
    }
    visible() {
        return groupPlayingByGame(this.visibleGroups());
    }
    next() {
        if (this.loading)
            return this.loading;
        const queue = this.pending.splice(0, friendsArePlayingBatch);
        const work = Promise.all(queue.map(async (cursor) => {
            const { uid } = cursor;
            const entitled = (audience) => this.sources.canView(uid, audience);
            this.unverified.delete(uid);
            if (!entitled('public'))
                return;
            try {
                const page = await boundedRead(this.statusTimeoutMs, signal => this.sources.readPage(uid, entitled, cursor.page, signal));
                if (!page || !entitled(page.audience)) {
                    this.groups.delete(uid);
                    return;
                }
                const { playing, main, hasUnverifiedPlaying } = selectPlayingStatuses(uid, page.rows, page.primaryGame, page.supersededPlayingIds);
                if (hasUnverifiedPlaying)
                    this.unverified.set(uid, page.audience);
                if (!playing.length) {
                    this.groups.delete(uid);
                    return page.more ? { uid, page } : undefined;
                }
                const cached = await boundedRead(this.profileTimeoutMs, () => this.sources.readProfile(uid)).catch(() => null);
                if (!entitled(page.audience) || cached?.visibility?.activity === 'private' ||
                    (cached?.visibility?.activity === 'friends' && !entitled('friends'))) {
                    this.groups.delete(uid);
                    return;
                }
                const latest = playing[0];
                const player = {
                    displayName: cached?.displayName || latest.displayName || 'Player',
                    icon: cached?.icon ?? latest.icon,
                    color: cached?.color || latest.color,
                    iconColor: cached?.iconColor || latest.iconColor,
                    ringColor: cached?.ringColor || latest.ringColor,
                    avatarUrl: cached?.avatarUrl,
                };
                this.groups.set(uid, {
                    uid, audience: page.audience, player,
                    games: playing.map(row => ({ gameId: row.gameId, name: row.gameName || row.name, time: row.time, primary: row === main,
                        ...(isPlayingRegularlyStatus(row) ? { regularly: true } : {}) })),
                });
                return page.more ? { uid, page } : undefined;
            }
            catch (error) {
                // Never substitute stale or public activity after a failed/revoked read.
                this.groups.delete(uid);
                if (entitled('public') && errorCode(error) !== 'permission-denied')
                    this.failed.add(uid);
                return;
            }
        })).then(next => {
            for (const cursor of next)
                if (cursor)
                    this.pending.push(cursor);
        }).finally(() => { this.loading = undefined; });
        this.loading = work;
        return work;
    }
}
