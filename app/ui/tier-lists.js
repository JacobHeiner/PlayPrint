import { designNotice } from './design-dialog.js';
import { moveBacklogGame } from './backlog.js';
import { pp660Search, pp653Credit } from './game-search.js';
import { relevance } from '../domain/search.js';
import { v626image, v625exportPreview } from './tier-export.js';
import { bonus, groups, num, score, tier } from '../domain/scoring.js';
import { categoryIcons } from '../domain/popular-sort.js';
import { catalog } from '../services/catalog.js';
import { gameTitle, pp666Image, pp666Info } from './game-artwork.js';
import { readPref, writePref } from '../services/preferences.js';
import { pp680FlushNow, pp680Subscribe, pp680SyncStatus } from '../services/account-sync.js';
import { session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { combined } from '../state/review-library.js';
import { reviewSession } from '../state/review-session.js';
import { esc, root, v61dialog } from './dom.js';
import { pp64svg } from './icons.js';
import { animate, bonusChoiceContent, flyStar, fmt, saveDraft, scoreStyle, tracker, } from './reviews.js';
import { settingsState } from './settings.js';
import { render } from './shell.js';
export const tierLists = {};
export function refreshBonus(k, b) {
    let r = b.querySelector('.bonusToggle').getBoundingClientRect(), on = !!reviewSession.d.awards[k];
    b.querySelector('.bonusRating').outerHTML =
        bonusChoiceContent(k).split('<span class="bonusToggle')[0];
    let toggle = b.querySelector('.bonusToggle');
    toggle.classList.toggle('checked', on);
    toggle.textContent = on ? '✓' : '+1';
    root.querySelectorAll('[data-awardkey]').forEach((el) => {
        let yes = !!reviewSession.d.awards[el.dataset.awardkey];
        el.disabled = bonus(reviewSession.d) >= 2 && !yes;
        el.setAttribute('aria-pressed', String(yes));
    });
    let trackerEl = root.querySelector('.bonusTracker');
    trackerEl.outerHTML = tracker();
    animate(score(reviewSession.d));
    saveDraft();
    if (!on || matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    let rating = b.querySelector('.bonusRating');
    rating.animate([{ transform: 'rotate(-25deg) scale(.8)' }, { transform: 'rotate(0) scale(1)' }], {
        duration: 260,
    });
    let x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (let i = 0; i < 14; i++) {
        let el = document.createElement('span');
        el.textContent = '★';
        el.style.cssText = `position:fixed;left:${x}px;top:${y}px;color:#efbb29;pointer-events:none;z-index:9999;font-size:14px`;
        document.body.append(el);
        let a = (i * Math.PI * 2) / 14;
        el.animate([
            { transform: 'translate(-50%,-50%) scale(.5)', opacity: 1 },
            {
                transform: `translate(calc(-50% + ${Math.cos(a) * 55}px),calc(-50% + ${Math.sin(a) * 55}px)) scale(.2)`,
                opacity: 0,
            },
        ], { duration: 350 }).onfinish = () => el.remove();
    }
    flyStar(r);
}
// V6: shared catalog identities, collection membership and independent custom lists.
export const v6colors = {
    S: '#e9b936',
    A: '#57b87b',
    B: '#548ce6',
    C: '#d59b50',
    D: '#d46d4e',
    F: '#b74444',
};
export let v6collections;
let v6saved;
let v6layout;
let v6mode = 'tier';
let v6scope = '';
let v6cid = '';
let v6screen = 'home';
let v6sort = 'manual';
let v6category = 'g0';
let v6query = '';
let v6libraryViewId = '';
let v6libraryLayout = 'grid';
let v6categoryDialog = null;
const v6shareItems = new Map();
export function browserTierHistoryKey() {
    return JSON.stringify({ screen: v6screen, mode: v6mode, scope: v6scope, collection: v6cid,
        tab: tierLists.v6tab || 'auto', editing: !!tierLists.v61editing, libraryViewId: v6libraryViewId,
        pick: tierLists.v6pick ? { ...tierLists.v6pick, ids: [...tierLists.v6pick.ids] } : null });
}
export function restoreBrowserTierHistoryKey(value) {
    try {
        const state = JSON.parse(value);
        if (state.screen)
            v6screen = state.screen;
        if (state.mode)
            v6mode = state.mode;
        if (state.scope !== undefined)
            v6scope = state.scope;
        if (state.collection !== undefined)
            v6cid = state.collection;
        if (state.tab)
            tierLists.v6tab = state.tab;
        if (state.editing !== undefined)
            tierLists.v61editing = state.editing;
        if (state.libraryViewId !== undefined)
            v6libraryViewId = state.libraryViewId;
        if (state.pick !== undefined)
            tierLists.v6pick = state.pick;
        if (navigation.section === 'Rankings' && tierLists.v6tab === 'auto' && !v6scope) {
            tierLists.v6tab = 'saved';
            v6mode = 'tier';
            v6libraryViewId = '';
        }
    }
    catch {
        // Ignore malformed route keys and let the normal screen state render.
    }
}
export const v6id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const v6save = () => {
    writePref('playprint.collections.v6', v6collections);
    writePref('playprint.tierlists.v6', v6saved);
    writePref('playprint.shelfLayout.v6', v6layout);
    if (tierLists.v6tab === 'custom' && tierLists.v6draft)
        v625storeActive();
};
export const v6games = () => [
    ...new Map([...combined().map((x) => ({ id: x.id, name: x.name })), ...catalog].map((x) => [x.id, x])).values(),
];
export const v6game = (id) => v6games().find((x) => x.id === id) || { id, name: id };
export const v6col = (id) => v6collections.find((x) => x.id === id);
const v6score = (id) => combined().find((x) => x.id === id)?.score;
const v623icons = {
    layers: '<path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v8a5 5 0 0 1-10 0zM7 6H3v2a4 4 0 0 0 4 4M17 6h4v2a4 4 0 0 1-4 4"/>',
    chart: '<path d="M3 3v18h18M8 16v-5M13 16V6M18 16v-8"/>',
    zap: '<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
    sliders: '<path d="M3 6h7m4 0h7M3 12h3m4 0h11M3 18h11m4 0h3M10 3v6M6 9v6M14 15v6"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2zM7 3v6h10V3M7 21v-8h10v8"/>',
    fileplus: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M12 11v6M9 14h6"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    library: '<path d="M4 4h3v16H4zM10 4h3v16h-3zM16 4l4-1 3 16-4 1z"/>',
    folder: '<path d="M3 5h7l2 3h9v11H3z"/>',
    gamepad: '<path d="M6 7h12c3 0 5 9 3 11-2 2-5-3-6-3H9c-1 0-4 5-6 3S3 7 6 7zM7 10v4M5 12h4M16 11h.1M18 13h.1"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1"/>',
    music: '<path d="M9 18V5l12-3v13M9 9l12-3"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="15" rx="3" ry="2"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22zM4 5.5V22M8 7h8M8 11h8"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2m10-10 2-2"/>',
    joystick: '<circle cx="12" cy="5" r="3"/><path d="M12 8v8M4 16h16v5H4zM7 13h2"/>',
    swords: '<path d="m3 3 5 1 12 12-4 4L4 8zM21 3l-5 1-5 5M3 21l6-6"/>',
    map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16"/>',
    trend: '<path d="m3 18 7-7 4 4 7-9m-6 0h6v6"/>',
    users: '<circle cx="9" cy="7" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 4 5v2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    shapes: '<circle cx="6" cy="6" r="3"/><path d="m16 3 5 8H11zM4 14h7v7H4zM15 15h6v6h-6z"/>',
    repeat: '<path d="M4 7h15l-4-4m4 4-4 4M20 17H5l4 4m-4-4 4-4"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4c-2-2 0-4 2-4h2c5 0 2-10-7-10z"/>',
    headphones: '<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v8H5a2 2 0 0 1-2-2zM21 13h-4v8h2a2 2 0 0 0 2-2z"/>',
    gauge: '<path d="M4 19a10 10 0 1 1 16 0zM12 13l5-5"/><circle cx="12" cy="13" r="1"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 11 6-4m-6 6 6 4"/>',
    restart: '<path d="M3 12a9 9 0 1 1 3 6.7M3 12V5m0 7h7"/>',
};
export const v623svg = (n) => `<svg class="v623icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${v623icons[n] || ''}</svg>`;
const v623map = {
    'mode:tier': 'layers',
    'mode:all': 'trophy',
    'mode:cat': 'chart',
    'tab:auto': 'zap',
    'tab:custom': 'sliders',
    'tab:saved': 'bookmark',
    finishlist: 'save',
    newlist: 'fileplus',
    addcustom: 'plus',
    addcol: 'plus',
    'scope:': 'library',
};
const v6b = (a, t, on = false) => {
    let n = v623map[a] || (a.startsWith('scope:') ? 'folder' : '');
    let stacked = /^(mode:|tab:|savelist$|finishlist$|newlist$|addcustom$)/.test(a);
    return `<button data-v6="${esc(a)}" class="${on ? 'on' : ''}${n ? ' v623iconbtn' : ''}${stacked ? ' v623stack' : ''}">${n ? v623svg(n) + `<span>${t.replace(/^[▤♜▥ϟ⚙▣＋]\s*/, '')}</span>` : t}</button>`;
};
function v61collectionCard(name, games, action, countLabel, publicAction = false) {
    const covers = games.slice(0, 4).map(id => `<div class="v6collectionCover">${v6cover(id)}</div>`).join('');
    const contents = `<div class="v6collectionCovers">${covers || '<div class="v6collectionCover v6collectionEmpty">' + v623svg('gamepad') + '</div>'}</div><div class="v6collectionMeta"><strong>${esc(name)}</strong><small>${countLabel || `${games.length} ${games.length === 1 ? 'game' : 'games'}`}</small></div><span class="v6collectionChevron" aria-hidden="true">›</span>`;
    return action
        ? `<button class="v6collectionCard" ${publicAction ? 'data-689collection="' : 'data-v6="'}${esc(action)}">${contents}</button>`
        : `<article class="v6collectionCard v6collectionReadonly">${contents}</article>`;
}
function v61tierPreview(list) {
    const tiers = Object.keys(v6colors).map(t => {
        const games = list.tiers?.[t] || [];
        return `<div class="v61previewRow"><b style="--tier:${v6colors[t]}">${t}</b><div class="v61previewCovers">${games.slice(0, 3).map(id => {
            const { name, url } = pp666Info(id);
            return `<span class="v61previewCover">${v623svg('gamepad')}${pp666Image(id, name, url)}</span>`;
        }).join('')}${games.length > 3 ? `<small>+${games.length - 3}</small>` : ''}</div></div>`;
    }).join('');
    const pool = list.pool || [];
    return `<div class="v61tierPreview" aria-label="Tier list preview">${tiers}${pool.length ? `<div class="v61previewRow v61previewUnassigned"><b>+</b><div class="v61previewCovers">${pool.slice(0, 3).map(id => {
        const { name, url } = pp666Info(id);
        return `<span class="v61previewCover">${v623svg('gamepad')}${pp666Image(id, name, url)}</span>`;
    }).join('')}${pool.length > 3 ? `<small>+${pool.length - 3}</small>` : ''}</div></div>` : ''}</div>`;
}
function v6automaticList(rows = v6rankData(), ownerName = '') {
    const tiers = Object.fromEntries(Object.keys(v6colors).map(key => [key, []]));
    rows.forEach(row => {
        const rank = tier(row.score);
        if (rank in tiers)
            tiers[rank].push(row.id);
    });
    return { id: 'automatic-reviewed-games', name: ownerName ? `${ownerName}'s Reviewed Games` : 'My Reviewed Games Tier List', tiers, pool: [] };
}
function v61autoCard(ownerName = '') {
    const list = v6automaticList(v6rankData(), ownerName);
    v6shareItems.set('auto', list);
    const label = ownerName ? `${esc(ownerName)}'s Reviewed Games` : 'My Reviewed Games Tier List';
    const count = Object.values(list.tiers).flat().length;
    return `<article class="v61listCard v61automaticCard"><button class="v61listOpen" data-v6="openauto">${v61tierPreview(list)}<span class="v61automaticLabel">Automatic Tier List</span><strong>${label}</strong><small>${count} ${count === 1 ? 'game' : 'games'} · Automatically ranked by review scores</small></button></article>`;
}
function v61autoRow(ownerName = '') {
    const list = v6automaticList(v6rankData(), ownerName);
    list.name = ownerName ? `${ownerName}'s Reviewed Games` : 'My Reviewed Games Tier List';
    v6shareItems.set('auto', list);
    const ids = Object.keys(v6colors).flatMap(rank => list.tiers[rank] || []).slice(0, 4);
    const covers = ids.map(id => `<div class="v6collectionCover">${v6cover(id)}</div>`).join('');
    const count = Object.values(list.tiers).flat().length;
    return `<article class="v61listRow v61automaticRow"><button class="v61rowOpen" data-v6="openauto"><span class="v6collectionCovers">${covers || '<span class="v6collectionCover v6collectionEmpty">' + v623svg('gamepad') + '</span>'}</span><span class="v6collectionMeta"><small class="v61automaticLabel">Automatic Tier List</small><strong>${esc(list.name)}</strong><small>${count} ${count === 1 ? 'game' : 'games'} · Ranked by review scores</small></span><span class="v6collectionChevron" aria-hidden="true">›</span></button></article>`;
}
function v61sharedRow(list, index) {
    const ids = [];
    for (const rank of Object.keys(v6colors))
        for (const id of list.tiers?.[rank] || [])
            if (!ids.includes(id) && ids.length < 4)
                ids.push(id);
    const count = [...new Set([...Object.values(list.tiers || {}).flat(), ...(list.pool || [])])].length;
    const covers = ids.map(id => `<div class="v6collectionCover">${v6cover(id)}</div>`).join('');
    return `<article class="v61listRow"><button class="v61rowOpen" data-689tierlist="${index}"><span class="v6collectionCovers">${covers || '<span class="v6collectionCover v6collectionEmpty">' + v623svg('gamepad') + '</span>'}</span><span class="v6collectionMeta"><strong>${esc(list.name)}</strong><small>${count} ${count === 1 ? 'game' : 'games'}</small></span><span class="v6collectionChevron" aria-hidden="true">›</span></button></article>`;
}
export function setTierListLibraryLayout(layout) {
    v6libraryLayout = layout === 'list' ? 'list' : 'grid';
    try {
        localStorage.setItem('playprint.rankingsTierListLayout.v1', v6libraryLayout);
    }
    catch { }
}
function v61listListCard(list) {
    const ids = [];
    for (const rank of Object.keys(v6colors)) {
        for (const id of list.tiers?.[rank] || [])
            if (!ids.includes(id) && ids.length < 4)
                ids.push(id);
    }
    const count = [...new Set([...Object.values(list.tiers || {}).flat(), ...(list.pool || [])])].length;
    const covers = ids.map(id => `<div class="v6collectionCover">${v6cover(id)}</div>`).join('');
    return `<article class="v61listRow"><button class="v61rowOpen" data-v6="listdetail:${esc(list.id)}"><div class="v6collectionCovers">${covers || '<div class="v6collectionCover v6collectionEmpty">' + v623svg('gamepad') + '</div>'}</div><span class="v6collectionMeta"><strong>${esc(list.name || 'Untitled Tier List')}</strong><small>${count} ${count === 1 ? 'game' : 'games'}</small></span><span class="v6collectionChevron" aria-hidden="true">›</span></button>${v6b('listmenu:' + list.id, '<svg aria-label="More options" viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>')}</article>`;
}
function v61listCard(list) {
    const count = [...new Set([...Object.values(list.tiers || {}).flat(), ...(list.pool || [])])].length;
    const action = `listdetail:${list.id}`;
    const management = v6b('listmenu:' + list.id, '<svg aria-label="More options" viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>');
    return `<article class="v61listCard"><button class="v61listOpen" data-v6="${esc(action)}">${v61tierPreview(list)}<strong>${esc(list.name || 'Untitled Tier List')}</strong><small>${count} ${count === 1 ? 'game' : 'games'}</small></button>${management}</article>`;
}
function v6categoryChoices(selected, shared = false) {
    const attr = shared ? 'data-689category-choice' : 'data-v6category-choice';
    const choices = [];
    groups.forEach((group, i) => {
        choices.push({ value: `g${i}`, label: `${group.name} Overall`, icon: categoryIcons[i]?.[0] || 'gamepad' });
        group.items.forEach((label, j) => choices.push({ value: `d${i}:${j}`, label, icon: categoryIcons[i]?.[j] || 'gamepad' }));
    });
    return `<div class="v6categorySummary"><small>Rank games by individual ratings.</small><button class="v6categoryCurrent" ${shared ? 'data-689category-open' : 'data-v6="category-open"'}>${v623svg('chart')}<span>${esc(choices.find(x => x.value === selected)?.label || 'Choose category')}</span><b aria-hidden="true">⌄</b></button></div>`;
}
function openCategoryDialog(selected, shared = false) {
    v6categoryDialog?.close();
    const choices = [];
    groups.forEach((group, i) => {
        choices.push({ value: `g${i}`, label: `${group.name} Overall`, icon: categoryIcons[i]?.[0] || 'gamepad' });
        group.items.forEach((label, j) => choices.push({ value: `d${i}:${j}`, label, icon: categoryIcons[i]?.[j] || 'gamepad' }));
    });
    const choiceAttr = shared ? 'data-689category-choice' : 'data-v6category-choice';
    const dialog = v6categoryDialog = v61dialog(`<h3>Choose a ranking category</h3><div class="v6categoryGrid">${choices.map(item => `<button class="popular-sort-button" ${choiceAttr}="${item.value}" aria-pressed="${selected === item.value}">${v623svg(item.icon)}<span>${esc(item.label)}</span></button>`).join('')}</div><div class="popular-sort-actions"><button data-category-close>Close</button></div>`);
    dialog.classList.add('pp64dialog', 'v624tip', 'v6categoryDialog');
    dialog.addEventListener('click', event => {
        const target = event.target;
        if (target.closest('[data-category-close]'))
            dialog.close();
        const button = target.closest(`[${choiceAttr}]`);
        if (!button)
            return;
        if (shared)
            selectSharedRank(undefined, undefined, button.dataset['689categoryChoice']);
        else
            v6category = button.dataset['v6categoryChoice'] || v6category;
        dialog.close();
        render();
    });
}
export function openSharedCategoryDialog() { openCategoryDialog(sharedCategory, true); }
export const v6cover = (id, sel = false) => {
    const { name, url } = pp666Info(id);
    return `<div class="v6cover ${sel ? 'selected' : ''}"><span class="v623placeholder">${v623svg('gamepad')}<span>${gameTitle(id, name)}</span></span>${pp666Image(id, name, url)}${sel ? '<b class="v6check">✓</b>' : ''}</div>`;
};
const v6tile = (id, action = '', sel = false, drag = '') => `<div class="v6tile" ${drag ? `data-v6drag="${esc(id)}" data-v6zone="${drag}"` : ''}>${action ? v6b(action, v6cover(id, sel)) : v6cover(id, sel)}<span>${gameTitle(id, v6game(id).name)}</span></div>`;
function v6scopeUI() {
    return `<small class="muted">${tierLists.v6tab === 'custom' && v6mode === 'tier' ? 'Select games from' : 'Rank by'}</small><div class="v6scope"><div class="v6tabs">${v6b('scope:', 'Full Library', !v6scope)}${v6b('scope:' + (v6scope || v6collections[0]?.id || 'none'), 'Collection', !!v6scope)}</div><div class="v62scopefold ${v6scope ? 'open' : ''}"><div><select data-v6select="scope" ${v6scope ? '' : 'disabled'}><option value="none">Select collection</option>${v6collections.map((c) => `<option value="${esc(c.id)}" ${v6scope === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div></div></div>`;
}
function v6rankData() {
    let a = combined().filter((x) => !v6scope || v6col(v6scope)?.games.includes(x.id));
    if (v6mode !== 'cat')
        return a;
    return a
        .map((x) => {
        let k = v6category, i = +k[1], j = +k.split(':')[1], values = x.reviews.flatMap((r) => {
            if (!r.deep)
                return [];
            if (k[0] === 'd')
                return r.expanded[i] && num(r.details[i][j]) ? [r.details[i][j]] : [];
            if (!r.expanded[i])
                return num(r.direct[i]) ? [r.direct[i]] : [];
            let a = r.details[i].filter(num);
            return a.length ? [a.reduce((s, v) => s + v, 0) / a.length] : [];
        });
        return { ...x, score: values.length ? (20 * values.reduce((s, v) => s + v, 0)) / values.length : null };
    })
        .filter((x) => x.score !== null)
        .sort((a, b) => b.score - a.score);
}
function v6row(id, n, drag = '', action = '') {
    let sc = v6score(id);
    return `<div class="v6rankrow" ${drag ? `data-v6drag="${esc(id)}" data-v6zone="${drag}"` : ''}>${v6cover(id)}<strong>${gameTitle(id, v6game(id).name)}</strong>${num(n) ? `<span class="v6score" style="${scoreStyle(n)}">${fmt(n)}</span>` : ''}${action ? `<button class="pp642pencil" data-v6="${esc(action)}" aria-label="Change tier assignment">${pp64svg('M4 20l4-1L20 7l-3-3L5 16z M14 7l3 3')}</button>` : ''}</div>`;
}
function v6sharedRow(id, n, latestReviews) {
    const post = latestReviews.get(id);
    const reviewId = post ? post.local ? post.id : 'public:' + post.authorId + ':' + (post.postId || post.gameId + ':' + post.time + ':' + post.type) : '';
    return `<div class="v6rankrow"><button class="v6publicGame" data-656game="${esc(id)}" data-name="${esc(v6game(id).name)}">${v6cover(id)}<strong>${gameTitle(id, v6game(id).name)}</strong></button>${num(n) ? `<span class="v6score" style="${scoreStyle(n)}">${fmt(n)}</span>` : ''}${reviewId ? `<button class="v6publicReview" data-656detail="${esc(reviewId)}">Review</button>` : ''}</div>`;
}
function v6tiers(a, custom = false, source, publicPosts) {
    const scores = source ? new Map(a.map(row => [row.id, row.score])) : undefined;
    return `<div class="v6tabs v6nav v6tiernav">${v624title ? `<h2 class="v624title">${esc(v624title)}</h2>` : ''}${Object.keys(v6colors)
        .map((t) => v6b('jump:' + t, `<b style="color:${v6colors[t]}">${t}</b>`))
        .join('')}</div>${Object.keys(v6colors)
        .map((t) => {
        let items = source
            ? (source.tiers[t] || []).map(id => ({ id, score: scores?.get(id) ?? null }))
            : custom
                ? tierLists.v6draft.tiers[t].map((id) => ({ id, score: null }))
                : v624selected && tierLists.v6tab === 'auto'
                    ? (v6saved.find((x) => x.id === v624selected)?.tiers[t] || []).map((id) => ({ id, score: null }))
                    : a.filter((x) => tier(x.score) === t);
        return `<section class="v6tier" id="v6tier${t}"><div class="v6tierhead" style="--tier:${v6colors[t]};background:${v6colors[t]}"><b class="v61letter ${t === 'S' ? 'v61gold' : ''}">${t}</b><small>${items.length ? items.length + (items.length === 1 ? ' game' : ' games') : 'No games'}</small></div><div class="v6wide" ${publicPosts ? '' : `data-v6drop="${t}"`}>${items.map((x) => publicPosts ? v6sharedRow(x.id, x.score, publicPosts) : v6row(x.id, x.score, custom ? t : '', custom ? 'assign:' + x.id : '')).join('') || (!custom ? '<small class="muted">No games</small>' : '')}${custom ? v6b('addtier:' + t, '＋') : ''}</div></section>`;
    })
        .join('')}`;
}
function v625uniqueId() {
    let id = v6id();
    while (v6saved?.some(x => x.id === id) || v625drafts?.some(x => x.id === id))
        id = v6id();
    return id;
}
export function v6newDraft() {
    return {
        id: v625uniqueId(),
        name: '',
        tiers: Object.fromEntries(Object.keys(v6colors).map((t) => [t, []])),
        pool: [],
    };
}
let pickerRows = null;
function pickerTiles(rows) {
    return rows.map(g => '<div class="v6tile"><button data-v6="pick:' + esc(g.id) + '" aria-label="' + esc(g.name) + '">' + v6cover(g.id, tierLists.v6pick.ids.includes(g.id)) + '</button></div>').join('');
}
function v6picker() {
    let ids = v6games().filter((g) => (!tierLists.v6pick.scope || v6col(tierLists.v6pick.scope)?.games.includes(g.id)) &&
        (!v6query.trim() || relevance(g.name, v6query) > 0));
    const selected = tierLists.v6pick.ids.length;
    const label = selected === 0 ? 'Add Games' : `Add ${selected} ${selected === 1 ? 'Game' : 'Games'}`;
    return `<div class="v6 v6gamePicker v6hasPicker"><h3>Select Games</h3>${tierLists.v6pick.type !== 'collection' ? `<div class="v6pickerImport"><button data-v624="import">${v623svg('folder')} Import from GameShelf ›</button><button data-v624="allgames">Full Library</button></div>` : ''}<div class="v61pickerProxy" hidden>${v6b('pickcancel', 'Cancel')}<button data-v6="pickdone" class="on" ${selected ? '' : 'disabled'}>${label}</button></div><input id="v6search" placeholder="Search games" value="${esc(v6query)}"><div id="v6results" class="v6grid" style="grid-template-columns:repeat(4,minmax(0,1fr))">${pickerTiles(v6query.trim() && pickerRows ? pickerRows : ids)}</div></div>`;
}
function v624LegacyRank() {
    if (tierLists.v6pick)
        return v6picker();
    let a = v6rankData();
    return `<div class="v6"><div class="v6tabs">${[
        ['tier', '▤ Tier List'],
        ['all', '♜ All Time'],
        ['cat', '▥ Categories'],
    ]
        .map(([k, n]) => v6b('mode:' + k, n, v6mode === k))
        .join('')}</div>${v6mode === 'tier'
        ? `<div class="v6tabs">${[
            ['auto', 'ϟ Automatic'],
            ['custom', '⚙ Custom'],
            ['saved', '▣ Saved'],
        ]
            .map(([k, n]) => v6b('tab:' + k, n, tierLists.v6tab === k))
            .join('')}</div>`
        : ''}${v6mode === 'tier' && tierLists.v6tab === 'saved' ? v6saved.map((x) => v61savedRow(x)).join('') || '<p>No saved tier lists.</p>' : v6scopeUI() + (v6mode === 'tier' && tierLists.v6tab === 'custom' ? `${v61title()}<div class="v6tabs v61actions">${v6b('addcustom', 'Add Games')}${v6b('finishlist', 'Finish Editing')}${v6b('newlist', '＋ New Tier List')}</div><div class="v625syncStatus" role="status" aria-live="polite"></div>${v6tiers([], true)}<h3>Unassigned Games</h3><small>Tap a game to assign it to a tier.</small><div class="v6grid">${tierLists.v6draft.pool.map((id) => v6tile(id, 'assign:' + id)).join('')}</div>` : v6mode === 'tier' ? v6tiers(a) : `${v6mode === 'cat' ? `<select data-v6select="category">${groups.map((g, i) => `<option value="g${i}" ${v6category === 'g' + i ? 'selected' : ''}>${g.name} Overall</option>${g.items.map((n, j) => `<option value="d${i}:${j}" ${v6category === `d${i}:${j}` ? 'selected' : ''}>${n}</option>`).join('')}`).join('')}</select>` : ''}${a.map((x, i) => `<div class="row"><span>${i + 1}</span><div style="flex:1">${v6row(x.id, x.score)}</div></div>`).join('') || '<p>No rated games for this selection.</p>'}`)}</div>`;
}
export function v6Shelf() {
    if (v6layout === 'grid')
        v6layout = 'shelf';
    if (tierLists.v6pick)
        return v6picker();
    let c = v6col(v6cid);
    if (v6screen === 'detail' && c) {
        let ids = [...c.games];
        if (v6sort === 'az')
            ids.sort((a, b) => v6game(a).name.localeCompare(v6game(b).name));
        if (v6sort === 'high' || v6sort === 'low')
            ids.sort((a, b) => ((v6score(b) ?? -1) - (v6score(a) ?? -1)) * (v6sort === 'high' ? 1 : -1));
        return `<div class="v6"><div class="v6collectionHeading"><h2>${esc(c.name)}</h2><button data-v6="colmenu" aria-label="Collection options">${pp64svg('M5 12h.1M12 12h.1M19 12h.1')}</button></div><small>${ids.length} games · ${ids.filter((id) => num(v6score(id))).length} reviewed</small><div class="pp642colbar v6collectionActions"><button data-v6="addcol" class="v6shelfAction">${pp64svg('M12 4v16M4 12h16')}<span>Add Games</span></button><button data-v6="colrank:all" class="v6shelfAction">${pp64svg('M5 4h14v5q0 6-7 6T5 9z M12 15v5M8 20h8')}<span>Rankings</span></button></div><button data-v6="colrank:custom" class="v624maker v6collectionCreate">${v623svg('layers')}<span>Create Tier List</span></button><select data-v6select="sort">${[
            ['manual', 'Custom Order'],
            ['high', 'Highest Rated'],
            ['low', 'Lowest Rated'],
            ['az', 'Alphabetical'],
        ]
            .map(([k, n]) => `<option value="${k}" ${v6sort === k ? 'selected' : ''}>${n}</option>`)
            .join('')}</select>${v6sort === 'manual'
            ? `<div class="v6display"><small style="color:#d9b34d">Display Shelf · First ${v61count()} games</small><div class="v6grid v61featured">${ids
                .slice(0, v61count())
                .map((id) => v6tile(id, 'removecol:' + id, false, 'collection'))
                .join('')}</div></div><small>Hold and rearrange games to choose which appear on your Game Shelf.</small>`
            : ''}<div class="v6grid v62collectiongrid">${ids
            .slice(v6sort === 'manual' ? v61count() : 0)
            .map((id) => v6tile(id, 'removecol:' + id, false, v6sort === 'manual' ? 'collection' : ''))
            .join('')}</div></div>`;
    }
    return `<div class="v6"><h2 class="v6pageTitle">GameShelf</h2><button class="v624maker v6createCollection" data-v6="newcol">${v623svg('plus')}<span>Create Collection</span></button><h3 class="v6sectionTitle">My Collections</h3><div class="v6shelves v6collectionList">${v6collections
        .map((c) => `<div class="v6collectionDrag" data-v6drag="${esc(c.id)}" data-v6zone="shelves">${v61collectionCard(c.name, c.games, 'opencol:' + c.id)}</div>`)
        .join('') || '<p class="muted">Create your first collection.</p>'}</div></div>`;
}
function v6refresh() {
    let y = window.scrollY;
    render();
    window.scrollTo(0, y);
    v61scroll();
}
function v6openPicker(type, ids = [], scope = '') {
    tierLists.v6pick = { type, ids: [...ids], scope };
    v6query = '';
    pickerRows = null;
    v6refresh();
}
let v6hold = null;
let v6suppress = false;
const v61count = () => 4;
function v61title() {
    return tierLists.v61editing || !tierLists.v6draft.name
        ? `<div class="v61name"><input id="v6listname" placeholder="Name your tier list" value="${esc(tierLists.v6draft.name)}">${v6b('titleconfirm', '✓', true)}</div>`
        : `<div class="v61name"><h2>${esc(tierLists.v6draft.name)}</h2>${v6b('titleedit', '✎')}</div>`;
}
function v61place(id, t) {
    if (tierLists.v6draft.tiers[t].includes(id))
        return;
    Object.keys(v6colors).forEach((k) => (tierLists.v6draft.tiers[k] = tierLists.v6draft.tiers[k].filter((x) => x !== id)));
    tierLists.v6draft.pool = tierLists.v6draft.pool.filter((x) => x !== id);
    tierLists.v6draft.tiers[t].push(id);
    v6save();
}
function v61animatePlacement(ghost, from, dest, color) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        ghost.remove();
        return;
    }
    const q = dest.getBoundingClientRect();
    ghost.classList.add('v6ghost');
    Object.assign(ghost.style, {
        left: from.left + 'px',
        top: from.top + 'px',
        width: from.width + 'px',
        height: from.height + 'px',
        transform: 'none',
    });
    document.body.append(ghost);
    ghost.animate([
        { transform: 'scale(1)' },
        { transform: `translate(${q.left - from.left}px,${q.top - from.top}px) scale(.8)` },
    ], { duration: 480, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => {
        ghost.remove();
        dest.classList.add('v6flash');
        for (let i = 0; i < 18; i++) {
            let p = document.createElement('i');
            p.className = 'v61particle';
            p.style.cssText = `left:${Math.max(10, Math.min(innerWidth - 10, q.left + q.width / 2))}px;top:${Math.max(10, Math.min(innerHeight - 10, q.top + q.height / 2))}px;background:${color}`;
            document.body.append(p);
            let a = (i * Math.PI) / 9;
            p.animate([
                { transform: 'translate(0,0)', opacity: 1 },
                { transform: `translate(${Math.cos(a) * 130}px,${Math.sin(a) * 130}px)`, opacity: 0 },
            ], { duration: 500 }).onfinish = () => p.remove();
        }
    };
}
function v61assign(id, b) {
    let source = b.closest('.v6rankrow,.v6tile')?.querySelector('.v6cover') || b;
    let r = source.getBoundingClientRect(), ghost = source.cloneNode(true);
    const assignedTier = Object.keys(v6colors).find(t => tierLists.v6draft?.tiers[t]?.includes(id));
    let d = v61dialog(`<h3>${gameTitle(id, v6game(id).name)}</h3><p>Assign to tier</p><div class="v61choices">${Object.keys(v6colors)
        .map((t) => `<button data-t="${t}" style="background:${v6colors[t]}">${t}</button>`)
        .join('')}</div>${assignedTier ? `<button class="v61returnUnassigned" data-return-unassigned>${v623svg('restart')}<span>Return to Unassigned</span></button>` : ''}<button class="ppStandaloneDismiss" data-close>Cancel</button>`);
    d.onclick = (e) => {
        const target = e.target.closest('[data-return-unassigned],[data-close],[data-t]');
        if (!target)
            return;
        if (target.hasAttribute('data-close')) {
            d.close();
            return;
        }
        if (target.hasAttribute('data-return-unassigned')) {
            const list = tierLists.v6draft;
            const assigned = list && Object.keys(v6colors).find(t => list.tiers[t]?.includes(id));
            if (!list || !assigned)
                return;
            list.tiers[assigned] = list.tiers[assigned].filter(gameId => gameId !== id);
            if (!list.pool.includes(id))
                list.pool.push(id);
            d.close();
            v625stash();
            v6refresh();
            return;
        }
        let t = target.dataset.t;
        if (!t)
            return;
        d.close();
        v61place(id, t);
        v6refresh();
        let dest = [...root.querySelectorAll('[data-v6drag]')].find((x) => x.dataset.v6drag === id && x.dataset.v6zone === t);
        if (!dest)
            return;
        v61animatePlacement(ghost, r, dest, v6colors[t]);
    };
}
function v61savedRow(x) {
    let id = x.cover || Object.values(x.tiers).flat()[0];
    return `<div class="v6rankrow v61saved" data-pp-list="${esc(x.id)}" tabindex="0" role="button">${id ? v6cover(id) : ''}<strong>${esc(x.name)}<small>${Object.values(x.tiers).flat().length} games</small></strong>${v6b('listmenu:' + x.id, '<svg aria-label="More options" viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>')}</div>`;
}
function v624OldView(id) {
    let x = v6saved.find((x) => x.id === id);
    if (!x)
        return;
    let d = v61dialog(`<h2>${esc(x.name)}</h2>${Object.keys(v6colors)
        .map((t) => `<h3 style="color:${v6colors[t]}">${t}</h3><div class="v6grid">${x.tiers[t].map((id) => v6tile(id)).join('') || 'No games'}</div>`)
        .join('')}<button data-close>Close</button>`);
    d.onclick = (e) => {
        if (e.target.hasAttribute('data-close'))
            d.close();
    };
}
function v626icon(a) {
    let paths = {
        View: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
        Edit: '<path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4"/>',
        'Change Cover': '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 17 6-6 4 4 3-3 5 5"/>',
        Download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
        Share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-4M9 14l6 4"/>',
        Delete: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
    };
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[a] || ''}</svg>`;
}
function v61menu(id) {
    let x = v6saved.find((x) => x.id === id);
    if (!x)
        return;
    let d = v61dialog(`<h3>${esc(x.name)}</h3><div class="v626menulist">${['View', 'Edit', 'Change Cover', 'Download', 'Share', 'Delete'].map((a) => `<button class="v625menu ${a === 'Delete' ? 'v626danger' : ''}" data-menu="${a}">${v626icon(a)}<span>${a}</span></button>`).join('')}</div><button class="v626cancel" data-menu="Cancel">Cancel</button>`);
    d.classList.add('v626menu');
    d.onclick = (e) => {
        let a = e.target.closest('[data-menu]')?.dataset.menu;
        if (!a)
            return;
        d.close();
        if (a === 'View')
            v61view(id);
        if (a === 'Edit') {
            v625stash();
            tierLists.v6draft = JSON.parse(JSON.stringify(x));
            v6activeSessionId = id;
            tierLists.v61editing = false;
            tierLists.v6tab = 'custom';
            v6libraryViewId = '';
            v624transition();
        }
        if (a === 'Share')
            shareTierList(id);
        if (a === 'Download')
            v61export(id);
        if (a === 'Delete') {
            let c = v61dialog('<h3>Delete tier list?</h3><p>Are you sure you want to delete this tier list? This cannot be undone.</p><div class="v626buttons"><button data-cancel>Cancel</button><button class="v626red" data-delete>Delete</button></div>');
            c.querySelector('[data-cancel]').onclick = () => c.close();
            c.querySelector('[data-delete]').onclick = () => {
                v6saved = v6saved.filter((y) => y.id !== id);
                if (v6activeSessionId === id) {
                    v6activeSessionId = '';
                    tierLists.v6draft = null;
                }
                v6save();
                c.close();
                v6refresh();
            };
        }
        if (a === 'Change Cover') {
            let c = v61dialog(`<h3>Choose cover</h3>${Object.values(x.tiers)
                .flat()
                .map((g, i) => `<button data-cover="${i}">${esc(v6game(g).name)}</button>`)
                .join('')}<button class="ppStandaloneDismiss" data-close>Cancel</button>`);
            c.onclick = (e) => {
                if (e.target.dataset.cover !== undefined) {
                    x.cover = Object.values(x.tiers).flat()[+e.target.dataset.cover];
                    v6save();
                    v6refresh();
                    c.close();
                }
                if (e.target.hasAttribute('data-close'))
                    c.close();
            };
        }
    };
}
async function v61export(id, share = false) {
    let x = typeof id === 'object' ? id : v6saved.find((x) => x.id === id);
    if (!x)
        return;
    let loading = v61dialog('<h3>Preparing tier list…</h3><p>Creating your image.</p><button data-cancel>Cancel</button>');
    loading.querySelector('button').onclick = () => loading.close();
    try {
        let file = await v626image(x);
        if (!loading.open)
            return;
        loading.close();
        await v625exportPreview(file, x.name, share);
    }
    catch (e) {
        if (loading.open) {
            loading.close();
            let d = v61dialog('<h3>Unable to create image</h3><p>Please try again.</p><button>Close</button>');
            d.querySelector('button').onclick = () => d.close();
        }
    }
}
function v61scroll() {
    let v = root.querySelector('.v6');
    let b = document.querySelector('.v61top');
    if (!v) {
        b?.remove();
        return;
    }
    if (!b) {
        b = document.createElement('button');
        b.className = 'v61top';
        b.innerHTML =
            '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11 L12 4 L19 11 M12 4 V20"/></svg>';
        b.setAttribute('aria-label', 'Return to top');
        b.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
        document.body.append(b);
    }
    b.hidden = window.scrollY < 280;
    let nav = v.querySelector('.v6nav');
    if (!nav)
        return;
    let navRect = nav.getBoundingClientRect();
    let navHeight = Math.ceil(navRect.height);
    if (v.style.getPropertyValue('--v621-nav-height') !== navHeight + 'px')
        v.style.setProperty('--v621-nav-height', navHeight + 'px');
    let top = navRect.bottom;
    let sections = [...v.querySelectorAll('.v6tier')];
    let active = sections[0];
    let prior = sections.find((sec) => sec.id === nav.dataset.active);
    let threshold = top + 12;
    for (let sec of sections) {
        let r = sec.getBoundingClientRect();
        if (r.top <= threshold)
            active = sec;
        let h = sec.querySelector('.v6tierhead');
        let on = h.classList.contains('compact');
        let portrait = !matchMedia('(min-width:760px), (orientation:landscape) and (min-width:600px)').matches;
        h.classList.toggle('compact', portrait && navRect.top <= 1 && r.top + 12 <= (on ? top + 10 : top + 2));
    }
    if (prior &&
        prior !== active &&
        Math.abs((sections.indexOf(active) > sections.indexOf(prior) ? active : prior).getBoundingClientRect().top -
            threshold) < 10)
        active = prior;
    if (active && nav.dataset.active !== active.id) {
        nav.dataset.active = active.id;
        nav
            .querySelectorAll('button')
            .forEach((b) => b.classList.toggle('on', active.id === 'v6tier' + b.dataset.v6.slice(5)));
    }
}
let oldCount;
// Touch uses non-passive touch events so scrolling remains native until pickup.
function v62start(e, x, y, id, touch) {
    let el = e.target.closest('[data-v6drag]');
    const assignButton = e.target.closest('[data-v6^="assign:"]');
    const tierGame = el?.dataset.v6zone === 'pool' || !!v6colors[el?.dataset.v6zone || ''];
    if (!el || (assignButton && !tierGame) || v6hold)
        return;
    const backlogHandle = e.target.closest('[data-656handle]');
    if (el.dataset.v6zone === 'backlog' && !backlogHandle)
        return;
    const previewMode = tierGame ? (el.dataset.v6zone === 'pool' ? 'cover' : 'card') : 'other';
    const preview = previewMode === 'cover' ? el.querySelector('.v6cover') || el : el;
    let r = preview.getBoundingClientRect();
    let h = (v6hold = { el, id: el.dataset.v6drag, zone: el.dataset.v6zone, x, y, cx: x, cy: y, r, pid: id, touch, angle: 0, goal: 0 });
    if (tierLists.v6draft && h.id) {
        const z = h.zone || '';
        h.originIndex = z === 'pool' ? tierLists.v6draft.pool.indexOf(h.id) : tierLists.v6draft.tiers[z]?.indexOf(h.id);
    }
    h.timer = setTimeout(() => {
        if (v6hold !== h || !el.isConnected)
            return;
        h.ghost = preview.cloneNode(true);
        h.ghost.classList.add('v6ghost');
        h.ghost.inert = true;
        h.ghost.querySelector('details[open]')?.removeAttribute('open');
        h.ghost.style.cssText = `left:${x - r.width / 2}px;top:${y - r.height / 2}px;width:${r.width}px;height:${r.height}px;transform-origin:50% 50%`;
        if (tierGame)
            h.ghost.querySelectorAll('[data-v6drag],[data-v6zone]').forEach(node => {
                node.removeAttribute('data-v6drag');
                node.removeAttribute('data-v6zone');
            });
        if (previewMode === 'card') {
            h.ghost.classList.add('v6ghostCard');
            h.ghost.style.backgroundColor = getComputedStyle(preview).backgroundColor;
            h.ghost.style.borderRadius = getComputedStyle(preview).borderRadius;
        }
        document.body.append(h.ghost);
        el.style.opacity = '.2';
        root.classList.add('v6dragActive');
        if (!touch)
            try {
                (backlogHandle || el).setPointerCapture(id);
            }
            catch { }
        navigator.vibrate?.(15);
        v62frame(h);
    }, 400);
}
function v62frame(h) {
    if (v6hold !== h || !h.ghost)
        return;
    h.angle += (h.goal - h.angle) * 0.25;
    h.goal *= 0.82;
    h.ghost.style.transform = `translate(${h.cx - h.x}px,${h.cy - h.y}px) rotate(${h.angle}deg) scale(1.05)`;
    const nav = root.querySelector('.bottomnav,.bottomNav,.v6nav');
    const bottomSafe = Math.max(96, (nav?.getBoundingClientRect().height || 58) + 28);
    const edge = 78;
    let speed = 0;
    if (h.cy < edge)
        speed = -Math.ceil(12 * Math.pow((edge - h.cy) / edge, 2));
    else if (h.cy > innerHeight - bottomSafe) {
        const range = Math.max(42, bottomSafe);
        speed = Math.ceil(12 * Math.pow((h.cy - (innerHeight - bottomSafe)) / range, 2));
    }
    if (speed)
        window.scrollBy(0, speed);
    const isCustomEditor = tierLists.v6tab === 'custom' && !!tierLists.v6draft;
    if (isCustomEditor && !['collection', 'shelves', 'backlog'].includes(h.zone || '')) {
        const under = document.elementFromPoint(h.cx, h.cy);
        const item = under?.closest('[data-v6drag]');
        const tier = under?.closest('.v6tier');
        const drop = item?.closest('[data-v6drop]') || under?.closest('[data-v6drop]') || tier?.querySelector('[data-v6drop]');
        const zone = drop?.dataset.v6drop;
        const validZone = zone === 'pool' || (!!zone && !!v6colors[zone]);
        const candidates = validZone
            ? [...root.querySelectorAll(`[data-v6drag][data-v6zone="${zone}"]`)].filter(el => el !== h.el)
            : [];
        root.querySelectorAll('.v6drop-active,.v6drop-insert').forEach(el => el.classList.remove('v6drop-active', 'v6drop-insert'));
        h.dropTarget = undefined;
        h.target = undefined;
        h.insertIndex = undefined;
        if (validZone && drop) {
            h.dropTarget = drop;
            h.target = item && item.dataset.v6zone === zone && item !== h.el ? item : undefined;
            drop.classList.add('v6drop-active');
            if (h.target) {
                const rect = h.target.getBoundingClientRect();
                const horizontal = matchMedia('(min-width:760px), (orientation:landscape) and (min-width:600px)').matches;
                const nearRow = Math.abs(h.cy - (rect.top + rect.height / 2)) < rect.height / 2;
                const after = horizontal && nearRow ? h.cx > rect.left + rect.width / 2 : h.cy > rect.top + rect.height / 2;
                h.target.dataset.dropAfter = after ? 'true' : 'false';
                h.target.classList.add('v6drop-insert');
                const index = candidates.indexOf(h.target);
                h.insertIndex = Math.max(0, index + (after ? 1 : 0));
            }
            else
                h.insertIndex = item === h.el ? Math.max(0, h.originIndex || 0) : candidates.length;
        }
    }
    else {
        const candidates = [...root.querySelectorAll('[data-v6drag]')].filter(el => el.dataset.v6zone === h.zone);
        let target = document.elementFromPoint(h.cx, h.cy)?.closest('[data-v6drag]');
        if (target && target !== h.el && target.dataset.v6zone === h.zone && target !== h.target) {
            h.target = target;
            let from = candidates.indexOf(h.el), to = candidates.indexOf(target);
            candidates.forEach((el, i) => {
                el.style.transition = 'transform 160ms ease';
                el.style.transform = i !== from && i >= Math.min(from, to) && i <= Math.max(from, to)
                    ? h.zone === 'collection' ? `translateX(${from < to ? -12 : 12}px)` : `translateY(${from < to ? -8 : 8}px)`
                    : '';
            });
        }
    }
    h.raf = requestAnimationFrame(() => v62frame(h));
}
function v62move(e, x, y) {
    let h = v6hold;
    if (!h)
        return;
    if (!h.ghost) {
        if (Math.hypot(x - h.x, y - h.y) > 10) {
            clearTimeout(h.timer);
            v6hold = null;
        }
        return;
    }
    if (e.cancelable)
        e.preventDefault();
    h.goal = Math.max(-9, Math.min(9, ((h.x - h.r.left) / h.r.width - 0.5) * (y - h.cy) * 0.8 - (x - h.cx) * 0.15));
    h.cx = x;
    h.cy = y;
}
function v62end(cancel = false) {
    let h = v6hold;
    if (!h)
        return;
    v6hold = null;
    clearTimeout(h.timer);
    cancelAnimationFrame(h.raf);
    const dragGhost = h.ghost;
    const releaseCover = dragGhost?.querySelector('.v6cover');
    const placementGhost = releaseCover ? releaseCover.cloneNode(true) : dragGhost;
    const releaseRect = releaseCover?.getBoundingClientRect() || dragGhost?.getBoundingClientRect();
    h.ghost?.remove();
    h.el.style.opacity = '';
    root.classList.remove('v6dragActive');
    root.querySelectorAll('[data-v6drag]').forEach(x => {
        x.style.transform = '';
        x.style.transition = '';
        x.classList.remove('v6drop-insert');
        delete x.dataset.dropAfter;
    });
    root.querySelectorAll('[data-v6drop]').forEach(x => x.classList.remove('v6drop-active'));
    if (!h.ghost)
        return;
    v6suppress = true;
    setTimeout(() => (v6suppress = false), 350);
    if (cancel)
        return;
    if (h.zone === 'backlog') {
        const target = document.elementFromPoint(h.cx, h.cy)?.closest('[data-v6zone="backlog"]');
        if (!target || !h.el.isConnected || target === h.el)
            return;
        moveBacklogGame(h.id, target.dataset.v6drag);
        return;
    }
    let placed = false;
    if (tierLists.v6tab === 'custom' && tierLists.v6draft && !['collection', 'shelves'].includes(h.zone || '')) {
        const targetZone = h.dropTarget?.dataset.v6drop;
        if (!targetZone || !(targetZone === 'pool' || v6colors[targetZone]) || h.insertIndex === undefined)
            return;
        const list = tierLists.v6draft;
        const source = h.zone === 'pool' ? list.pool : list.tiers[h.zone || ''];
        if (!source || !source.includes(h.id))
            return;
        Object.keys(v6colors).forEach(t => { list.tiers[t] = list.tiers[t].filter(id => id !== h.id); });
        list.pool = list.pool.filter(id => id !== h.id);
        const finalList = targetZone === 'pool' ? list.pool : list.tiers[targetZone];
        const at = Math.max(0, Math.min(h.insertIndex, finalList.length));
        finalList.splice(at, 0, h.id);
        v625stash();
        v6refresh();
        placed = true;
    }
    else {
        if (!h.target)
            return;
        let a = h.zone === 'collection' ? v6col(v6cid).games : h.zone === 'shelves' ? v6collections : tierLists.v6draft.tiers[h.zone];
        let idx = a.findIndex((x) => (typeof x === 'string' ? x : x.id) === h.id);
        let dest = a.findIndex((x) => (typeof x === 'string' ? x : x.id) === h.target.dataset.v6drag);
        if (idx < 0 || dest < 0 || idx === dest)
            return;
        a.splice(dest, 0, a.splice(idx, 1)[0]);
        v6save();
        v6refresh();
        placed = true;
    }
    if (!placed)
        return;
    let el = [...root.querySelectorAll('[data-v6drag]')].find(x => x.dataset.v6drag === h.id && (x.dataset.v6zone === h.zone || x.dataset.v6zone === h.dropTarget?.dataset.v6drop));
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const destinationZone = h.dropTarget?.dataset.v6drop;
    const assignedAcrossZones = tierLists.v6tab === 'custom' && destinationZone && destinationZone !== h.zone;
    const destinationCover = el?.querySelector('.v6cover') || el;
    if (assignedAcrossZones && placementGhost && releaseRect && destinationCover) {
        const color = v6colors[destinationZone] || getComputedStyle(document.documentElement).getPropertyValue('--themeAccent').trim() || '#888';
        v61animatePlacement(placementGhost, releaseRect, destinationCover, color);
    }
    else if (!reducedMotion) {
        el?.classList.add('v6flash');
        el?.animate([{ transform: 'scale(1.06)' }, { transform: 'scale(.98)' }, { transform: 'scale(1)' }], { duration: 240 });
    }
}
// V6.2.4: ranking navigation and first-visit tips, independent of review scoring.
let v625drafts;
let v6activeSessionId = '';
let v624selected = '';
let v624title = '';
export function v624transition() {
    render();
    window.scrollTo(0, 0);
    let el = root.querySelector('.v6');
    if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        el.animate([
            { transform: 'translateX(24px)', opacity: 0 },
            { transform: 'translateX(0)', opacity: 1 },
        ], { duration: 240, easing: 'ease-out' });
    v61scroll();
}
function v61view(id) {
    if (!v6saved.some((x) => x.id === id))
        return;
    v624selected = '';
    tierLists.v6tab = 'saved';
    v6mode = 'tier';
    v6scope = '';
    v6libraryViewId = id;
    v624transition();
}
function v624scope() {
    return `<div class="v6scope"><div class="v6tabs v624sources">${v6b('scope:', 'Full Library', !v6scope && !v624selected)}${v6b('scope:' + (v6scope || v6collections[0]?.id || 'none'), 'GameShelf', !!v6scope && !v624selected)}</div><div class="v62scopefold ${v6scope ? 'open' : ''}"><div><select data-v6select="scope" ${v6scope ? '' : 'disabled'}><option value="none">Select GameShelf</option>${v6collections.map((c) => `<option value="${esc(c.id)}" ${v6scope === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div></div></div>`;
}
export function v6Rank() {
    if (tierLists.v6pick)
        return v6picker();
    v624title = '';
    if (tierLists.v6tab === 'saved' && v6mode === 'cat') {
        const a = v6rankData();
        return `<div class="v6 v6customLibrary"><button class="v6libraryBack" data-v6="ranklibrary">‹ Tier Lists</button><h3 class="v6sectionTitle">Category Rankings</h3>${v6categoryChoices(v6category)}${a.map((x, i) => `<div class="row"><span>${i + 1}</span><div style="flex:1">${v6row(x.id, x.score)}</div></div>`).join('') || '<p>No rated games for this selection.</p>'}</div>`;
    }
    if (tierLists.v6tab === 'saved' && v6mode === 'tier') {
        const selected = v6saved.find(list => list.id === v6libraryViewId);
        if (v6libraryViewId === 'auto') {
            v6shareItems.set('auto', v6automaticList(v6rankData()));
            return `<div class="v6 v6customLibrary"><button class="v6libraryBack" data-v6="backlibrary">‹ Tier Lists</button><div class="v6automaticDetailHead"><span class="v61automaticLabel">Automatic Tier List</span><button class="pp631share" data-v6="share-auto">Share</button></div><h2>My Reviewed Games Tier List</h2><small>Games are automatically ranked by review scores.</small>${v6tiers(v6rankData())}</div>`;
        }
        if (selected)
            return `<div class="v6 v6customLibrary"><button class="v6libraryBack" data-v6="backlibrary">‹ Tier Lists</button><div class="v6automaticDetailHead"><h2>${esc(selected.name)}</h2><button class="pp631share" data-v6="share-list:${esc(selected.id)}">Share</button></div><small>${[...new Set(Object.values(selected.tiers || {}).flat())].length} ${Object.values(selected.tiers || {}).flat().length === 1 ? 'game' : 'games'}</small>${v6tiers([], false, selected)}<button class="v624maker v6libraryBackAction" data-v6="backlibrary">Back to Tier Lists</button></div>`;
        const savedLists = v6saved.map(list => v61listCard(list)).join('');
        const allLists = v6libraryLayout === 'grid'
            ? `<div class="v61listGrid">${v61autoCard()}${savedLists}</div>`
            : `<div class="v61listRows">${v61autoRow()}${v6saved.map(v61listListCard).join('')}</div>`;
        return `<div class="v6 v6customLibrary"><button class="v624maker v6libraryCreate" data-v624="create-new">${v623svg('plus')}<span>Create Tier List</span></button><button class="v6libraryCategory" data-v6="rankcategory">${v623svg('zap')}<span>Rank by Category</span></button><div class="v6librarySectionHead"><h3 class="v6sectionTitle">Tier Lists</h3><div class="v6libraryViews" role="group" aria-label="Tier list display"><button data-v6="libraryview:grid" aria-label="Grid view" aria-pressed="${v6libraryLayout === 'grid'}">${v623svg('grid')}</button><button data-v6="libraryview:list" aria-label="List view" aria-pressed="${v6libraryLayout === 'list'}">${v623svg('list')}</button></div></div>${allLists}${!savedLists ? '<p class="muted v61empty">No custom tier lists yet. Create one to get started.</p>' : ''}</div>`;
    }
    if (tierLists.v6tab === 'custom' && v6mode === 'tier') {
        tierLists.v6draft ||= v6newDraft();
        return `<div class="v6 v6tierEditor">${v61title()}<div class="v6tabs v61actions">${v6b('addcustom', 'Add Games')}${v6b('finishlist', 'Finish Editing')}<button class="pp631clear" data-pp631="clear"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 1 3 6.7M3 12V5m0 7h7"/></svg>Clear List</button></div><div class="v625syncStatus" role="status" aria-live="polite"></div>${tierLists.v6draft.pool.length ? `<h3>Unassigned Games</h3><small>Tap a game to assign it to a tier.</small><div class="v6grid v6poolDrop" data-v6drop="pool">${tierLists.v6draft.pool.map((id) => v6tile(id, 'assign:' + id, false, 'pool')).join('')}</div>` : `<div class="v6poolDrop" data-v6drop="pool" aria-label="Unassigned games"></div>`}${v6tiers([], true)}</div>`;
    }
    if (tierLists.v6tab === 'auto' && !v6scope && !v624selected) {
        tierLists.v6tab = 'saved';
        v6libraryViewId = '';
        return v6Rank();
    }
    let a = v6rankData(), saved = v6saved.find((x) => x.id === v624selected);
    if (!saved)
        v624selected = '';
    v624title =
        v6mode === 'tier'
            ? saved?.name || (v6col(v6scope) ? v6col(v6scope).name + ' Tier List' : 'My Reviewed Games Tier List')
            : '';
    const autoDetail = v6tabAuto() && v6mode === 'tier';
    if (autoDetail)
        v6shareItems.set('auto', v6automaticList(a));
    if (saved)
        return `<div class="v6 v6customLibrary"><button class="v6libraryBack" data-v6="library">‹ Tier Lists</button><div class="v61automaticDetailHead"><h2>${esc(saved.name)}</h2><button class="pp631share" data-v6="share-list:${esc(saved.id)}">Share</button></div><small>${Object.values(saved.tiers || {}).flat().length} ${Object.values(saved.tiers || {}).flat().length === 1 ? 'game' : 'games'}</small>${v6tiers([], false, saved)}</div>`;
    return `<div class="v6 v6customLibrary">${v6scope ? `<button class="v6libraryBack" data-v6="shelfback">‹ GameShelf</button><span class="v61automaticLabel">Automatic Tier List</span><h2 class="v6automaticTitle">${esc(v624title)}</h2><small>Games are automatically ranked by review scores.</small>${v6tiers(a)}` : `<div class="v6librarySectionHead"><h3 class="v6sectionTitle">Automatic Tier List</h3></div>${v6tiers(a)}`}</div>`;
}
function v6tabAuto() { return tierLists.v6tab === 'auto'; }
function v61shareSaveFailure(key) {
    const dialog = v61dialog('<h3>Unable to confirm save</h3><p>Your tier list remains open. Try saving again before sharing its image.</p><div class="v626buttons"><button data-cancel>Keep Editing</button><button data-retry>Retry Save</button></div>');
    const cancel = dialog.querySelector('[data-cancel]');
    const retry = dialog.querySelector('[data-retry]');
    cancel.onclick = () => dialog.close();
    retry.onclick = async () => {
        retry.disabled = true;
        retry.textContent = 'Saving…';
        dialog.close();
        await shareTierList(key);
    };
}
async function v61shareOwned(key) {
    if (key === 'auto') {
        const automatic = v6shareItems.get('auto');
        if (automatic)
            await v61export(automatic, true);
        return;
    }
    let list = tierLists.v6draft?.id === key ? tierLists.v6draft : v6saved.find(item => item.id === key);
    if (!list)
        return;
    if (tierLists.v6draft?.id === key && !v625storeActive()) {
        v61shareSaveFailure(key);
        return;
    }
    list = v6saved.find(item => item.id === key) || list;
    const saving = v61dialog('<h3>Saving tier list…</h3><p>Your editing session will stay open.</p><button data-cancel>Cancel</button>');
    saving.querySelector('[data-cancel]').onclick = () => saving.close();
    const saved = await pp680FlushNow('playprint.tierlists.v6');
    if (!saving.open)
        return;
    saving.close();
    if (!saved) {
        v61shareSaveFailure(key);
        return;
    }
    const latest = v6saved.find(item => item.id === key) || list;
    await v61export(latest, true);
}
export function shareTierList(key) {
    const list = v6shareItems.get(key) || v6saved.find(item => item.id === key) ||
        (tierLists.v6draft?.id === key ? tierLists.v6draft : undefined);
    if (!list)
        return;
    if (key.startsWith('public:')) {
        void v61export(list, true);
        return;
    }
    void v61shareOwned(key);
}
export function resetRankingsView() {
    v6mode = 'tier';
    v6scope = '';
    tierLists.v6tab = 'saved';
    v624selected = '';
    v6libraryViewId = '';
}
let sharedRankMode = 'tier';
let sharedTierList = 'library';
let sharedCategory = 'g0';
let sharedCollectionIndex = '';
export function resetSharedCollections() {
    sharedCollectionIndex = '';
}
export function selectSharedCollection(index) {
    sharedCollectionIndex = index;
}
export function resetSharedRank() {
    sharedRankMode = 'tier';
    sharedTierList = 'library';
    sharedCategory = 'g0';
}
export function selectSharedRank(mode, list, category) {
    if (mode && ['tier', 'cat'].includes(mode))
        sharedRankMode = mode;
    if (list !== undefined)
        sharedTierList = list;
    if (category && /^(?:overall|g\d+|d\d+:\d+)$/.test(category))
        sharedCategory = category;
}
function sharedRankRows(posts, category) {
    const value = (post) => {
        if (category === 'overall') {
            const scoreValue = post.finalScore ?? post.score;
            return typeof scoreValue === 'number' && Number.isFinite(scoreValue) ? scoreValue : null;
        }
        const groupIndex = Number(category.slice(1).split(':')[0]);
        const itemIndex = category.includes(':') ? Number(category.split(':')[1]) : null;
        const group = post.breakdown?.groups?.[groupIndex];
        if (!group)
            return null;
        if (itemIndex !== null) {
            const item = group.items?.[itemIndex];
            return typeof item === 'number' && Number.isFinite(item) ? item * 20 : null;
        }
        const items = group.items?.filter((item) => typeof item === 'number' && Number.isFinite(item)) || [];
        if (items.length)
            return items.reduce((sum, item) => sum + item, 0) / items.length * 20;
        const direct = typeof group.direct === 'number' ? group.direct : group.rate;
        return typeof direct === 'number' && Number.isFinite(direct) ? direct * 20 : null;
    };
    const perGame = new Map();
    for (const post of posts.filter(post => post.type === 'review')) {
        const valueForPost = value(post);
        if (valueForPost === null)
            continue;
        const id = post.gameId || post.name || '';
        if (!id)
            continue;
        const entry = perGame.get(id) || { values: [], latest: post.time };
        entry.values.push(valueForPost);
        entry.latest = Math.max(entry.latest, post.time);
        perGame.set(id, entry);
    }
    return [...perGame].map(([id, data]) => ({ id, score: data.values.reduce((sum, item) => sum + item, 0) / data.values.length }))
        .sort((a, b) => (b.score || 0) - (a.score || 0));
}
export function v6SharedRank(posts, lists, tierMessage = '', rankingMessage = '', ownerName = '') {
    const rows = sharedRankRows(posts, sharedRankMode === 'cat' ? sharedCategory : 'overall');
    const latestReviews = new Map();
    for (const post of posts) {
        if (post.type !== 'review' || !post.gameId)
            continue;
        const existing = latestReviews.get(post.gameId);
        if (!existing || post.time > existing.time)
            latestReviews.set(post.gameId, post);
    }
    if (sharedRankMode === 'tier') {
        ownerName = ownerName || posts.find(post => post.displayName)?.displayName || '';
        const sharedAuto = v6automaticList(rows, ownerName);
        v6shareItems.set('public:auto', { ...sharedAuto, authorName: ownerName });
        lists.forEach((list, index) => v6shareItems.set(`public:${index}`, { ...list, authorName: ownerName }));
        if (sharedTierList === 'library') {
            const auto = !rankingMessage ? `<article class="v61listCard v61automaticCard"><button class="v61listOpen" data-689tierlist="auto">${v61tierPreview(sharedAuto)}<span class="v61automaticLabel">Automatic Tier List</span><strong>${esc(sharedAuto.name)}</strong><small>Automatically ranked by review scores</small></button></article>` : '';
            const visibleLists = tierMessage ? [] : lists;
            const cards = visibleLists.map((list, index) => {
                const count = [...new Set([...Object.values(list.tiers || {}).flat(), ...(list.pool || [])])].length;
                return `<article class="v61listCard"><button class="v61listOpen" data-689tierlist="${index}">${v61tierPreview(list)}<strong>${esc(list.name)}</strong><small>${count} ${count === 1 ? 'game' : 'games'}</small></button></article>`;
            }).join('');
            const autoIds = Object.keys(v6colors).flatMap(rank => sharedAuto.tiers[rank] || []).slice(0, 4);
            const autoCovers = autoIds.map(id => `<div class="v6collectionCover">${v6cover(id)}</div>`).join('');
            const autoRow = !rankingMessage ? `<article class="v61listRow v61automaticRow"><button class="v61rowOpen" data-689tierlist="auto"><span class="v6collectionCovers">${autoCovers || '<span class="v6collectionCover v6collectionEmpty">' + v623svg('gamepad') + '</span>'}</span><span class="v6collectionMeta"><small class="v61automaticLabel">Automatic Tier List</small><strong>${esc(sharedAuto.name)}</strong><small>Ranked by review scores</small></span><span class="v6collectionChevron" aria-hidden="true">›</span></button></article>` : '';
            const listMarkup = v6libraryLayout === 'grid'
                ? `<div class="v61listGrid">${auto}${cards}</div>`
                : `<div class="v61listRows">${autoRow}${visibleLists.map(v61sharedRow).join('')}</div>`;
            const categoryButton = rankingMessage ? '' : `<button class="v6libraryCategory" data-689rankmode="cat">${v623svg('zap')}<span>Rank by Category</span></button>`;
            const tierNotice = tierMessage ? `<p class="muted ppPrivacyMessage">${esc(tierMessage)}</p>` : '';
            const empty = !tierMessage && !lists.length ? '<p class="muted v61empty">No custom tier lists are visible.</p>' : '';
            return `<div class="v6 v6customLibrary">${categoryButton}<div class="v6librarySectionHead"><h3 class="v6sectionTitle">Tier Lists</h3><div class="v6libraryViews" role="group" aria-label="Tier list display"><button data-689libraryview="grid" aria-label="Grid view" aria-pressed="${v6libraryLayout === 'grid'}">${v623svg('grid')}</button><button data-689libraryview="list" aria-label="List view" aria-pressed="${v6libraryLayout === 'list'}">${v623svg('list')}</button></div></div>${listMarkup}${tierNotice}${rankingMessage && !tierMessage ? `<p class="muted ppPrivacyMessage">${esc(rankingMessage)}</p>` : ''}${empty}</div>`;
        }
        const selected = sharedTierList === 'auto' || !lists.length ? undefined : lists[Number(sharedTierList)];
        const title = selected ? `<h2>${esc(selected.name)}</h2>` : tierMessage || rankingMessage ? `<h2>${esc(sharedAuto.name)}</h2>` : `<div class="v6automaticDetailHead"><span class="v61automaticLabel">Automatic Tier List</span><button class="pp631share" data-689sharelist="public:auto">Share</button></div><h2>${esc(sharedAuto.name)}</h2><small>Games are automatically ranked by review scores.</small>`;
        const back = `<button class="v6libraryBack" data-689rankmode="tier" data-689tierlist="library">‹ Tier Lists</button>`;
        const share = selected ? `<button class="pp631share" data-689sharelist="public:${lists.indexOf(selected)}">Share</button>` : '';
        const detail = selected ? v6tiers(rows, false, selected, latestReviews) : tierMessage ? `<p class="muted ppPrivacyMessage">${esc(tierMessage)}</p>` : rankingMessage ? `<p class="muted ppPrivacyMessage">${esc(rankingMessage)}</p>` : v6tiers(rows, false, sharedAuto, latestReviews);
        return `<div class="v6 v6customLibrary">${back}${title}${share}${detail}</div>`;
    }
    const category = v6categoryChoices(sharedCategory, true);
    const rankBack = `<button class="v6libraryBack" data-689rankmode="tier" data-689tierlist="library">‹ Tier Lists</button>`;
    return `<div class="v6 v6customLibrary">${rankBack}<h3 class="v6sectionTitle">Category Rankings</h3>${rankingMessage ? `<p class="muted ppPrivacyMessage">${esc(rankingMessage)}</p>` : category + (rows.map((row, index) => `<div class="row"><span>${index + 1}</span><div style="flex:1">${v6sharedRow(row.id, row.score, latestReviews)}</div></div>`).join('') || '<p class="muted">No rated games for this selection.</p>')}</div>`;
}
export function v6SharedRankLoading() {
    return `<div class="v6 v6customLibrary"><div class="v6librarySectionHead"><h3 class="v6sectionTitle">Tier Lists</h3><div class="v6libraryViews" role="group" aria-label="Tier list display"><button disabled aria-label="Grid view">${v623svg('grid')}</button><button disabled aria-label="List view">${v623svg('list')}</button></div></div></div>`;
}
export function v6SharedCollections(lists) {
    if (sharedCollectionIndex !== '') {
        const selected = lists[Number(sharedCollectionIndex)];
        if (selected) {
            const games = [...new Set(selected.groups.flatMap(group => group.games))];
            return `<div class="v6"><button class="v6libraryBack" data-689collection="back">‹ GameShelf</button><div class="v6collectionHeading"><h2>${esc(selected.title)}</h2></div><small>${games.length} games · ${games.filter(id => num(v6score(id))).length} reviewed</small><div class="v6grid v62collectiongrid">${games.map(id => `<button class="v6tile v6sharedGame" data-656game="${esc(id)}" data-name="${esc(v6game(id).name)}">${v6cover(id)}<span>${gameTitle(id, v6game(id).name)}</span></button>`).join('')}</div></div>`;
        }
        sharedCollectionIndex = '';
    }
    const cards = lists.map((list, index) => {
        const games = [...new Set(list.groups.flatMap(group => group.games))];
        return v61collectionCard(list.title, games, String(index), undefined, true);
    }).join('');
    return `<div class="v6"><h2 class="v6pageTitle">GameShelf</h2><h3 class="v6sectionTitle">Collections</h3><div class="v6shelves v6collectionList">${cards || '<p class="muted">Nothing has been added yet.</p>'}</div></div>`;
}
export function v624name() {
    let dlg = v61dialog('<h3>name your tier list</h3><form class="v625name"><input required maxlength="100" placeholder="Tier list name"><button type="submit">Create Tier List</button><button type="button" data-cancel>Cancel</button></form>');
    dlg.querySelector('form').onsubmit = (e) => {
        e.preventDefault();
        let n = dlg.querySelector('input').value.trim();
        if (!n)
            return;
        tierLists.v6draft.name = n;
        tierLists.v61editing = false;
        v625stash();
        dlg.close();
        v6refresh();
    };
    dlg.querySelector('[data-cancel]').onclick = () => {
        dlg.close();
        tierLists.v6tab = 'auto';
        v624transition();
    };
    dlg.addEventListener('cancel', () => {
        tierLists.v6tab = 'auto';
        v624transition();
    });
}
export function v624tipSetting() {
    return `<div class="panel"><label><input type="checkbox" data-v624tips ${readPref('playprint.alwaysTips', false) ? 'checked' : ''}> Always show introductory tips</label><button type="button" class="pp-button pp-button--secondary" data-help-tutorials>Help &amp; Tutorials</button></div>`;
}
const v624phrases = [
    'Got it!',
    'Thanks!',
    'Understood!',
    'Nice!',
    'Sweet!',
    'Okay!',
    'Okie-dokie!',
    'Done!',
    'Rad!',
    'Heck yeah!',
    'Coolio!',
    'For sure!',
    'Awesome!',
    'Sounds good!',
    'Neat!',
    'Excellent!',
    'Lovely!',
    'Perfect!',
    'Right on!',
    'You bet!',
    'Roger that!',
    'Copy that!',
    'Noted!',
    'Let’s go!',
    'Groovy!',
    'Fantastic!',
    'Very cool!',
    'Alrighty!',
    'Good stuff!',
    'Oh yeah!',
    'I’m in!',
    'Splendid!',
    'Wicked!',
    'Brilliant!',
    'Say less!',
    'Duly noted!',
    'Game on!',
    'Level up!',
    'Let’s roll!',
    'Ready!',
    'Yup!',
    'Cool beans!',
    'Sick!',
    'Dope!',
    'Sweet deal!',
    'Rock on!',
    'Solid!',
    'Huzzah!',
];
export function v624tips() {
    if (session.guest || settingsState.onboarding || !readPref('playprint.helpTipsEnabled.v1', true))
        return;
    let key = navigation.page === 'section'
        ? navigation.section +
            (navigation.section === 'Rankings'
                ? tierLists.v6pick
                    ? ' / Add Games'
                    : tierLists.v6tab === 'custom'
                        ? ' / Tier Maker'
                        : tierLists.v6tab === 'saved'
                            ? ' / Saved Lists'
                            : ''
                : navigation.section === 'Game Shelf' && tierLists.v6pick
                    ? ' / Add Games'
                    : '')
        : navigation.page === 'review'
            ? reviewSession.stage === 'overall' || reviewSession.stage === 'group'
                ? 'Review'
                : reviewSession.stage === 'bonus'
                    ? 'Bonus Points'
                    : ''
            : navigation.page;
    if (reviewSession.settings && navigation.page === 'review')
        return;
    if (key === tierLists.v624lastTip)
        return;
    tierLists.v624lastTip = key;
    let seen = readPref('playprint.seenTips', []);
    if (seen.includes(key) && !readPref('playprint.alwaysTips', false))
        return;
    let descriptions = {
        Rankings: 'Compare reviewed games, explore individual ratings and create custom tier lists.',
        'Rankings / Tier Maker': 'Add games to your tier list, then tap each game to assign it to a tier.',
        'Rankings / Saved Lists': 'View, edit, share and export your saved tier lists.',
        'Game Shelf': 'Create collections and organize games on your display shelf.',
        Reviews: 'Browse and revisit your individual game reviews.',
        Statistics: 'Discover your gaming preferences and which aspects of games you tend to enjoy most.',
        Playprint: 'This is your PlayPrint, a unique visual fingerprint of your gaming history. Your reviews, scores and gaming preferences shape its appearance as it evolves over time. Have fun making it your own!',
        Backlog: 'Keep track of games you want to play.',
        'Play Activity': 'Track your gaming activity and share your progress with friends through the home feed.',
        home: 'Discover friend activity, reviews and updates from people you follow.',
        browse: 'Search for games, developers and users.',
        Review: 'Review games in as much detail as you like. Keep your rating simple or select Dive Deeper to explore more specific scoring categories.',
        'Bonus Points': 'Award extra recognition to exceptional ratings.',
    };
    let message = descriptions[key];
    if (!message)
        return;
    setTimeout(() => {
        if (tierLists.v624lastTip !== key || !readPref('playprint.helpTipsEnabled.v1', true) ||
            document.activeElement?.matches('input, textarea, [contenteditable]:not([contenteditable="false"])') ||
            document.querySelector('dialog[open]')) {
            tierLists.v624lastTip = '';
            return;
        }
        let pool = readPref('playprint.tipPool', []);
        if (!pool.length) {
            pool = [...v624phrases];
            for (let i = pool.length - 1; i > 0; i--) {
                let j = Math.floor(Math.random() * (i + 1));
                [pool[i], pool[j]] = [pool[j], pool[i]];
            }
        }
        let phrase = pool.pop();
        writePref('playprint.tipPool', pool);
        let dlg = v61dialog(`<h3>${esc(key
            .split(' / ')
            .pop()
            .replace(/^./, (c) => c.toUpperCase()))}</h3><p>${esc(message)}</p><button data-ok>${esc(phrase)}</button>`);
        dlg.classList.add('v624tip');
        let done = () => {
            writePref('playprint.seenTips', [...new Set([...seen, key])]);
            dlg.close();
        };
        dlg.querySelector('[data-ok]').onclick = done;
        dlg.addEventListener('cancel', () => writePref('playprint.seenTips', [...new Set([...seen, key])]));
    }, 350);
}
function v624shine() {
    let b = root.querySelector('.v624maker');
    if (b && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        b.classList.remove('shine');
        void b.offsetWidth;
        b.classList.add('shine');
    }
    setTimeout(v624shine, 8000 + Math.random() * 12000);
}
function v625persist() {
    return writePref('playprint.tierDrafts', v625drafts);
}
let v625lastSync = 'saved';
let v625unsubscribe = null;
let v625savedTimer = 0;
function v625storeActive() {
    const active = tierLists.v6draft;
    if (!active)
        return true;
    const snapshot = JSON.parse(JSON.stringify(active));
    if (!snapshot.name.trim())
        snapshot.name = 'Untitled Tier List';
    const existingIndex = v6saved.findIndex(x => x.id === snapshot.id);
    if (existingIndex < 0)
        v6saved = [...v6saved, snapshot];
    else
        v6saved[existingIndex] = snapshot;
    v625drafts = [];
    v6activeSessionId = snapshot.id;
    const savedStored = writePref('playprint.tierlists.v6', v6saved);
    if (!savedStored)
        v625lastSync = 'error';
    else if (pp680SyncStatus('playprint.tierlists.v6') === 'saved')
        v625lastSync = 'saved';
    v625renderSaveStatus();
    return savedStored;
}
export function v625stash() {
    v625storeActive();
}
function v625normalize(list) {
    const tiers = Object.fromEntries(Object.keys(v6colors).map(key => [key, Array.isArray(list?.tiers?.[key]) ? [...list.tiers[key]] : []]));
    return {
        ...list,
        id: typeof list?.id === 'string' && list.id ? list.id : v625uniqueId(),
        name: typeof list?.name === 'string' ? list.name : '',
        tiers,
        pool: Array.isArray(list?.pool) ? [...list.pool] : [],
    };
}
function v625mergeCompatible(saved, legacy) {
    if (saved.name && legacy.name && saved.name !== legacy.name)
        return null;
    const assigned = (list) => {
        const map = new Map();
        Object.keys(v6colors).forEach(t => list.tiers[t].forEach(id => map.set(id, t)));
        return map;
    };
    const a = assigned(saved), b = assigned(legacy);
    const allGames = new Set([...a.keys(), ...b.keys(), ...(saved.pool || []), ...(legacy.pool || [])]);
    for (const id of allGames) {
        const at = a.get(id), bt = b.get(id);
        if (at && bt && at !== bt)
            return null;
        if ((at || bt) && ((saved.pool || []).includes(id) !== (legacy.pool || []).includes(id)))
            return null;
    }
    const tiers = Object.fromEntries(Object.keys(v6colors).map(t => [
        t,
        [...new Set([...(legacy.tiers[t] || []), ...(saved.tiers[t] || [])])],
    ]));
    const pool = [...new Set([...(legacy.pool || []), ...(saved.pool || [])])]
        .filter(id => !Object.values(tiers).some(games => games.includes(id)));
    return { ...saved, ...legacy, id: saved.id, name: legacy.name || saved.name, cover: legacy.cover || saved.cover, tiers, pool };
}
function v625migrateLists() {
    const savedBefore = JSON.stringify(v6saved || []);
    const draftsBefore = JSON.stringify(v625drafts || []);
    const savedById = new Map();
    for (const raw of v6saved || []) {
        const list = v625normalize(raw);
        const prior = savedById.get(list.id);
        if (!prior)
            savedById.set(list.id, list);
        else if (JSON.stringify(prior) !== JSON.stringify(list)) {
            const recovered = { ...list, id: v625uniqueId(), name: (list.name || prior.name || 'Untitled Tier List') + ' (Recovered Copy)' };
            savedById.set(recovered.id, recovered);
        }
    }
    v6saved = [...savedById.values()];
    for (const raw of v625drafts || []) {
        const legacy = v625normalize(raw);
        const recoveredBase = legacy.name.match(/^(.*) \(Recovered Draft\)$/)?.[1];
        if (recoveredBase) {
            legacy.name = recoveredBase;
            const matches = [...savedById.values()].filter(list => list.name === recoveredBase && list.id !== legacy.id);
            if (matches.length === 1) {
                const merged = v625mergeCompatible(matches[0], legacy);
                if (merged) {
                    savedById.set(matches[0].id, merged);
                    continue;
                }
            }
            legacy.name = recoveredBase + ' (Recovered Copy)';
        }
        const saved = savedById.get(legacy.id);
        if (saved && JSON.stringify(saved) === JSON.stringify(legacy))
            continue;
        if (saved) {
            const merged = v625mergeCompatible(saved, legacy);
            if (merged) {
                savedById.set(saved.id, merged);
                continue;
            }
            // The old stores have no trustworthy edit timestamp. Keep conflicts as
            // a separate normal list rather than guessing which state is newer.
            legacy.id = v625uniqueId();
            legacy.name = (legacy.name || saved.name || 'Untitled Tier List') + ' (Recovered Copy)';
        }
        legacy._legacyPrivate = true;
        savedById.set(legacy.id, legacy);
    }
    v6saved = [...savedById.values()];
    v625drafts = [];
    if (JSON.stringify(v6saved) !== savedBefore)
        writePref('playprint.tierlists.v6', v6saved);
    // Clear the former draft preference after its contents have been copied.
    if (draftsBefore !== '[]')
        v625persist();
}
function v625finish() {
    const active = tierLists.v6draft;
    if (!active)
        return;
    if (!active.name.trim())
        active.name = 'Untitled Tier List';
    const snapshot = JSON.parse(JSON.stringify(active));
    const existingIndex = v6saved.findIndex(x => x.id === snapshot.id);
    if (existingIndex < 0)
        v6saved = [...v6saved, snapshot];
    else
        v6saved[existingIndex] = snapshot;
    const savedStored = writePref('playprint.tierlists.v6', v6saved);
    if (!savedStored) {
        v625lastSync = 'error';
        v625renderSaveStatus();
        alert('PlayPrint could not save this tier list on this device. Your editor remains open so you can retry.');
        return;
    }
    tierLists.v6draft = null;
    v6activeSessionId = '';
    tierLists.v61editing = false;
    tierLists.v6tab = 'saved';
    v6libraryViewId = '';
    v624transition();
}
function v625renderSaveStatus() {
    const status = root.querySelector('.v625syncStatus');
    if (!status)
        return;
    const state = pp680SyncStatus('playprint.tierlists.v6') === 'saving'
        ? 'saving'
        : pp680SyncStatus('playprint.tierlists.v6') === 'error'
            ? 'error'
            : pp680SyncStatus('playprint.tierlists.v6') === 'offline'
                ? 'offline'
                : v625lastSync;
    if (state === 'saved') {
        status.dataset.state = 'saved';
        status.innerHTML = '<span aria-hidden="true">✓</span> Saved';
        status.classList.add('v625saved');
        window.clearTimeout(v625savedTimer);
        v625savedTimer = window.setTimeout(() => status.isConnected && status.classList.add('v625fade'), 1500);
    }
    else {
        status.dataset.state = state;
        status.classList.remove('v625saved', 'v625fade');
        status.innerHTML = state === 'saving'
            ? '<span class="v625spinner" aria-hidden="true">↻</span> Saving'
            : state === 'offline'
                ? '<span aria-hidden="true">⌁</span> Saved locally · waiting to sync'
                : '<span aria-hidden="true">!</span> Sync issue · saved locally';
    }
}
function v6syncPickerPortal() {
    const active = !!tierLists.v6pick && !!root.querySelector('.v6gamePicker');
    let portal = document.getElementById('v6PickerActionPortal');
    if (!active) {
        portal?.remove();
        return;
    }
    const count = tierLists.v6pick.ids.length;
    if (!portal) {
        portal = document.createElement('div');
        portal.id = 'v6PickerActionPortal';
        portal.className = 'v6pickerPortal';
        portal.setAttribute('role', 'group');
        portal.setAttribute('aria-label', 'Game selection actions');
        portal.innerHTML = '<button type="button" data-picker-action="cancel">Cancel</button><button type="button" class="on" data-picker-action="confirm"></button>';
        portal.addEventListener('click', event => {
            const action = event.target.closest('[data-picker-action]')?.dataset.pickerAction;
            if (action === 'cancel')
                root.querySelector('[data-v6="pickcancel"]')?.click();
            if (action === 'confirm')
                root.querySelector('[data-v6="pickdone"]')?.click();
        });
        document.body.append(portal);
    }
    const confirm = portal.querySelector('[data-picker-action="confirm"]');
    confirm.disabled = count === 0;
    const label = count === 0 ? 'Add Games' : `Add ${count} ${count === 1 ? 'Game' : 'Games'}`;
    if (confirm.textContent !== label)
        confirm.textContent = label;
}
function v625resume(id) {
    let x = id ? v6saved.find((x) => x.id === id) : undefined;
    if (!x)
        return false;
    if (tierLists.v6draft?.id !== x.id)
        v625stash();
    tierLists.v6draft = JSON.parse(JSON.stringify(x));
    v6activeSessionId = x.id;
    v6libraryViewId = '';
    tierLists.v6tab = 'custom';
    v6mode = 'tier';
    tierLists.v61editing = false;
    navigation.page = 'section';
    navigation.section = 'Rankings';
    v624transition();
    return true;
}
export function v625back() {
    if (tierLists.v6pick) {
        tierLists.v6pick = null;
        v624transition();
        return true;
    }
    if (navigation.section === 'Rankings' && tierLists.v6tab === 'custom') {
        v625stash();
        tierLists.v6tab = 'saved';
        v6mode = 'tier';
        v6libraryViewId = '';
        v624transition();
        return true;
    }
    if (navigation.section === 'Rankings' && tierLists.v6tab === 'saved' && (v6mode === 'cat' || v6libraryViewId)) {
        v6mode = 'tier';
        v6libraryViewId = '';
        v624transition();
        return true;
    }
    if (navigation.section === 'Game Shelf' && v6screen === 'detail') {
        v6screen = 'home';
        v624transition();
        return true;
    }
    return false;
}
export function v625weightSetting() {
    return `<div class="panel"><label><input type="checkbox" data-v625weights ${readPref('playprint.askWeights', false) ? 'checked' : ''}> Always ask for scoring weights</label></div>`;
}
function pp642collection(c) {
    let q = v61dialog(`<h3>${c ? 'Rename Collection' : 'New Collection'}</h3><p>Give your collection a name.</p><input maxlength="80" placeholder="Collection name" value="${esc(c?.name || '')}"><div class="v626buttons pp-dialog__actions"><button data-cancel class="pp-button pp-button--secondary">Cancel</button><button data-create class="pp-button pp-button--primary">${c ? 'Save Name' : 'Create Collection'}</button></div>`);
    q.classList.add('pp64dialog', 'v624tip', 'pp-dialog');
    q.setAttribute('aria-label', c ? 'Rename Collection' : 'New Collection');
    let i = q.querySelector('input'), b = q.querySelector('[data-create]');
    b.disabled = !i.value.trim();
    i.oninput = () => (b.disabled = !i.value.trim());
    q.querySelector('[data-cancel]').onclick = () => q.close();
    b.onclick = () => {
        let n = i.value.trim();
        if (!n)
            return;
        q.close();
        if (c) {
            c.name = n;
            v6save();
            v6refresh();
        }
        else {
            let c = { id: v6id(), name: n, games: [] };
            v6collections.push(c);
            v6cid = c.id;
            v6screen = 'detail';
            v6save();
            v6openPicker('collection');
        }
    };
    i.onkeydown = (e) => {
        if (e.key === 'Enter')
            b.click();
    };
}
export function loadTierListsAndAttachHandlers() {
    v625drafts = readPref('playprint.tierDrafts', []);
    v6collections = readPref('playprint.collections.v6', []);
    v6saved = readPref('playprint.tierlists.v6', []);
    v625migrateLists();
    v6layout = readPref('playprint.shelfLayout.v6', 'shelf');
    try {
        v6libraryLayout = localStorage.getItem('playprint.rankingsTierListLayout.v1') === 'list' ? 'list' : 'grid';
    }
    catch {
        v6libraryLayout = 'grid';
    }
    tierLists.v6tab = 'auto';
    tierLists.v6draft = null;
    v6activeSessionId = '';
    tierLists.v6pick = null;
    root.addEventListener('click', (e) => {
        let old = e.target.closest('[data-v6]');
        if (old && /^(scope:|mode:)/.test(old.dataset.v6)) {
            v624selected = '';
            tierLists.v6tab = 'auto';
            if (old.dataset.v6.startsWith('mode:'))
                v6scope = '';
        }
        let b = e.target.closest('[data-v624]');
        if (!b)
            return;
        e.stopImmediatePropagation();
        let a = b.dataset.v624;
        if (a === 'saved') {
            tierLists.v6tab = 'saved';
            v6libraryViewId = '';
            v624transition();
        }
        if (a === 'back') {
            tierLists.v6tab = 'auto';
            v6libraryViewId = '';
            v624transition();
        }
        if (a === 'create') {
            tierLists.v6draft = v6newDraft();
            v6activeSessionId = tierLists.v6draft.id;
            tierLists.v6tab = 'custom';
            tierLists.v61editing = false;
            v624transition();
            v625stash();
            v624name();
        }
        if (a === 'create-new') {
            v625stash();
            v6libraryViewId = '';
            tierLists.v6draft = v6newDraft();
            v6activeSessionId = tierLists.v6draft.id;
            tierLists.v6tab = 'custom';
            v6mode = 'tier';
            tierLists.v61editing = true;
            v624transition();
            v625stash();
            root.querySelector('#v6listname')?.focus();
        }
        if (a === 'allgames') {
            tierLists.v6pick.scope = '';
            v6refresh();
        }
        if (a === 'import') {
            let dlg = v61dialog(`<h3>Import from GameShelf</h3>${v6collections.map((c, i) => `<div class="row"><strong>${esc(c.name)}</strong><button data-browse="${i}">Select games</button><button data-all="${i}">Import all</button></div>`).join('') || '<p>No GameShelf collections yet.</p>'}<button class="ppStandaloneDismiss" data-close>Cancel</button>`);
            dlg.onclick = (e) => {
                let b = e.target.closest('button');
                if (!b)
                    return;
                if (b.hasAttribute('data-close'))
                    return dlg.close();
                let c = v6collections[+(b.dataset.browse ?? b.dataset.all)];
                if (!c)
                    return;
                tierLists.v6pick.scope = c.id;
                if (b.dataset.all !== undefined)
                    tierLists.v6pick.ids = [...new Set([...tierLists.v6pick.ids, ...c.games])];
                dlg.close();
                v6refresh();
            };
        }
    }, true);
    root.addEventListener('click', (e) => {
        let b = e.target.closest('[data-v6]');
        if (!b)
            return;
        e.stopImmediatePropagation();
        if (v6suppress) {
            v6suppress = false;
            return;
        }
        let [a, ...rest] = b.dataset.v6.split(':'), v = rest.join(':'), c = v6col(v6cid);
        if (a === 'addtier') {
            v6openPicker('tier:' + v, [], v6scope);
            return;
        }
        if (a === 'titleedit') {
            tierLists.v61editing = true;
            v6refresh();
            root.querySelector('#v6listname')?.focus();
            return;
        }
        if (a === 'titleconfirm') {
            if (tierLists.v6draft.name.trim()) {
                tierLists.v61editing = false;
                v6refresh();
            }
            return;
        }
        if (a === 'viewlist') {
            v61view(v);
            return;
        }
        if (a === 'listdetail') {
            v6libraryViewId = v;
            tierLists.v6tab = 'saved';
            v6mode = 'tier';
            v624transition();
            return;
        }
        if (a === 'backlibrary') {
            v6libraryViewId = '';
            tierLists.v6tab = 'saved';
            v6mode = 'tier';
            v624transition();
            return;
        }
        if (a === 'library') {
            tierLists.v6tab = 'saved';
            v6mode = 'tier';
            v6libraryViewId = '';
            v624transition();
            return;
        }
        if (a === 'rankcategory') {
            tierLists.v6tab = 'saved';
            v6libraryViewId = '';
            v6mode = 'cat';
            v624transition();
            return;
        }
        if (a === 'ranklibrary') {
            tierLists.v6tab = 'saved';
            v6libraryViewId = '';
            v6mode = 'tier';
            v624transition();
            return;
        }
        if (a === 'shelfback') {
            navigation.section = 'Game Shelf';
            v6screen = 'detail';
            v624transition();
            return;
        }
        if (a === 'openauto') {
            tierLists.v6tab = 'saved';
            v6libraryViewId = 'auto';
            v624transition();
            return;
        }
        if (a === 'libraryview') {
            v6libraryLayout = v === 'list' ? 'list' : 'grid';
            try {
                localStorage.setItem('playprint.rankingsTierListLayout.v1', v6libraryLayout);
            }
            catch { }
            v624transition();
            return;
        }
        if (a === 'category-open') {
            openCategoryDialog(v6category);
            return;
        }
        if (a === 'share-auto') {
            shareTierList('auto');
            return;
        }
        if (a === 'share-list') {
            shareTierList(v);
            return;
        }
        if (a === 'listmenu') {
            v61menu(v);
            return;
        }
        if (a === 'export') {
            v61export(v);
            return;
        }
        if (a === 'jump') {
            document.getElementById('v6tier' + v)?.scrollIntoView({
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
            });
            return;
        }
        if (a === 'mode')
            v6mode = v;
        if (a === 'tab') {
            tierLists.v6tab = v;
            if (v === 'custom' && !tierLists.v6draft) {
                tierLists.v6draft = v6newDraft();
                v6activeSessionId = tierLists.v6draft.id;
                v625stash();
            }
        }
        if (a === 'scope') {
            let old = !!v6scope;
            v6scope = v;
            v6save();
            v6refresh();
            let fold = root.querySelector('.v62scopefold');
            if (fold && old !== !!v) {
                fold.classList.toggle('open', old);
                fold.getBoundingClientRect();
                requestAnimationFrame(() => fold.classList.toggle('open', !!v));
            }
            return;
        }
        if (a === 'layout')
            v6layout = v;
        if (a === 'shelfhome')
            v6screen = 'home';
        if (a === 'opencol') {
            v6cid = v;
            v6screen = 'detail';
            v6sort = 'manual';
        }
        if (a === 'newcol') {
            pp642collection();
            return;
        }
        if (a === 'addcol') {
            v6openPicker('collection', c.games);
            return;
        }
        if (a === 'renamecol') {
            pp642collection(c);
            return;
        }
        if (a === 'colmenu') {
            let q = v61dialog(`<h3>${esc(c.name)}</h3><button data-rename>Rename</button><button data-delete style="color:#dc2626">Delete Collection</button><button class="ppStandaloneDismiss" data-cancel>Cancel</button>`);
            q.classList.add('pp64dialog', 'v624tip');
            q.onclick = (e) => {
                let b = e.target.closest('button');
                if (!b)
                    return;
                q.close();
                if (b.hasAttribute('data-rename'))
                    pp642collection(c);
                if (b.hasAttribute('data-delete')) {
                    let d = v61dialog('<h3>Delete collection?</h3><p>Your games and reviews will remain.</p><button data-cancel>Cancel</button><button data-delete style="background:#c82f38;color:white">Delete Collection</button>');
                    d.classList.add('pp64dialog', 'v624tip');
                    d.onclick = (e) => {
                        let b = e.target.closest('button');
                        if (!b)
                            return;
                        d.close();
                        if (b.hasAttribute('data-delete')) {
                            v6collections = v6collections.filter((x) => x.id !== c.id);
                            if (v6scope === c.id)
                                v6scope = '';
                            v6screen = 'home';
                            v6save();
                            v6refresh();
                        }
                    };
                }
            };
            return;
        }
        if (a === 'removecol' && confirm('Remove this game from the collection?'))
            c.games = c.games.filter((id) => id !== v);
        if (a === 'colrank') {
            v624selected = '';
            v6scope = c.id;
            navigation.section = 'Rankings';
            if (v === 'custom') {
                v625stash();
                v6scope = '';
                tierLists.v6draft = v6newDraft();
                v6activeSessionId = tierLists.v6draft.id;
                tierLists.v6draft.pool = [...new Set(c.games)];
                tierLists.v6draft.name = c.name + ' Tier List';
                v6mode = 'tier';
                tierLists.v6tab = 'custom';
                tierLists.v61editing = false;
                v6libraryViewId = '';
                v625stash();
            }
            else {
                v6mode = 'tier';
                tierLists.v6tab = 'auto';
            }
        }
        if (a === 'addcustom') {
            v6openPicker('custom', [], v6scope);
            return;
        }
        if (a === 'pick') {
            tierLists.v6pick.ids = tierLists.v6pick.ids.includes(v)
                ? tierLists.v6pick.ids.filter((x) => x !== v)
                : [...tierLists.v6pick.ids, v];
            let y = window.scrollY;
            let tmp = document.createElement('div');
            tmp.innerHTML = v6picker();
            root.querySelector('#v6results').innerHTML =
                tmp.querySelector('#v6results').innerHTML;
            const proxy = root.querySelector('.v61pickerProxy');
            if (proxy)
                proxy.innerHTML = tmp.querySelector('.v61pickerProxy').innerHTML;
            v6syncPickerPortal();
            window.scrollTo(0, y);
            return;
        }
        if (a === 'pickcancel')
            tierLists.v6pick = null;
        if (a === 'pickdone') {
            if (!tierLists.v6pick || !tierLists.v6pick.ids.length || b.disabled)
                return;
            b.disabled = true;
            if (tierLists.v6pick.type === 'collection')
                c.games = [...new Set(tierLists.v6pick.ids)];
            else if (tierLists.v6pick.type.startsWith('tier:')) {
                let t = tierLists.v6pick.type.slice(5);
                tierLists.v6pick.ids.forEach((id) => v61place(id, t));
            }
            else
                tierLists.v6draft.pool = [
                    ...new Set([...tierLists.v6draft.pool, ...tierLists.v6pick.ids]),
                ].filter((id) => !Object.values(tierLists.v6draft.tiers).flat().includes(id));
            tierLists.v6pick = null;
            if (tierLists.v6tab === 'custom')
                v625stash();
        }
        if (a === 'assign') {
            v61assign(v, b);
            return;
        }
        if (a === 'finishlist') {
            v625finish();
            return;
        }
        if (a === 'editlist') {
            tierLists.v61editing = false;
            tierLists.v6draft = JSON.parse(JSON.stringify(v6saved.find((x) => x.id === v)));
            v6activeSessionId = v;
            tierLists.v6tab = 'custom';
        }
        if (a === 'dellist' && confirm('Delete this tier list?')) {
            v6saved = v6saved.filter((x) => x.id !== v);
            if (v6activeSessionId === v) {
                v6activeSessionId = '';
                tierLists.v6draft = null;
            }
        }
        if (a === 'newlist') {
            v625stash();
            tierLists.v6draft = v6newDraft();
            v6activeSessionId = tierLists.v6draft.id;
            tierLists.v61editing = true;
            v625stash();
        }
        v6save();
        v6refresh();
    }, true);
    root.addEventListener('input', (e) => {
        if (e.target.id === 'v6listname') {
            tierLists.v6draft.name = e.target.value;
            v625stash();
        }
        if (e.target.id === 'v6search') {
            v6query = e.target.value;
            pickerRows = null;
            let tmp = document.createElement('div');
            tmp.innerHTML = v6picker();
            root.querySelector('#v6results').innerHTML =
                tmp.querySelector('#v6results').innerHTML;
            const el = root.querySelector('#v6results');
            if (!tierLists.v6pick.scope)
                pp660Search(e.target, el, rows => {
                    pickerRows = rows;
                    el.innerHTML = pickerTiles(rows) || '<p class="muted">No matching games found.</p>';
                    if (rows.length)
                        el.insertAdjacentHTML('beforeend', '<div style="grid-column:1/-1">' + pp653Credit() + '</div>');
                });
        }
    }, true);
    root.addEventListener('change', (e) => {
        let k = e.target.dataset.v6select;
        if (!k)
            return;
        if (k === 'scope')
            v6scope = e.target.value;
        if (k === 'category')
            v6category = e.target.value;
        if (k === 'sort')
            v6sort = e.target.value;
        v6refresh();
    }, true);
    tierLists.v61editing = true;
    root.addEventListener('keydown', (e) => {
        if (e.target.id === 'v6listname' && e.key === 'Enter') {
            e.preventDefault();
            root.querySelector('[data-v6="titleconfirm"]')?.click();
        }
    });
    window.addEventListener('scroll', v61scroll, { passive: true });
    new MutationObserver(() => v61scroll()).observe(root, { childList: true });
    oldCount = v61count();
    window.addEventListener('resize', () => {
        if (oldCount !== v61count()) {
            oldCount = v61count();
            if (root.querySelector('.v6display'))
                v6refresh();
        }
    });
    root.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            let t = e.changedTouches[0];
            v62start(e, t.clientX, t.clientY, t.identifier, true);
        }
    }, { passive: true });
    window.addEventListener('touchmove', (e) => {
        let h = v6hold;
        if (!h?.touch)
            return;
        let t = [...e.changedTouches].find((t) => t.identifier === h.pid);
        if (t)
            v62move(e, t.clientX, t.clientY);
    }, { passive: false });
    window.addEventListener('touchend', (e) => {
        if (v6hold?.touch && [...e.changedTouches].some((t) => t.identifier === v6hold.pid)) {
            if (v6hold.ghost && e.cancelable)
                e.preventDefault();
            v62end();
        }
    }, { passive: false });
    window.addEventListener('touchcancel', () => {
        if (v6hold?.touch)
            v62end(true);
    });
    root.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch' && e.button === 0)
            v62start(e, e.clientX, e.clientY, e.pointerId, false);
    }, true);
    window.addEventListener('pointermove', (e) => {
        if (v6hold && !v6hold.touch && e.pointerId === v6hold.pid)
            v62move(e, e.clientX, e.clientY);
    }, { passive: false });
    window.addEventListener('pointerup', (e) => {
        if (v6hold && !v6hold.touch && e.pointerId === v6hold.pid)
            v62end();
    });
    window.addEventListener('pointercancel', (e) => {
        if (v6hold && !v6hold.touch)
            v62end(true);
    });
    root.addEventListener('contextmenu', (e) => {
        if (e.target.closest('[data-v6drag]:not([data-v6zone="backlog"]), [data-656handle]'))
            e.preventDefault();
    });
}
export function loadTierDraftsAndAttachHandlers() {
    v625unsubscribe?.();
    const updateSaveState = (state) => {
        v625lastSync = state;
        v625renderSaveStatus();
    };
    const unsubscribeLists = pp680Subscribe('playprint.tierlists.v6', updateSaveState);
    v625unsubscribe = () => { unsubscribeLists(); };
    const syncPickerKeyboardInset = () => {
        const viewport = window.visualViewport;
        const inset = viewport ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
        document.documentElement.style.setProperty('--v6-keyboard-inset', `${inset}px`);
    };
    syncPickerKeyboardInset();
    window.visualViewport?.addEventListener('resize', syncPickerKeyboardInset);
    window.visualViewport?.addEventListener('scroll', syncPickerKeyboardInset);
    root.addEventListener('change', (e) => {
        if (e.target.hasAttribute('data-v624tips'))
            writePref('playprint.alwaysTips', e.target.checked);
    }, true);
    root.addEventListener('click', event => {
        const button = event.target.closest('[data-help-tutorials]');
        if (button)
            void import('./tutorials.js').then(x => { if (button.isConnected)
                x.showHelpTutorials(button); })
                .catch(() => designNotice('Help unavailable', 'Try reopening Help & Tutorials.'));
    }, true);
    tierLists.v624lastTip = '';
    new MutationObserver(() => {
        v624tips();
        v6syncPickerPortal();
        v625renderSaveStatus();
    }).observe(root, { childList: true });
    v6syncPickerPortal();
    setTimeout(v624shine, 8000);
    root.addEventListener('change', (e) => {
        if (e.target.hasAttribute('data-v625weights'))
            writePref('playprint.askWeights', e.target.checked);
    }, true);
    window.addEventListener('pagehide', () => {
        if (tierLists.v6draft && tierLists.v6tab === 'custom')
            v625stash();
    });
    root.addEventListener('click', (e) => {
        let row = e.target.closest('[data-pp-list]');
        if (row && !e.target.closest('button')) {
            e.stopImmediatePropagation();
            v61view(row.dataset.ppList);
        }
    }, true);
    root.addEventListener('keydown', (e) => {
        if (e.target.matches('[data-pp-list]') && ['Enter', ' '].includes(e.key)) {
            e.preventDefault();
            v61view(e.target.dataset.ppList);
        }
    });
}
export function attachFloatingTierActions() {
    (function () {
        let shareKey = '';
        function syncFloat() {
            let bar = document.querySelector('.pp631float');
            const inTierListArea = navigation.page === 'section' && navigation.section === 'Rankings' && v6mode === 'tier' && (tierLists.v6tab === 'auto' || tierLists.v6tab === 'saved');
            const ownTierDetail = navigation.page === 'section' && navigation.section === 'Rankings' && v6mode === 'tier' && !tierLists.v6pick;
            const ownTierEditor = navigation.page === 'section' && ['Rankings', 'Game Shelf'].includes(navigation.section) && v6mode === 'tier' && tierLists.v6tab === 'custom' && !!tierLists.v6draft && !tierLists.v6pick && !!root.querySelector('.v6tierEditor');
            shareKey = '';
            if (ownTierEditor) {
                shareKey = tierLists.v6draft?.id || '';
            }
            else if (ownTierDetail && tierLists.v6tab === 'saved' && v6libraryViewId === 'auto') {
                shareKey = 'auto';
            }
            else if (ownTierDetail && tierLists.v6tab === 'saved' && v6libraryViewId && v6saved.some(x => x.id === v6libraryViewId)) {
                shareKey = v6libraryViewId;
            }
            else if (ownTierDetail && tierLists.v6tab === 'auto' && (v6scope || v624selected)) {
                shareKey = 'auto';
            }
            const sharedButton = root.querySelector('[data-689sharelist]');
            if (!shareKey && sharedButton && !sharedButton.hidden)
                shareKey = sharedButton.dataset['689sharelist'] || '';
            const showShare = !!shareKey;
            const showReturn = !!v6activeSessionId && inTierListArea && !tierLists.v6pick && v6saved.some(x => x.id === v6activeSessionId);
            const view = root.querySelector('.v6');
            view?.classList.toggle('pp631shareContext', showShare);
            if (!showShare && !showReturn) {
                bar?.remove();
                return;
            }
            if (!bar) {
                bar = document.createElement('div');
                bar.className = 'pp631float';
                bar.innerHTML =
                    '<button type="button" class="pp631share" aria-label="Share tier list" title="Share tier list">Share</button><button type="button" class="v624return"></button>';
                document.body.append(bar);
                bar.querySelector('.pp631share').onclick = () => {
                    if (shareKey)
                        void shareTierList(shareKey);
                };
                bar.querySelector('.v624return').onclick = () => {
                    if (!v625resume(v6activeSessionId)) {
                        v6activeSessionId = '';
                        syncFloat();
                    }
                };
            }
            bar.querySelector('.pp631share').hidden = !showShare;
            const ret = bar.querySelector('.v624return');
            ret.hidden = !showReturn;
            ret.textContent = 'Return to Tier List';
        }
        new MutationObserver(syncFloat).observe(root, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class'],
        });
        syncFloat();
        root.addEventListener('click', (e) => {
            if (!e.target.closest('[data-pp631="clear"]'))
                return;
            e.stopImmediatePropagation();
            if (!tierLists.v6draft)
                return;
            let id = tierLists.v6draft.id;
            let d = v61dialog('<div class="pp631alert">⚠</div><h3>Clear this tier list?</h3><p>This removes all games and tier assignments from the current list. The list itself will remain in your library.</p><div class="v626buttons"><button data-cancel>Cancel</button><button class="pp631red" data-clear>Clear List</button></div>');
            d.classList.add('pp631clearDialog');
            d.querySelector('[data-cancel]').onclick = () => d.close();
            d.querySelector('[data-clear]').onclick = () => {
                if (tierLists.v6draft?.id === id) {
                    Object.keys(v6colors).forEach(t => tierLists.v6draft.tiers[t] = []);
                    tierLists.v6draft.pool = [];
                    v625stash();
                    d.close();
                    v624transition();
                }
                else
                    d.close();
            };
        }, true);
    })();
}
