import { changeJournalPin, journalIsPinned, journalPinOverridesKey } from '../domain/journal-pins.js';
import { enteredPlayHours, maxPlayHours, newestPlayHours, postedHoursIntent, statusOffersPlayedHours, validPlayHours } from '../domain/playtime.js';
import { gameTitle } from './game-artwork.js';
import { pp660Search, pp661Rows } from './game-search.js';
import { suggestedPlayPlatform, rememberPlayPlatform } from '../services/play-platform-preferences.js';
import { journalPlatformHeading } from '../domain/play-platform.js';
import { platformSelector, bindPlatformSelector, readPlatformSelection, platformContextLabel } from './platform-selector.js';
import { readPref, writePref } from '../services/preferences.js';
import { activityStatusId, deletedStatusKey, eventsKey, isDeletionAwareStatusPost, savedActivityStatusId, statusDeletionGuards } from '../services/activity-sync.js';
import { keepOwnerCurrentStatus, keepSharedCurrentStatus } from '../services/current-status-policy.js';
import { catalogCanonicalId, gameKey } from '../services/catalog.js';
import { community, session } from '../services/runtime.js';
import { hasStatusFeedSharing } from '../services/status-feed-capability.js';
import { invalidateOwnerPrimaryAfterStatusChange, mergeOwnerPlayingGuards, ownerPlayingGuards, effectiveOwnerPrimaryGame } from '../services/primary-game.js';
import { latestActivityByGame } from '../domain/currently-playing.js';
import { verifiedPrimaryGame } from '../domain/primary-game.js';
import { activityStatusWording, intentionalStatusUpdate, statusFeedChoice } from '../domain/status-update.js';
import { navigation } from '../state/navigation.js';
import { reviewLibrary } from '../state/review-library.js';
import { reviewSession } from '../state/review-session.js';
import { pp644backlog, pp654Backlog, pp656RecordBacklogMembership } from './backlog.js';
import { esc, pp644date, pp644time, pp64ago, root, v61dialog } from './dom.js';
import { pp645comments, pp645social, saveSocial, social } from './feed.js';
import { pp633Icon, pp64icons, pp64svg } from './icons.js';
import { pp645entries, pp645id, pp645journalList, pp645newId, pp645refresh, pp64entries } from './journal.js';
import { pp64current, pp64currentDisplay, pp64events, pp64mark, pp64meta, pp64statusCard, pp64word } from './profile.js';
import { ringReveal } from './reviews.js';
import { render } from './shell.js';
import { v6cover, v6game, v6games } from './tier-lists.js';
export const activityView = {};
const pp64ExpandedGameCategories = new Set();
export function pp64toggleGameCategory(key, expanded) {
    if (expanded)
        pp64ExpandedGameCategories.delete(key);
    else
        pp64ExpandedGameCategories.add(key);
}
function pp64libraryStatus(item) {
    const aliases = { 'Currently Playing': 'Playing', 'Recently Completed': 'Completed', Stopped: 'Dropped' };
    return (item.status && (aliases[item.status] || item.status)) || ({
        'Currently Playing': 'Playing',
        'Recently Completed': 'Completed',
        Stopped: 'Dropped',
        'Started playing': 'Playing',
        'Still playing': 'Playing',
        'Playing regularly': 'Playing Regularly',
        'Resumed playing': 'Playing',
        'Started playing again': 'Playing',
        'Started replaying': 'Playing',
        'Paused playing': 'Paused',
        Completed: 'Completed',
        Dropped: 'Dropped',
    }[item.action || ''] || '');
}
export function pp64renderGameLibrary(items, ownerKey, owner = false, playingGuards) {
    const latest = latestActivityByGame(items.map(item => ({ ...item, status: pp64libraryStatus(item) })), item => catalogCanonicalId(item.gameId, item.name));
    const primary = owner && session.uid ? verifiedPrimaryGame(pp64currentDisplay(), effectiveOwnerPrimaryGame(pp64events()), activityStatusId) : undefined;
    const definitions = [
        ['Playing', 'Currently Playing'],
        ['Playing Regularly', 'Playing Regularly'],
        ['Paused', 'Paused'],
        ['Completed', 'Completed'],
        ['Dropped', 'Stopped'],
    ];
    const categories = definitions.flatMap(([status, title]) => {
        const games = latest.filter(item => item.status === status && (owner ||
            keepSharedCurrentStatus({ ...item, type: item.type || 'status', status }, undefined, playingGuards)));
        if (!games.length)
            return [];
        const key = `${ownerKey}:${status}`;
        const expanded = pp64ExpandedGameCategories.has(key);
        const tiles = games.map(item => {
            const game = v6game(item.gameId), label = pp64word({ ...item, status: pp64libraryStatus(item) }, true);
            const statusMark = owner
                ? `<button type="button" class="pp64gameStatus pp64gameStatusButton" data-64="status" data-id="${esc(item.gameId)}" aria-label="Update ${esc(game.name)} status" title="Update status">${pp64mark(pp64libraryStatus(item))}</button>`
                : `<span class="pp64gameStatus" role="img" aria-label="${esc(label || title)}">${pp64mark(pp64libraryStatus(item))}</span>`;
            const isPrimary = primary?.gameId === item.gameId;
            const primaryAction = isPrimary ? 'Remove Primary Game' : 'Set as Primary Game';
            const star = owner && session.uid && status === 'Playing'
                ? `<button type="button" class="pp64gameHistory ppPrimaryGameStar" data-64="primary-game" data-id="${esc(item.gameId)}" aria-label="${primaryAction}: ${esc(game.name)}" title="${primaryAction}" aria-pressed="${isPrimary}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 2.9 6.4 7.1.8-5.2 4.7 1.5 7.1-6.3-3.6-6.3 3.6 1.5-7.1L2 9.2l7.1-.8z" fill="${isPrimary ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg></button>`
                : '';
            return `<article class="pp64gameTile"><button type="button" class="pp64gameCover" ${owner ? `data-64="status" data-id="${esc(item.gameId)}" aria-label="Update ${esc(game.name)} status"` : `data-656game="${esc(item.gameId)}" data-name="${esc(game.name)}" aria-label="Open ${esc(game.name)}"`}>${v6cover(item.gameId)}</button><div class="pp64gameCaption"><span title="${esc(game.name)}">${gameTitle(item.gameId, game.name)}</span>${star}${owner ? `<button type="button" class="pp64gameHistory" data-64="gamehistory" data-id="${esc(item.gameId)}" aria-label="View activity for ${esc(game.name)}" title="View activity">${pp64svg('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2')}</button>` : ''}</div>${statusMark}</article>`;
        }).join('');
        return `<section class="pp64gameCategory"><button type="button" class="pp64categoryHeading" data-64="game-category" data-category-key="${esc(key)}" aria-expanded="${expanded}">${pp64mark(status)}<span>${title}</span><small>${games.length}</small></button><div class="pp64categoryPanel${expanded ? ' expanded' : ''}" data-expanded="${expanded}"><div class="pp64categoryTiles"${expanded ? '' : ` data-carousel-rail role="region" aria-label="${esc(title)} games"`}>${tiles}</div></div></section>`;
    }).join('');
    return categories ? `<div class="pp64gameLibrary">${categories}</div>` : '<p class="muted pp64gameEmpty">No tracked games yet.</p>';
}
export function pp64gameHistory(id) {
    const game = v6game(id);
    const entries = pp64events().filter(item => item.gameId === id);
    const dialog = v61dialog(`<h3>${esc(game.name)} Activity</h3><div class="pp64gameHistoryEntries">${entries.map(entry => pp645statusCard(entry)).join('') || '<p class="muted">No activity for this game yet.</p>'}</div><button type="button" data-close>Close</button>`);
    dialog.classList.add('pp64dialog', 'pp64gameHistoryDialog');
    dialog.addEventListener('click', event => {
        if (event.target.closest('[data-close]'))
            dialog.close();
    });
}
function pp64row(x, current = false) {
    const platform = platformContextLabel(x.platform, x.status);
    return `<div class="pp64row">${v6cover(x.gameId)}<div><div class="pp642rowtitle"><strong>${gameTitle(x.gameId, x.name)}</strong><span class="pp641tag">${pp64mark(x.status)}<span>${esc(pp64word(x, current))}</span></span></div><small>${pp64ago(x.time)}${platform ? ' · ' + esc(platform) : ''}</small>${x.note ? `<p>${esc(x.note)}</p>` : ''}${pp645social(x)}</div><button class="pp642pencil" data-64="event" data-id="${esc(x.gameId)}" data-time="${x.time}" data-event-id="${esc(pp645id(x))}" aria-label="Edit status">${pp64svg('M4 20l4-1L20 7l-3-3L5 16z M14 7l3 3')}</button>${current ? `<button data-64="status" data-id="${esc(x.gameId)}" aria-label="New status">›</button>` : ''}</div>`;
}
export function pp64pick(callback, suggest = false, onCancel) {
    let chosen = false;
    let dlg = v61dialog(`<h3>Select a game</h3><input placeholder="Search for a game..." id="pp64search"><div id="pp64results"></div><button class="ppStandaloneDismiss" data-close>Cancel</button>`);
    dlg.classList.add('pp64dialog');
    if (onCancel)
        dlg.addEventListener('close', () => { if (!chosen)
            onCancel(); }, { once: true });
    let draw = () => {
        let q = dlg.querySelector('input').value.toLowerCase(), a = v6games().filter((x) => x.name.toLowerCase().includes(q)), ids = suggest
            ? pp64currentDisplay()
                .filter((x) => ['Playing', 'Paused'].includes(x.status))
                .map((x) => x.gameId)
            : [];
        let row = (x) => `<button class="pp64pick pp642suggest" style="--status:${pp64meta(pp64currentDisplay().find((y) => y.gameId === x.id)?.status)[0]}" data-game="${esc(x.id)}">${v6cover(x.id)}<span>${esc(x.name)}<small>${esc(pp64currentDisplay().find((y) => y.gameId === x.id)?.status || '')}</small></span>›</button>`;
        dlg.querySelector('#pp64results').innerHTML =
            (!q && ids.length
                ? '<small>Suggested games</small>' +
                    a
                        .filter((x) => ids.includes(x.id))
                        .map(row)
                        .join('') +
                    '<small>All Games</small>'
                : '') +
                (!q && suggest ? pp644backlog(a, ids) : '') +
                '<div class="pp642covers">' +
                a
                    .filter((x) => q || !ids.includes(x.id))
                    .map((x) => `<button data-game="${esc(x.id)}" aria-label="${esc(x.name)}">${v6cover(x.id)}<small>${esc(x.name)}</small></button>`)
                    .join('') +
                '</div>';
    };
    draw();
    dlg.querySelector('input').oninput = () => {
        draw();
        pp660Search(dlg.querySelector('input'), dlg.querySelector('#pp64results'), (rows) => {
            dlg.querySelector('#pp64results').innerHTML = pp661Rows(rows, 'data-game', true);
        });
    };
    dlg.onclick = (e) => {
        let b = e.target.closest('button');
        if (!b)
            return;
        if (b.hasAttribute('data-close'))
            dlg.close();
        if (b.dataset.game) {
            chosen = true;
            dlg.close();
            callback(b.dataset.game);
        }
    };
}
export function pp64update(id, edit = null, initial = null, draftSharing, draft) {
    if (!id)
        return pp64pick(pp64update, true);
    const uid = session.uid;
    const hasCurrentIdentity = (event) => {
        const authorId = uid || 'local';
        return isDeletionAwareStatusPost({ type: 'status', authorId, postId: encodeURIComponent(authorId + ':' + pp645id(event)) });
    };
    const sharingAvailable = () => !!uid && session.uid === uid && hasStatusFeedSharing() && (!edit || hasCurrentIdentity(edit));
    const shareToFeed = sharingAvailable()
        ? `<label class="pp64shareToFeed"><input type="checkbox" data-status-share-to-feed${(draftSharing ?? (edit ? edit.feedShared === true : true)) ? ' checked' : ''}> <span>Share to Feed</span></label><small class="muted">Notes follow your Play Activity privacy setting.</small>`
        : '';
    const game = v6game(id);
    const sameGame = (event) => catalogCanonicalId(event.gameId, event.name) === catalogCanonicalId(id, game.name);
    const old = pp64current().find(sameGame);
    const draftForGame = draft?.gameId === id ? draft : undefined;
    const selectedPlatform = draftForGame ? draftForGame.platform : edit ? edit.platform ?? undefined : suggestedPlayPlatform(id);
    let platformTouched = draftForGame?.platformTouched ?? false;
    const initialHours = draftForGame?.hours ?? (edit ? edit.statusHours ?? '' :
        newestPlayHours([
            ...pp64events().filter(sameGame).map(row => ({ time: row.postedStatusHoursAt ?? row.time, hours: row.statusHours })),
            ...reviewLibrary.library.filter(row => catalogCanonicalId(row.gameId || gameKey(row), row.name) === catalogCanonicalId(id, game.name))
                .map(row => ({ time: row.reportedHoursAt ?? row.saved, hours: row.reportedHours })),
        ]) ?? '');
    const intentId = edit ? pp645id(edit) : pp645newId();
    let submitted = false;
    let st = draft?.status || initial || edit?.status || old?.status || 'Playing', dlg = v61dialog(`<h3>Update Play Status</h3><button id="pp64change" class="pp64pick">${v6cover(id)}<span>${esc(game.name)}</span>⌄</button><div class="pp64states">${['Playing', 'Playing Regularly', 'Paused', 'Completed', 'Dropped'].map((x) => `<button data-state="${x}">${pp64mark(x)}<small>${x}</small></button>`).join('')}</div>${platformSelector(id, selectedPlatform, 'Played on...')}<label class="ppPlayHours" data-status-hours hidden>Hours Played (Optional)<input data-hours inputmode="decimal" type="number" min="0.1" max="${maxPlayHours}" step="0.1" value="${esc(initialHours)}"><small class="muted">Posted hours follow your Play Activity privacy setting.</small></label><textarea placeholder="Anything you'd like to share? (Optional)">${esc(draft?.note ?? edit?.note ?? '')}</textarea>${shareToFeed}<button class="pp64primary" id="pp64post">${edit ? 'Save Changes' : 'Update Status'}</button>${edit ? '<button data-remove style="color:#dc2626">Delete Status</button>' : ''}<button data-close>Cancel</button>`);
    dlg.classList.add('pp64dialog');
    bindPlatformSelector(dlg, () => { platformTouched = true; });
    const hoursInput = dlg.querySelector('[data-hours]');
    let hoursTouched = draftForGame?.hoursTouched ?? false;
    hoursInput.addEventListener('input', () => { hoursTouched = true; hoursInput.setCustomValidity(''); });
    const refresh = () => {
        dlg
            .querySelectorAll('[data-state]')
            .forEach((b) => b.classList.toggle('chosen', b.dataset.state === st));
        dlg.querySelector('[data-status-hours]').hidden = !statusOffersPlayedHours(st);
    };
    refresh();
    dlg.onclick = (e) => {
        let b = e.target.closest('button');
        if (!b)
            return;
        if (b.dataset.state) {
            st = b.dataset.state;
            refresh();
        }
        if (b.hasAttribute('data-close'))
            dlg.close();
        if (b.id === 'pp64change') {
            const choice = dlg.querySelector('[data-status-share-to-feed]')?.checked;
            const state = { gameId: id, platform: readPlatformSelection(dlg), platformTouched, status: st,
                note: dlg.querySelector('textarea').value, hours: hoursInput.value, hoursTouched };
            dlg.close();
            pp64pick((next) => { if (session.uid === uid)
                pp64update(next, edit, initial, choice, state); }, true, () => { if (session.uid === uid)
                pp64update(id, edit, initial, choice, state); });
        }
        if (b.hasAttribute('data-remove') && edit) {
            dlg.close();
            let q = v61dialog('<h3>Delete status?</h3><p>This cannot be undone.</p><button data-cancel>Cancel</button><button data-delete style="background:#c82f38;color:white">Delete Status</button>');
            q.classList.add('pp64dialog');
            q.onclick = (e) => {
                if (e.target.closest('[data-cancel]'))
                    q.close();
                if (e.target.closest('[data-delete]')) {
                    if (!removeOwnStatus(edit))
                        return;
                    q.close();
                    render();
                }
            };
            return;
        }
        if (b.id === 'pp64post') {
            if (session.uid !== uid) {
                dlg.close();
                return;
            }
            // Re-read immediately before saving: a second dialog or device may have
            // already renewed the old entry while this dialog was open.
            const latest = pp64current().find(sameGame);
            const platform = readPlatformSelection(dlg);
            if (submitted)
                return;
            const duration = enteredPlayHours(statusOffersPlayedHours(st) ? hoursInput.value : '');
            if (!duration.valid || (statusOffersPlayedHours(st) && hoursInput.validity.badInput)) {
                hoursInput.setCustomValidity(`Enter up to ${maxPlayHours} hours with at most one decimal place, or leave it blank.`);
                hoursInput.reportValidity();
                return;
            }
            const plan = intentionalStatusUpdate(st, latest, !!edit, !!latest && hasCurrentIdentity(latest) &&
                keepOwnerCurrentStatus(latest, undefined, ownerPlayingGuards()));
            const checkbox = dlg.querySelector('[data-status-share-to-feed]');
            const note = dlg.querySelector('textarea').value.trim();
            if (plan.save) {
                const prior = edit ? pp64events().find(x => sameGame(x) && x.time < edit.time) : latest;
                const action = activityStatusWording(st, prior);
                // A dialog ID survives storage or network retries; a distinct intentional update receives its own ID.
                const eventTime = edit?.time ?? Math.max(Date.now(), (latest?.time ?? 0) + 1);
                const consent = checkbox && sharingAvailable() ? checkbox.checked :
                    !!edit && edit.feedShared === true && note === (edit.note ?? '').trim();
                const share = statusFeedChoice(st, note, consent) === true;
                const postedHours = statusOffersPlayedHours(st) ? postedHoursIntent(duration.hours, edit?.postedStatusHoursTenths, !edit || hoursTouched) : undefined;
                const hoursAt = hoursTouched || !edit ? Date.now() : edit.postedStatusHoursAt;
                const statusEvent = {
                    id: intentId,
                    gameId: id,
                    name: game.name,
                    status: st,
                    action: edit?.status === st && edit.action ? edit.action : action,
                    time: eventTime,
                    ...(edit ? { editedAt: Date.now() } : {}),
                    note,
                    ...(platform ? { platform } : edit?.platform !== undefined ? { platform: null } : {}),
                    feedShared: share,
                    ...(statusOffersPlayedHours(st) && duration.hours !== undefined ? { statusHours: duration.hours } : {}),
                    ...(postedHours !== undefined && hoursAt !== undefined ? { postedStatusHoursTenths: postedHours, postedStatusHoursAt: hoursAt } : {}),
                };
                const saved = writePref('playprint.activity.v1', [
                    statusEvent,
                    ...pp64events().filter((x) => pp645id(x) !== intentId),
                ]);
                if (!saved)
                    return;
                submitted = true;
                if (platformTouched || platform !== selectedPlatform || (!edit && platform))
                    rememberPlayPlatform(id, platform);
                invalidateOwnerPrimaryAfterStatusChange(pp64events());
                if (plan.achievementTransition) {
                    const history = readPref('playprint.achievementStatusHistory.v1', []);
                    if (!history.some(event => (event.id || `${event.gameId}:${event.time}`) === statusEvent.id))
                        writePref('playprint.achievementStatusHistory.v1', [...history, statusEvent]);
                }
            }
            if (edit?.status === st) {
                dlg.close();
                render();
                return;
            }
            if (st === 'Playing' || st === 'Paused') {
                let a = pp654Backlog();
                if (!a.includes(id) && initial) {
                    const addedAt = Date.now();
                    writePref('playprint.backlog.v1', [...a, id]);
                    const dates = readPref('playprint.backlogDates', {});
                    dates[id] = addedAt;
                    writePref('playprint.backlogDates', dates);
                    pp656RecordBacklogMembership(id, true, addedAt);
                }
            }
            else if (st === 'Completed' || st === 'Dropped') {
                pp656RecordBacklogMembership(id, false);
                writePref('playprint.backlog.v1', pp654Backlog().filter((x) => x !== id));
            }
            dlg.close();
            render();
        }
    };
}
export function pp64activity() {
    let tab = readPref('playprint.activityTab', 'My Games'), id = readPref('playprint.journalGame', '');
    const journalEntries = tab === 'Journal' && id ? pp645entries(id) : [];
    return `<div class="pp644activity">${tab === 'Journal' && id
        ? `<div class="pp644journalhead"><button data-64="journalback" aria-label="Back">${pp64svg('M19 12H5m7-7-7 7 7 7')}</button><h2>${esc(v6game(id).name)}</h2><span></span></div><p class="pp644count">${journalEntries.length} journal entries</p>${pp64entries(id, journalEntries)}`
        : `<div class="pp64tabs">${['My Games', 'Activity', 'Journal'].map((x) => `<button data-64="tab" data-id="${x}" class="${tab === x ? 'chosen' : ''}">${pp64svg({ Activity: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2', 'My Games': pp64icons()[3], Journal: 'M12 5v15 M3 4q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1z' }[x])}${x}</button>`).join('')}</div>${tab === 'Activity'
            ? pp64events()
                .map((x) => pp64row(x))
                .join('') || '<p class="muted">No activity yet.</p>'
            : tab === 'My Games'
                ? pp64renderGameLibrary(pp64currentDisplay(), 'self', true)
                : pp645journalList() || '<p class="muted">No journals yet.</p>'}`}<button class="v624maker pp643float ${tab === 'Journal' ? 'pp644blue' : ''}" data-64="${tab === 'Journal' ? 'journalnew' : 'status'}" ${tab === 'Journal' && id ? `data-id="${esc(id)}"` : ''}>${tab === 'Journal' ? pp64svg('M12 5v15 M3 4q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1z') : pp633Icon('play')} ${tab === 'Journal' ? 'New Journal Entry' : 'Update Status'}</button></div>`;
}
export let pp655Tab = 'Friends';
export function pp655Icon(t) {
    return ('<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        {
            Friends: '<circle cx="9" cy="7" r="3"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M16 4a3 3 0 0 1 0 6m2 3a6 6 0 0 1 4 6v2"/>',
            Popular: '<path d="M12 2c2 6 7 7 7 13a7 7 0 0 1-14 0c0-3 2-6 4-8 0 4 2 5 2 5 2-3 2-6 1-10z"/>',
            Global: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
        }[t] +
        '</svg>');
}
const homeFeedTabs = ['Friends', 'Global'];
const feedScroll = new Map();
let feedViewer;
let explicitFeedTab = false;
export function syncHomeFeedDefault(viewer, followingKnown, hasFriends) {
    if (viewer !== feedViewer) {
        feedViewer = viewer;
        feedScroll.clear();
        explicitFeedTab = false;
        pp655Tab = viewer ? 'Friends' : 'Global';
    }
    if (!explicitFeedTab && followingKnown)
        pp655Tab = hasFriends ? 'Friends' : 'Global';
    paintHomeFeedTabs();
}
export function homeFeedTabMarkup() {
    return '<div class="pp64tabs pp642feedtabs" role="group" aria-label="Home feed" style="--feed-tabs:2;--feed-index:' +
        (pp655Tab === 'Global' ? 1 : 0) + '">' + homeFeedTabs.map(tab => '<button type="button" data-64="feed" data-id="' + tab + '" aria-controls="pp652feed" aria-pressed="' +
        (tab === pp655Tab) + '"' + (tab === pp655Tab ? ' class="chosen"' : '') + '>' + pp655Icon(tab) + tab + '</button>').join('') + '</div>';
}
function paintHomeFeedTabs() {
    const bar = document.querySelector('.pp642home .pp642feedtabs');
    if (!bar)
        return;
    bar.style.setProperty('--feed-index', pp655Tab === 'Global' ? '1' : '0');
    bar.querySelectorAll('button').forEach(button => {
        button.classList.toggle('chosen', button.dataset.id === pp655Tab);
        button.setAttribute('aria-pressed', String(button.dataset.id === pp655Tab));
    });
}
export function pp655Switch(id) {
    if (id !== 'Friends' && id !== 'Global')
        return;
    const old = pp655Tab;
    const body = document.querySelector('.pp642home .pp655body');
    if (!body)
        return;
    explicitFeedTab = true;
    if (old === id)
        return;
    const dir = Math.sign(homeFeedTabs.indexOf(id) - homeFeedTabs.indexOf(old));
    feedScroll.set(old, window.scrollY);
    pp655Tab = id;
    paintHomeFeedTabs();
    // Preserve the shared new-post control; reset only the outgoing feed surface.
    const list = body.querySelector('#pp652feed');
    if (list) {
        const next = document.createElement('div');
        next.id = 'pp652feed';
        list.replaceWith(next);
    }
    community.refreshFeed?.();
    window.scrollTo({ top: feedScroll.get(id) ?? 0, behavior: 'instant' });
    body.getAnimations().forEach(animation => animation.cancel());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        body.animate([{ transform: 'translateX(' + dir * 45 + 'px)' }, { transform: 'translateX(0)' }], { duration: 270, easing: 'cubic-bezier(.42,0,.22,1)' });
    }
}
export let pp656Posts;
export function pp657Burst(b, on) {
    if (!b || matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    let svg = b.querySelector('svg');
    svg?.animate(on
        ? [
            { transform: 'scale(.7)' },
            { transform: 'scale(1.55) rotate(-12deg)' },
            { transform: 'scale(.9)' },
            { transform: 'scale(1)' },
        ]
        : [{ transform: 'scale(1)' }, { transform: 'scale(.75)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' });
    if (!on)
        return;
    let r = (svg || b).getBoundingClientRect();
    for (let i = 0; i < 12; i++) {
        let p = document.createElement('i'), a = (i * Math.PI) / 6;
        p.className = 'pp657spark';
        p.style.left = r.left + r.width / 2 + 'px';
        p.style.top = r.top + r.height / 2 + 'px';
        document.body.append(p);
        p.animate([
            { transform: 'rotate(' + a + 'rad) translateY(-12px) scale(.4)', opacity: 0 },
            { transform: 'rotate(' + a + 'rad) translateY(-37px) scale(1.2)', opacity: 1, offset: 0.25 },
            { transform: 'rotate(' + a + 'rad) translateY(-76px) scale(.65)', opacity: 0.8, offset: 0.65 },
            { transform: 'rotate(' + a + 'rad) translateY(-90px) scale(0)', opacity: 0 },
        ], { duration: 650, easing: 'ease-out' }).finished.then(() => p.remove(), () => p.remove());
    }
}
export function profileStatus() {
    return pp64statusCard();
}
function profileActivity() {
    return pp64renderGameLibrary(pp64currentDisplay(), 'self-profile', true);
}
export function removeOwnStatus(event) {
    const id = pp645id(event);
    const retained = readPref(eventsKey, []).filter(entry => savedActivityStatusId(entry, gameKey) !== id);
    const pending = readPref(deletedStatusKey, []);
    const guards = statusDeletionGuards(pp64events(), new Set([id]), entry => savedActivityStatusId(entry, gameKey), catalogCanonicalId);
    if (!writePref(deletedStatusKey, [...new Set([...pending, id])])) {
        alert('Could not save this deletion. Try again.');
        return false;
    }
    // Once the durable intent is stored, sync can complete the same exact deletion
    // even if this local cleanup is interrupted.
    mergeOwnerPlayingGuards(guards);
    writePref(eventsKey, retained);
    invalidateOwnerPrimaryAfterStatusChange(pp64events());
    return true;
}
export async function pp641image(source, save) {
    let im;
    if (typeof source === 'string') {
        im = new Image();
        im.src = source;
        await im.decode();
    }
    else
        im = await createImageBitmap(source);
    let q = v61dialog(`<h3>Edit Profile Picture</h3><canvas class="pp641canvas" width="320" height="320"></canvas><label>Zoom <input type="range" min="1" max="4" step=".01" value="1"></label><div class="pp641tools"><button data-tool="move" class="chosen">Crop</button><button data-tool="rotate">Rotate</button><button data-tool="draw">Draw</button><button data-tool="undo">Undo</button><button data-tool="reset">Reset</button></div><div class="pp641palette">${['#ffffff', '#111111', '#ef5555', '#efbd46', '#4cce79', '#4b9aff', '#ad72ec'].map((c) => `<button data-ink="${c}" class="${c === '#ffffff' ? 'chosen' : ''}" style="background:${c}" aria-label="Ink ${c}"></button>`).join('')}</div><button class="pp64primary" data-save>Save Image</button><button data-cancel>Cancel</button>`);
    q.classList.add('pp64dialog');
    let c = q.querySelector('canvas'), ctx = c.getContext('2d'), zoom = 1, angle = 0, x = 0, y = 0, mode = 'move', ink = '#ffffff', strokes = [], active = null, last = null;
    function paint() {
        ctx.fillStyle = '#222';
        ctx.fillRect(0, 0, 320, 320);
        ctx.save();
        ctx.translate(160 + x, 160 + y);
        ctx.rotate(angle);
        let k = (320 / Math.min(im.width, im.height)) * zoom;
        ctx.drawImage(im, (-im.width * k) / 2, (-im.height * k) / 2, im.width * k, im.height * k);
        ctx.restore();
        for (let s of strokes) {
            ctx.strokeStyle = s.ink;
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(...s.points[0]);
            for (let p of s.points)
                ctx.lineTo(...p);
            if (s.points.length === 1)
                ctx.lineTo(s.points[0][0] + 0.1, s.points[0][1]);
            ctx.stroke();
        }
    }
    function point(e) {
        let r = c.getBoundingClientRect();
        return [((e.clientX - r.left) * 320) / r.width, ((e.clientY - r.top) * 320) / r.height];
    }
    let pointers = new Map(), pinch = null;
    function pair() {
        let [a, b] = [...pointers.values()];
        return {
            mx: (a[0] + b[0]) / 2,
            my: (a[1] + b[1]) / 2,
            d: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
        };
    }
    c.onpointerdown = (e) => {
        c.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, point(e));
        if (pointers.size === 2) {
            if (active && active.points.length === 1)
                strokes.pop();
            active = null;
            pinch = { ...pair(), zoom, x, y };
            last = null;
        }
        else if (pointers.size === 1) {
            last = point(e);
            if (mode === 'draw') {
                active = { ink, points: [last] };
                strokes.push(active);
            }
        }
        paint();
    };
    c.onpointermove = (e) => {
        if (!pointers.has(e.pointerId))
            return;
        let p = point(e);
        pointers.set(e.pointerId, p);
        if (pointers.size >= 2 && pinch) {
            let a = pair();
            zoom = Math.max(1, Math.min(4, (pinch.zoom * a.d) / pinch.d));
            let k = zoom / pinch.zoom;
            x = a.mx - 160 - (pinch.mx - 160 - pinch.x) * k;
            y = a.my - 160 - (pinch.my - 160 - pinch.y) * k;
            q.querySelector('input').value = String(zoom);
        }
        else if (last) {
            if (active)
                active.points.push(p);
            else if (mode === 'move') {
                x += p[0] - last[0];
                y += p[1] - last[1];
            }
            last = p;
        }
        paint();
    };
    c.onpointerup =
        c.onpointercancel =
            c.onlostpointercapture =
                (e) => {
                    pointers.delete(e.pointerId);
                    pinch = null;
                    active = null;
                    last = pointers.size === 1 && mode === 'move' ? [...pointers.values()][0] : null;
                };
    q.querySelector('input').oninput = (e) => {
        zoom = +e.target.value;
        paint();
    };
    q.onclick = (e) => {
        let b = e.target.closest('button');
        if (!b)
            return;
        let t = b.dataset.tool;
        if (t === 'move' || t === 'draw')
            mode = t;
        if (t === 'rotate')
            angle += Math.PI / 2;
        if (t === 'undo')
            strokes.pop();
        if (t === 'reset') {
            x = y = angle = 0;
            zoom = 1;
            strokes = [];
            q.querySelector('input').value = '1';
        }
        if (b.dataset.ink) {
            ink = b.dataset.ink;
            mode = 'draw';
        }
        q.querySelectorAll('[data-tool]').forEach((z) => z.classList.toggle('chosen', z.dataset.tool === mode));
        q.querySelectorAll('[data-ink]').forEach((z) => z.classList.toggle('chosen', z.dataset.ink === ink));
        paint();
        if (b.hasAttribute('data-save')) {
            let image = c.toDataURL('image/jpeg', 0.85);
            for (const quality of [0.7, 0.5, 0.3]) {
                if (image.length <= 150000)
                    break;
                image = c.toDataURL('image/jpeg', quality);
            }
            if (image.length > 150000) {
                alert('Image too large. Please try another image.');
                return;
            }
            save(image);
            q.close();
        }
        if (b.hasAttribute('data-cancel'))
            q.close();
    };
    paint();
}
let pp643origin = null;
export function pp643slide(reverse = false) {
    let el = root.querySelector('.profileview');
    if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        el.animate([
            { transform: `translateX(${reverse ? -35 : 35}px)`, opacity: 0.4 },
            { transform: 'translateX(0)', opacity: 1 },
        ], { duration: 260, easing: 'ease-out' });
}
function pp643open(id) {
    if (!reviewLibrary.library.some((x) => x.id === id))
        return;
    pp643origin = { scroll: window.scrollY, feed: readPref('playprint.feed642', 'Friends') };
    navigation.selectedReview = id;
    navigation.page = 'reviewdetail';
    render();
    window.scrollTo(0, 0);
    pp643slide();
    ringReveal();
    root.querySelector('#historyMarker')?.classList.add('pp643flash');
}
export function pp645statusCard(x, inJournal = false, journalActions = '') {
    const platform = platformContextLabel(x.platform, x.status);
    const action = pp64word(x) || 'Status update';
    const heading = inJournal ? journalPlatformHeading(action, x.platform) : action;
    const hours = validPlayHours(x.statusHours) ? ` · ${x.statusHours} h` : '';
    const audience = typeof x.feedShared === 'boolean' ? (x.feedShared ? ' · Share to Feed on' : ' · Not shared to feed') : '';
    return `<article class="journalEntry pp645statuscard${inJournal ? ' pp645journalstatus' : ''}" style="--status:${pp64meta(x.status)[0]}"><header>${pp64mark(x.status)}<div><strong${inJournal ? ' class="ppJournalTitle"' : ''}>${esc(heading)}</strong><small${inJournal ? ' class="ppJournalDate"' : ''}>${pp644date(x.time)} · ${pp644time(x.time)}${platform && !inJournal ? ' · ' + esc(platform) : ''}${hours}${audience}</small></div></header>${inJournal ? journalActions : ''}${x.note ? `<p>${esc(x.note)}</p>` : ''}${pp645social(x)}${inJournal ? '' : `<div class="pp64actions"><button class="pp642pencil" data-64="event" data-id="${esc(x.gameId)}" data-time="${x.time}" data-event-id="${esc(pp645id(x))}" aria-label="Edit status">${pp64svg('M4 20l4-1L20 7l-3-3L5 16z')}</button></div>`}</article>`;
}
let pp646busy = false;
async function pp646pin(b) {
    if (pp646busy)
        return;
    pp646busy = true;
    let id = b.dataset['645pin'], pins = readPref('playprint.journalPins', []), overrides = readPref(journalPinOverridesKey, null), on = journalIsPinned(id, pins, b.dataset.autoPin === 'true', overrides), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, svg = b.querySelector('svg'), host = b.closest('.pp644activity');
    try {
        if (!reduce && svg) {
            let frames = on
                ? [
                    { transform: 'rotate(0deg) scale(1)', color: '#e34b50' },
                    { transform: 'translateY(3px) scale(.82)', offset: 0.22 },
                    { transform: 'translateY(-9px) rotate(-45deg) scale(1.12)', offset: 0.6 },
                    { transform: 'rotate(-90deg)', color: 'var(--pp646pin)' },
                ]
                : [
                    { transform: 'rotate(-90deg)', color: 'var(--pp646pin)' },
                    { transform: 'translateY(-9px) rotate(0deg) scale(1.12)', color: '#e34b50', offset: 0.4 },
                    { transform: 'translateY(4px) rotate(0deg) scale(.88)', offset: 0.72 },
                    { transform: 'rotate(0deg) scale(1)', color: '#e34b50' },
                ];
            await svg
                .animate(frames, { duration: 340, easing: 'ease-in-out', fill: 'forwards' })
                .finished.catch(() => { });
        }
        let old = new Map([...root.querySelectorAll('.pp645pinrow')].map((r) => [
            r.querySelector('[data-645pin]').dataset['645pin'],
            r.getBoundingClientRect(),
        ])), y = window.scrollY;
        writePref(journalPinOverridesKey, changeJournalPin(overrides, id, !on, Date.now()));
        if (!host?.isConnected)
            return;
        pp645refresh();
        window.scrollTo({ top: y, behavior: 'instant' });
        if (reduce)
            return;
        let animations = [];
        for (let r of root.querySelectorAll('.pp645pinrow')) {
            let k = r.querySelector('[data-645pin]').dataset['645pin'], a = old.get(k), z = r.getBoundingClientRect();
            if (!a)
                continue;
            let dy = a.top - z.top;
            if (k === id) {
                r.style.zIndex = '2';
                r.style.position = 'relative';
                animations.push(r
                    .animate([
                    { transform: `translateY(${dy}px) scale(1)` },
                    { transform: `translateY(${dy * 0.88 - 5}px) scale(1.025)`, offset: 0.18 },
                    { transform: 'translateY(0) scale(1)' },
                ], { duration: 650, easing: 'cubic-bezier(.42,0,.22,1)' })
                    .finished.catch(() => { })
                    .finally(() => {
                    r.style.zIndex = '';
                    r.style.position = '';
                }));
            }
            else if (Math.abs(dy) > 1)
                animations.push(r
                    .animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], {
                    duration: 650,
                    easing: 'cubic-bezier(.42,0,.22,1)',
                })
                    .finished.catch(() => { }));
        }
        await Promise.all(animations);
    }
    finally {
        pp646busy = false;
    }
}
export function resetActivityView() {
    pp656Posts = new Map();
    activityView.pp656Selected = null;
    activityView.pp656Scroll = 0;
}
export function attachActivityNavigation() {
    document.addEventListener('click', (e) => {
        let b = e.target.closest('[data-643jump],[data-643review],[data-643sample],[data-reviewback],[data-shell]');
        if (!b)
            return;
        if (b.hasAttribute('data-shell')) {
            pp643origin = null;
            return;
        }
        if (b.hasAttribute('data-reviewback') && pp643origin) {
            e.preventDefault();
            e.stopImmediatePropagation();
            let o = pp643origin;
            pp643origin = null;
            writePref('playprint.feed642', o.feed);
            navigation.page = 'home';
            render();
            window.scrollTo(0, o.scroll);
            pp643slide(true);
            return;
        }
        if (b.hasAttribute('data-643review')) {
            e.stopImmediatePropagation();
            pp643open(b.dataset['643review']);
            return;
        }
        if (b.hasAttribute('data-643sample')) {
            e.stopImmediatePropagation();
            let q = v61dialog('<h3>Example community review</h3><p>PixelKnight · Super Mario Odyssey</p><h2>96</h2><p>One of the most creative platformers I have played.</p><p class="muted">Sample account. Full review history will be available with community accounts.</p><button data-close>Back</button>');
            q.classList.add('pp64dialog');
            q.querySelector('button').onclick = () => q.close();
            return;
        }
        if (b.hasAttribute('data-643jump')) {
            e.stopImmediatePropagation();
            let i = +b.dataset['643jump'];
            if (navigation.page === 'review' &&
                reviewSession.stage !== 'select' &&
                reviewSession.stage !== 'summary')
                return;
            navigation.page = i === 0 ? 'profile' : 'section';
            navigation.section = i === 0 ? '' : 'Play Activity';
            if (i !== 0) {
                writePref('playprint.activityTab', i === 2 ? 'Journal' : 'My Games');
                writePref('playprint.journalGame', '');
            }
            render();
            window.scrollTo(0, 0);
            pp643slide();
            let el = root.querySelector(i === 0 ? '.pp64avatarButton' : i === 2 ? '.pp64tabs' : '.pp643float');
            if (el) {
                el.scrollIntoView({ block: 'nearest' });
                el.animate([{ outline: '3px solid var(--accent)' }, { outline: '3px solid transparent' }], {
                    duration: 1200,
                });
            }
        }
    }, true);
    document.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') &&
            e.target.matches('[data-643review],[data-643sample]')) {
            e.preventDefault();
            e.target.click();
        }
    });
}
export function attachActivityActions() {
    document.addEventListener('click', (e) => {
        let b = e.target.closest('[data-645pin],[data-645like],[data-645comment]');
        if (!b)
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (b.hasAttribute('data-645pin')) {
            pp646pin(b);
        }
        else if (b.hasAttribute('data-645like')) {
            let id = b.dataset['645like'], v = social({ id });
            v.liked = !v.liked;
            v.likers = v.liked
                ? [...new Set([...(v.likers || []), 'You'])]
                : (v.likers || []).filter((n) => n !== 'You');
            saveSocial({ id }, v);
            pp645refresh();
        }
        else
            pp645comments(b.dataset['645comment']);
    }, true);
    document.addEventListener('click', (e) => {
        let b = e.target.closest('[data-646jump]');
        if (!b)
            return;
        e.stopImmediatePropagation();
        if (navigation.page === 'review' &&
            reviewSession.stage !== 'select' &&
            reviewSession.stage !== 'summary')
            return;
        let i = +b.dataset['646jump'];
        navigation.page = i === 0 ? 'section' : 'home';
        navigation.section = i === 0 ? 'Play Activity' : '';
        if (i === 0) {
            writePref('playprint.activityTab', 'Journal');
            writePref('playprint.journalGame', '');
        }
        render();
        window.scrollTo(0, 0);
        pp643slide();
        let el = root.querySelector(i === 0 ? '.pp645pinrow' : '.pp64post');
        el?.animate([{ outline: '3px solid var(--accent)' }, { outline: '3px solid transparent' }], {
            duration: 1200,
        });
    }, true);
    document.addEventListener('click', (e) => {
        if (!e.target.closest('[data-647jump]'))
            return;
        e.stopImmediatePropagation();
        if (navigation.page === 'review' &&
            reviewSession.stage !== 'select' &&
            reviewSession.stage !== 'summary')
            return;
        navigation.page = 'home';
        render();
        window.scrollTo(0, 0);
        pp643slide();
        let b = root.querySelector('.pp643float');
        if (b) {
            b.classList.remove('shine');
            void b.offsetWidth;
            b.classList.add('shine');
        }
    }, true);
    document.addEventListener('click', (e) => {
        if (!e.target.closest('[data-648jump]'))
            return;
        e.stopImmediatePropagation();
        if (navigation.page === 'review' &&
            reviewSession.stage !== 'select' &&
            reviewSession.stage !== 'summary')
            return;
        navigation.page = 'section';
        navigation.section = 'Play Activity';
        writePref('playprint.activityTab', 'Journal');
        writePref('playprint.journalGame', '');
        render();
        window.scrollTo(0, 0);
        pp643slide();
        root
            .querySelector('.pp648action')
            ?.animate([{ outline: '3px solid var(--accent)' }, { outline: '3px solid transparent' }], {
            duration: 1200,
        });
    }, true);
}
