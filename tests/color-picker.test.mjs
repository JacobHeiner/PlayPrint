import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.document ??= { querySelector: () => null };
const { colorPickerMarkup, normalizePickerHex, pickerInk, pickerWheelColor } = await import('../app/ui/color-picker.js');

test('exact color entry accepts safe shorthand and full RGB but not arbitrary CSS', () => {
  assert.equal(normalizePickerHex(' #FA2 '), '#ffaa22');
  assert.equal(normalizePickerHex('012abc'), '#012abc');
  for (const invalid of ['', 'rgb(0,0,0)', '#abcd', '#abcdef00', 'red', '#000;display:none']) {
    assert.equal(normalizePickerHex(invalid), undefined);
  }
});

test('wheel uses compass-aligned hues and radial saturation', () => {
  assert.equal(pickerWheelColor(0, -1), '#ff0000');
  assert.equal(pickerWheelColor(0, 1), '#00ffff');
  assert.equal(pickerWheelColor(0, 0), '#ffffff');
  assert.equal(pickerWheelColor(0, -.5), '#ff8080');
  assert.equal(pickerWheelColor(0, -10), '#ff0000');
});

test('swatch text chooses the greater contrast and the collapsed markup starts inert', () => {
  assert.equal(pickerInk('#000000'), '#fff');
  assert.equal(pickerInk('#ffffff'), '#000');
  assert.equal(pickerInk('#767676'), '#000');
  const markup = colorPickerMarkup('#123456', 'Theme "<accent>"');
  assert.match(markup, /data-pp-color-picker data-color="#123456"/);
  assert.match(markup, /aria-label="Theme &quot;&lt;accent&gt;&quot;"/);
  assert.match(markup, /aria-expanded="false"/);
  assert.match(markup, /data-pp-color-extra inert/);
  assert.equal((markup.match(/data-pp-color-choice=/g) ?? []).length, 18);
});

test('only the current color shows when collapsed; the one palette keeps muted and bright colors and adds black and white', () => {
  const [initial, extra] = colorPickerMarkup('#1300ff', 'Entry color').split('data-pp-color-extra');
  assert.equal((initial.match(/data-pp-color-choice=/g) ?? []).length, 0);
  assert.equal((extra.match(/data-pp-color-choice=/g) ?? []).length, 18);
  assert.match(initial, /data-pp-color-current/);
  assert.match(extra, /aria-label="Sage"/);
  assert.match(extra, /data-pp-color-choice="#000000" aria-label="Black"/);
  assert.match(extra, /data-pp-color-choice="#ffffff" aria-label="White"/);
  assert.match(colorPickerMarkup('#FFF', 'Border'), /aria-label="White" title="White" aria-pressed="true"/);
  assert.match(extra, /data-pp-color-choice="#ef4444" aria-label="Red"/);
  assert.match(extra, /data-pp-color-choice="#facc15" aria-label="Yellow"/);
  assert.match(extra, /Custom Color/);
});
