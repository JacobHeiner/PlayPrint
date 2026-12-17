import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const profile = readFileSync(new URL('../app/ui/profile.js', import.meta.url), 'utf8');
const menu = readFileSync(new URL('../app/ui/avatar-editor.js', import.meta.url), 'utf8');
const editor = profile.slice(profile.indexOf('function pp64edit()'), profile.indexOf('function ppProfileLink'));
const avatar = vm.runInNewContext(
  profile.slice(profile.indexOf('function pp64avatar('), profile.indexOf('function pp64edit()')) + ';pp64avatar',
  { readEmblemBorderThickness: () => undefined, emblemSvg: () => '', readEmblemLayers: () => [], recoveredEmblemImage: () => '', pp64icons: () => ['original'], pp64svg: path => '<svg>' + path + '</svg>', esc: text => text },
);

test('editing profile details does not update the historical birth-year preference', () => {
  assert.match(editor, />Edit Photo</);
  assert.match(editor, />Edit Emblem</);
  assert.doesNotMatch(editor, /birth.?year/i);
  assert.match(menu, /!p.image && p.savedImage.*Use Saved Photo/);
  assert.match(menu, /if \(p.image\)\s+draft.savedImage = p.image/);
});

test('configured emblem ring uses the saved hex color without affecting photos', () => {
  assert.match(avatar({ ringColor: '#ff3311' }), /--pp-emblem-ring:#ff3311/);
  assert.doesNotMatch(avatar({ ringColor: 'red; display:none' }), /--pp-emblem-ring/);
  assert.doesNotMatch(avatar({ ringColor: '#ff3311', image: 'data:image/png;base64,AAA' }), /--pp-emblem-ring/);
  assert.doesNotMatch(avatar({ color: '#8265bd' }), /--pp-emblem-ring/);
  assert.match(avatar({ icon: 0 }), /<svg>original<\/svg>/);
});
