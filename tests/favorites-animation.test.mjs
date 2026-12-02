import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const favorites = readFileSync(new URL('../src/ui/favorites.ts', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../styles/profile-activity.css', import.meta.url), 'utf8');

test('favorites gleam stays hidden during its stagger delay and preserves the sweep', () => {
  assert.match(styles, /\.favorites-shine i\s*\{[^}]*transform:\s*translateX\(-180%\) skewX\(-18deg\);[^}]*opacity:\s*0;/s);
  assert.match(favorites, /duration: 320, delay: 300 \+ index \* 48, easing: 'ease-in-out', fill: 'both'/);
  assert.match(favorites, /translateX\(-180%\) skewX\(-18deg\).*opacity: 0/s);
  assert.match(favorites, /translateX\(260%\) skewX\(-18deg\).*opacity: 0/s);
});

test('favorites dust burst starts at the cover impact and remains brief', () => {
  assert.match(favorites, /const confirmSnapDuration = 440;/);
  assert.match(favorites, /const confirmImpactOffset = \.62;/);
  assert.match(favorites, /offset: confirmImpactOffset/);
  assert.match(favorites, /const delay = Math\.round\(confirmSnapDuration \* confirmImpactOffset\);/);
  assert.match(favorites, /const dustDirections = \[\[-30, -18\], \[-18, -30\], \[0, -25\], \[18, -30\], \[30, -18\]\];/);
  assert.match(favorites, /const puffDirections = \[\[-28, -12\], \[0, -24\], \[28, -12\]\];/);
  assert.match(favorites, /duration: 320, delay, easing: 'ease-out'/);
});
