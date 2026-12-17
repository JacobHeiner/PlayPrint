import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contextualStep, guidedTour, walkthroughForTopic } from '../app/ui/guide-steps.js';

test('ordered walkthrough supports a discoverable, intentional review workflow', () => {
  assert.deepEqual(guidedTour.slice(7,13).map(step => step.title), [
    'Find a game', 'Category weights', 'Review scoring', 'Written review', 'Review preview', 'Understanding PlayPrint',
  ]);
  assert.ok(guidedTour.every(step => step.copy && step.entry && step.targets.length));
  assert.ok(guidedTour[8].targets.includes('[data-review-weights]'));
  assert.equal(guidedTour[8].alternative, 'Keep as is');
  assert.equal(guidedTour[10].alternative, 'Continue without text');
  assert.equal(contextualStep('account', 'Privacy', 'Review visibility').section, 'Settings');
  assert.equal(contextualStep('friends', 'Friends', 'Find players').entry, 'browse');
});

test('guide never activates highlighted controls and leaves the release popup separate', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const engine = read('../src/ui/walkthrough.ts');
  const shell = read('../src/ui/shell.ts');
  assert.doesNotMatch(engine, /\.click\s*\(|requestSubmit|Firestore|fetch\s*\(/);
  assert.match(engine, /target\.scrollIntoView/);
  assert.doesNotMatch(engine, /ppWalkthroughMarker|data-walk-reminder/);
  assert.match(engine, /isInteractive\(\) && current\.ready/);
  assert.match(engine, /event.key === 'Escape'/);
  assert.doesNotMatch(engine, /Go to screen|Focus control/);
  assert.doesNotMatch(engine, /Skip step|suggested control is not on this screen/);
  assert.match(shell, /showVersionWelcome/);
  assert.doesNotMatch(shell, /data-help-guide/);
  assert.match(read('../src/ui/tier-lists.ts'), /data-help-tutorials/);
  assert.doesNotMatch(read('../src/ui/tier-lists.ts'), /refreshContextualHelp/);
});

test('every listed topic has a live route with known targets', async () => {
  const {tutorialTopics} = await import('../app/ui/tutorial-topics.js');
  for (const topic of tutorialTopics) {
    const steps = walkthroughForTopic(topic.id);
    assert.ok(steps.length, topic.id);
    assert.ok(steps.every(step => step.entry && step.targets.length), topic.id);
  }
  assert.equal(walkthroughForTopic('friends')[0].search,'users');
  assert.equal(walkthroughForTopic('editions')[0].search,'games');
  assert.equal(walkthroughForTopic('journal')[0].section,'Play Activity');
});

test('review stack guide requires a real deck and the status demo never requires a post', () => {
  const [deck] = walkthroughForTopic('deck');
  assert.equal(deck.friendsFeed, true);
  assert.deepEqual(deck.targets, ['.ppHomeReviewStack']);
  assert.match(deck.unavailable, /visual guide/);
  assert.equal(guidedTour[4].alternative, undefined);
  assert.equal(typeof guidedTour[4].ready, 'function');
  assert.match(guidedTour[5].copy, /Cancel before continuing/);
  assert.equal(typeof guidedTour[5].ready, 'function');
});
