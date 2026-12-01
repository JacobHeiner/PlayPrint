import { coverUrl, igdbId, validTitle } from '../domain/game-metadata.js';
import { canonical, fetchGameMatches, gameFor, mapGameMatches, onGameMetadata, pp653Meta, queueRecovery, recoverGameMetadata } from '../services/catalog.js';
import { esc } from './dom.js';
import { fitTitleFontSize } from '../domain/title-fit.js';
import { v6game } from './tier-lists.js';
const legacyArtwork = new Map();
const failedImages = new Set();
export function gameDisplayName(id, fallback = id) {
    const title = gameFor(id)?.name;
    return igdbId(id) !== undefined && validTitle(title, id) ? title : fallback;
}
export function gameTitle(id, fallback = id, expanded = false) {
    const title = gameDisplayName(id, fallback);
    const name = esc(title);
    return '<span class="gameTitleText' + (/\s/.test(title) ? '' : ' oneWord') + (expanded ? ' gameTitleExpanded' : '') + '" title="' + name + '" data-title-length="' + [...title].length + '"' + (igdbId(id) === undefined ? '' : ' data-game-title="' + esc(id) + '"') + '>' + name + '</span>';
}
let titleFitObserver;
const titleFitCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
function fitExpandedTitle(node) {
    if (!node.isConnected || !node.classList.contains('gameTitleExpanded'))
        return;
    const box = node.parentElement?.getBoundingClientRect();
    if (!box?.width)
        return;
    const style = getComputedStyle(node);
    const base = Number(node.dataset.titleBase) || parseFloat(style.fontSize) || 24;
    node.dataset.titleBase = String(base);
    const ctx = titleFitCanvas?.getContext('2d');
    if (!ctx)
        return;
    ctx.font = style.font.replace(/\d+(?:\.\d+)?px/, `${base}px`);
    const widestWord = (node.textContent || '').trim().split(/\s+/).reduce((width, word) => Math.max(width, ctx.measureText(word).width), 0);
    node.style.fontSize = `${fitTitleFontSize(base, box.width - 2, widestWord)}px`;
}
export function observeExpandedGameTitles() {
    if (titleFitObserver || typeof document === 'undefined' || typeof ResizeObserver === 'undefined')
        return;
    titleFitObserver = new ResizeObserver(entries => entries.forEach(entry => fitExpandedTitle(entry.target)));
    const scan = () => document.querySelectorAll('.gameTitleExpanded').forEach(node => {
        titleFitObserver.observe(node);
        fitExpandedTitle(node);
    });
    new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('resize', scan, { passive: true });
    document.fonts?.ready.then(scan);
    scan();
}
export function pp666Info(id, fallback) {
    const g = gameFor(id) || v6game(id);
    const name = gameDisplayName(id, fallback || g.name || id);
    const exact = /^igdb:/i.test(id);
    const m = pp653Meta.get(id) || g.meta;
    return {
        name,
        url: coverUrl(m?.image) || coverUrl(g.cover) ||
            (!exact ? coverUrl(pp653Meta.get(canonical(name))?.image) : ''),
    };
}
export function pp666Resolve(id, name) {
    if (igdbId(id) !== undefined) {
        return recoverGameMetadata(id, name).then(() => pp666Info(id, name).url);
    }
    // Legacy titles can provide display artwork when the response has one exact title.
    // No IGDB identity or other metadata is copied to the legacy game.
    if (/^igdb:/i.test(id) || !name.trim() ||
        /^(?:game-\d+|rawg:|custom:|\d+$)/i.test(name))
        return Promise.resolve('');
    const key = name.trim().toLowerCase();
    const existing = legacyArtwork.get(key);
    if (existing)
        return existing;
    const job = queueRecovery(() => fetchGameMatches(name, key, AbortSignal.timeout(8000))).then(rows => {
        const exact = rows.filter(row => typeof row?.name === 'string' && row.name.trim().toLowerCase() === key);
        if (new Set(exact.map(row => row.id)).size !== 1)
            return '';
        return coverUrl(mapGameMatches(exact)[0]?.cover);
    }).catch(() => '');
    legacyArtwork.set(key, job);
    return job;
}
export function pp666Image(id, name, url) {
    return ('<img loading="lazy" alt="' +
        esc(name) +
        '" data-pp666-id="' +
        esc(id) +
        '" data-pp666-name="' +
        esc(name) +
        '" ' +
        (url ? 'src="' + esc(url) + '"' : 'hidden') +
        '>');
}
export function pp654Cover(id, fallback, defer = false) {
    const { name, url } = pp666Info(id, fallback);
    return '<span class="pp654cover"' + (defer ? ' data-defer-artwork' : '') + '><span>' + gameTitle(id, name) + '</span>' + pp666Image(id, name, url) + '</span>';
}
function pp666Hydrate(img, failed = false) {
    if (img.dataset.pp666Busy)
        return;
    const id = img.dataset.pp666Id, name = img.dataset.pp666Name;
    if (!id)
        return;
    if (failed) {
        img.hidden = true;
        failedImages.add(img.getAttribute('src'));
        if (img.closest('[data-cached-artwork]'))
            return;
    }
    if (img.getAttribute('src') && !failed)
        return;
    img.dataset.pp666Busy = '1';
    pp666Resolve(id, name || id)
        .then((url) => {
        if (url && !failedImages.has(url) && img.isConnected) {
            img.src = url;
            img.hidden = false;
        }
    })
        .finally(() => {
        delete img.dataset.pp666Busy;
    });
}
const deferredArtwork = new IntersectionObserver(entries => {
    for (const entry of entries) {
        if (!entry.target.isConnected || entry.isIntersecting)
            deferredArtwork.unobserve(entry.target);
        if (entry.isIntersecting && entry.target.isConnected) {
            const img = entry.target.querySelector('img[data-pp666-id]');
            if (img)
                pp666Hydrate(img);
        }
    }
}, { rootMargin: '200px' });
function scheduleArtwork(img) {
    const cover = img.closest('[data-defer-artwork]');
    if (cover && !img.getAttribute('src'))
        deferredArtwork.observe(cover);
    else
        pp666Hydrate(img);
}
function pp666Scan(root) {
    if (!(root instanceof Element))
        return;
    if (root.matches('img[data-pp666-id]'))
        scheduleArtwork(root);
    root.querySelectorAll('img[data-pp666-id]').forEach(scheduleArtwork);
}
export function observeGameArtwork() {
    onGameMetadata(game => {
        const id = game.id;
        const { name, url } = pp666Info(id);
        if (validTitle(name, id)) {
            for (const title of document.querySelectorAll(`[data-game-title="${id}"]`)) {
                title.textContent = name;
                title.title = name;
                title.dataset.titleLength = String([...name].length);
                title.classList.toggle('oneWord', !/\s/.test(name));
                title.style.setProperty('--title-fit', `${Math.max(1, Math.min(1.55, 1.55 - Math.max(0, [...name].length - 18) * 0.018)).toFixed(2)}rem`);
            }
        }
        for (const img of document.querySelectorAll(`img[data-pp666-id="${id}"]`)) {
            if (validTitle(name, id)) {
                img.alt = name;
                const button = img.closest('button');
                if (button && button.getAttribute('aria-label') === img.dataset.pp666Name)
                    button.setAttribute('aria-label', name);
                img.dataset.pp666Name = name;
            }
            if (url && !failedImages.has(url) && img.getAttribute('src') !== url) {
                img.src = url;
                img.hidden = false;
            }
        }
    });
    document.addEventListener('error', (e) => {
        if (e.target.matches?.('img[data-pp666-id]'))
            pp666Hydrate(e.target, true);
    }, true);
    new MutationObserver((records) => {
        for (const r of records)
            for (const n of r.addedNodes)
                pp666Scan(n);
    }).observe(document.documentElement, { childList: true, subtree: true });
}
