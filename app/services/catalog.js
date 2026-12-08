import { distinctEdition, eligibleRelease } from '../domain/search.js';
import { IGDB_CATALOG_KEY, coverUrl, igdbId, mergeCatalogPreferences, mergeGameMetadata, needsAchievementMetadata, needsGameMetadata, validTitle } from '../domain/game-metadata.js';
const worker = 'https://playprint-api.jaheiner18.workers.dev';
import { readPref, writePref } from './preferences.js';
export let catalog;
export let demoGames;
export let pp653Meta;
let pp660Cache;
const metadataListeners = new Set();
export function onGameMetadata(listener) {
    metadataListeners.add(listener);
}
export function pp660Restore() {
    if (!catalog)
        return;
    const stored = readPref(IGDB_CATALOG_KEY, []);
    if (!Array.isArray(stored))
        return;
    for (const game of stored) {
        if (typeof game?.id !== 'string' || igdbId(game.id) === undefined)
            continue;
        const name = typeof game.name === 'string' && game.name ? game.name : game.id;
        pp660Register({ ...game, name, exactOnly: game.exactOnly || !eligibleRelease(game.meta?.label || '', name) });
    }
}
export function pp660Register(x, replaceArtwork = false) {
    const old = catalog.find((y) => y.id === x.id);
    const previousName = old?.name;
    const previousMeta = old?.meta;
    const previousImage = old ? coverUrl(old.meta?.image) || coverUrl(old.cover) : '';
    const incomingImage = coverUrl(x.meta?.image) || coverUrl(x.cover);
    const previousArtworkUpdatedAt = Number(old?.meta?.artworkUpdatedAt) || 0;
    const incoming = incomingImage && incomingImage !== previousImage
        ? { ...x, meta: { ...x.meta, artworkUpdatedAt: Math.max(Date.now(), previousArtworkUpdatedAt + 1) } }
        : x;
    const previous = old && replaceArtwork ? { ...old, cover: '', meta: { ...old.meta, image: '' } } : old;
    const next = previous && igdbId(x.id) !== undefined ? mergeGameMetadata(previous, incoming) : incoming;
    if (old && JSON.stringify(old) === JSON.stringify(next))
        return old;
    if (old)
        Object.assign(old, next);
    else
        catalog.push(next);
    if (previousName && previousName !== next.name && !catalog.some(g => canonical(g.name) === canonical(previousName))) {
        const index = demoGames.indexOf(previousName);
        if (index >= 0)
            demoGames.splice(index, 1);
    }
    if (!next.exactOnly && !demoGames.includes(next.name))
        demoGames.push(next.name);
    pp653Meta.set(next.id, next.meta);
    for (const name of new Set([previousName, next.name].filter((value) => Boolean(value))))
        syncCanonicalMetadata(name, previousMeta);
    const game = old || next;
    for (const listener of metadataListeners)
        listener(game);
    return game;
}
export function pp660Save() {
    writePref(IGDB_CATALOG_KEY, JSON.parse(mergeCatalogPreferences(JSON.stringify(catalog.filter(x => igdbId(x.id) !== undefined)), JSON.stringify(readPref(IGDB_CATALOG_KEY, [])))));
}
export const canonical = (n) => n
    .trim()
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/^the legend of zelda: /, '');
function syncCanonicalMetadata(name, previousMeta) {
    const key = canonical(name);
    const matches = catalog.filter(game => !game.exactOnly && canonical(game.name) === key);
    if (matches.length !== 1) {
        pp653Meta.delete(key);
        return;
    }
    if (matches[0].meta)
        pp653Meta.set(key, matches[0].meta);
    else if (pp653Meta.get(key) === previousMeta)
        pp653Meta.delete(key);
}
export function gameFor(n) {
    const byId = catalog.find((x) => x.id === n);
    if (byId || /^igdb:/i.test(n))
        return byId;
    const matches = catalog.filter((x) => !x.exactOnly && canonical(x.name) === canonical(n));
    const authoritative = matches.filter(game => game.id.startsWith('igdb:'));
    if (authoritative.length > 1)
        return undefined;
    if (authoritative.length === 1)
        return authoritative[0];
    return matches.length === 1 ? matches[0] : undefined;
}
/** Resolve an edited review title without replacing a still-matching selected game ID. */
export function resolveReviewGame(name, preferredId) {
    const preferred = preferredId ? gameFor(preferredId) : undefined;
    if (preferred && canonical(preferred.name) === canonical(name))
        return preferred;
    return gameFor(name);
}
/** Metadata keyed by a stable game ID wins; title-keyed fallback is safe only when unique. */
export function gameMetadataFor(id, name) {
    const direct = pp653Meta.get(id);
    if (direct)
        return direct;
    const game = gameFor(id);
    if (game?.meta)
        return game.meta;
    // Only legacy identifiers may fall back to title metadata. A known IGDB ID
    // otherwise risks showing a sibling edition’s cover and skipping exact recovery.
    if (igdbId(id) !== undefined)
        return undefined;
    const title = name || game?.name || id;
    const matches = catalog.filter(candidate => !candidate.exactOnly && canonical(candidate.name) === canonical(title));
    const authoritative = matches.filter(candidate => candidate.id.startsWith('igdb:'));
    if (authoritative.length > 1)
        return undefined;
    if (authoritative.length === 1 && authoritative[0].meta)
        return authoritative[0].meta;
    if (matches.length === 1 && matches[0].meta)
        return matches[0].meta;
    return pp653Meta.get(canonical(title));
}
export function gameKey(x) {
    const game = x.gameId ? undefined : gameFor(x.name);
    return x.gameId || (game?.exactOnly ? undefined : game?.id) ||
        'custom:' + canonical(x.name);
}
export function loadGameCatalog() {
    catalog = [
        { id: 'game-01', name: 'The Legend of Zelda: Ocarina of Time' },
        { id: 'game-02', name: 'The Legend of Zelda: Twilight Princess' },
        { id: 'game-03', name: 'The Legend of Zelda: Majora’s Mask' },
        { id: 'game-04', name: 'The Legend of Zelda: Breath of the Wild' },
        { id: 'game-05', name: 'The Legend of Zelda: Tears of the Kingdom' },
        { id: 'game-06', name: 'Red Dead Redemption 2' },
        { id: 'game-07', name: 'Halo 2' },
        { id: 'game-08', name: 'Halo 3' },
        { id: 'game-09', name: 'Halo 5' },
        { id: 'game-10', name: 'Halo Infinite' },
        { id: 'game-11', name: 'Tinykin' },
        { id: 'game-12', name: 'Valorant' },
        { id: 'game-13', name: 'Jackbox Games' },
        { id: 'game-14', name: 'Boomerang Fu' },
        { id: 'game-15', name: 'Lethal Company' },
        { id: 'game-16', name: 'Helldivers 2' },
        { id: 'game-17', name: 'A Hat in Time' },
        { id: 'game-18', name: 'Fortnite' },
        { id: 'game-19', name: 'Super Mario 64' },
        { id: 'game-20', name: 'Super Mario Odyssey' },
    ];
    for (const item of readPref('playprint.customGames', [])) {
        if (item?.id && item?.name && !catalog.some((g) => g.id === item.id))
            catalog.push(item);
    }
    demoGames = catalog.map((x) => x.name);
    pp653Meta = new Map();
    pp660Cache = new Map();
}
const pendingMatches = new Map();
export function fetchGameMatches(q, key, signal, forceRefresh = false) {
    signal?.throwIfAborted();
    if (forceRefresh)
        pp660Cache.delete(key);
    const cached = pp660Cache.get(key);
    if (cached && cached.expires > Date.now())
        return Promise.resolve(cached.rows);
    if (cached)
        pp660Cache.delete(key);
    let request = pendingMatches.get(key);
    if (!request) {
        request = fetch(worker + '/search?q=' + encodeURIComponent(q), { signal: AbortSignal.timeout(8000) })
            .then(async (response) => {
            if (!response.ok)
                throw Error('search');
            const rows = await response.json();
            if (!Array.isArray(rows))
                throw Error('response');
            pp660Cache.set(key, { rows, expires: Date.now() + (rows.length ? 15 * 60 * 1000 : 60 * 1000) });
            if (pp660Cache.size > 100)
                pp660Cache.delete(pp660Cache.keys().next().value);
            return rows;
        }).finally(() => pendingMatches.delete(key));
        pendingMatches.set(key, request);
    }
    return request.then(rows => {
        signal?.throwIfAborted();
        return rows;
    });
}
export function mapGameMatches(rows) {
    const games = rows
        .filter(x => Number.isSafeInteger(x?.id) && x.id > 0 && typeof x.name === 'string' &&
        !excludedRelease(x) && eligibleRelease(releaseLabel(x), x.name))
        .map(mapGame);
    const names = new Set();
    const unique = games.filter((x) => {
        const k = x.id;
        if (names.has(k))
            return false;
        names.add(k);
        return true;
    });
    return unique;
}
function releaseLabel(row) {
    return row.game_type?.type || row.releaseLabel ||
        (row.category === 0 ? 'Main Game' : row.category === 8 ? 'Remake' : row.category === 9 ? 'Remaster' : '');
}
function excludedRelease(row) {
    if (distinctEdition(releaseLabel(row), row.name) && eligibleRelease(releaseLabel(row), row.name))
        return false;
    return Boolean(row.version_parent || row.parent_game ||
        (typeof row.category === 'number' && ![0, 8, 9].includes(row.category)));
}
function mapGame(row) {
    const id = 'igdb:' + row.id;
    const cover = /^[a-zA-Z0-9]+$/.test(row.cover?.image_id || '')
        ? 'https://images.igdb.com/igdb/image/upload/t_cover_big/' + row.cover?.image_id + '.jpg'
        : '';
    const date = new Date(Number(row.first_release_date) * 1000);
    const names = (items) => Array.isArray(items) ? items.map(item => item?.name).filter((name) => typeof name === 'string' && Boolean(name.trim())) : [];
    const alternativeNames = [
        ...(Array.isArray(row.alternative_names) ? row.alternative_names : []),
        ...(Array.isArray(row.alternativeNames) ? row.alternativeNames : []),
        ...(Array.isArray(row.aliases) ? row.aliases : []),
    ].map(item => typeof item === 'string' ? item : item?.name)
        .filter((name) => typeof name === 'string' && Boolean(name.trim()))
        .map(name => name.trim());
    const developers = Array.isArray(row.involved_companies)
        ? row.involved_companies.filter(item => item?.developer === true).map(item => item.company || {})
        : [];
    const franchises = [
        ...(Array.isArray(row.franchises) ? row.franchises : []),
        ...(row.franchise ? [row.franchise] : []),
    ].filter(item => typeof item?.name === 'string' && item.name.trim());
    const genreDetails = Array.isArray(row.genres) ? row.genres.flatMap(item => typeof item?.name === 'string' && item.name.trim()
        ? [Number.isSafeInteger(item.id) ? { id: item.id, name: item.name.trim() } : { name: item.name.trim() }]
        : []) : [];
    const developerDetails = developers.flatMap(item => typeof item?.name === 'string' && item.name.trim()
        ? [Number.isSafeInteger(item.id) ? { id: item.id, name: item.name.trim() } : { name: item.name.trim() }]
        : []);
    const franchiseDetails = franchises.flatMap(item => typeof item?.name === 'string' && item.name.trim()
        ? [Number.isSafeInteger(item.id) ? { id: item.id, name: item.name.trim() } : { name: item.name.trim() }]
        : []);
    const releaseDate = typeof row.first_release_date === 'number' && Number.isFinite(date.getTime())
        ? date.toISOString().slice(0, 10) : '';
    return {
        id,
        name: validTitle(row.name, id) ? row.name : id,
        cover,
        meta: {
            image: cover,
            released: releaseDate,
            ...(releaseDate ? { releaseDatePrecision: 'date' } : {}),
            metadataSchemaVersion: 2,
            ...(genreDetails.some(item => item.name.trim().toLocaleLowerCase('en-US') === 'indie')
                ? { indieClassification: 'indie' } : {}),
            developers: names(developers),
            developerDetails,
            genres: names(row.genres),
            genreDetails,
            themes: names(row.themes),
            gameModes: names(row.game_modes),
            perspectives: names(row.player_perspectives),
            franchises: names([
                ...(Array.isArray(row.franchises) ? row.franchises : []),
                ...(Array.isArray(row.collections) ? row.collections : []),
                ...[row.franchise, row.collection].filter(item => item != null),
            ]),
            franchiseDetails,
            platforms: names(row.platforms),
            ...(Array.isArray(row.platforms) && row.platforms.some(platform => Number.isSafeInteger(platform?.id))
                ? { platformDetails: row.platforms.flatMap(platform => {
                        if (typeof platform?.name !== 'string' || !platform.name.trim())
                            return [];
                        return [Number.isSafeInteger(platform.id) ? { id: platform.id, name: platform.name } : { name: platform.name }];
                    }) } : {}),
            ...(typeof row.total_rating_count === 'number' && Number.isSafeInteger(row.total_rating_count) &&
                row.total_rating_count >= 0 ? { igdbRatingCount: row.total_rating_count } : {}),
            summary: typeof row.summary === 'string' ? row.summary : '',
            ...(alternativeNames.length ? { alternativeNames: [...new Set(alternativeNames)] } : {}),
            label: typeof releaseLabel(row) === 'string' ? releaseLabel(row) : '',
            ...(excludedRelease(row) ? { excludedFromSearch: true } : {}),
        },
    };
}
const recoveryJobs = new Map();
const queue = [];
let queueTimer;
let recoveryActive = 0;
let recoveryResumeAt = 0;
const retryAfter = new Map();
const cooldownKey = 'playprint.igdbRecovery.v1';
const day = 24 * 60 * 60 * 1000;
const legacyIgdbIds = new Map([['game-14', 111529], ['game-15', 212089]]);
function saveRecoveryCooldown(id, delay) {
    const until = Date.now() + delay;
    retryAfter.set(id, until);
    const active = Object.entries(readPref(cooldownKey, {}))
        .filter(([, expiry]) => expiry > Date.now());
    writePref(cooldownKey, { ...Object.fromEntries(active), [id]: until });
    return until;
}
function drainRecoveryQueue() {
    if (!queue.length || queueTimer !== undefined || recoveryActive >= 2)
        return;
    queueTimer = setTimeout(() => {
        queueTimer = undefined;
        if (Date.now() < recoveryResumeAt) {
            drainRecoveryQueue();
            return;
        }
        recoveryActive++;
        queue.shift()();
        drainRecoveryQueue();
    }, Math.max(300, recoveryResumeAt - Date.now()));
}
export function queueRecovery(load) {
    return new Promise((resolve, reject) => {
        queue.push(() => {
            load().then(resolve, reject).finally(() => {
                recoveryActive--;
                drainRecoveryQueue();
            });
        });
        drainRecoveryQueue();
    });
}
async function lookupExact(numericId) {
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const response = await queueRecovery(async () => {
                const result = await fetch(worker + '/game?id=' + numericId, { signal: AbortSignal.timeout(8000) });
                if (result.status === 429) {
                    const header = result.headers.get('Retry-After');
                    const seconds = Number(header);
                    const delay = header && Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header || '') - Date.now();
                    recoveryResumeAt = Math.max(recoveryResumeAt, Date.now() + Math.max(5000, delay || 0));
                }
                return result;
            });
            if (response.status === 404 || (response.status >= 400 && response.status < 500 &&
                response.status !== 408 && response.status !== 429))
                return;
            if (!response.ok)
                throw Error('Game lookup failed');
            const row = await response.json();
            return row?.id === numericId ? mapGame(row) : undefined;
        }
        catch {
            if (attempt === 1)
                throw Error('Game lookup temporarily unavailable');
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }
}
export function recoverGameMetadata(id, fallback = id, needPopularity = false, refreshAchievementMetadata = false, refreshFailedArtwork = false) {
    const numericId = igdbId(id);
    const game = gameFor(id);
    if (numericId === undefined)
        return recoverLegacyGameMetadata(id, fallback, refreshFailedArtwork);
    if (game && !needsGameMetadata(game) &&
        (!refreshAchievementMetadata || !needsAchievementMetadata(game)) &&
        (!needPopularity || game.meta?.igdbRatingCount !== undefined) && !refreshFailedArtwork)
        return Promise.resolve(game);
    const existing = recoveryJobs.get(id);
    if (existing)
        return existing;
    const retryId = refreshFailedArtwork ? 'artwork:' + id : id;
    const cooldowns = readPref(cooldownKey, {});
    if (Date.now() < Math.max(retryAfter.get(retryId) || 0, cooldowns[retryId] || 0))
        return Promise.resolve(game);
    const job = (async () => {
        try {
            const recovered = await lookupExact(numericId);
            if (recovered) {
                const current = gameFor(id);
                const base = current
                    ? { ...current, exactOnly: current.exactOnly || !validTitle(current.name, id) ||
                            !eligibleRelease(current.meta?.label || '', current.name),
                        ...(refreshFailedArtwork ? { cover: '', meta: { ...current.meta, image: '' } } : {}) }
                    : { id, name: fallback, exactOnly: true };
                const merged = mergeGameMetadata(base, recovered);
                if (current ? JSON.stringify(current) !== JSON.stringify(merged) : validTitle(merged.name, id) ||
                    coverUrl(merged.cover) || Object.entries(merged.meta || {}).some(([key, value]) => key !== 'metadataSchemaVersion' && (Array.isArray(value) ? value.length > 0 : Boolean(value)))) {
                    pp660Register(merged, refreshFailedArtwork);
                    pp660Save();
                }
            }
            const stored = gameFor(id);
            const currentImage = coverUrl(game?.meta?.image) || coverUrl(game?.cover);
            const storedImage = coverUrl(stored?.meta?.image) || coverUrl(stored?.cover);
            const artworkStillStale = refreshFailedArtwork && (!storedImage || storedImage === currentImage);
            if (refreshFailedArtwork) {
                saveRecoveryCooldown(retryId, artworkStillStale ? 5 * 60 * 1000 : 60 * 60 * 1000);
            }
            else if (!stored || needsGameMetadata(stored) ||
                (refreshAchievementMetadata && needsAchievementMetadata(stored)) ||
                (needPopularity && stored.meta?.igdbRatingCount === undefined)) {
                saveRecoveryCooldown(retryId, recovered ? day : 5 * 60 * 1000);
            }
            return stored;
        }
        catch {
            saveRecoveryCooldown(retryId, 5 * 60 * 1000);
            return gameFor(id);
        }
    })().finally(() => recoveryJobs.delete(id));
    recoveryJobs.set(id, job);
    return job;
}
function recoverLegacyGameMetadata(id, fallback, refreshFailedArtwork = false) {
    const saved = gameFor(id);
    const canRecoverLegacy = /^(?:game-\d+|rawg:[1-9]\d*)$/.test(id) ||
        id === 'custom:' + canonical(fallback);
    if ((!saved && !canRecoverLegacy) || !validTitle(fallback, id) || /^(?:game-\d+|rawg:|custom:|\d+)$/i.test(fallback.trim()))
        return Promise.resolve(saved);
    const current = saved || { id, name: fallback };
    if (saved && !refreshFailedArtwork && !needsGameMetadata(saved))
        return Promise.resolve(saved);
    const existing = recoveryJobs.get(id);
    if (existing)
        return existing;
    const mappedId = legacyIgdbIds.get(id);
    const cooldowns = readPref(cooldownKey, {});
    const key = canonical(fallback);
    const retryId = refreshFailedArtwork ? 'artwork:' + id : mappedId !== undefined ? 'identity:' + id : id;
    if (Date.now() < Math.max(retryAfter.get(retryId) || 0, cooldowns[retryId] || 0))
        return Promise.resolve(current);
    const job = (async () => {
        try {
            let match;
            if (mappedId !== undefined) {
                const direct = await lookupExact(mappedId);
                if (direct && canonical(direct.name) === key && eligibleRelease(direct.meta?.label || '', direct.name))
                    match = direct;
            }
            if (!match && mappedId === undefined) {
                const rows = await queueRecovery(() => fetchGameMatches(fallback, key, AbortSignal.timeout(8000), refreshFailedArtwork));
                const matches = mapGameMatches(rows).filter(row => canonical(row.name) === key);
                if (matches.length === 1)
                    match = matches[0];
            }
            if (match) {
                const legacyMatch = { ...match, id, name: current.name };
                const base = refreshFailedArtwork ? { ...current, cover: '', meta: { ...current.meta, image: '' } } : current;
                const merged = mergeGameMetadata(base, legacyMatch);
                if (!saved || JSON.stringify(current) !== JSON.stringify(merged))
                    pp660Register(merged, refreshFailedArtwork);
            }
            const stored = gameFor(id);
            const previousImage = coverUrl(current.meta?.image) || coverUrl(current.cover);
            const storedImage = coverUrl(stored?.meta?.image) || coverUrl(stored?.cover);
            const artworkStillStale = refreshFailedArtwork && (!storedImage || storedImage === previousImage);
            if (refreshFailedArtwork) {
                saveRecoveryCooldown(retryId, artworkStillStale ? 5 * 60 * 1000 : 60 * 60 * 1000);
            }
            else if (!stored || needsGameMetadata(stored)) {
                saveRecoveryCooldown(retryId, match ? day : 5 * 60 * 1000);
            }
            return stored;
        }
        catch {
            saveRecoveryCooldown(retryId, 5 * 60 * 1000);
            return gameFor(id);
        }
    })().finally(() => recoveryJobs.delete(id));
    recoveryJobs.set(id, job);
    return job;
}
export function recoverSavedGameMetadata() {
    function visit(value) {
        if (typeof value === 'string') {
            if (igdbId(value) !== undefined)
                void recoverGameMetadata(value);
            return;
        }
        if (Array.isArray(value)) {
            value.forEach(visit);
            return;
        }
        if (!value || typeof value !== 'object')
            return;
        const record = value;
        const id = record.gameId || record.id;
        if (typeof id === 'string' && igdbId(id) !== undefined) {
            void recoverGameMetadata(id, typeof record.name === 'string' ? record.name : id);
        }
        for (const key of ['games', 'tiers', 'pool', 'list', 'd', 'cover', 'coverId']) {
            const entry = record[key];
            if (key === 'tiers' && entry && typeof entry === 'object')
                Object.values(entry).forEach(visit);
            else
                visit(entry);
        }
    }
    for (const key of ['reviews.v1', 'draft.v1', 'activity.v1', 'backlog.v1', 'favorites',
        'journal.v1', 'journalPins', 'collections.v6', 'tierlists.v6', 'tierDrafts', 'customGames']) {
        visit(readPref('playprint.' + key, []));
    }
    // Older complete catalog entries predate explicit metadata identities. Refresh
    // a small batch of reviewed IGDB games per app start. Successfully enriched
    // records persist schema version 2 and are skipped by later starts; failed
    // lookups use the existing per-game retry cooldown and can resume next time.
    const reviews = readPref('playprint.reviews.v1', []);
    const scheduled = new Set();
    let batchCount = 0;
    for (const review of Array.isArray(reviews) ? reviews : []) {
        const id = review?.gameId || review?.id;
        if (!id || scheduled.has(id) || igdbId(id) === undefined)
            continue;
        const game = gameFor(id);
        if (game && !needsAchievementMetadata(game))
            continue;
        scheduled.add(id);
        void recoverGameMetadata(id, review.name || id, false, true);
        batchCount += 1;
        if (batchCount >= 10)
            break;
    }
}
