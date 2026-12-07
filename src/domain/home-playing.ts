import { newest } from './feed-order.js';
import type { ActivityPost } from './models.js';

const playing = new Set(['Playing', 'Currently Playing', 'Currently playing', 'Started playing',
  'Resumed playing', 'Started playing again', 'Started replaying']);

export function friendsPlayingNow(rows: ActivityPost[]) {
  const seen = new Map<string, Set<string>>();
  const games = new Map<string, { id: string; name: string; playerCount: number }>();
  for (const row of [...rows].sort(newest)) {
    if (row.type !== 'status' || row.local || !row.authorId || !row.gameId) continue;
    const playerGames = seen.get(row.authorId) ?? new Set<string>();
    if (playerGames.has(row.gameId)) continue;
    seen.set(row.authorId, playerGames);
    playerGames.add(row.gameId);
    if (!playing.has(row.status || row.action || '')) continue;
    const game = games.get(row.gameId) ?? { id: row.gameId, name: row.name || row.gameName || 'Game', playerCount: 0 };
    game.playerCount++;
    games.set(row.gameId, game);
  }
  return [...games.values()].slice(0, 12);
}
