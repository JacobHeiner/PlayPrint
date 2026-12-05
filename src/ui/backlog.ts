import { pp645contrast } from '../domain/color.js';
import type { Game } from '../domain/models.js';
import { canonical, pp653Meta } from '../services/catalog.js';
import { gameDisplayName, gameTitle, pp654Cover } from './game-artwork.js';
import { pp653Credit } from './game-search.js';
import { readPref, writePref } from '../services/preferences.js';
import { pp64pick, pp64update } from './activity.js';
import { esc } from './dom.js';
import { pp64svg } from './icons.js';
import { pp64current, pp64meta } from './profile.js';
import { render } from './shell.js';
import { themeAccent } from './settings.js';
import { v6cover, v6game } from './tier-lists.js';
import { localCalendarStamp } from '../domain/achievement-activity.js';

export interface BacklogPeriodRecord {
  id: string;
  gameId: string;
  addedAt: number;
  removedAt?: number;
  localDate?: string;
  timeZone?: string;
}

/** Append-only per-account evidence for uninterrupted backlog periods. */
export function pp656RecordBacklogMembership(gameId: string, added: boolean, at = Date.now()) {
  const history = readPref<BacklogPeriodRecord[]>('playprint.backlogHistory.v1', []);
  const periods = Array.isArray(history) ? history : [];
  const active = periods.filter(period => period.gameId === gameId && !Number.isFinite(period.removedAt));
  if (added) {
    if (active.length) return;
    const stamp = localCalendarStamp(at);
    periods.push({ id: `backlog-period:${gameId}:${at}`, gameId, addedAt: at, ...(stamp ? { localDate: stamp.date, timeZone: stamp.timeZone } : {}) });
  } else if (active.length) {
    active.forEach(period => { period.removedAt = at; });
  } else return;
  writePref('playprint.backlogHistory.v1', periods);
}

export function pp654Backlog() {
  let a = readPref<(string | { gameId?: string; id?: string })[]>('playprint.backlog.v1', []);
  return Array.isArray(a) ? a.map((x) => (typeof x === 'string' ? x : x.gameId || x.id)).filter(Boolean) : [];
}

const sortOptions = [
  ['priority', 'My Priority'],
  ['title', 'Title'],
  ['release', 'Release Date'],
  ['added', 'Date Added'],
] as const;

const backlogIcons = {
  plus: 'M12 5v14M5 12h14',
  chevron: 'm6 9 6 6 6-6',
  menu: 'M5 12h.01M12 12h.01M19 12h.01',
  grip: 'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',
  remove: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7',
};

const statusLabels: Record<string, string> = {
  Playing: 'Currently playing',
  Paused: 'Paused',
  Completed: 'Completed',
  Dropped: 'Dropped',
};

export function moveBacklogGame(id: string, targetId: string) {
  if (readPref('playprint.backlogSort', 'priority') !== 'priority') return;
  const order = pp654Backlog();
  const from = order.indexOf(id);
  const to = order.indexOf(targetId);
  if (from < 0 || to < 0 || from === to) return;
  order.splice(to, 0, order.splice(from, 1)[0]);
  writePref('playprint.backlog.v1', order);
  const scrollY = window.scrollY;
  render();
  window.scrollTo(0, scrollY);
}

function backlogCard(id: string, status: string, priority: boolean, index: number) {
  const game = v6game(id);
  const title = gameTitle(game.id, game.name);
  const name = esc(gameDisplayName(game.id, game.name));
  const key = esc(id);
  const playing = status === 'Playing';
  const paused = status === 'Paused';
  const playLabel = paused ? 'Resume' : status === 'Completed' ? 'Replay' : status === 'Dropped' ? 'Start Again' : 'Start Playing';
  const action = (state: string, label: string) =>
    `<button type="button" data-656state="${state}" data-id="${key}">${pp64svg(pp64meta(state)[1])}${label}</button>`;
  return `<article class="pp656backrow"${priority ? ` data-v6drag="${key}" data-v6zone="backlog"` : ''}>
    <button type="button" class="pp656coverbutton pp656coverframe" data-654open="${key}" aria-label="View ${name}">
      ${pp654Cover(game.id, game.name)}
    </button>
    <div class="pp656backbody">
      <button type="button" class="pp656backtitle" data-654open="${key}">${title}</button>
      <small class="pp656backstatus" data-status="${esc(status)}">
        ${pp64svg(pp64meta(status)[1])}${statusLabels[status] || 'Waiting to play'}
      </small>
      <div class="pp656backactions">
        ${playing ? action('Paused', 'Pause') + action('Completed', 'Complete') : action('Playing', playLabel)}
        <details class="pp656disclosure">
          <summary aria-label="More actions for ${name}">${pp64svg(backlogIcons.menu)}</summary>
          <div class="pp656options">
            ${!playing && status !== 'Completed' ? action('Completed', 'Complete') : ''}
            ${status !== 'Dropped' ? action('Dropped', 'Stop') : ''}
            <button type="button" data-656remove="${key}">${pp64svg(backlogIcons.remove)}Remove from Backlog</button>
          </div>
        </details>
      </div>
    </div>
    ${priority ? `<button type="button" class="pp656grip" data-656handle aria-label="Reorder ${name}, position ${index + 1}. Use Up and Down arrow keys or hold and drag.">${pp64svg(backlogIcons.grip)}</button>` : ''}
  </article>`;
}

export function pp654BacklogPage() {
  const games = pp654Backlog();
  const sort = sortOptions.find(([key]) => key === readPref('playprint.backlogSort', 'priority')) || sortOptions[0];
  if (sort[0] === 'title') games.sort((x, y) => v6game(x!).name.localeCompare(v6game(y!).name));
  if (sort[0] === 'release') {
    const released = (id: string) =>
      pp653Meta.get(id)?.released || pp653Meta.get(canonical(v6game(id).name))?.released || '9999';
    games.sort((x, y) => released(x!).localeCompare(released(y!)));
  }
  if (sort[0] === 'added') {
    const dates = readPref<Record<string, number>>('playprint.backlogDates', {});
    games.sort((x, y) => (dates[y!] || 0) - (dates[x!] || 0));
  }
  const statuses = new Map(pp64current().map((entry) => [entry.gameId, entry.status]));
  return `<div class="pp656backlog">
    <div class="pp656backheader">
      <strong>${games.length} ${games.length === 1 ? 'game' : 'games'}</strong>
      <details class="pp656disclosure pp656sort">
        <summary aria-label="Sort backlog: ${sort[1]}">${sort[1]}${pp64svg(backlogIcons.chevron)}</summary>
        <div class="pp656options">
          ${sortOptions.map(([key, label]) =>
            `<button type="button" data-656sort="${key}" aria-pressed="${key === sort[0]}">${label}</button>`
          ).join('')}
        </div>
      </details>
      <button type="button" data-656pick style="--backlog-accent-ink:${pp645contrast(themeAccent())}">${pp64svg(backlogIcons.plus)}Add Game</button>
    </div>
    <div class="pp656backlist">
      ${games.map((id, index) => backlogCard(id!, statuses.get(id!) || '', sort[0] === 'priority', index)).join('')}
    </div>
    ${games.length ? pp653Credit() : '<p class="muted">No backlog games yet.</p>'}
  </div>`;
}

export function pp656Add(id: string) {
  let a = pp654Backlog();
  if (!a.includes(id)) {
    const addedAt = Date.now();
    writePref('playprint.backlog.v1', [...a, id]);
    let dates = readPref<Record<string, number>>('playprint.backlogDates', {});
    dates[id] = addedAt;
    writePref('playprint.backlogDates', dates);
    pp656RecordBacklogMembership(id, true, addedAt);
  }
}

export function pp644backlog(a: Game[], ids: string[]) {
  let saved = readPref<(string | { gameId?: string; id?: string })[]>('playprint.backlog.v1', []);
  if (!Array.isArray(saved)) saved = [];
  let list = a.filter(
    (x) => !ids.includes(x.id) && saved.some((y) => (typeof y === 'string' ? y : y.gameId || y.id) === x.id),
  );
  return `<details class="pp644backlog"><summary>Backlog Games (${list.length})</summary>${list.length ? '<div class="pp642covers">' + list.map((x) => `<button data-game="${esc(x.id)}">${v6cover(x.id)}<small>${gameTitle(x.id, x.name)}</small></button>`).join('') + '</div>' : '<p class="muted">No backlog games yet.</p>'}</details>`;
}

export function attachBacklogHandlers() {
  document.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    const disclosure = target.closest<HTMLDetailsElement>('.pp656disclosure[open]');
    if (e.key === 'Escape' && disclosure) {
      disclosure.open = false;
      disclosure.querySelector('summary')?.focus();
      return;
    }
    const handle = target.closest('[data-656handle]');
    if (!handle || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    const card = handle.closest<HTMLElement>('[data-v6drag]');
    const neighbor = e.key === 'ArrowUp' ? card?.previousElementSibling : card?.nextElementSibling;
    const id = card?.dataset.v6drag;
    const targetId = (neighbor as HTMLElement | null)?.dataset.v6drag;
    e.preventDefault();
    if (!id || !targetId) return;
    moveBacklogGame(id, targetId);
    document.querySelector<HTMLButtonElement>(
      `[data-v6zone="backlog"][data-v6drag="${CSS.escape(id)}"] [data-656handle]`,
    )?.focus({ preventScroll: true });
  });
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as HTMLElement;
      const disclosure = target.closest('.pp656disclosure');
      document.querySelectorAll<HTMLDetailsElement>('.pp656disclosure[open]').forEach((open) => {
        if (open !== disclosure) open.open = false;
      });
      const b = target.closest<HTMLButtonElement>(
        '[data-656pick],[data-656sort],[data-656state],[data-656remove]',
      );
      if (!b) return;
      e.stopImmediatePropagation();
      if (b.hasAttribute('data-656pick'))
        pp64pick((id) => {
          pp656Add(id);
          render();
        });
      else if (b.dataset['656sort']) {
        writePref('playprint.backlogSort', b.dataset['656sort']);
        render();
        document.querySelector<HTMLElement>('.pp656sort summary')?.focus({ preventScroll: true });
      } else if (b.dataset['656state']) {
        if (disclosure instanceof HTMLDetailsElement) disclosure.open = false;
        pp64update(b.dataset.id!, null, b.dataset['656state']);
      } else {
        pp656RecordBacklogMembership(b.dataset['656remove']!, false);
        writePref(
          'playprint.backlog.v1',
          pp654Backlog().filter((x) => x !== b.dataset['656remove']),
        );
        render();
      }
    },
    true,
  );
}
