import test from 'node:test';
import assert from 'node:assert/strict';
import { lucideEmblemArtwork, lucideEmblemShapes } from '../app/ui/emblem-lucide-library.js';

test('official Lucide outlines keep all original SVG pieces and the original trophy slot', () => {
  assert.equal(lucideEmblemShapes.length,36);
  assert.equal(lucideEmblemShapes[18],null);
  for (const [i,shape] of lucideEmblemShapes.entries()) {
    if (!shape) continue;
    const outline=lucideEmblemArtwork(i,false);
    assert.match(outline,/viewBox="0 0 24 24".*stroke-width="2"/);
    assert.equal(outline.includes(shape[1].join('')),true);
  }
});

test('inner markings in filled controllers and ghosts cut out through masks, independent across instances', () => {
  const a=lucideEmblemArtwork(10,true), b=lucideEmblemArtwork(10,true);
  const reference=markup=>markup.match(/<mask id="([^"]+)"/)?.[1];
  assert.ok(reference(a));
  assert.notEqual(reference(a),reference(b));
  assert.match(a,/fill="black" stroke="black"/);
  assert.ok(a.includes('mask="url(#'+reference(a)+')"'));
  assert.match(lucideEmblemArtwork(12,true),/M9 10h\.01/);
});
