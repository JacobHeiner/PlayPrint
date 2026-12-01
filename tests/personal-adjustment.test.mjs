import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatedScore, calc, finalScore, score, storeScoreValues } from '../app/domain/scoring.js';

function review(overall = 4) {
  return {
    id: 'review-1', name: 'Sample', overall, deep: false, weights: [2, 2, 2],
    direct: [null, null, null], details: Array.from({ length: 3 }, () => Array(6).fill(null)),
    expanded: [false, false, false], awards: {}, cursor: [0, 0, 0], note: '',
  };
}

test('legacy reviews keep their calculated score without adjustment fields', () => {
  const old = review(5);
  old.quickBonus = 2;
  old.ppNewFlow = true;
  assert.equal(score(old), 102);
  storeScoreValues(old);
  assert.equal(old.calculatedScore, 102);
  assert.equal(old.finalScore, 102);
  assert.equal(old.personalAdjustment, undefined);
  assert.equal(score(old), 102);
});

test('accepting the recommendation records all three score values', () => {
  const item = review(4);
  item.personalAdjustment = 0;
  storeScoreValues(item);
  assert.equal(calculatedScore(item), 80);
  assert.equal(item.calculatedScore, 80);
  assert.equal(item.personalAdjustment, 0);
  assert.equal(item.finalScore, 80);
  assert.equal(score(item), 80);
});

test('adjustments support the full score range and clamp only the final score', () => {
  const item = review(4);
  item.personalAdjustment = 20;
  assert.equal(finalScore(item), 100);
  item.personalAdjustment = -80;
  assert.equal(finalScore(item), 0);
  item.personalAdjustment = 0;
  assert.equal(finalScore(item), 80);
});

test('category ratings and calculated breakdown are unchanged by adjustment', () => {
  const item = review(4);
  item.deep = true;
  item.overall = null;
  item.direct = [4, 3, 5];
  item.personalAdjustment = 17;
  const originalBreakdown = calc(item);
  const adjusted = score(item);
  assert.deepEqual(calc(item), originalBreakdown);
  assert.equal(adjusted, Math.round(originalBreakdown.score) + 17);
});

