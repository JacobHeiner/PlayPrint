import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const root = {
  addEventListener(type, listener) {
    assert.equal(type, 'click');
    this.click = listener;
  },
};
globalThis.document = {
  querySelector(selector) {
    assert.equal(selector, '#app');
    return root;
  },
};
const { attachReleaseNotes, pp635log } = await import('../app/ui/release-notes.js');
attachReleaseNotes();

function disclosure() {
  let moves = 0;
  const panel = {
    hidden: true,
    innerHTML: '',
    querySelector() { return null; },
    classList: new Set(['pp635notes']),
  };
  panel.classList.contains = panel.classList.has.bind(panel.classList);
  const row = {
    classList: new Set(),
    nextElementSibling: panel,
    querySelector(selector) {
      assert.equal(selector, ':scope > .pp635notes');
      return this.child || null;
    },
    append(child) {
      assert.equal(child.hidden, true, 'attach without briefly moving the page layout');
      assert.strictEqual(child, panel);
      this.child = child;
      this.nextElementSibling = null;
      moves++;
    },
  };
  const button = {
    parentElement: row,
    attrs: new Map(),
    setAttribute(name, value) { this.attrs.set(name, value); },
  };
  const click = () => root.click({
    target: { closest(selector) { return selector === '.pp635version' ? button : null; } },
  });
  return { panel, row, button, click, moves: () => moves };
}

test('DevNotes anchors once without replacing or losing the existing disclosure', () => {
  const { panel, row, button, click, moves } = disclosure();
  click();
  assert.strictEqual(row.child, panel);
  assert.equal(row.nextElementSibling, null);
  assert.equal(row.classList.has('pp635notesAnchor'), true);
  assert.equal(panel.hidden, false);
  assert.equal(button.attrs.get('aria-expanded'), 'true');
  assert.ok(panel.innerHTML.includes(`What's new in V${pp635log[0][0]}`));
  assert.ok(panel.innerHTML.includes('<summary>See full version history</summary>'));
  const history = panel.innerHTML;

  click();
  assert.equal(panel.hidden, true);
  assert.equal(button.attrs.get('aria-expanded'), 'false');
  click();
  assert.equal(panel.hidden, false);
  assert.equal(button.attrs.get('aria-expanded'), 'true');
  assert.equal(panel.innerHTML, history);
  assert.equal(moves(), 1);
});

test('DevNotes styles keep the panel off the document flow and its scrolling local', () => {
  const css = readFileSync(new URL('../styles/review-flow.css', import.meta.url), 'utf8');
  const block = selector => css.match(new RegExp(`\\.${selector}\\s*\\{([^}]*)\\}`))?.[1] || '';
  assert.match(block('pp635notesAnchor'), /position:\s*relative/);
  assert.match(block('pp635notes'), /position:\s*absolute/);
  assert.match(block('pp635notes'), /max-block-size:/);
  assert.match(block('pp635notes'), /overflow-y:\s*auto/);
  assert.match(block('pp635notes'), /overscroll-behavior-y:\s*contain/);
});
