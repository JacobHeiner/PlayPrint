import assert from 'node:assert/strict';
import test from 'node:test';

test('destructive dialog defaults to Cancel and only explicit confirmation resolves true', async () => {
  const cancel = {};
  const confirm = {};
  let latest;
  class TestDialog extends EventTarget {
    classList = { add() {} };
    returnValue = '';
    setAttribute() {}
    showModal() { this.open = true; }
    close(value = '') {
      if (!this.open) return;
      this.open = false;
      this.returnValue = value;
      this.dispatchEvent(new Event('close'));
    }
    remove() { this.removed = true; }
    querySelector(selector) { return selector === '[data-pp-cancel]' ? cancel : confirm; }
  }

  globalThis.document = {
    querySelector() { return {}; },
    createElement() { return latest = new TestDialog(); },
    body: { append() {} },
  };
  try {
    const {designConfirm} = await import('../app/ui/design-dialog.js');
    const open = () => designConfirm('Delete <item>?', 'A permanent change.', 'Delete item', true);
    let outcome = open();
    assert.match(latest.innerHTML, /Delete &lt;item&gt;\?/);
    assert.match(latest.innerHTML, /data-pp-cancel autofocus/);
    assert.match(latest.innerHTML, /pp-button--destructive" data-pp-confirm/);
    cancel.onclick();
    assert.equal(await outcome, false);
    assert.equal(latest.removed, true);

    outcome = open();
    latest.close(); // same close outcome as native Escape
    assert.equal(await outcome, false);

    outcome = open();
    confirm.onclick();
    assert.equal(await outcome, true);
  } finally {
    delete globalThis.document;
  }
});
