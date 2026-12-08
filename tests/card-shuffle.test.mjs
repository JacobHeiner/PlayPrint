import assert from 'node:assert/strict';
import test from 'node:test';
import { cardShuffleDuration, commitsShuffle, shuffleIntent, shuffleTransform } from '../app/ui/card-shuffle.js';

test('card shuffle motion prefers horizontal input without taking ordinary vertical scroll', () => {
  for (const sign of [-1,1]) {
    assert.equal(shuffleIntent(sign * 7, 2), 'pending');
    assert.equal(shuffleIntent(sign * 10, 30), 'vertical');
    assert.equal(shuffleIntent(sign * 35, 9), 'horizontal');
    assert.equal(commitsShuffle(sign * 25, 360, sign), false);
    assert.equal(commitsShuffle(sign * 36, 360, -sign), false);
    assert.equal(commitsShuffle(sign * 36, 360, sign * .8), true);
    assert.equal(commitsShuffle(sign * 110, 360, 0), true);
    assert.match(shuffleTransform(sign * 360, 360), new RegExp('rotate\\(' + sign*45 + 'deg\\)'));
  }
  assert.ok(cardShuffleDuration >= 400 && cardShuffleDuration <= 600);
});

import { bindCardShuffle } from '../app/ui/card-shuffle.js';

function fixture(reduced = false) {
  const handlers = new Map(), effects = [], commits = [];
  let preview, previewWindow;
  const styles = () => ({ removeProperty(key) { delete this[key]; } });
  const animate = (frames, options) => {
    let finish;
    const finished = new Promise(resolve => { finish = resolve; });
    effects.push({ frames, options, finish });
    return { finished, cancel() {} };
  };
  const front = { style: styles(), animate };
  const template = { content: { cloneNode: () => ({}) } };
  const stage = {
    dataset: {}, isConnected: true, offsetWidth: 360,
    getBoundingClientRect: () => ({ width: 360, height: 150 }),
    setPointerCapture() {}, animate, prepend(node) { previewWindow = node; preview = node.child; },
    querySelector(selector) {
      return selector.includes('front') ? front : selector.includes('next') ? template : selector.includes('window') ? previewWindow : preview;
    },
  };
  const target = { closest: selector => selector === '[data-card-shuffle]' ? stage : null };
  const dot = { closest: selector => selector === '[data-card-shuffle-advance]' ? dot : null,
    parentElement: { querySelector: () => stage } };
  const root = {
    addEventListener: (name, handler) => handlers.set(name, handler),
    ownerDocument: {
      defaultView: { matchMedia: () => ({ matches: reduced }) },
      createElement: () => ({
        dataset: {}, style: styles(), setAttribute() {}, append(child) { this.child = child; }, querySelectorAll: () => [],
        getBoundingClientRect: () => ({ height: 178 }), animate,
        remove() { preview = undefined; previewWindow = undefined; },
      }),
    },
  };
  bindCardShuffle(root, element => commits.push(element));
  let time = 0;
  function fire(name, dx, dy = 0, at = target, detail = 1) {
    const event = { target: at, pointerId: 1, isPrimary: true, button: 0, detail,
      clientX: 180 + dx, clientY: 120 + dy, cancelable: true, timeStamp: (time += 20),
      preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
    handlers.get(name)(event);
    return event;
  }
  async function settle() {
    effects.forEach(effect => effect.finish());
    for (let i = 0; i < 4; i++) await Promise.resolve();
  }
  return { fire, settle, effects, commits, front, stage, dot, target };
}

test('drag moves the outer card, hides the inert preview from gestures and puts the outgoing card behind', async () => {
  for (const direction of [-1, 1]) {
    const f = fixture();
    f.fire('pointerdown', 0);
    f.fire('pointermove', direction * 110);
    assert.match(f.front.style.transform, new RegExp('translateX\\(' + direction * 110 + 'px'));
    assert.equal(f.stage.querySelector('preview').inert, true);
    f.fire('lostpointercapture', direction * 110); // transferred from a child
    f.fire('pointerup', direction * 110);
    assert.equal(f.fire('click', direction * 110).stopped, true);
    assert.deepEqual(f.effects[0].frames.map(k => k.zIndex), [2,2,0,0]);
    assert.deepEqual(f.effects[2].frames.map(k => k.zIndex), [8,8,0,0]);
    assert.equal(f.effects[2].frames[2].offset, f.effects[0].frames[2].offset);
    assert.ok(f.stage.querySelector('preview-window'));
    assert.equal(f.effects[0].options.duration, 520);
    f.fire('click', 0, 0, f.dot, 0);
    assert.equal(f.effects.length, 3, 'a second action cannot restart the active animation');
    await f.settle();
    assert.deepEqual(f.commits, [f.stage]);
    assert.equal(f.stage.querySelector('preview'), undefined);
    assert.equal(f.stage.querySelector('preview-window'), undefined);
    assert.equal(f.stage.dataset.cardShuffleActive,undefined);
  }
});

test('vertical swipes and ordinary clicks remain available; cancelled drag rests without advancing', async () => {
  const f = fixture();
  f.fire('pointerdown', 0);
  assert.equal(f.fire('pointermove', 7, 50).prevented, undefined);
  f.fire('pointerup', 7, 50);
  assert.equal(f.fire('click', 0).stopped, undefined);
  f.fire('pointerdown', 0);
  f.fire('pointermove', 32);
  f.fire('pointercancel', 32);
  await f.settle();
  assert.equal(f.effects[0].options.duration, 185);
  assert.equal(f.front.style.transform, undefined);
  assert.equal(f.commits.length, 0);
});

test('reduced motion skips animations but supports swipe and keyboard dot activation', async () => {
  const f = fixture(true);
  f.fire('pointerdown', 0);
  f.fire('pointermove', -120);
  f.fire('pointerup', -120);
  await f.settle();
  f.fire('click', 0, 0, f.dot, 0);
  await f.settle();
  assert.equal(f.effects.length, 0);
  assert.equal(f.commits.length, 2);
});
