import { searchableRecommendations } from '../services/recommendation-catalog.js';
import { rankGames, searchQueries } from '../domain/search.js';
import { community } from '../services/runtime.js';
import { demoGames, gameFor, gameMetadataFor } from '../services/catalog.js';
import { ico } from './icons.js';
import { canonical, catalog, fetchGameMatches, mapGameMatches, pp653Meta, pp660Register, pp660Save, } from '../services/catalog.js';
import { reviewLibrary } from '../state/review-library.js';
import { esc } from './dom.js';
import { gameResults } from './discovery.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
const pendingSearches = new WeakMap();
export async function pp653Load() {
    const el = document.querySelector('#gameresults');
    if (el)
        el.innerHTML = gameResults(document.querySelector('#gamesearch')?.value || '');
}
export function pp661Rows(rows, attr, byId = false) {
    return rows.length
        ? '<div class="pp661list">' +
            rows
                .map((x) => {
                const m = x.meta || gameMetadataFor(x.id, x.name) || {};
                return ('<button class="pp661row" ' +
                    attr +
                    '="' +
                    esc(x.id) +
                    '">' +
                    pp654Cover(x.id) +
                    '<span class="pp661text"><strong>' +
                    gameTitle(x.id, x.name) +
                    '</strong><small>' +
                    esc([m.released?.slice(0, 4), m.label === 'Main Game' ? 'Original release' : m.label]
                        .filter(Boolean)
                        .join(' · ')) +
                    '</small><small>' +
                    esc((m.platforms || []).join(', ')) +
                    '</small></span><span aria-hidden="true">›</span></button>');
            })
                .join('') +
            '</div>' +
            pp653Credit()
        : '<p class="muted">No matching games found.</p>';
}
export function pp660Search(input, el, draw) {
    if (!input || !el)
        return;
    const q = input.value.trim(), key = q.toLowerCase();
    const prev = pendingSearches.get(el);
    if (prev)
        clearTimeout(prev.timer);
    const job = {};
    pendingSearches.set(el, job);
    if (!q)
        return;
    if (q.length < 2) {
        el.innerHTML = '<p class="muted">Enter at least two characters.</p>';
        return;
    }
    const local = () => rankGames([...searchableRecommendations, ...catalog, ...reviewLibrary.library.map(x => ({ id: x.gameId || gameFor(x.name)?.id || 'custom:' + canonical(x.name), name: x.name }))], q);
    const current = () => pendingSearches.get(el) === job && el.isConnected && input.value.trim() === q;
    const initial = local();
    if (initial.length) {
        for (const game of initial)
            if (!gameFor(game.id))
                pp660Register(game);
        draw(initial);
    }
    else
        el.innerHTML = '<div class="pp661loading" role="status"><span></span>Searching games…</div>';
    job.timer = setTimeout(async () => {
        const shared = community.searchSharedGames?.(q);
        const remote = [];
        const primaryQueryMatches = new Set();
        let failed = false;
        for (const [index, query] of searchQueries(q).entries()) {
            if (!current())
                return;
            try {
                const matches = mapGameMatches(await fetchGameMatches(query, query.toLowerCase()));
                remote.push(...matches);
                if (index === 0)
                    matches.forEach(game => primaryQueryMatches.add(game.id));
            }
            catch {
                failed = true;
            }
        }
        await shared;
        if (!current())
            return;
        remote.forEach(game => pp660Register(game));
        const results = rankGames([...local(), ...remote], q, primaryQueryMatches).slice(0, 60);
        draw(results);
        if (failed) {
            const p = document.createElement('p');
            p.className = 'muted';
            p.textContent = results.length ? 'Some live results may be unavailable.' : 'Live search unavailable. Try again.';
            el.append(p);
        }
    }, 350);
}
export function pp653Credit(full = false) {
    return ('<p class="pp653credit">' +
        (full
            ? 'Game metadata, artwork, release dates and other game information provided in part by '
            : 'Game data provided by ') +
        '<a href="https://www.igdb.com/" target="_blank" rel="noopener noreferrer">IGDB</a>.</p>');
}
export function pp653DataSources() {
    const providers = [
        {
            name: 'IGDB',
            description: 'Provides game information, artwork, release dates, and other game metadata.',
            url: 'https://www.igdb.com/',
        },
    ];
    return ('<section class="pp653sources"><h3>Data Sources &amp; Credits</h3>' +
        '<p class="muted">Information and artwork in PlayPrint are supported by these sources.</p>' +
        providers.map((provider) => '<article class="pp653sourceRow">' + ico('Collections') + '<div><strong>' + provider.name +
            '</strong><p>' + provider.description + '</p><a href="' + provider.url +
            '" target="_blank" rel="noopener noreferrer">Visit IGDB</a></div></article>').join('') + '</section>');
}
function pp653Info(n, full = false) {
    const m = gameMetadataFor(gameFor(n)?.id || n, n);
    if (!m)
        return '';
    const image = typeof m.image === 'string' && /^https:\/\/images\.igdb\.com\//.test(m.image)
        ? '<img class="pp653art" loading="lazy" src="' + esc(m.image) + '" alt="Game artwork">'
        : '';
    return ('<span class="pp653info">' +
        image +
        '<span>' +
        esc([m.released, m.developers?.join(', ')].filter(Boolean).join(' · ')) +
        (full ? '<br>' + esc([m.genres?.join(', '), m.platforms?.join(', ')].filter(Boolean).join(' · ')) : '') +
        '</span></span>');
}
function pp653OriginalGameResults(q = '') {
    let v = q.trim(), names = [...new Set([...catalog.map((x) => x.name), ...reviewLibrary.library.map((x) => x.name)])];
    if (!v)
        return ('<h3>Popular Games</h3><p class="muted">Suggested games</p><div class="suggestions">' +
            [catalog[0], catalog[5], catalog[15], catalog[19]]
                .map((x) => `<button class="suggestionGame" data-pickgame="${esc(x.name)}"><span class="suggestionCover">${ico('Play Activity')}</span><span>${esc(x.name)}</span></button>`)
                .join('') +
            '</div>');
    let matches = names.filter((n) => canonical(n).includes(canonical(v)));
    return matches.length
        ? matches.map((n) => `<button class="plain" data-pickgame="${esc(n)}">${esc(n)}</button>`).join('')
        : `<p class="muted">No results found</p><button class="plain" data-customgame>＋ Add New Game</button>`;
}
export function cancelGameSearch(element) {
    pendingSearches.delete(element);
}
export function attachSearchPersistence() {
    document.addEventListener('click', (event) => {
        if (event.target.closest('[data-pickgame],[data-game],[data-652gameview]'))
            pp660Save();
    }, true);
}
async function pp653LegacyLoad() {
    try {
        const response = await fetch('./rawg-games/index.json');
        if (!response.ok)
            return;
        const rows = await response.json();
        if (!Array.isArray(rows))
            return;
        await Promise.all(rows.slice(0, 40).map(async (x) => {
            try {
                if (!Number.isInteger(x.rawgId) || typeof x.name !== 'string')
                    return;
                const res = await fetch('./rawg-games/' + x.rawgId + '.json');
                if (!res.ok)
                    return;
                const m = await res.json();
                if (m.rawgId !== x.rawgId)
                    return;
                pp653Meta.set(canonical(x.name), m);
                if (!gameFor(x.name)) {
                    const id = reviewLibrary.library.find((y) => canonical(y.name) === canonical(x.name))?.gameId ||
                        'rawg:' + x.rawgId;
                    catalog.push({ id, name: x.name });
                    demoGames.push(x.name);
                }
            }
            catch { }
        }));
        const el = document.querySelector('#gameresults');
        if (el)
            el.innerHTML = gameResults(document.querySelector('#gamesearch')?.value || '');
        community.refreshSearch?.();
    }
    catch { }
}
