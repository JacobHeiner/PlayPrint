import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const ui = name => readFileSync(new URL('../app/ui/' + name + '.js', import.meta.url), 'utf8');

test('the balance scale is reserved for per-review and default category weights', () => {
  const icons = ui('icons');
  const reviews = ui('reviews');
  const settings = ui('settings');
  const shell = ui('shell');
  assert.match(icons, /'balance-scale': '<path/);
  assert.match(icons, /settings:\s*'<circle/);
  assert.match(reviews, /data-a="weights" data-review-weights aria-label="Adjust weights for this review"[^\n]*pp633Icon\('balance-scale'\)[^\n]*<span>Weights<\/span>/);
  assert.match(reviews, /pp633Icon\('balance-scale'\)[^\n]*Review Weights[^\n]*Applies to this review only/);
  assert.match(settings, /pp633Icon\('balance-scale'\)[^\n]*Default Review Weights/);
  assert.match(settings, /data-prefedit[^\n]*pp633Icon\('balance-scale'\)[^\n]*Edit Weights/);
  assert.match(shell, /reviewWeightsButton\(\)/);
  assert.doesNotMatch(shell, /btn\('weights', '⚙'/);
});

test('per-review and future-review preferences retain independent existing event bindings', () => {
  const events = ui('review-events');
  assert.match(events, /case 'weights'/);
  assert.match(events, /case 'resetweights'/);
  assert.match(events, /writePref\('playprint.scorePreferences', reviewSession.profileWeights\)/);
  assert.match(ui('reviews'), /prioritySliders\(reviewSession.d.weights, 'w'\)/);
  assert.match(ui('settings'), /prioritySliders\(settingsState.prefDraft, 'pref'\)/);
});
