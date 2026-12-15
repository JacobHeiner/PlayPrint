import { accentContrast, readableCustomAccent } from '../domain/theme-accent.js';
import { pp645contrast } from '../domain/color.js';
import { balanced, groups, importance } from '../domain/scoring.js';
import { readPref, writePref } from '../services/preferences.js';
import { session } from '../services/runtime.js';
import { reviewSession } from '../state/review-session.js';
import { attachColorPicker, colorPickerMarkup } from './color-picker.js';
import { root } from './dom.js';
import { pp633Icon } from './icons.js';

interface SettingsState {
  onboarding: boolean;
  pp663Intro: boolean;
  prefDraft: number[];
  prefEditing: boolean;
  themeExpanded: boolean;
  theme: string;
  themeIndex: number;
  themeCustom?: string;
}
export const settingsState: SettingsState = {
  onboarding: false,
  pp663Intro: false,
  prefDraft: [],
  prefEditing: false,
  themeExpanded: false,
  theme: 'dark',
  themeIndex: 0,
};

let savedWeights: number[] | null;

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
  if (settingsState.themeCustom) return readableCustomAccent(settingsState.themeCustom, settingsState.theme);
  return themePalette[settingsState.themeIndex][settingsState.theme === 'dark' ? 2 : 1];
}

export function applyAccent() {
  const accent = themeAccent();
  const style = document.documentElement.style;
  style.setProperty('--themeAccent', accent);
  const ink = settingsState.themeCustom ? (accentContrast(accent, '#000000') >= accentContrast(accent, '#ffffff') ? '#000000' : '#ffffff') : pp645contrast(accent);
  style.setProperty('--theme-accent-ink', ink);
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
  return `<div class="panel preferencePanel"><h2 class="reviewWeightHeading">${pp633Icon('balance-scale')} Default Review Weights</h2><p><strong>Your default priorities for future reviews</strong></p><p class="muted">Give more scoring weight to the aspects of games that matter most to you. Categories you prioritize will contribute more points toward your overall game score. You can always adjust these preferences for individual reviews.</p><div id="prefpreview">${prefPreview()}</div>${editing ? `<div class="priorityControls"><p class="muted">What do you prioritize more?</p>${prioritySliders(settingsState.prefDraft, 'pref')}<button class="plain" data-prefbalanced>Balanced</button><button class="primary" data-prefsave>${first ? 'Save preferences' : 'Save scoring distribution'}</button></div>` : `<button class="plain priorityEdit reviewWeightControl" data-prefedit>${pp633Icon('balance-scale')}<span>Edit Weights</span></button>`}</div>`;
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

let activeThemePicker: ReturnType<typeof attachColorPicker> | undefined;
export function mountAppearanceColorPicker() {
  const picker = root.querySelector<HTMLElement>('[data-theme-color-picker] [data-pp-color-picker]');
  if (!picker) { activeThemePicker = undefined; return; }
  activeThemePicker = attachColorPicker(picker, value => {
    settingsState.themeCustom = value;
    writePref('playprint.accent', value);
    refreshAppearance();
  });
}

export function refreshAppearance() {
  applyAccent();
  root.style.setProperty('--accent', themeAccent());
  root.querySelectorAll<HTMLElement>('[data-themechoice]').forEach((b) => {
    let active = b.dataset.themechoice === settingsState.theme;
    b.classList.toggle('chosen', active);
    b.setAttribute('aria-pressed', String(active));
  });
  const swatch = root.querySelector<HTMLElement>('.themeSwatch');
  if (swatch) swatch.style.background = themeAccent();
  activeThemePicker?.setValue(settingsState.themeCustom || themeAccent());
  root.querySelectorAll<HTMLElement>('[data-accentchoice]').forEach((b) => {
    let i = +b.dataset.accentchoice!;
    b.setAttribute('aria-pressed', String(!settingsState.themeCustom && i === settingsState.themeIndex));
    let sw = b.querySelector('span');
    sw!.style.background = themePalette[i][settingsState.theme === 'dark' ? 2 : 1];
    sw!.textContent = !settingsState.themeCustom && i === settingsState.themeIndex ? '✓' : '';
  });
}

export function appearance() {
  return `<h3>Appearance</h3><div class="themechoices">${['light', 'dark'].map((t) => `<button class="plain ${settingsState.theme === t ? 'chosen' : ''}" data-themechoice="${t}" aria-pressed="${settingsState.theme === t}">${t === 'light' ? 'Light' : 'Dark'}</button>`).join('')}</div><button class="plain themeDisclosure" data-themetoggle aria-expanded="${settingsState.themeExpanded}"><strong>Theme Color</strong><span class="themeSwatch" style="background:${themeAccent()}"></span><span class="themeChevron">${settingsState.themeExpanded ? '⌃' : '⌄'}</span></button><div class="themeDrop ${settingsState.themeExpanded ? 'open' : ''}" ${settingsState.themeExpanded ? '' : 'inert'}><div><div class="accentGrid">${themePalette.map((p, i) => `<button data-accentchoice="${i}" aria-pressed="${!settingsState.themeCustom && i === settingsState.themeIndex}" class="accentChoice"><span style="background:${p[settingsState.theme === 'dark' ? 2 : 1]}">${!settingsState.themeCustom && i === settingsState.themeIndex ? '✓' : ''}</span>${p[0]}</button>`).join('')}</div><div data-theme-color-picker>${colorPickerMarkup(settingsState.themeCustom || themeAccent(), 'Choose any theme color')}</div></div></div>`;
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
  if (!['light', 'dark'].includes(settingsState.theme)) settingsState.theme = 'dark';
  document.documentElement.dataset.theme = settingsState.theme;
  const savedAccent = readPref<number | string>('playprint.accent', 0);
  settingsState.themeCustom = typeof savedAccent === 'string' && /^#[0-9a-f]{6}$/i.test(savedAccent) ? savedAccent : undefined;
  settingsState.themeIndex = Number(savedAccent);
  if (!Number.isInteger(settingsState.themeIndex) || !themePalette[settingsState.themeIndex])
    settingsState.themeIndex = 0;
  applyAccent();
}
