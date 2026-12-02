import { favoriteCoverUrl, favoriteId, favoriteLimit, moveFavorite, normalizeFavorites, } from '../domain/favorites.js';
import { igdbId } from '../domain/game-metadata.js';
import { canonical, catalog, gameFor, gameKey, pp660Save } from '../services/catalog.js';
import { favoritesKey, savedFavorites, writePref } from '../services/preferences.js';
import { reviewLibrary } from '../state/review-library.js';
import { esc, root } from './dom.js';
import { gameDisplayName, pp654Cover } from './game-artwork.js';
import { pp660Search } from './game-search.js';
let draft = null;
let picker = -1;
let coverEditor = -1;
let addedGame = false;
const motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
const confirmSnapDuration = 440;
const confirmImpactOffset = .62;
function hasGame(slots, candidate) {
    return slots.some(favorite => {
        if (!favorite)
            return false;
        const id = favoriteId(favorite);
        const existing = gameFor(id);
        if (id === candidate.id || existing?.id === candidate.id)
            return true;
        if (igdbId(id) !== undefined && igdbId(candidate.id) !== undefined ||
            existing?.exactOnly || candidate.exactOnly)
            return false;
        return canonical(nameOf(favorite)) === canonical(candidate.name);
    });
}
function nameOf(favorite) {
    const id = favoriteId(favorite);
    return gameDisplayName(id, gameFor(id)?.name || (typeof favorite === 'string' ? id : favorite.name || id));
}
function artwork(favorite) {
    const name = nameOf(favorite);
    const cover = typeof favorite === 'string' ? '' : favorite.cover;
    return cover
        ? `<span class="pp654cover"><span>${esc(name)}</span><img data-favorite-custom src="${esc(cover)}" alt="" referrerpolicy="no-referrer" draggable="false"></span>`
        : pp654Cover(favoriteId(favorite), name);
}
function slotMarkup(favorite, index, editing, owner) {
    if (!favorite)
        return `<div class="favorites-slot" data-favorite-position="${index}">
    <button class="favorites-cover favorites-empty" data-favorite-pick="${index}" aria-label="Add favorite to slot ${index + 1}">+</button></div>`;
    const id = esc(favoriteId(favorite));
    const name = esc(nameOf(favorite));
    return `<div class="favorites-slot" data-favorite-position="${index}">
    <button class="favorites-cover" data-favorite-id="${id}"
      ${editing ? `data-favorite-hold="drag" data-favorite-cover="${index}" aria-label="Cover options for ${name}" title="Hold to reorder, or use the arrow keys"`
        : `data-656game="${id}" data-name="${name}" aria-label="Open ${name}" data-favorite-hold="${owner ? 'edit' : 'view'}"`}>
      ${artwork(favorite)}</button>
    ${editing ? `<button class="favorites-minus" data-favorite-remove="${index}" aria-label="Remove ${name}">−</button>` : ''}
    </div>`;
}
function gridMarkup(slots, editing, owner) {
    return [slots.slice(0, 4), slots.slice(4)].map((row, i) => row.length
        ? `<div class="favorites-row">${row.map((favorite, j) => slotMarkup(favorite, i * 4 + j, editing, owner)).join('')}</div>`
        : '').join('');
}
function pickerResults(games) {
    const available = games.filter(game => draft && !hasGame(draft, game));
    return available.length
        ? `<div class="pp668favgrid">${available.map(game => `<button data-favgame="${esc(game.id)}" aria-label="${esc(game.name)}">${pp654Cover(game.id, game.name)}<small>${esc(game.name)}</small></button>`).join('')}</div>`
        : '<p class="muted">No matching games to add.</p>';
}
function localGames(query = '') {
    return [...new Map([
            ...catalog, ...reviewLibrary.library.map(review => ({ id: gameKey(review), name: review.name })),
        ].map(game => [game.id, game])).values()].filter(game => canonical(game.name).includes(canonical(query)));
}
function panelMarkup() {
    if (picker >= 0)
        return `<div class="favoritepicker"><div class="row"><strong>Choose a favorite</strong>
    <button class="favorites-pill" data-favorite-close>Close</button></div>
    <input id="favsearch" type="search" placeholder="Search games" aria-label="Search games" autocomplete="off">
    <div id="favresults">${pickerResults(localGames())}</div></div>`;
    const favorite = draft?.[coverEditor];
    if (!favorite)
        return '';
    return `<form class="favorites-cover-form">
    <label for="favorite-cover-url">Cover image URL for ${esc(nameOf(favorite))}</label>
    <input id="favorite-cover-url" type="url" placeholder="https://…" maxlength="2000" value="${esc(typeof favorite === 'string' ? '' : favorite.cover)}">
    <div class="favorites-form-actions"><button type="submit" class="favorites-pill">Apply</button>
    <button type="button" class="favorites-pill" data-favorite-reset>Use default</button>
    <button type="button" class="favorites-pill" data-favorite-close>Close</button></div>
    </form>`;
}
function showcase(ids, owner) {
    const editing = owner && draft !== null;
    return `<header class="favorites-heading"><h3>All-Time Favorites</h3>
    ${owner && !editing && ids.length ? '<button class="favorites-pill" data-favorite-edit>Edit</button>' : ''}</header>
    <div class="favorites-grid"><div class="favorites-slots">${editing || ids.length ? gridMarkup(editing ? draft : ids, editing, owner)
        : '<button class="favorites-empty favorites-start" data-favorite-edit aria-label="Add favorites">+</button>'}</div></div>
    ${editing ? `<div class="favorites-controls">${panelMarkup()}
      <button class="favorites-pill favorites-confirm" data-favorite-confirm>Confirm</button>
      <small class="favorites-error" role="status"></small></div>` : ''}`;
}
export function favoriteView(publicFavorites, owner = true) {
    const favorites = owner ? savedFavorites() : normalizeFavorites(publicFavorites);
    if (!owner && !favorites.length)
        return '';
    return `<section class="favorites-showcase" aria-label="All-Time Favorites" ${owner ? 'data-favorites-owner' : ''}
    ${owner && draft ? 'data-favorites-editing' : ''}>${showcase(favorites, owner)}</section>`;
}
function positions(section) {
    return new Map(Array.from(section.querySelectorAll('[data-favorite-id]'), cover => [cover.dataset.favoriteId, cover.getBoundingClientRect()]));
}
function moveCovers(section, before, settle = false) {
    if (!motion())
        return;
    section.querySelectorAll('[data-favorite-id]').forEach(cover => {
        const old = before.get(cover.dataset.favoriteId);
        if (!old)
            return;
        const rect = cover.getBoundingClientRect();
        const dx = old.x - rect.x, dy = old.y - rect.y;
        if (!dx && !dy && !settle)
            return;
        const frames = settle ? [
            { transform: `translate(${dx}px, ${dy}px) scale(.98)`, offset: 0 },
            { transform: `translate(${dx}px, ${dy + 2}px) scale(.965)`, offset: .14,
                easing: 'cubic-bezier(.08,.82,.18,1)' },
            { transform: `translate(${dx * .06}px, ${dy * .06 - 2}px) scale(1.025)`, offset: confirmImpactOffset,
                easing: 'cubic-bezier(.22,.75,.3,1)' },
            { transform: 'translateY(1px) scale(.99)', offset: .84, easing: 'ease-out' },
            { transform: 'none', offset: 1 },
        ] : [
            { transform: `translate(${dx}px, ${dy}px)` },
            { transform: 'none' },
        ];
        cover.animate(frames, {
            duration: settle ? confirmSnapDuration : 210,
            easing: 'cubic-bezier(.22,.7,.25,1)',
        });
    });
}
function refresh(section, transition = 'update') {
    const before = positions(section);
    const frame = section.getBoundingClientRect();
    const height = frame.height;
    const outgoing = transition === 'confirm' && motion()
        ? Array.from(section.querySelectorAll('.favorites-empty, .favorites-minus, .favorites-confirm'), node => ({ rect: node.getBoundingClientRect(), className: node.className, text: node.textContent }))
        : [];
    section.getAnimations().forEach(animation => animation.cancel());
    section.toggleAttribute('data-favorites-editing', !!draft);
    section.innerHTML = showcase(savedFavorites(), true);
    moveCovers(section, before, transition === 'confirm');
    if (!motion())
        return;
    const nextHeight = section.getBoundingClientRect().height;
    if (height !== nextHeight)
        section.animate([{ height: `${height}px` }, { height: `${nextHeight}px` }], { duration: 280, easing: 'cubic-bezier(.22,.7,.25,1)' });
    for (const { rect, className, text } of outgoing) {
        const ghost = document.createElement('span');
        ghost.className = `${className} favorites-exit`;
        ghost.setAttribute('aria-hidden', 'true');
        ghost.textContent = text;
        Object.assign(ghost.style, { left: `${rect.left - frame.left}px`, top: `${rect.top - frame.top}px`,
            width: `${rect.width}px`, height: `${rect.height}px` });
        section.append(ghost);
        ghost.animate([{ opacity: 1, scale: '1' }, { opacity: 0, scale: '.8', translate: '0 -8px' }], { duration: 155, easing: 'ease-in' }).onfinish = () => ghost.remove();
    }
    if (transition === 'open') {
        section.querySelectorAll('.favorites-empty, .favorites-controls, .favorites-minus').forEach(node => node.animate([{ opacity: 0, scale: '.88' }, { opacity: 1, scale: '1' }], { duration: 260, easing: 'ease-out' }));
    }
}
function open(section) {
    if (draft)
        return;
    draft = savedFavorites();
    while (draft.length < favoriteLimit)
        draft.push(null);
    addedGame = false;
    refresh(section, 'open');
}
function revealGrid(section, smooth = true) {
    section.querySelector('.favorites-grid')?.scrollIntoView({
        block: 'nearest', inline: 'nearest', behavior: smooth && motion() ? 'smooth' : 'instant',
    });
}
function revealEditor(section) {
    const expansion = section.getAnimations()[0];
    const reveal = () => {
        if (section.isConnected && draft)
            revealGrid(section);
    };
    if (expansion)
        void expansion.finished.then(reveal, reveal);
    else
        reveal();
}
function confirmEffects(section) {
    if (!motion())
        return;
    const dustDirections = [[-30, -18], [-18, -30], [0, -25], [18, -30], [30, -18]];
    const puffDirections = [[-28, -12], [0, -24], [28, -12]];
    section.querySelectorAll('.favorites-slot').forEach((slot, index) => {
        const cover = slot.querySelector('.favorites-cover:not(.favorites-empty)');
        if (!cover)
            return;
        const shine = document.createElement('span');
        shine.className = 'favorites-shine';
        shine.setAttribute('aria-hidden', 'true');
        shine.innerHTML = '<i></i>';
        cover.append(shine);
        const gleam = shine.firstElementChild;
        gleam.animate([
            { transform: 'translateX(-180%) skewX(-18deg)', opacity: 0 },
            { transform: 'translateX(-120%) skewX(-18deg)', opacity: .62, offset: .18 },
            { transform: 'translateX(180%) skewX(-18deg)', opacity: .4, offset: .82 },
            { transform: 'translateX(260%) skewX(-18deg)', opacity: 0 },
        ], { duration: 320, delay: 300 + index * 48, easing: 'ease-in-out', fill: 'both' })
            .onfinish = () => shine.remove();
        const impact = document.createElement('span');
        impact.className = 'favorites-impact';
        impact.setAttribute('aria-hidden', 'true');
        slot.append(impact);
        let remaining = dustDirections.length + puffDirections.length;
        const cleanup = () => {
            if (--remaining === 0)
                impact.remove();
        };
        const delay = Math.round(confirmSnapDuration * confirmImpactOffset);
        for (const [dx, dy] of puffDirections) {
            const puff = document.createElement('i');
            puff.className = 'favorites-impact-puff';
            impact.append(puff);
            puff.animate([
                { transform: 'translate(-50%, -50%) scale(.35)', opacity: 0 },
                { transform: 'translate(-50%, -50%) scale(1.25)', opacity: .52, offset: .25 },
                { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(2.1)`, opacity: 0 },
            ], { duration: 320, delay, easing: 'ease-out' }).onfinish = cleanup;
        }
        dustDirections.forEach(([dx, dy], particleIndex) => {
            const dust = document.createElement('i');
            dust.className = 'favorites-impact-dust';
            impact.append(dust);
            dust.animate([
                { transform: 'translate(-50%, -50%) scale(.3)', opacity: 0 },
                { transform: 'translate(-50%, -50%) scale(1.15)', opacity: .94, offset: .2 },
                { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.16)`, opacity: 0 },
            ], { duration: 300 + particleIndex * 10, delay, easing: 'cubic-bezier(.12,.72,.25,1)' }).onfinish = cleanup;
        });
    });
}
function confirm(section) {
    if (!draft)
        return;
    const next = normalizeFavorites(draft);
    if (JSON.stringify(next) !== JSON.stringify(savedFavorites())) {
        if (addedGame)
            pp660Save();
        if (!writePref(favoritesKey, next)) {
            section.querySelector('.favorites-error').textContent = 'Could not save favorites. Try again.';
            return;
        }
    }
    draft = null;
    picker = coverEditor = -1;
    refresh(section, 'confirm');
    section.querySelector('[data-favorite-edit]')?.focus({ preventScroll: true });
    revealGrid(section, false);
    confirmEffects(section);
}
function animateSlot(section, slot, selector, frames) {
    if (motion())
        section.querySelector(`[data-favorite-position="${slot}"] ${selector}`)?.animate(frames, { duration: 240, easing: 'ease-out' });
}
function removeFavorite(section, slot) {
    if (!draft?.[slot])
        return;
    const old = section.querySelector(`[data-favorite-position="${slot}"] .favorites-cover`);
    const ghost = old?.cloneNode(true);
    draft[slot] = null;
    picker = coverEditor = -1;
    refresh(section);
    const replacement = section.querySelector(`[data-favorite-position="${slot}"]`);
    replacement?.querySelector('button')?.focus({ preventScroll: true });
    if (!ghost || !replacement || !motion())
        return;
    ghost.classList.add('favorites-removing');
    ghost.tabIndex = -1;
    ghost.setAttribute('aria-hidden', 'true');
    replacement.append(ghost);
    const animation = ghost.animate([{ scale: '1', opacity: 1 }, { scale: '.72', opacity: 0 }], { duration: 190, easing: 'ease-in' });
    animation.onfinish = () => ghost.remove();
    replacement.querySelector('button')?.animate([{ opacity: 0, scale: '.86' }, { opacity: 1, scale: '1' }], { duration: 210, delay: 75, fill: 'backwards' });
}
export function attachFavoritesEditor() {
    let hold;
    let consumeClick = false;
    function drawDrag(active, target) {
        const drag = active.drag;
        const { preview } = drag;
        const before = positions(preview);
        draft = moveFavorite(drag.original, drag.from, target);
        drag.to = target;
        preview.innerHTML = gridMarkup(draft, true, true);
        preview.querySelectorAll('[data-favorite-id]').forEach(cover => {
            cover.classList.toggle('favorites-drag-source', cover.dataset.favoriteId === active.cover.dataset.favoriteId);
        });
        moveCovers(preview, before);
    }
    function finish(event, canceled = false) {
        if (!hold || hold.pointer !== event.pointerId)
            return;
        const active = hold;
        hold = undefined;
        clearTimeout(active.timer);
        if (active.longPressed) {
            consumeClick = true;
            if (active.cover.dataset.favoriteHold === 'edit' && active.section.isConnected)
                revealEditor(active.section);
        }
        if (!active.drag)
            return;
        const { ghost, grid, preview, original, from, to } = active.drag;
        const bounds = ghost.getBoundingClientRect();
        ghost.remove();
        active.section.classList.remove('favorites-dragging');
        if (!active.section.isConnected) {
            draft = original;
            return;
        }
        const before = positions(preview);
        preview.remove();
        if (canceled)
            draft = original;
        const slots = grid.querySelector('.favorites-slots');
        slots.innerHTML = gridMarkup(draft, true, true);
        if (!canceled)
            moveCovers(slots, before);
        const cover = slots.querySelector(`[data-favorite-position="${canceled ? from : to}"] .favorites-cover`);
        if (cover && motion()) {
            cover.getAnimations().forEach(animation => animation.cancel());
            const rect = cover.getBoundingClientRect();
            cover.animate([
                { transform: `translate(${bounds.x - rect.x}px, ${bounds.y - rect.y}px) scale(1.06)` },
                { transform: 'translateY(1px) scale(.985)', offset: 0.78 },
                { transform: 'none' },
            ], { duration: 270, easing: 'ease-out' });
        }
        consumeClick = true;
    }
    root.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0)
            return;
        const cover = event.target.closest('[data-favorite-hold]');
        if (!cover)
            return;
        if (hold)
            return;
        const section = cover.closest('.favorites-showcase');
        const active = { pointer: event.pointerId, x: event.clientX, y: event.clientY,
            cover, section, touch: event.pointerType === 'touch', timer: window.setTimeout(() => {
                if (hold !== active || !cover.isConnected)
                    return;
                if (cover.dataset.favoriteHold !== 'drag') {
                    active.longPressed = true;
                    if (cover.dataset.favoriteHold === 'edit')
                        open(section);
                    return;
                }
                if (!draft)
                    return;
                picker = coverEditor = -1;
                section.querySelector('.favoritepicker, .favorites-cover-form')?.remove();
                const rect = cover.getBoundingClientRect();
                const from = Number(cover.closest('[data-favorite-position]').dataset.favoritePosition);
                const ghost = document.createElement('div');
                ghost.className = 'favorites-drag-ghost';
                ghost.setAttribute('aria-hidden', 'true');
                ghost.innerHTML = cover.innerHTML;
                Object.assign(ghost.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px` });
                const grid = cover.closest('.favorites-grid');
                const preview = document.createElement('div');
                // Keep the original touch target connected until the gesture ends.
                preview.className = 'favorites-drag-preview';
                preview.setAttribute('aria-hidden', 'true');
                grid.append(preview);
                document.body.append(ghost);
                if (!active.touch)
                    root.setPointerCapture(active.pointer);
                active.drag = { ghost, grid, preview, original: [...draft], offsetX: active.x, offsetY: active.y, from, to: from };
                section.classList.add('favorites-dragging');
                drawDrag(active, from);
                if (motion())
                    ghost.firstElementChild?.animate([{ scale: '1' }, { scale: '1.06' }], { duration: 150, fill: 'forwards', easing: 'ease-out' });
            }, 390) };
        hold = active;
    });
    document.addEventListener('pointerdown', () => { consumeClick = false; }, true);
    function moveDrag(active, x, y) {
        const drag = active.drag;
        drag.ghost.style.transform = `translate3d(${x - drag.offsetX}px,${y - drag.offsetY}px,0)`;
        const target = document.elementFromPoint(x, y)?.closest('[data-favorite-position]');
        if (target && drag.preview.contains(target)) {
            const index = Number(target.dataset.favoritePosition);
            if (index !== drag.to)
                drawDrag(active, index);
        }
    }
    document.addEventListener('pointermove', event => {
        if (!hold || hold.pointer !== event.pointerId)
            return;
        if (!hold.section.isConnected) {
            finish(event, true);
            return;
        }
        if (!hold.drag) {
            if (!hold.longPressed && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 9)
                finish(event, true);
        }
        else if (!hold.touch)
            moveDrag(hold, event.clientX, event.clientY);
    });
    document.addEventListener('touchmove', event => {
        const active = hold;
        if (!active?.touch || !active.drag || !active.section.isConnected || event.touches.length !== 1 || !event.cancelable)
            return;
        event.preventDefault();
        moveDrag(active, event.touches[0].clientX, event.touches[0].clientY);
    }, { capture: true, passive: false });
    document.addEventListener('pointerup', event => finish(event));
    document.addEventListener('pointercancel', event => finish(event, true));
    root.addEventListener('lostpointercapture', event => finish(event, true));
    for (const type of ['contextmenu', 'dragstart'])
        root.addEventListener(type, event => {
            if (event.target.closest('.favorites-cover') || hold?.drag)
                event.preventDefault();
        });
    document.addEventListener('click', event => {
        if (consumeClick && event.detail !== 0) {
            consumeClick = false;
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        const button = event.target.closest('button');
        const section = button?.closest('[data-favorites-owner]');
        if (!button || !section)
            return;
        const data = button.dataset;
        if (data.favoriteEdit !== undefined) {
            open(section);
            revealEditor(section);
        }
        else if (draft && data.favoriteConfirm !== undefined)
            confirm(section);
        else if (draft && data.favoriteRemove !== undefined)
            removeFavorite(section, Number(data.favoriteRemove));
        else if (draft && data.favgame && picker >= 0) {
            const candidate = gameFor(data.favgame) || { id: data.favgame, name: button.getAttribute('aria-label') || data.favgame };
            if (hasGame(draft, candidate))
                return;
            const slot = picker;
            draft[slot] = data.favgame;
            addedGame = true;
            picker = -1;
            refresh(section);
            section.querySelector(`[data-favorite-cover="${slot}"]`)?.focus({ preventScroll: true });
            animateSlot(section, slot, '.favorites-cover', [
                { transform: 'translateY(12px) scale(.92)', opacity: 0 },
                { transform: 'translateY(-2px) scale(1.04)', opacity: 1, offset: 0.75 },
                { transform: 'none' },
            ]);
        }
        else if (draft && data.favoritePick !== undefined) {
            picker = Number(data.favoritePick);
            coverEditor = -1;
            refresh(section);
            section.querySelector('#favsearch')?.focus();
        }
        else if (draft && data.favoriteCover !== undefined) {
            coverEditor = Number(data.favoriteCover);
            picker = -1;
            refresh(section);
            section.querySelector('#favorite-cover-url')?.focus();
        }
        else if (draft && data.favoriteReset !== undefined) {
            const favorite = draft[coverEditor];
            if (!favorite)
                return;
            draft[coverEditor] = favoriteId(favorite);
            coverEditor = -1;
            refresh(section);
        }
        else if (draft && data.favoriteClose !== undefined) {
            const selector = picker >= 0 ? `[data-favorite-pick="${picker}"]` : `[data-favorite-cover="${coverEditor}"]`;
            picker = coverEditor = -1;
            refresh(section);
            section.querySelector(selector)?.focus({ preventScroll: true });
        }
    }, true);
    root.addEventListener('error', event => {
        const image = event.target;
        if (image.hasAttribute('data-favorite-custom')) {
            const cover = image.closest('[data-favorite-id]');
            if (cover?.dataset.favoriteId)
                cover.innerHTML = pp654Cover(cover.dataset.favoriteId);
            else
                image.remove();
        }
    }, true);
    root.addEventListener('input', event => {
        const input = event.target;
        if (input.id === 'favorite-cover-url')
            input.setCustomValidity('');
        if (input.id !== 'favsearch')
            return;
        const results = input.closest('[data-favorites-owner]')?.querySelector('#favresults');
        if (!results)
            return;
        results.innerHTML = pickerResults(localGames(input.value));
        pp660Search(input, results, rows => { results.innerHTML = pickerResults(rows); });
    });
    root.addEventListener('submit', event => {
        const form = event.target;
        if (!form.classList.contains('favorites-cover-form'))
            return;
        event.preventDefault();
        const favorite = draft?.[coverEditor];
        if (!draft || !favorite)
            return;
        const input = form.querySelector('input');
        const url = favoriteCoverUrl(input.value);
        if (input.value && !url) {
            input.setCustomValidity('Enter an HTTPS image URL.');
            input.reportValidity();
            return;
        }
        const id = favoriteId(favorite);
        draft[coverEditor] = url ? { id, name: nameOf(favorite), cover: url } : id;
        const slot = coverEditor;
        coverEditor = -1;
        const section = form.closest('[data-favorites-owner]');
        refresh(section);
        section.querySelector(`[data-favorite-cover="${slot}"]`)?.focus({ preventScroll: true });
    });
    root.addEventListener('keydown', event => {
        const cover = event.target.closest('[data-favorite-cover]');
        const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[event.key];
        if (!draft || !cover || !delta)
            return;
        const from = Number(cover.dataset.favoriteCover), to = from + delta;
        if (to < 0 || to >= favoriteLimit)
            return;
        event.preventDefault();
        draft = moveFavorite(draft, from, to);
        const section = cover.closest('[data-favorites-owner]');
        picker = coverEditor = -1;
        refresh(section);
        section.querySelector(`[data-favorite-cover="${to}"]`)?.focus({ preventScroll: true });
    });
}
