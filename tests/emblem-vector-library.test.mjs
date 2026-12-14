import assert from 'node:assert/strict';
import test from 'node:test';
import { emblemShapeGroups, emblemSvg, emblemIconId, readEmblemIcon } from '../app/ui/emblem-icons.js';

test('36 paired SVGs share one silhouette and stroke geometry', () => {
  const shapes = emblemShapeGroups.flatMap(group => group.shapes);
  assert.deepEqual(emblemShapeGroups.map(group => group.shapes.length), [8,12,12,4]);
  assert.equal(new Set(shapes.map(({ id }) => id)).size, 36);
  for (const {id} of shapes) {
    const outline = emblemSvg(id);
    const solid = emblemSvg(emblemIconId(id, true));
    assert.match(outline, /viewBox="0 0 24 24".*stroke-width="2".*stroke-linecap="round" stroke-linejoin="round"/);
    const variant = readEmblemIcon(id);
    assert.equal(variant.outer, readEmblemIcon(emblemIconId(id, true)).outer);
    assert.ok(solid.includes('fill-rule="evenodd"'));
    assert.ok(solid.includes(variant.outer));
    assert.ok(outline.includes(variant.outer));
  }
});
