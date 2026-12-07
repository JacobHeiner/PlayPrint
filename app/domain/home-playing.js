import { newest } from './feed-order.js';
const playing = new Set(['Playing', 'Currently Playing', 'Currently playing', 'Started playing',
    'Resumed playing', 'Started playing again', 'Started replaying']);
export function friendsPlayingNow(rows) {
    const seen = new Map();
    const games = new Map();
    for (const row of [...rows].sort(newest)) {
        if (row.type !== 'status' || row.local || !row.authorId || !row.gameId)
            continue;
        const playerGames = seen.get(row.authorId) ?? new Set();
        if (playerGames.has(row.gameId))
            continue;
        seen.set(row.authorId, playerGames);
        playerGames.add(row.gameId);
        if (!playing.has(row.status || row.action || ''))
            continue;
        const game = games.get(row.gameId) ?? { id: row.gameId, name: row.name || row.gameName || 'Game', playerCount: 0 };
        game.playerCount++;
        games.set(row.gameId, game);
    }
    return [...games.values()].slice(0, 12);
}
