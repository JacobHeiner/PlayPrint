import { designConfirm, designLinkPrompt, designNotice } from './design-dialog.js';
import { attachColorPicker, colorPickerMarkup, defaultPickerColor, normalizePickerHex, pickerInk } from './color-picker.js';
import { journalBookmarkId, journalBookmarks, journalBookmarksKey, setJournalBookmark } from '../domain/journal-bookmarks.js';
import { session } from '../services/runtime.js';
import { journalPinLookup, journalPinOverridesKey } from '../domain/journal-pins.js';
import { summarizeJournals } from '../domain/journal-index.js';
import { readPref, writePref } from '../services/preferences.js';
import { activityStatusId, createDeletionAwareStatusId } from '../services/activity-sync.js';
import { navigation } from '../state/navigation.js';
import { reviewSession } from '../state/review-session.js';
import { pp645statusCard, pp64pick, pp64update, removeOwnStatus } from './activity.js';
import { cleanRich, esc, pp644date, pp644time, root, v61dialog } from './dom.js';
import { pp645hex, pp64svg, ppIcon } from './icons.js';
import { pp64currentDisplay, pp64events } from './profile.js';
import { journalView } from './reviews.js';
import { render } from './shell.js';
import { v6cover, v6game } from './tier-lists.js';
export const journalState = {};
const isStatus = (row) => 'status' in row && !!row.status;
const bookmarkId = (row) => journalBookmarkId(row, isStatus(row) ? activityStatusId(row) : undefined);
const savedBookmarks = () => journalBookmarks(readPref(journalBookmarksKey, null));
const bookmarkIcon = pp64svg('M6 4h12v16l-6-4-6 4z');
const pencilIcon = pp64svg('M4 20l4-1L20 7l-3-3L5 16z M14 7l3 3');
export function journalFilter() {
    return `<div class="ppJournalFilter" role="group" aria-label="Filter journal entries">
    <button type="button" class="pp-button pp-button--secondary" data-64="journalfilter" data-id="all" aria-pressed="${!journalState.bookmarkedOnly}">All entries</button>
    <button type="button" class="pp-button pp-button--secondary" data-64="journalfilter" data-id="saved" aria-pressed="${!!journalState.bookmarkedOnly}">${bookmarkIcon} Bookmarked</button>
  </div>`;
}
function journalControls(id, saved) {
    if (!id)
        return '';
    const key = esc(id);
    return `<div class="ppJournalActions"><button type="button" class="pp-button pp-button--icon" data-64="journalactions" data-id="${key}" aria-label="Edit options">${pencilIcon}</button>
  <button type="button" class="pp-button pp-button--icon" data-64="journalbookmark" data-id="${key}" aria-pressed="${saved}" aria-label="${saved ? 'Remove bookmark' : 'Bookmark entry'}">${bookmarkIcon}</button></div>`;
}
export function activateJournalFilter(filtered, restoreFocus) {
    journalState.bookmarkedOnly = filtered;
    pp645refresh();
    if (restoreFocus)
        root.querySelector(`[data-64=journalfilter][data-id=${filtered ? 'saved' : 'all'}]`)?.focus({ preventScroll: true });
}
export function toggleJournalBookmark(id, restoreFocus) {
    const current = savedBookmarks();
    const saved = !current[id]?.saved;
    const next = setJournalBookmark(current, id, saved, Date.now());
    if (!next || !writePref(journalBookmarksKey, next)) {
        designNotice('Bookmark not saved', 'This device could not save that change. Please try again.');
        return;
    }
    pp645refresh();
    if (restoreFocus) {
        const button = [...root.querySelectorAll('[data-64=journalbookmark]')].find(b => b.dataset.id === id);
        (button ?? root.querySelector('[data-64=journalfilter][data-id=saved]'))?.focus({ preventScroll: true });
    }
}
export function openJournalActions(id) {
    const find = () => [...journalState.journalEntries, ...pp64events()].find(row => bookmarkId(row) === id);
    const row = find();
    if (!row)
        return;
    const ownerStorage = session.storage;
    const status = isStatus(row);
    const label = status ? 'Play status' : 'Journal entry';
    const dlg = v61dialog(`<h3 class="pp-dialog__heading">${label}</h3><div class="ppJournalMenu">
    <button type="button" class="pp-button pp-button--primary" data-jaction="edit">Edit ${status ? 'status' : 'entry'}</button>
    ${status ? '' : '<button type="button" class="pp-button pp-button--secondary" data-jaction="color">Change color</button>'}
    <button type="button" class="pp-button pp-button--destructive" data-jaction="delete">Delete ${status ? 'status' : 'entry'}</button>
    <button type="button" class="pp-button pp-button--secondary" data-jaction="cancel" autofocus>Cancel</button></div>`);
    dlg.classList.add('pp-dialog');
    dlg.setAttribute('aria-label', label + ' options');
    dlg.onclick = async (event) => {
        const action = event.target.closest('[data-jaction]')?.dataset.jaction;
        if (!action)
            return;
        dlg.close();
        if (action === 'cancel' || session.storage !== ownerStorage)
            return;
        const live = find();
        if (!live)
            return;
        if (action === 'edit' || action === 'color') {
            if (isStatus(live))
                pp64update(live.gameId, live);
            else
                pp64journal(live.gameId, live.time, action === 'color');
            return;
        }
        if (action !== 'delete' || !await designConfirm(`Delete ${status ? 'play status' : 'journal entry'}?`, 'This can’t be undone.', 'Delete', true) || session.storage !== ownerStorage)
            return;
        const current = find();
        if (!current)
            return;
        if (isStatus(current)) {
            if (!removeOwnStatus(current))
                return;
        }
        else {
            const next = journalState.journalEntries.filter(entry => bookmarkId(entry) !== id);
            if (!writePref('playprint.journal.v1', next)) {
                designNotice('Entry not deleted', 'This device could not save that change. Please try again.');
                return;
            }
            journalState.journalEntries = next;
        }
        const bookmarks = savedBookmarks();
        if (bookmarks[id]?.saved) {
            const next = setJournalBookmark(bookmarks, id, false, Date.now());
            if (next)
                writePref(journalBookmarksKey, next);
        }
        pp645refresh();
    };
}
export function pp64entries(id, entries = pp645entries(id)) {
    const bookmarks = savedBookmarks();
    const isSaved = (row) => bookmarks[bookmarkId(row) ?? '']?.saved === true;
    const visible = journalState.bookmarkedOnly ? entries.filter(isSaved) : entries;
    const card = (x) => {
        const actions = journalControls(bookmarkId(x), isSaved(x));
        if (isStatus(x))
            return pp645statusCard(x, true, actions);
        const color = normalizePickerHex(x.color || '') ?? defaultPickerColor;
        return `<article class="journalEntry pp644journalcard pp645entry" style="--entry:${color};--entry-ink:${pickerInk(color)}"><header>${x.title ? `<h3 class="ppJournalTitle">${esc(x.title)}</h3>` : ''}<small class="ppJournalDate">${pp644date(x.time)} · ${pp644time(x.time)}</small></header>${actions}<div>${x.rich ? cleanRich(x.rich) : esc(x.text)}</div></article>`;
    };
    return journalFilter() + (visible.length ? visible.map(card).join('') :
        `<p class="muted">${journalState.bookmarkedOnly ? 'No bookmarked entries yet.' : 'No journal entries yet.'}</p>`);
}
export function pp64journal(id, time, focusColor = false) {
    if (!id)
        return pp64pick((x) => pp64journal(x));
    const old = journalState.journalEntries.find((x) => x.gameId === id && x.time === time);
    let color = pp645hex(old?.color || readPref('playprint.journalColor', defaultPickerColor));
    const dlg = v61dialog(`<h3>${esc(v6game(id).name)} Journal</h3><label>Entry title (optional)<input id="pp645title" maxlength="100" value="${esc(old?.title || '')}"></label>${colorPickerMarkup(color, 'Entry color')}<div class="writingTools">${[
        ['bold', 'B'],
        ['italic', '<i>I</i>'],
        ['underline', '<u>U</u>'],
        ['insertUnorderedList', ppIcon('list')],
        ['createLink', ppIcon('link')],
        ['undo', ppIcon('undo')],
        ['redo', ppIcon('redo')],
    ]
        .map(([c, l]) => `<button data-jformat="${c}">${l}</button>`)
        .join('')}</div><div class="richEditor" contenteditable="true" id="pp64editor">${old ? (old.rich ? cleanRich(old.rich) : esc(old.text)) : ''}</div><div class="pp-dialog__actions"><button class="pp-button pp-button--secondary" data-close>Cancel</button><button class="pp-button pp-button--primary" id="pp64savejournal">Save Journal</button></div>`);
    dlg.classList.add('pp64dialog', 'pp-dialog');
    attachColorPicker(dlg.querySelector('[data-pp-color-picker]'), value => { color = value; });
    if (focusColor)
        dlg.querySelector('[data-pp-color-more]')?.focus();
    let ed = dlg.querySelector('#pp64editor');
    dlg.querySelectorAll('[data-jformat]').forEach((b) => {
        b.onmousedown = (e) => e.preventDefault();
        b.onclick = () => {
            ed.focus();
            let c = b.dataset.jformat;
            if (c === 'createLink') {
                const selection = document.getSelection();
                const range = selection?.rangeCount && ed.contains(selection.getRangeAt(0).commonAncestorContainer)
                    ? selection.getRangeAt(0).cloneRange() : undefined;
                void designLinkPrompt().then(url => {
                    if (!url || !dlg.open || !range || !ed.contains(range.commonAncestorContainer))
                        return;
                    ed.focus();
                    const restored = document.getSelection();
                    restored?.removeAllRanges();
                    restored?.addRange(range);
                    document.execCommand(c, false, url);
                });
            }
            else
                document.execCommand(c, false, null);
        };
    });
    dlg.onclick = (e) => {
        let b = e.target.closest('button');
        if (!b)
            return;
        if (b.hasAttribute('data-close'))
            dlg.close();
        if (b.id === 'pp64savejournal' && ed.textContent.trim()) {
            let x = {
                gameId: id,
                time: old?.time || Date.now(),
                title: dlg.querySelector('#pp645title').value.trim(),
                color,
                text: ed.textContent,
                rich: cleanRich(ed.innerHTML),
            };
            writePref('playprint.journalColor', x.color);
            if (old)
                Object.assign(old, x);
            else
                journalState.journalEntries.push(x);
            writePref('playprint.journal.v1', journalState.journalEntries);
            dlg.close();
            pp64refreshJournal();
        }
    };
}
export function pp64refreshJournal() {
    if (navigation.page === 'review' && reviewSession.stage === 'writing') {
        let host = root.querySelector('#journalHost');
        if (host)
            host.innerHTML = journalView();
    }
    else
        render();
}
export function pp645newId() {
    return createDeletionAwareStatusId();
}
export function pp645id(x) {
    return activityStatusId(x);
}
export function pp645entries(id) {
    return [
        ...journalState.journalEntries.filter((x) => x.gameId === id),
        ...pp64events().filter((x) => x.gameId === id),
    ].sort((a, b) => b.time - a.time);
}
export function pp645journalList() {
    const events = pp64events();
    const pins = readPref('playprint.journalPins', []), active = new Set(pp64currentDisplay(events)
        .filter((x) => x.status === 'Playing')
        .map((x) => x.gameId)), bookmarks = journalState.bookmarkedOnly ? savedBookmarks() : null, matches = (row) => !bookmarks || bookmarks[bookmarkId(row) ?? '']?.saved === true, summaries = summarizeJournals(bookmarks ? journalState.journalEntries.filter(matches) : journalState.journalEntries, bookmarks ? events.filter(matches) : events), overrides = readPref(journalPinOverridesKey, null), pinned = journalPinLookup(pins, active, overrides), row = ({ gameId: id, count }, isPinned) => `<div class="pp645pinrow"><button class="pp64pick" data-64="journalopen" data-id="${esc(id)}">${v6cover(id)}<span>${esc(v6game(id).name)}<small>${count} entries${active.has(id) ? ' · Playing' : ''}</small></span>›</button><button data-645pin="${esc(id)}" aria-pressed="${isPinned}" aria-label="${isPinned ? 'Unpin' : 'Pin'} journal" data-auto-pin="${active.has(id)}">${pp64svg('M8 3h8l-1 6 4 4v2H5v-2l4-4z M12 15v7')}</button></div>`;
    const list = [true, false]
        .map((v) => {
        const filtered = summaries.filter(({ gameId }) => pinned(gameId) === v);
        return filtered.length ? `<h3>${v ? 'Pinned Journals' : 'Other Journals'}</h3>${filtered.map(value => row(value, v)).join('')}` : '';
    })
        .join('');
    return journalFilter() + (list || `<p class="muted">${bookmarks ? 'No bookmarked entries yet.' : 'No journals yet.'}</p>`);
}
export function pp645refresh() {
    let y = window.scrollY;
    pp64refreshJournal();
    window.scrollTo(0, y);
}
export function loadJournal() {
    journalState.journalOpen = false;
    journalState.bookmarkedOnly = false;
    const entries = readPref('playprint.journal.v1', []);
    journalState.journalEntries = Array.isArray(entries) ? entries : [];
}
