import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const js = readFileSync(new URL('../app/ui/emblem-layers.js', import.meta.url), 'utf8')
  .replace(/^import .*;$/gm, '').replaceAll('export function ', 'function ');
const { normalizeEmblemLayer, readEmblemLayers, packedEmblemIcon, recoveredEmblemIcon, recoveredEmblemImage, layeredEmblemSvg, readEmblemBorderThickness, emblemBorderCircle } =
  vm.runInNewContext(js + ';({ normalizeEmblemLayer, readEmblemLayers, packedEmblemIcon, recoveredEmblemIcon, recoveredEmblemImage, layeredEmblemSvg, readEmblemBorderThickness, emblemBorderCircle })', {
    readEmblemIcon: id => [105,124,129,234,300,312,320,400,412].includes(id),
    emblemSvg: id => [105,124,129,234,300,312,320,400,412].includes(id) ? '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M0 0h4v4z"/></svg>' : '',
    pp64icons: () => ['M1 1h4'], pp64svg: path => `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`,
  });
test('layer storage limits coordinates, transform values, colors, and maximum layers', () => {
  const result = normalizeEmblemLayer({icon:-91,color:'url(bad)',x:999,y:-999,scale:999,rotation:Infinity});
  assert.deepEqual({...result}, {icon:0,color:'#ffffff',x:36,y:-36,scale:160,rotation:0});
  assert.equal(readEmblemLayers({emblemLayers:[{}, {}, {}, {}, {}]}).length,4);
  assert.equal(readEmblemLayers({emblemLayers:[null, {icon:234}]}).length,1);
  assert.match(layeredEmblemSvg([normalizeEmblemLayer({icon:234,color:'#ff3311',rotation:360,x:-10})]), /color="#ff3311" transform="translate\(40 50\) rotate\(360\)/);
});
test('flattened emblem identity and inline image remain distinguishable from photos', () => {
  for (const id of [0,3,124,234,300,312,400]) assert.equal(recoveredEmblemIcon(packedEmblemIcon(id)),id);
  assert.equal(recoveredEmblemIcon(234),null);
  assert.equal(recoveredEmblemIcon(911),null);
  assert.equal(recoveredEmblemImage('data:image/jpeg;base64,AAAA'),'');
  assert.equal(recoveredEmblemImage('data:image/png;base64,AAAA'),'data:image/png;base64,AAAA');
  assert.equal(recoveredEmblemImage('data:image/png;base64,'+'x'.repeat(65000)),'');
});

test('four mixed legacy and canonical shapes retain their properties in save order, excluding extras', () => {
  const layer = (icon,x) => ({ icon, x, color:'#123456', scale:100, rotation:26, y:2 });
  const wanted = [layer(105, 15), layer(320, -52), layer(412, 65), layer(129, -11)];
  const read = readEmblemLayers({ emblemLayers: [...wanted, layer(300,0)] });
  assert.deepEqual(JSON.parse(JSON.stringify(read)), wanted);
  assert.match(layeredEmblemSvg(read), /rotate\(26\)/);
  assert.doesNotMatch(layeredEmblemSvg(read), /handle|outline-offset/);
});

test('custom ring thickness is bounded and kept inside the avatar disk', async () => {
  assert.equal(readEmblemBorderThickness(undefined), undefined);
  assert.equal(readEmblemBorderThickness(NaN), undefined);
  assert.equal(readEmblemBorderThickness(-4), 1);
  assert.equal(readEmblemBorderThickness(99), 14);
  assert.match(emblemBorderCircle(14), /r="43".*stroke-width="14"/);
});
