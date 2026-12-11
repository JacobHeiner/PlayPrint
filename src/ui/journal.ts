import { designLinkPrompt } from './design-dialog.js';
import { attachColorPicker, colorPickerMarkup } from './color-picker.js';
import { journalPinLookup, journalPinOverridesKey } from '../domain/journal-pins.js';
import { summarizeJournals } from '../domain/journal-index.js';
import { pp645contrast } from '../domain/color.js';
import type { ActivityEvent, JournalEntry } from '../domain/models.js';
import { readPref, writePref } from '../services/preferences.js';
import { activityStatusId, createDeletionAwareStatusId } from '../services/activity-sync.js';
import { navigation } from '../state/navigation.js';
import { reviewSession } from '../state/review-session.js';
import { pp645statusCard, pp64pick } from './activity.js';
import { cleanRich, esc, pp644date, pp644time, root, v61dialog } from './dom.js';
import { pp645hex, pp64svg, ppIcon } from './icons.js';
import { pp64currentDisplay, pp64events } from './profile.js';
import { journalView } from './reviews.js';
import { render } from './shell.js';
import { v6cover, v6game } from './tier-lists.js';

export const journalState = {} as { journalOpen: boolean; journalEntries: JournalEntry[] };

let pp644indices: Record<string, number> | undefined;

export function pp64entries(id: string, book = false, entries = pp645entries(id)) {
  pp644indices ||= {};
  let a = entries,
    i = Math.max(0, Math.min(a.length - 1, pp644indices[id] || 0));
  pp644indices[id] = i;
  let card = (x: JournalEntry | ActivityEvent) =>
    'status' in x && x.status
      ? pp645statusCard(x as ActivityEvent)
      : `<article class="journalEntry pp644journalcard pp645entry" style="--entry:${pp645hex(x.color)};--entrytext:${pp645contrast(x.color!)}"><header>${x.title ? `<h3>${esc(x.title)}</h3>` : ''}<strong>${pp644date(x.time)}</strong><small>${pp644time(x.time)}</small></header><div>${x.rich ? cleanRich(x.rich) : esc(x.text)}</div><div class="pp64actions"><button data-64="journaledit" data-time="${x.time}" data-id="${esc(id)}" aria-label="Edit entry">${pp64svg('M4 20l4-1L20 7l-3-3L5 16z')}</button><button data-64="journaldelete" data-time="${x.time}" data-id="${esc(id)}" aria-label="Delete entry">${pp64svg('M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7M14 10v7')}</button></div></article>`;
  return !a.length
    ? '<p class="muted">No journal entries yet.</p>'
    : book
      ? `<div class="pp644book" data-book="${esc(id)}">${card(a[i])}<div class="pp644pager"><button data-644step="-1" ${i === 0 ? 'disabled' : ''}>‹</button><span>${i + 1} of ${a.length}</span><button data-644step="1" ${i === a.length - 1 ? 'disabled' : ''}>›</button></div></div>`
      : a.map(card).join('');
}

export function pp64journal(id: string | null, time?: number): void {
  if (!id) return pp64pick((x) => pp64journal(x));
  const old = journalState.journalEntries.find((x) => x.gameId === id && x.time === time);
  let color = pp645hex(old?.color || readPref('playprint.journalColor', '#3478bb'));
  const dlg = v61dialog(
      `<h3>${esc(v6game(id).name)} Journal</h3><label>Entry title (optional)<input id="pp645title" maxlength="100" value="${esc(old?.title || '')}"></label>${colorPickerMarkup(color, 'Entry color')}<div class="writingTools">${[
        ['bold', 'B'],
        ['italic', '<i>I</i>'],
        ['underline', '<u>U</u>'],
        ['insertUnorderedList', ppIcon('list')],
        ['createLink', ppIcon('link')],
        ['undo', ppIcon('undo')],
        ['redo', ppIcon('redo')],
      ]
        .map(([c, l]) => `<button data-jformat="${c}">${l}</button>`)
        .join(
          '',
        )}</div><div class="richEditor" contenteditable="true" id="pp64editor">${old ? (old.rich ? cleanRich(old.rich) : esc(old.text)) : ''}</div><div class="pp-dialog__actions"><button class="pp-button pp-button--secondary" data-close>Cancel</button><button class="pp-button pp-button--primary" id="pp64savejournal">Save Journal</button></div>`,
    );
  dlg.classList.add('pp64dialog', 'pp-dialog');
  attachColorPicker(dlg.querySelector<HTMLElement>('[data-pp-color-picker]')!, value => { color = value; });
  let ed = dlg.querySelector<HTMLElement>('#pp64editor');
  dlg.querySelectorAll<HTMLElement>('[data-jformat]').forEach((b) => {
    b.onmousedown = (e) => e.preventDefault();
    b.onclick = () => {
      ed!.focus();
      let c = b.dataset.jformat;
      if (c === 'createLink') {
        const selection = document.getSelection();
        const range = selection?.rangeCount && ed!.contains(selection.getRangeAt(0).commonAncestorContainer)
          ? selection.getRangeAt(0).cloneRange() : undefined;
        void designLinkPrompt().then(url => {
          if (!url || !dlg.open || !range || !ed!.contains(range.commonAncestorContainer)) return;
          ed!.focus();
          const restored = document.getSelection();
          restored?.removeAllRanges();
          restored?.addRange(range);
          document.execCommand(c, false, url);
        });
      } else document.execCommand(c!, false, null!);
    };
  });
  dlg.onclick = (e) => {
    let b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.hasAttribute('data-close')) dlg.close();
    if (b.id === 'pp64savejournal' && ed!.textContent.trim()) {
      let x = {
        gameId: id,
        time: old?.time || Date.now(),
        title: dlg.querySelector<HTMLInputElement>('#pp645title')!.value.trim(),
        color,
        text: ed!.textContent,
        rich: cleanRich(ed!.innerHTML),
      };
      writePref('playprint.journalColor', x.color);
      if (old) Object.assign(old, x);
      else journalState.journalEntries.push(x);
      writePref('playprint.journal.v1', journalState.journalEntries);
      dlg.close();
      pp64refreshJournal();
    }
  };
}

export function pp64refreshJournal() {
  if (navigation.page === 'review' && reviewSession.stage === 'writing') {
    let host = root.querySelector<HTMLElement>('#journalHost');
    if (host) host.innerHTML = journalView();
  } else render();
}

function pp644step(id: string, delta: number) {
  pp644indices ||= {};
  let n = pp645entries(id).length,
    i = pp644indices[id] || 0,
    j = Math.max(0, Math.min(n - 1, i + delta));
  if (i === j) return;
  pp644indices[id] = j;
  let y = window.scrollY;
  render();
  window.scrollTo(0, y);
  let el = root.querySelector<HTMLElement>('.pp644book .journalEntry');
  if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    el.animate(
      [
        { transform: `translateX(${delta * 32}px)`, opacity: 0.3 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      { duration: 240, easing: 'ease-out' },
    );
}

let pp644touch: { x: number; y: number; id?: string } | null = null;

export function pp645newId() {
  return createDeletionAwareStatusId();
}

export function pp645id(x: { id?: string; gameId: string; time: number }) {
  return activityStatusId(x);
}

export function pp645entries(id: string) {
  return [
    ...journalState.journalEntries.filter((x) => x.gameId === id),
    ...pp64events().filter((x) => x.gameId === id),
  ].sort((a, b) => b.time - a.time);
}

export function pp645journalList() {
  const events = pp64events();
  const pins = readPref<string[]>('playprint.journalPins', []),
    active = new Set(pp64currentDisplay(events)
      .filter((x) => x.status === 'Playing')
      .map((x) => x.gameId)),
    summaries = summarizeJournals(journalState.journalEntries, events),
    overrides = readPref<unknown>(journalPinOverridesKey, null),
    pinned = journalPinLookup(pins, active, overrides),
    row = ({gameId: id, count}: (typeof summaries)[number], isPinned: boolean) =>
      `<div class="pp645pinrow"><button class="pp64pick" data-64="journalopen" data-id="${esc(id)}">${v6cover(id)}<span>${esc(v6game(id).name)}<small>${count} entries${active.has(id) ? ' · Playing' : ''}</small></span>›</button><button data-645pin="${esc(id)}" aria-pressed="${isPinned}" aria-label="${isPinned ? 'Unpin' : 'Pin'} journal" data-auto-pin="${active.has(id)}">${pp64svg('M8 3h8l-1 6 4 4v2H5v-2l4-4z M12 15v7')}</button></div>`;
  return [true, false]
    .map((v) => {
      const filtered = summaries.filter(({gameId}) => pinned(gameId) === v);
      return filtered.length ? `<h3>${v ? 'Pinned Journals' : 'Other Journals'}</h3>${filtered.map(value => row(value, v)).join('')}` : '';
    })
    .join('');
}

export function pp645refresh() {
  let y = window.scrollY;
  pp64refreshJournal();
  window.scrollTo(0, y);
}

export function loadJournal() {
  journalState.journalOpen = false;
  const entries = readPref<JournalEntry[]>('playprint.journal.v1', []);
  journalState.journalEntries = Array.isArray(entries) ? entries : [];
}

export function attachJournalNavigation() {
  document.addEventListener(
    'click',
    (e) => {
      let b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-644mode],[data-644step]');
      if (!b) return;
      e.stopImmediatePropagation();
      if (b.dataset['644mode']) {
        writePref('playprint.journalMode', b.dataset['644mode']);
        render();
      } else pp644step(b.closest<HTMLElement>('[data-book]')!.dataset.book!, +b.dataset['644step']!);
    },
    true,
  );
  document.addEventListener(
    'touchstart',
    (e) => {
      let b = (e.target as HTMLElement).closest<HTMLElement>('.pp644book');
      if (b && e.touches.length === 1 && !(e.target as HTMLElement).closest<HTMLButtonElement>('button,a'))
        pp644touch = { id: b.dataset.book, x: e.touches[0].clientX, y: e.touches[0].clientY };
      else pp644touch = null;
    },
    { passive: true },
  );
  document.addEventListener(
    'touchend',
    (e) => {
      if (!pp644touch) return;
      let p = pp644touch;
      pp644touch = null;
      let t = e.changedTouches[0],
        dx = t.clientX - p.x,
        dy = t.clientY - p.y!;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) pp644step(p.id!, dx < 0 ? 1 : -1);
    },
    { passive: true },
  );
}
