import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emptyAchievementState } from '../app/domain/achievement-engine.js';

let achievementClick;
globalThis.document = {
  querySelector: () => null,
  addEventListener(type, listener) { if (type === 'click') achievementClick = listener; },
};
globalThis.window = { matchMedia: () => ({ matches: true }) };

const { achievementPageMarkup, attachAchievementActions, publicAchievementCollectionMarkup } =
  await import('../app/ui/achievements.js');

test('personal achievement collection starts in In Progress and switches only between its two tabs', () => {
  const state = emptyAchievementState();
  state.progress['achievement-1'] = 2;
  state.earned['achievement-1'] = { earnedAt: 1, tiers: [1], legacy: false };
  state.earned['achievement-21'] = { earnedAt: 2, tiers: [], legacy: false };

  const initial = achievementPageMarkup(state);
  assert.deepEqual([...initial.matchAll(/data-achievement-filter="([^"]+)"/g)].map(match => match[1]),
    ['inProgress', 'completed']);
  assert.match(initial, /data-current-filter="inProgress"/);
  assert.match(initial, /data-achievement-filter="inProgress"[^>]*aria-pressed="true"/);
  assert.match(initial, /The Critic progress/);
  assert.doesNotMatch(initial, /Flawless|Nice Try|The Founding Few|Hidden Achievement/);

  const list = {
    innerHTML: '',
    cloneNode: () => ({ classList: { add() {} }, setAttribute() {}, remove() {} }),
    offsetHeight: 1,
  };
  const viewport = {
    style: {}, append() {},
    querySelector: selector => selector === '.ppAchievementList' ? list : null,
  };
  const buttons = ['inProgress', 'completed', 'all'].map(value => ({
    dataset: { achievementFilter: value, achievementFilterOwner: 'self' },
    setAttribute(name, setting) { this[name] = setting; },
    closest: () => panel,
  }));
  const panel = {
    dataset: { currentFilter: 'inProgress' },
    querySelector: () => viewport,
    querySelectorAll: () => buttons.slice(0, 2),
  };

  attachAchievementActions(() => {});
  const click = button => achievementClick({
    target: { closest: selector => selector === '[data-achievement-filter]' ? button : null },
  });
  click(buttons[1]);
  assert.equal(panel.dataset.currentFilter, 'completed');
  assert.equal(buttons[0]['aria-pressed'], 'false');
  assert.equal(buttons[1]['aria-pressed'], 'true');
  assert.match(list.innerHTML, /Flawless/);
  assert.match(list.innerHTML, /assets\/achievements\/021\.png/);
  assert.doesNotMatch(list.innerHTML, /The Critic progress|Nice Try|The Founding Few/);
  assert.match(achievementPageMarkup(state), /data-current-filter="completed"/, 'refresh preserves the selected tab');

  click(buttons[2]);
  assert.equal(panel.dataset.currentFilter, 'completed', 'obsolete All data cannot select a third tab');
  click(buttons[0]);
  assert.equal(panel.dataset.currentFilter, 'inProgress');
  assert.equal(buttons[0]['aria-pressed'], 'true');
  assert.equal(buttons[1]['aria-pressed'], 'false');
  assert.match(list.innerHTML, /The Critic progress/);
  assert.doesNotMatch(list.innerHTML, /Flawless/);
});

test('public achievement collection still displays only earned medals and no filter buttons', () => {
  const html = publicAchievementCollectionMarkup('friend', {
    schemaVersion: 1, lifetimeXP: 125,
    progress: { 'achievement-1': 2 },
    earned: { 'achievement-21': { earnedAt: 2, tiers: [], legacy: false } },
  });
  assert.match(html, /data-current-filter="completed"/);
  assert.match(html, /Flawless/);
  assert.doesNotMatch(html, /data-achievement-filter=|The Critic|Nice Try|The Founding Few/);
});


test('the two achievement tabs fill equal tracks and center their labels', () => {
  const css = readFileSync(new URL('../styles/achievements.css', import.meta.url), 'utf8');
  const bar = css.match(/\.ppAchievementFilters\s*\{([^}]*)\}/)?.[1] || '';
  const button = css.match(/\.ppAchievementFilters button\s*\{([^}]*)\}/)?.[1] || '';
  assert.match(bar, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(button, /display:\s*grid;/);
  assert.match(button, /place-items:\s*center;/);
  assert.match(button, /text-align:\s*center;/);
  assert.match(button, /min-height:\s*37px;/);
});
