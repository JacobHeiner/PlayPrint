import { pp645contrast } from '../domain/color.js';
import type { Game } from '../domain/models.js';
import { balanced, groups, importance } from '../domain/scoring.js';
import { canonical, catalog, gameFor, gameKey } from '../services/catalog.js';
import { pp654Cover } from './game-artwork.js';
import { readPref } from '../services/preferences.js';
import { session } from '../services/runtime.js';
import { reviewLibrary } from '../state/review-library.js';
import { reviewSession } from '../state/review-session.js';
import { esc, root } from './dom.js';
import { pp64svg } from './icons.js';

interface SettingsState {
  onboarding: boolean;
  pp663Intro: boolean;
  prefDraft: number[];
  prefEditing: boolean;
  themeExpanded: boolean;
  theme: string;
  favoriteSlot: number;
  themeIndex: number;
  pp668FavMode: string;
}
export const settingsState: SettingsState = {
  onboarding: false,
  pp663Intro: false,
  prefDraft: [],
  prefEditing: false,
  themeExpanded: false,
  theme: 'dark',
  favoriteSlot: -1,
  themeIndex: 0,
  pp668FavMode: 'menu',
};

let savedWeights: number[] | null;

export let favorites: (string | null)[];

const themePalette = [
  ['Turquoise', '#00DCC3', '#00DCC3'],
  ['Ocean Blue', '#2468BC', '#548CE6'],
  ['Royal Purple', '#7546B8', '#9874DF'],
  ['Lavender', '#7859AC', '#B49AEF'],
  ['Emerald', '#237C48', '#57C887'],
  ['Mint', '#167D68', '#60D5B5'],
  ['Sunset Orange', '#B65A18', '#E78D48'],
  ['Golden Amber', '#956500', '#E9B936'],
  ['Rose Pink', '#B33F70', '#E36C91'],
  ['Crimson', '#BE3948', '#EF6574'],
  ['Indigo', '#4D51B5', '#8188EF'],
  ['Slate', '#526477', '#9CAFC3'],
];

export function themeAccent() {
  return themePalette[settingsState.themeIndex][settingsState.theme === 'dark' ? 2 : 1];
}

export function applyAccent() {
  const accent = themeAccent();
  const style = document.documentElement.style;
  style.setProperty('--themeAccent', accent);
  style.setProperty('--theme-accent-ink', pp645contrast(accent));
}

// Shared preference UI: used by onboarding, settings and review overrides.
export function priorityWheel(values: number[]) {
  let a = values.every((v) => v === 0) ? [1, 1, 1] : values,
    t = a.reduce((x, y) => x + y, 0),
    p = balanced(
      a.map((v) => (v / t) * 100),
      100,
    ),
    end = 0;
  let stops = a.map((v, i) => {
    let start = end;
    end += (v / t) * 100;
    return `${groups[i].color} ${start}% ${end}%`;
  });
  return `<div class="prioritySummary"><div class="priorityWheel" style="background:conic-gradient(${stops.join(',')})" role="img" aria-label="Category weight distribution"><span>Balance</span></div><div class="priorityLegend">${groups.map((q, i) => `<div><i style="background:${q.color}"></i><strong>${q.name}</strong><span>${p[i]}%</span></div>`).join('')}</div></div>`;
}

export function prefPreview() {
  return priorityWheel(settingsState.prefDraft);
}

export function prioritySliders(values: number[], kind: string) {
  return groups
    .map(
      (q, i) =>
        `<div class="prioritySlider" style="--priorityColor:${q.color}"><div class="row"><strong>${q.name}</strong><span id="${kind === 'pref' ? 'prefimp' : 'imp'}${i}">${importance[values[i]]}</span></div><input type="range" min="0" max="4" step="1" value="${values[i]}" data-${kind}="${i}" aria-label="${q.name} priority"></div>`,
    )
    .join('');
}

export function preferencesPanel(first = false) {
  let editing = first || settingsState.prefEditing;
  return `<div class="panel preferencePanel"><h2>Score Preferences</h2><p><strong>Your default priorities for future reviews</strong></p><p class="muted">Give more scoring weight to the aspects of games that matter most to you. Categories you prioritize will contribute more points toward your overall game score. You can always adjust these preferences for individual reviews.</p><div id="prefpreview">${prefPreview()}</div>${editing ? `<div class="priorityControls"><p class="muted">What do you prioritize more?</p>${prioritySliders(settingsState.prefDraft, 'pref')}<button class="plain" data-prefbalanced>Balanced</button><button class="primary" data-prefsave>${first ? 'Save preferences' : 'Save scoring distribution'}</button></div>` : '<button class="plain priorityEdit" data-prefedit>Edit Preferences</button>'}</div>`;
}

export function pp668FavGrid(rows: Game[]) {
  return rows.length
    ? '<div class="pp668favgrid">' +
        rows
          .filter(
            (x) =>
              !favorites.some((v, i) => i !== settingsState.favoriteSlot && (v === x.id || v === x.name)),
          )
          .map(
            (x) =>
              '<button data-favgame="' +
              esc(x.id) +
              '" aria-label="' +
              esc(x.name) +
              '">' +
              pp654Cover(x.id, x.name) +
              '<small>' +
              esc(x.name) +
              '</small></button>',
          )
          .join('') +
        '</div>'
    : '<p class="muted">No matching games.</p>';
}

export function favoriteResults(q = '') {
  let rows = [
    ...new Map(
      [...catalog, ...reviewLibrary.library.map((x) => ({ id: gameKey(x), name: x.name }))].map((x) => [
        x.id,
        x,
      ]),
    ).values(),
  ];
  return pp668FavGrid(rows.filter((x) => canonical(x.name).includes(canonical(q))));
}

export function favoriteView(ids: (string | null)[] = favorites, editable = true) {
  return (
    '<div class="favoritegrid">' +
    ids
      .map((n, i) => {
        const gameName = n ? gameFor(n)?.name || n : '';
        const action = editable ? `data-favslot="${i}" aria-label="${n ? 'Favorite options' : 'Add favorite'}"` : n ? `data-656game="${esc(n)}" data-name="${esc(gameName)}" aria-label="Open ${esc(gameName)}"` : 'disabled aria-label="No favorite"';
        const popup = editable && settingsState.favoriteSlot === i && settingsState.pp668FavMode === 'menu'
          ? '<div class="pp668favpopup"><button data-668fav="view" aria-label="View game">' +
            pp64svg('M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z') +
            '</button><button data-668fav="edit" aria-label="Edit favorite">' + pp64svg('M4 20l4-1L20 7l-3-3L5 16z') + '</button></div>' : '';
        return `<div class="pp668favslot"><button class="favoritecase ${n ? 'filled pp656coverframe' : 'pp656coverframe'}" ${action}>${n ? pp654Cover(n) : '<span class="plus">+</span>'}</button>${popup}</div>`;
      })
      .join('') +
    '</div>' +
    (settingsState.favoriteSlot < 0 || settingsState.pp668FavMode === 'menu'
      ? ''
      : settingsState.pp668FavMode === 'edit'
        ? '<div class="pp668favactions"><button data-668fav="replace">Replace favorite</button><button data-favremove>Remove from favorites</button><button data-favcancel>Cancel</button></div>'
        : '<div class="favoritepicker"><div class="row"><strong>Choose a favorite</strong><button data-favcancel>Close</button></div><input id="favsearch" type="search" placeholder="Search games" autocomplete="off"><div id="favresults">' +
          favoriteResults() +
          '</div></div>')
  );
}

export function refreshPreferencePanel() {
  let old = root.querySelector<HTMLElement>('.preferencePanel');
  if (old) {
    let t = document.createElement('template');
    t.innerHTML = preferencesPanel(false);
    old.replaceWith(t.content);
  }
}

export function toggleThemeDisclosure() {
  let drop = root.querySelector<HTMLElement>('.themeDrop'),
    b = root.querySelector<HTMLElement>('[data-themetoggle]');
  if (!drop || !b) return;
  drop.classList.toggle('open', settingsState.themeExpanded);
  drop.inert = !settingsState.themeExpanded;
  b.setAttribute('aria-expanded', String(settingsState.themeExpanded));
  b.querySelector<HTMLElement>('.themeChevron')!.textContent = settingsState.themeExpanded ? '⌃' : '⌄';
}

export function refreshAppearance() {
  applyAccent();
  root.style.setProperty('--accent', themeAccent());
  root.querySelectorAll<HTMLElement>('[data-themechoice]').forEach((b) => {
    let active = b.dataset.themechoice === settingsState.theme;
    b.classList.toggle('chosen', active);
    b.setAttribute('aria-pressed', String(active));
  });
  root.querySelector<HTMLElement>('.themeSwatch')!.style.background = themeAccent();
  root.querySelectorAll<HTMLElement>('[data-accentchoice]').forEach((b) => {
    let i = +b.dataset.accentchoice!;
    b.setAttribute('aria-pressed', String(i === settingsState.themeIndex));
    let sw = b.querySelector('span');
    sw!.style.background = themePalette[i][settingsState.theme === 'dark' ? 2 : 1];
    sw!.textContent = i === settingsState.themeIndex ? '✓' : '';
  });
}

export function appearance() {
  return `<h3>Appearance</h3><div class="themechoices">${['light', 'dark'].map((t) => `<button class="plain ${settingsState.theme === t ? 'chosen' : ''}" data-themechoice="${t}" aria-pressed="${settingsState.theme === t}">${t === 'light' ? 'Light' : 'Dark'}</button>`).join('')}</div><button class="plain themeDisclosure" data-themetoggle aria-expanded="${settingsState.themeExpanded}"><strong>Theme Color</strong><span class="themeSwatch" style="background:${themeAccent()}"></span><span class="themeChevron">${settingsState.themeExpanded ? '⌃' : '⌄'}</span></button><div class="themeDrop ${settingsState.themeExpanded ? 'open' : ''}" ${settingsState.themeExpanded ? '' : 'inert'}><div><div class="accentGrid">${themePalette.map((p, i) => `<button data-accentchoice="${i}" aria-pressed="${i === settingsState.themeIndex}" class="accentChoice"><span style="background:${p[settingsState.theme === 'dark' ? 2 : 1]}">${i === settingsState.themeIndex ? '✓' : ''}</span>${p[0]}</button>`).join('')}</div></div></div>`;
}

export function loadAppearanceAndPreferences() {
  savedWeights = readPref<number[] | null>('playprint.scorePreferences', null);
  settingsState.onboarding = !session.guest && !Array.isArray(savedWeights);
  if (
    !settingsState.onboarding &&
    Array.isArray(savedWeights) &&
    savedWeights.length === 3 &&
    savedWeights.every((v) => Number.isInteger(v) && v >= 0 && v <= 4)
  )
    reviewSession.profileWeights = [...savedWeights];
  reviewSession.d.weights = [...reviewSession.profileWeights];
  settingsState.pp663Intro = true;
  settingsState.prefDraft = [...reviewSession.profileWeights];
  settingsState.prefEditing = false;
  settingsState.themeExpanded = false;
  settingsState.theme = readPref('playprint.theme', 'dark');
  favorites = readPref('playprint.favorites', [null, null, null, null]);
  settingsState.favoriteSlot = -1;
  if (!['light', 'dark'].includes(settingsState.theme)) settingsState.theme = 'dark';
  if (!Array.isArray(favorites) || favorites.length > 8) favorites = [null, null, null, null];
  favorites = favorites.slice(0, 4);
  while (favorites.length < 4) favorites.push(null);
  document.documentElement.dataset.theme = settingsState.theme;
  settingsState.themeIndex = Number(readPref('playprint.accent', 0));
  if (!Number.isInteger(settingsState.themeIndex) || !themePalette[settingsState.themeIndex])
    settingsState.themeIndex = 0;
  applyAccent();
}

export function attachFavoritesDismissal() {
  document.addEventListener(
    'click',
    (e) => {
      if (
        settingsState.favoriteSlot >= 0 &&
        settingsState.pp668FavMode === 'menu' &&
        !(e.target as HTMLElement).closest<HTMLElement>('.pp668favslot')
      ) {
        settingsState.favoriteSlot = -1;
        root.querySelector<HTMLElement>('.pp668favpopup')?.remove();
      }
    },
    true,
  );
}
