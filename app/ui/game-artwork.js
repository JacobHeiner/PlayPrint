import { coverUrl, igdbId, validTitle } from '../domain/game-metadata.js';
import { catalogCanonicalId, gameFor, gameMetadataFor, onGameMetadata, recoverGameMetadata } from '../services/catalog.js';
import { esc } from './dom.js';
import { fitTitleFontSize } from '../domain/title-fit.js';
import { v6game } from './tier-lists.js';
const failedImages = new Map();
const imageRetryDelay = 90_000;
const keyFor = (id, url) => JSON.stringify([id, url]);
const imageDeferred = new WeakMap();
const scheduledImages = new WeakSet();
const states = new WeakMap();
let artworkObserver;
let artworkObserving = false;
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
    const m = gameMetadataFor(id, name) || g.meta;
    return {
        name,
        url: coverUrl(m?.image) || coverUrl(g.cover) ||
            (!exact ? coverUrl(gameMetadataFor(id, name)?.image) : ''),
    };
}
export function pp666Resolve(id, name, refreshFailedArtwork = false) {
    return recoverGameMetadata(id, name, false, false, refreshFailedArtwork)
        .then(() => pp666Info(id, name).url);
}
export function pp666Image(id, name, url) {
    const safe = coverUrl(url);
    const source = safe && !recentFailure(id, safe) ? safe : '';
    return '<img loading="lazy" decoding="async" alt="' + esc(name) +
        '" data-pp666-id="' + esc(id) + '" data-pp666-name="' + esc(name) +
        '" data-pp666-state="idle"' +
        (source ? ' src="' + esc(source) + '"' : safe ? ' data-pp666-rejected="' + esc(safe) + '"' : '') + '>';
}
export function pp654Cover(id, fallback, defer = false) {
    const { name, url } = pp666Info(id, fallback);
    return '<span class="pp654cover"' + (defer ? ' data-defer-artwork' : '') + '><span>' + gameTitle(id, name) + '</span>' + pp666Image(id, name, url) + '</span>';
}
function recentFailure(id, url) {
    const key = keyFor(id, url);
    const until = failedImages.get(key) || 0;
    if (until > Date.now())
        return true;
    failedImages.delete(key);
    return false;
}
function state(img) {
    let value = states.get(img);
    if (!value) {
        value = { visible: false, busy: false };
        states.set(img, value);
    }
    return value;
}
function showState(img, next) {
    const current = state(img);
    if (next !== 'loading') {
        window.clearTimeout(current.expiry);
        current.expiry = undefined;
    }
    else if (!current.expiry) {
        // Don't keep an indefinite shimmer on a stalled image/metadata transport.
        current.expiry = window.setTimeout(() => showState(img, 'unavailable'), 8000);
    }
    img.dataset.pp666State = next;
}
function applyImage(img, url) {
    if (!url || recentFailure(img.dataset.pp666Id || '', url) || !img.isConnected)
        return false;
    const old = img.getAttribute('src');
    if (old !== url) {
        showState(img, state(img).visible ? 'loading' : 'idle');
        img.src = url;
        delete img.dataset.pp666Rejected;
    }
    if (img.complete && img.naturalWidth > 0)
        imageLoaded(img);
    else if (state(img).visible && img.dataset.pp666State === 'idle')
        showState(img, 'loading');
    return true;
}
function imageLoaded(img) {
    const id = img.dataset.pp666Id, url = img.getAttribute('src');
    if (!id || !url || !img.complete || !img.naturalWidth)
        return;
    failedImages.delete(keyFor(id, url));
    delete img.dataset.pp666Rejected;
    showState(img, 'ready');
}
function imageFailed(img) {
    const id = img.dataset.pp666Id, url = img.getAttribute('src');
    if (!id || !url)
        return;
    const key = keyFor(id, url);
    const repeated = recentFailure(id, url);
    if (!repeated) {
        failedImages.set(key, Date.now() + imageRetryDelay);
        if (failedImages.size > 200)
            failedImages.delete(failedImages.keys().next().value);
    }
    img.dataset.pp666Rejected = url;
    img.removeAttribute('src');
    showState(img, 'unavailable');
    if (!repeated && state(img).visible && navigator.onLine)
        hydrate(img, true);
}
function hydrate(img, failed = false) {
    const id = img.dataset.pp666Id;
    const current = state(img);
    if (!id || !img.isConnected)
        return;
    if (current.busy) {
        if (failed)
            current.recoverAfter = true;
        return;
    }
    const name = img.dataset.pp666Name || id;
    const src = img.getAttribute('src');
    if (src) {
        if (img.complete && !img.naturalWidth)
            imageFailed(img);
        else
            applyImage(img, src);
        return;
    }
    const rejected = img.dataset.pp666Rejected;
    if (!failed && rejected && !recentFailure(id, rejected) && applyImage(img, rejected))
        return;
    if (!navigator.onLine || !failed && rejected && recentFailure(id, rejected)) {
        showState(img, 'unavailable');
        return;
    }
    if (failed && rejected) {
        if (current.recoveryFor === rejected)
            return;
        current.recoveryFor = rejected;
    }
    current.busy = true;
    showState(img, 'loading');
    void pp666Resolve(id, name, failed).then(url => {
        if (!applyImage(img, url) && !img.getAttribute('src'))
            showState(img, 'unavailable');
    }).catch(() => {
        if (!img.getAttribute('src'))
            showState(img, 'unavailable');
    }).finally(() => {
        current.busy = false;
        if (current.recoverAfter) {
            current.recoverAfter = false;
            hydrate(img, true);
        }
    });
}
function awaken(img) {
    state(img).visible = true;
    const id = img.dataset.pp666Id;
    if (id) {
        const latest = pp666Info(id, img.dataset.pp666Name).url;
        const existing = img.getAttribute('src');
        if (latest !== existing && applyImage(img, latest))
            return;
    }
    hydrate(img, !!img.dataset.pp666Rejected && recentFailure(img.dataset.pp666Id || '', img.dataset.pp666Rejected));
}
function scheduleArtwork(img) {
    if (scheduledImages.has(img))
        return;
    scheduledImages.add(img);
    state(img);
    if (img.complete && img.naturalWidth)
        imageLoaded(img);
    const frame = img.parentElement;
    if (artworkObserver && frame) {
        imageDeferred.set(frame, img);
        artworkObserver.observe(frame);
    }
    else
        awaken(img);
}
function pp666Scan(root) {
    if (!(root instanceof Element))
        return;
    if (root.matches('img[data-pp666-id]'))
        scheduleArtwork(root);
    root.querySelectorAll('img[data-pp666-id]').forEach(scheduleArtwork);
}
export function observeGameArtwork() {
    if (artworkObserving)
        return;
    artworkObserving = true;
    if (typeof IntersectionObserver !== 'undefined')
        artworkObserver = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.target.isConnected || entry.isIntersecting)
                    artworkObserver?.unobserve(entry.target);
                const img = imageDeferred.get(entry.target);
                if (entry.isIntersecting && img?.isConnected)
                    awaken(img);
            }
        }, { rootMargin: '200px' });
    onGameMetadata(game => {
        const id = game.id;
        const { name, url } = pp666Info(id);
        if (validTitle(name, id)) {
            for (const title of document.querySelectorAll('[data-game-title]')) {
                if (title.dataset.gameTitle !== id)
                    continue;
                title.textContent = name;
                title.title = name;
                title.dataset.titleLength = String([...name].length);
                title.classList.toggle('oneWord', !/\s/.test(name));
                title.style.setProperty('--title-fit', `${Math.max(1, Math.min(1.55, 1.55 - Math.max(0, [...name].length - 18) * 0.018)).toFixed(2)}rem`);
            }
        }
        for (const img of document.querySelectorAll('img[data-pp666-id]')) {
            const storedId = img.dataset.pp666Id || '';
            const fallback = img.dataset.pp666Name || storedId;
            if (storedId !== id && catalogCanonicalId(storedId, fallback) !== id)
                continue;
            const info = storedId === id ? { name, url } : pp666Info(storedId, fallback);
            if (validTitle(info.name, storedId)) {
                img.alt = info.name;
                const button = img.closest('button');
                if (button && button.getAttribute('aria-label') === img.dataset.pp666Name)
                    button.setAttribute('aria-label', info.name);
                img.dataset.pp666Name = info.name;
            }
            if (info.url && img.getAttribute('src') !== info.url && state(img).visible)
                applyImage(img, info.url);
        }
    });
    document.addEventListener('load', e => {
        if (e.target.matches?.('img[data-pp666-id]'))
            imageLoaded(e.target);
    }, true);
    document.addEventListener('error', e => {
        if (e.target.matches?.('img[data-pp666-id]'))
            imageFailed(e.target);
    }, true);
    window.addEventListener('online', () => {
        failedImages.clear();
        document.querySelectorAll('img[data-pp666-state="unavailable"]').forEach(img => {
            if (state(img).visible)
                hydrate(img);
        });
    });
    new MutationObserver(records => {
        for (const record of records) {
            for (const node of record.addedNodes)
                pp666Scan(node);
            for (const node of record.removedNodes) {
                if (!(node instanceof Element) || node.isConnected)
                    continue;
                artworkObserver?.unobserve(node);
                if (node.matches('img[data-pp666-id]'))
                    scheduledImages.delete(node);
                node.querySelectorAll('img[data-pp666-id]').forEach(img => {
                    scheduledImages.delete(img);
                    if (img.parentElement)
                        artworkObserver?.unobserve(img.parentElement);
                });
            }
        }
    }).observe(document.documentElement, { childList: true, subtree: true });
    pp666Scan(document.documentElement);
}
