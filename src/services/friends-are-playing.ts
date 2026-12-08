import { currentlyPlayingGames } from '../domain/currently-playing.js';
import type { ActivityPost, PublicPlayerProfile } from '../domain/models.js';
import { publishedPrimaryEventId, verifiedPrimaryGame, type PrimaryGame } from '../domain/primary-game.js';
import { isDeletionAwareStatusPost } from './activity-sync.js';
import type { ProfileStatusPage } from './currently-playing-cursor.js';

export const friendsArePlayingBatch = 4;
type Audience = ProfileStatusPage['audience'];
type FriendCursor = { uid: string; page?: ProfileStatusPage };
export type FriendPlayingGame = { gameId: string; name?: string; time: number; primary: boolean };
export type FriendPlayingGroup = {
  uid: string;
  audience: Audience;
  player: PublicPlayerProfile;
  games: FriendPlayingGame[];
};

export type FriendsArePlayingSources = {
  canView(uid: string, audience: Audience): boolean;
  readPage(uid: string, canView: (audience: Audience) => boolean, previous?: ProfileStatusPage): Promise<ProfileStatusPage | null>;
  readProfile(uid: string): Promise<PublicPlayerProfile | null>;
};

/** Rank already known Home authors first, but retain every followed candidate in the queue. */
export function friendsArePlayingCandidates(friends: readonly string[], preferredAuthors: readonly string[] = []) {
  const eligible = new Set(friends);
  return [...new Set([...preferredAuthors.filter(uid => eligible.has(uid)), ...[...eligible].sort()])];
}

export type FriendsPlayingByGame = {
  gameId: string;
  name?: string;
  time: number;
  primary: boolean;
  players: { uid: string; player: PublicPlayerProfile; primary: boolean; time: number }[];
};

/** One tile per exact ID, with every authorized player retained under its cover. */
export function groupPlayingByGame(groups: readonly FriendPlayingGroup[]) {
  const result = new Map<string, FriendsPlayingByGame>();
  for (const group of groups) for (const game of group.games) {
    const tile = result.get(game.gameId);
    const player = { uid: group.uid, player: group.player, primary: game.primary, time: game.time };
    if (tile) {
      if (!tile.name || (game.name && game.time > tile.time)) tile.name = game.name;
      tile.primary ||= game.primary;
      tile.time = Math.max(tile.time, game.time);
      if (!tile.players.some(item => item.uid === group.uid)) tile.players.push(player);
    } else result.set(game.gameId, { ...game, players: [player] });
  }
  return [...result.values()].sort((a, b) => Number(b.primary) - Number(a.primary) || b.time - a.time ||
    a.gameId.localeCompare(b.gameId)).map(tile => ({
    ...tile,
    players: tile.players.sort((a, b) => Number(b.primary) - Number(a.primary) || b.time - a.time || a.uid.localeCompare(b.uid)),
  }));
}

function selectPlayingStatuses(uid: string, rows: readonly ActivityPost[], primary?: PrimaryGame) {
  const exact = rows.filter(row => row.type === 'status' && row.authorId === uid);
  // At a same-time tie there is no trustworthy newer record. Suppress a game
  // if any tied row would not itself be valid evidence of active play.
  const conflictingTimes = new Map<string, Set<number>>();
  for (const row of exact) {
    if (!Number.isFinite(row.time) || (isDeletionAwareStatusPost(row) && currentlyPlayingGames([row]).length)) continue;
    const set = conflictingTimes.get(row.gameId) ?? new Set<number>();
    set.add(row.time);
    conflictingTimes.set(row.gameId, set);
  }
  const playing = currentlyPlayingGames(exact,
    row => isDeletionAwareStatusPost(row) && !conflictingTimes.get(row.gameId)?.has(row.time));
  const main = verifiedPrimaryGame(exact, primary, post => publishedPrimaryEventId(uid, post.postId));
  return { playing, main: main && isDeletionAwareStatusPost(main) && playing.includes(main) ? main : undefined };
}

/** Keep filling an empty or short rail; request another packet before the horizontal end. */
export function shouldScanFriendsPlaying(more: boolean, rail?: { viewport: number; width: number; offset: number } | null) {
  return more && (!rail || (rail.viewport > 0 && rail.width - rail.offset - rail.viewport <= 40));
}

/** Data stays within the mounted Friends shelf. Every next batch is
 * bounded, while round-robin cursors permit older pages without a total cap. */
export class FriendsArePlayingPages {
  private pending: FriendCursor[];
  private groups = new Map<string, FriendPlayingGroup>();
  private loading: Promise<void> | undefined;

  constructor(candidates: readonly string[], private sources: FriendsArePlayingSources) {
    this.pending = [...new Set(candidates)].map(uid => ({ uid }));
  }

  get more() { return !!this.pending.length; }

  visible() {
    return groupPlayingByGame([...this.groups.values()]
      .filter(group => this.sources.canView(group.uid, group.audience)));
  }

  next(): Promise<void> {
    if (this.loading) return this.loading;
    const queue = this.pending.splice(0, friendsArePlayingBatch);
    const work = Promise.all(queue.map(async cursor => {
      const { uid } = cursor;
      const entitled = (audience: Audience) => this.sources.canView(uid, audience);
      if (!entitled('public')) return;
      try {
        const page = await this.sources.readPage(uid, entitled, cursor.page);
        if (!page || !entitled(page.audience)) {
          this.groups.delete(uid);
          return;
        }
        const { playing, main } = selectPlayingStatuses(uid, page.rows, page.primaryGame);
        if (!playing.length) {
          this.groups.delete(uid);
          return page.more ? { uid, page } : undefined;
        }
        const cached = await this.sources.readProfile(uid).catch(() => null);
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
          games: playing.map(row => ({ gameId: row.gameId, name: row.gameName || row.name, time: row.time, primary: row === main })),
        });
        return page.more ? { uid, page } : undefined;
      } catch {
        // Never substitute stale or public activity after a failed/revoked read.
        this.groups.delete(uid);
        return;
      }
    })).then(next => {
      for (const cursor of next) if (cursor) this.pending.push(cursor);
    }).finally(() => { this.loading = undefined; });
    this.loading = work;
    return work;
  }
}
