import { strict as assert } from 'node:assert';
import { test } from 'node:test';

globalThis.document ??= { querySelector: () => null };
const { cartridgeLoading } = await import('../app/ui/cartridge-loading.js');

test('cartridge loader uses the loading label and keeps the approved loop phase', () => {
  const html = cartridgeLoading('Loading community reviews');
  assert.match(html, /<text x="170" y="267"[^>]*>LOADING<\/text>/);
  assert.doesNotMatch(html, />PLAYPRINT<\/text>/);
  assert.match(html, /--pp6112-phase-start:-3\.45s/);
  assert.equal((html.match(/4\.6s/g) || []).length, 6);
  assert.match(html, /animation-delay:calc\(var\(--pp6112-phase-start\) \+ \.035s\)/);
  assert.match(html, /animation-delay:calc\(var\(--pp6112-phase-start\) \+ \.07s\)/);
});

test('each cartridge loader instance keeps distinct SVG animation identifiers', () => {
  const first = cartridgeLoading();
  const second = cartridgeLoading();
  const firstClip = first.match(/clip-path="url\(#([^)]*)\)"/)?.[1];
  const secondClip = second.match(/clip-path="url\(#([^)]*)\)"/)?.[1];
  assert.ok(firstClip);
  assert.ok(secondClip);
  assert.notEqual(firstClip, secondClip);
});
