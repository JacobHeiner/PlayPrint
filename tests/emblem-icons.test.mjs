import test from 'node:test';
import assert from 'node:assert/strict';
import { emblemIcons, emblemSvg, emblemIconId, readEmblemIcon } from '../app/ui/emblem-icons.js';

test('36 distinct emblems have separately drawn outlines and filled silhouettes', () => {
  assert.equal(emblemIcons.length, 36);
  assert.equal(new Set(emblemIcons.map(row => row[1])).size, 36);
  const recorded = new Set();
  for (const [id, name, outline, silhouette] of emblemIcons) {
    assert.notEqual(outline, silhouette, name);
    for (const [filled, path] of [[false, outline], [true, silhouette]]) {
      const saved = emblemIconId(id, filled);
      assert.ok(!recorded.has(saved), name);
      recorded.add(saved);
      assert.deepEqual(readEmblemIcon(saved), { id, name, outline, solid: silhouette, filled });
      assert.ok(emblemSvg(saved).includes(`d="${path}"`), name);
      assert.match(path, /^[0-9 .A-Za-z,-]+$/);
    }
  }
});
test('existing or unknown IDs do not override the legacy renderer', () => {
  for (const id of [...Array(24).keys(), -1, 999, undefined]) assert.equal(emblemSvg(id), '');
});
