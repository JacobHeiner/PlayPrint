import assert from 'node:assert/strict';
import test from 'node:test';
import { accentContrast, readableCustomAccent } from '../app/domain/theme-accent.js';

test('custom theme colors stay readable without changing already suitable colors', () => {
  assert.equal(readableCustomAccent('#5f37ab', 'light'), '#5f37ab');
  assert.equal(readableCustomAccent('#deab68', 'dark'), '#deab68');
  for (const choice of ['#000000', '#ffffff', '#f8d732', '#032a20', '#808080']) {
    for (const [mode, bg] of [['light','#ffffff'], ['dark','#202020']]) {
      const color = readableCustomAccent(choice, mode);
      const ink = Math.max(accentContrast(color, '#ffffff'), accentContrast(color, '#000000'));
      assert.ok(accentContrast(color, bg) >= 4.5);
      assert.ok(ink >= 4.5);
    }
  }
});
