import { canonical, gameFor, pp653Meta, pp660Save } from '../services/catalog.js';
import { esc } from './dom.js';
import { v6game } from './tier-lists.js';
let pp666Jobs;
let pp666Failures;
function pp666URL(v) {
    return typeof v === 'string' && /^https:\/\/images\.igdb\.com\//.test(v) ? v : '';
}
export function pp666Info(id, fallback) {
    const g = gameFor(id) || v6game(id), name = fallback || g?.name || id;
    const exact = String(id).startsWith('igdb:');
    const m = pp653Meta.get(id) || g?.meta || {};
    return {
        name,
        url: pp666URL(m.image) ||
            pp666URL(g?.cover) ||
            (!exact ? pp666URL(pp653Meta.get(canonical(name))?.image) : ''),
    };
}
export function pp666Resolve(id, name) {
    const key = String(id);
    if (pp666Jobs.has(key))
        return pp666Jobs.get(key);
    const job = (async () => {
        try {
            if (!name || (name === key && key.startsWith('igdb:')))
                return '';
            const res = await fetch('https://playprint-api.jaheiner18.workers.dev/search?q=' + encodeURIComponent(name));
            if (!res.ok)
                return '';
            const rows = await res.json();
            if (!Array.isArray(rows))
                return '';
            const exact = key.startsWith('igdb:');
            const matches = rows.filter((x) => exact ? 'igdb:' + x.id === key : canonical(x.name || '') === canonical(name));
            if (!exact && matches.length !== 1)
                return '';
            const x = matches[0], image = x?.cover?.image_id;
            if (!/^[a-zA-Z0-9]+$/.test(image || ''))
                return '';
            const url = 'https://images.igdb.com/igdb/image/upload/t_cover_big/' + image + '.jpg';
            const old = gameFor(id);
            const meta = {
                ...(old?.meta || {}),
                ...(pp653Meta.get(id) || {}),
                genres: (x.genres || []).map((g) => g.name).filter(Boolean),
                image: url,
            };
            pp653Meta.set(id, meta);
            if (old) {
                old.cover = url;
                old.meta = meta;
            }
            if (exact && old)
                pp660Save();
            return url;
        }
        catch {
            return '';
        }
    })();
    pp666Jobs.set(key, job);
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
export function pp654Cover(id, fallback) {
    const { name, url } = pp666Info(id, fallback);
    return '<span class="pp654cover"><span>' + esc(name) + '</span>' + pp666Image(id, name, url) + '</span>';
}
function pp666Hydrate(img, failed = false) {
    if (img.dataset.pp666Busy)
        return;
    const id = img.dataset.pp666Id, name = img.dataset.pp666Name;
    if (!id)
        return;
    if (failed) {
        img.hidden = true;
        pp666Failures.add(img.getAttribute('src'));
    }
    if (img.getAttribute('src') && !failed)
        return;
    img.dataset.pp666Busy = '1';
    pp666Resolve(id, name)
        .then((url) => {
        if (url && !pp666Failures.has(url) && img.isConnected) {
            img.src = url;
            img.hidden = false;
        }
    })
        .finally(() => {
        delete img.dataset.pp666Busy;
    });
}
function pp666Scan(root) {
    if (!(root instanceof Element))
        return;
    if (root.matches('img[data-pp666-id]'))
        pp666Hydrate(root);
    root.querySelectorAll('img[data-pp666-id]').forEach((x) => pp666Hydrate(x));
}
export function observeGameArtwork() {
    pp666Jobs = new Map();
    pp666Failures = new Set();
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
