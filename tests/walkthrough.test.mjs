import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contextualStep, guidedTour } from '../app/ui/guide-steps.js';

test('walkthrough covers the twelve ordered routes and finds the existing weights control', () => {
  assert.deepEqual(guidedTour.map(step => step.title), [
    'Friends and Global', 'Find other players', 'Search for a game', 'Pick the right edition',
    'Update your status', 'Platform and sharing', 'Your gaming Journal', 'Start a review',
    'Understand the score', 'Change category weights', 'Build your rankings', 'Make PlayPrint yours',
  ]);
  assert.ok(guidedTour.every(step => step.copy && step.entry && step.targets.length));
  assert.equal(guidedTour[9].targets[0], '[data-review-weights]');
  assert.equal(contextualStep('account', 'Privacy', 'Review visibility').section, 'Settings');
  assert.equal(contextualStep('friends', 'Friends', 'Find players').entry, 'browse');
});

test('guide never activates highlighted controls and leaves the release popup separate', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const engine = read('../src/ui/walkthrough.ts');
  const shell = read('../src/ui/shell.ts');
  assert.doesNotMatch(engine, /\.click\s*\(|requestSubmit|dispatchEvent|Firestore|fetch\s*\(/);
  assert.match(engine, /anchor\?\.focus\(\)/);
  assert.match(engine, /event.key === 'Escape'/);
  assert.match(engine, /Go to screen/);
  assert.match(engine, /Skip step/);
  assert.match(shell, /showVersionWelcome/);
  assert.match(shell, /data-help-guide/);
  assert.doesNotMatch(read('../src/ui/tier-lists.ts'), /refreshContextualHelp/);
});
