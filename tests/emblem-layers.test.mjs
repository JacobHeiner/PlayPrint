import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const js = readFileSync(new URL('../app/ui/emblem-layers.js', import.meta.url), 'utf8')
  .replace(/^import .*;$/gm, '').replaceAll('export function ', 'function ');
const { normalizeEmblemLayer, readEmblemLayers, packedEmblemIcon, recoveredEmblemIcon, recoveredEmblemImage, layeredEmblemSvg } =
  vm.runInNewContext(js + ';({ normalizeEmblemLayer, readEmblemLayers, packedEmblemIcon, recoveredEmblemIcon, recoveredEmblemImage, layeredEmblemSvg })', {
    readEmblemIcon: id => [124,234].includes(id),
    emblemSvg: id => [124,234].includes(id) ? '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M0 0h4v4z"/></svg>' : '',
    pp64icons: () => ['M1 1h4'], pp64svg: path => `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`,
  });
test('layer storage limits coordinates, transform values, colors, and maximum layers', () => {
  const result = normalizeEmblemLayer({icon:-91,color:'url(bad)',x:999,y:-999,scale:999,rotation:Infinity});
  assert.deepEqual({...result}, {icon:0,color:'#ffffff',x:36,y:-36,scale:160,rotation:0});
  assert.equal(readEmblemLayers({emblemLayers:[{}, {}, {}]}).length,2);
  assert.equal(readEmblemLayers({emblemLayers:[null, {icon:234}]}).length,1);
  assert.match(layeredEmblemSvg([normalizeEmblemLayer({icon:234,color:'#ff3311',rotation:360,x:-10})]), /color="#ff3311" transform="translate\(40 50\) rotate\(360\)/);
});
test('flattened emblem identity and inline image remain distinguishable from photos', () => {
  for (const id of [0,3,124,234]) assert.equal(recoveredEmblemIcon(packedEmblemIcon(id)),id);
  assert.equal(recoveredEmblemIcon(234),null);
  assert.equal(recoveredEmblemIcon(912),null);
  assert.equal(recoveredEmblemImage('data:image/jpeg;base64,AAAA'),'');
  assert.equal(recoveredEmblemImage('data:image/png;base64,AAAA'),'data:image/png;base64,AAAA');
  assert.equal(recoveredEmblemImage('data:image/png;base64,'+'x'.repeat(65000)),'');
});
