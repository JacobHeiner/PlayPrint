export const IGDB_CATALOG_KEY = 'playprint.igdbCatalog';
export function igdbId(id) {
    const match = /^igdb:([1-9]\d*)$/.exec(id);
    const value = Number(match?.[1]);
    return Number.isSafeInteger(value) ? value : undefined;
}
export function validTitle(name, id) {
    return typeof name === 'string' && Boolean(name.trim()) && name.trim() !== id &&
        !/^(?:igdb:\s*\d+|\d+)$/i.test(name.trim());
}
export function coverUrl(value) {
    return typeof value === 'string' && /^https:\/\/images\.igdb\.com\//.test(value) ? value : '';
}
function populated(value) {
    if (Array.isArray(value))
        return value.some(populated);
    if (typeof value === 'string')
        return Boolean(value.trim());
    return value != null;
}
export function mergeGameMetadata(current, incoming) {
    if (current.id !== incoming.id)
        return current;
    const meta = { ...incoming.meta, ...current.meta };
    for (const [key, value] of Object.entries(incoming.meta || {})) {
        if (!populated(current.meta?.[key]) && populated(value))
            meta[key] = value;
    }
    if (incoming.meta?.metadataSchemaVersion || current.meta?.metadataSchemaVersion) {
        meta.metadataSchemaVersion = Math.max(incoming.meta?.metadataSchemaVersion || 0, current.meta?.metadataSchemaVersion || 0);
    }
    const currentImage = coverUrl(current.meta?.image) || coverUrl(current.cover);
    const incomingImage = coverUrl(incoming.meta?.image) || coverUrl(incoming.cover);
    const currentArtworkUpdatedAt = Number(current.meta?.artworkUpdatedAt) || 0;
    const incomingArtworkUpdatedAt = Number(incoming.meta?.artworkUpdatedAt) || 0;
    const image = incomingImage && incomingArtworkUpdatedAt > currentArtworkUpdatedAt
        ? incomingImage : currentImage || incomingImage;
    const artworkUpdatedAt = Math.max(currentArtworkUpdatedAt, incomingArtworkUpdatedAt);
    if (artworkUpdatedAt)
        meta.artworkUpdatedAt = artworkUpdatedAt;
    if (image)
        meta.image = image;
    return {
        ...incoming,
        ...current,
        name: validTitle(current.name, current.id) ? current.name : validTitle(incoming.name, current.id) ? incoming.name : current.name || current.id,
        cover: image || current.cover || incoming.cover,
        meta,
    };
}
/** Match a source-bound historical edition, never an unqualified title. */
export function sameDatedPlatformRelease(a, b) {
    const date = a?.released;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date !== b?.released)
        return false;
    const key = (name) => {
        const platform = name.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '');
        return ['windows', 'pc', 'pc microsoft windows', 'microsoft windows'].includes(platform)
            ? 'windows' : platform;
    };
    const stable = (values) => (Array.isArray(values) ? values : []).filter(value => typeof value === 'string').map(key).filter(Boolean);
    const candidates = new Set(stable(a.platforms));
    return stable(b.platforms).some(value => candidates.has(value));
}
export function needsGameMetadata(game) {
    const m = game.meta;
    return !validTitle(game.name, game.id) || !(coverUrl(m?.image) || coverUrl(game.cover)) ||
        [m?.released, m?.developers, m?.genres, m?.platforms, m?.summary, m?.label].some(x => !populated(x));
}
export function needsAchievementMetadata(game) {
    return igdbId(game.id) !== undefined && (game.meta?.metadataSchemaVersion || 0) < 2;
}
export function mergeCatalogPreferences(current, incoming) {
    const games = new Map();
    for (const value of [current, incoming]) {
        let rows;
        try {
            rows = JSON.parse(value ?? '[]');
        }
        catch {
            continue;
        }
        if (!Array.isArray(rows))
            continue;
        for (const game of rows) {
            if (!game || typeof game.id !== 'string' || igdbId(game.id) === undefined)
                continue;
            const old = games.get(game.id);
            games.set(game.id, old ? mergeGameMetadata(old, game) : game);
        }
    }
    return JSON.stringify([...games.values()]);
}
const releaseDate = new Intl.DateTimeFormat('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});
const releaseMonth = new Intl.DateTimeFormat('en-US', {
    month: 'long', year: 'numeric', timeZone: 'UTC',
});
export function formatGameRelease(value) {
    const text = value?.trim() || '';
    const match = /^(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.exec(text);
    if (!match)
        return text;
    const iso = match[3] ? text : text + '-01';
    const date = new Date(iso + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== iso)
        return text;
    return (match[3] ? releaseDate : releaseMonth).format(date);
}
