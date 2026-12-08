export const recommendationTTL = 72 * 60 * 60 * 1000;
const minimumRerankInterval = 4_000;
const prefix = 'playprint.exploreRecommendations.v2:';
const memoryLimit = 4;
export function recommendationSignature(favorites, reviews, excluded) {
    const data = JSON.stringify([[...favorites].sort(), reviews.map(row => JSON.stringify([row.id, row.score])).sort(), [...excluded].sort()]);
    let hash = 2166136261;
    for (let i = 0; i < data.length; i++)
        hash = Math.imul(hash ^ data.charCodeAt(i), 16777619);
    return data.length + ':' + (hash >>> 0).toString(16);
}
export function createRecommendationCache(storage, clock = Date.now) {
    const memory = new Map();
    function saveMemory(key, entry) {
        memory.delete(key);
        memory.set(key, entry);
        if (memory.size > memoryLimit)
            memory.delete(memory.keys().next().value);
    }
    return {
        get(uid, signature, excluded, resolve, calculate) {
            const key = uid ? prefix + encodeURIComponent(uid) : 'guest';
            const now = clock();
            let entry = memory.get(key);
            if (!entry && uid) {
                try {
                    const raw = storage()?.getItem(key);
                    if (raw && raw.length <= 7000) {
                        const value = JSON.parse(raw);
                        if (value && typeof value.signature === 'string' && Number.isFinite(value.made) &&
                            typeof value.personalized === 'boolean' && Array.isArray(value.rows) && value.rows.length <= 12 &&
                            value.rows.every(row => row && typeof row.id === 'string' && row.id.length <= 300))
                            entry = value;
                    }
                }
                catch { /* use the normal path if local storage is unavailable */ }
            }
            if (entry && now >= entry.made && now - entry.made < recommendationTTL) {
                const seen = new Set();
                const rows = entry.rows.flatMap(({ id, reason }) => {
                    if (excluded.has(id) || seen.has(id))
                        return [];
                    const game = resolve(id);
                    if (!game || game.id !== id)
                        return [];
                    seen.add(id);
                    return [{ game, ...(typeof reason === 'string' ? { reason: reason.slice(0, 180) } : {}) }];
                });
                if ((entry.signature === signature && rows.length === entry.rows.length) ||
                    (now - entry.made < minimumRerankInterval && rows.length > 0)) {
                    saveMemory(key, entry);
                    return { items: rows, personalized: entry.personalized };
                }
            }
            const result = calculate();
            const next = {
                made: now, signature, personalized: result.personalized, rows: result.items.slice(0, 12)
                    .map(({ game, reason }) => ({ id: game.id.slice(0, 300), reason: reason?.slice(0, 180) })),
            };
            // Do not lock in an empty response while the catalog is still preparing.
            if (next.rows.length) {
                saveMemory(key, next);
                if (uid)
                    try {
                        storage()?.setItem(key, JSON.stringify(next));
                    }
                    catch { /* memory only */ }
            }
            return result;
        },
    };
}
