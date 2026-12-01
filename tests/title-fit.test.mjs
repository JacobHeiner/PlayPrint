import test from 'node:test';
import assert from 'node:assert/strict';
import { fitTitleFontSize } from '../app/domain/title-fit.js';

test('expanded title fitting reduces font only until the longest whole word fits', () => {
  assert.equal(fitTitleFontSize(24, 220, 105), 24);
  assert.ok(fitTitleFontSize(24, 90, 105) < 24);
  assert.ok(fitTitleFontSize(24, 90, 105) >= 12);
});

test('expanded title fitting preserves a readable minimum size on narrow screens', () => {
  assert.equal(fitTitleFontSize(24, 55, 180), 12);
});
