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

import { bindCardShuffle, shuffleDuration } from '../app/ui/card-shuffle.js';

function fixture(reduced = false, beforeAdvance, key) {
  const handlers = new Map(), effects = [], commits = [];
  let preview, previewWindow;
  const styles = () => ({ removeProperty(key) { delete this[key]; } });
  const animate = (frames, options) => {
    let finish;
    const finished = new Promise(resolve => { finish = resolve; });
    const effect = { frames, options, finish, rate: 1 };
    effects.push(effect);
    return { finished, cancel() {}, updatePlaybackRate(rate) { effect.rate = rate; } };
  };
  const front = { style: styles(), animate };
  const template = side => ({ content: { cloneNode: () => ({ side }) } });
  const stage = {
    dataset: {}, isConnected: true, offsetWidth: 360,
    getBoundingClientRect: () => ({ width: 360, height: 150 }),
    setPointerCapture() {}, animate, prepend(node) { previewWindow = node; preview = node.child; },
    querySelector(selector) {
      return selector.includes('front') ? front : selector.includes('template') ? template(selector.includes('previous') ? 'previous' : 'next') : selector.includes('window') ? previewWindow : preview;
    },
  };
  const wrapper = { dataset: { homeReviewStack: key }, querySelector: () => stage };
  if (key !== undefined) stage.closest = () => wrapper;
  const target = { closest: selector => selector === '[data-card-shuffle]' ? stage : null };
  const dot = { closest: selector => selector === '[data-card-shuffle-advance]' ? dot : null,
    parentElement: { querySelector: () => stage } };
  const root = {
    querySelectorAll: () => [wrapper],
    addEventListener: (name, handler) => handlers.set(name, handler),
    ownerDocument: {
      defaultView: { matchMedia: () => ({ matches: reduced }) },
      createElement: () => ({
        dataset: {}, style: styles(), setAttribute() {}, append(child) { this.child = child; child.parentElement = this; }, querySelector: () => preview, querySelectorAll: () => [], offsetHeight: 178,
        getBoundingClientRect: () => ({ height: 178 }), animate,
        remove() { preview = undefined; previewWindow = undefined; },
      }),
    },
  };
  bindCardShuffle(root, (element, step) => commits.push([element, step]), beforeAdvance);
  let time = 0;
  function fire(name, dx, dy = 0, at = target, detail = 1, elapsed = 20) {
    const event = { target: at, pointerId: 1, isPrimary: true, button: 0, detail,
      clientX: 180 + dx, clientY: 120 + dy, cancelable: true, timeStamp: (time += elapsed),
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

test('left swipe preserves the outward rotation and synchronized handoff', async () => {
  const f = fixture();
  f.fire('pointerdown', 0);
  f.fire('pointermove', -110);
  assert.match(f.front.style.transform, /translateX\(-110px\) rotate\(-/);
  assert.equal(f.stage.querySelector('preview').inert, true);
  assert.equal(f.stage.querySelector('preview').child.side, 'next');
  f.fire('lostpointercapture', -110);
  f.fire('pointerup', -110, 0, f.target, 1, 180);
  assert.equal(f.fire('click', -110).stopped, true);
  assert.deepEqual(f.effects[0].frames.map(k => k.zIndex), [2,2,0,0]);
  assert.deepEqual(f.effects[2].frames.map(k => k.zIndex), [8,8,0,0]);
  assert.equal(f.effects[2].frames[2].offset, f.effects[0].frames[2].offset);
  assert.equal(f.effects[0].options.duration, 520);
  f.fire('click', 0, 0, f.dot, 0);
  assert.equal(f.effects.length, 3);
  await f.settle();
  assert.deepEqual(f.commits, [[f.stage, 1]]);
  assert.equal(f.stage.querySelector('preview-window'), undefined);
  assert.equal(f.stage.dataset.cardShuffleActive, undefined);
});

test('right swipe keeps the current card flat, then lifts the previous card above it', async () => {
  const f = fixture();
  f.fire('pointerdown', 0);
  f.fire('pointermove', 110);
  assert.match(f.front.style.transform, /translateX\([1-9][0-9.]*px\) rotate\(0deg\)/);
  assert.equal(f.stage.querySelector('preview').child.side, 'previous');
  f.fire('pointerup', 110);
  assert.equal(f.fire('click', 110).stopped, true);
  assert.ok(f.effects[0].frames.every(k => k.transform.endsWith('rotate(0deg)')));
  assert.match(f.effects[1].frames[1].transform,/rotate\(-/);
  assert.deepEqual(f.effects[2].frames.map(k => k.zIndex), [1,1,3,3]);
  f.fire('pointerdown', 0);
  f.fire('pointermove', -120);
  f.fire('pointerup', -120);
  assert.equal(f.fire('click', -120).stopped, true);
  await f.settle();
  assert.deepEqual(f.commits, [[f.stage, -1]]);
  assert.equal(f.stage.querySelector('preview-window'), undefined);
});

test('a quick flick commits below the distance threshold while a held drag does not', async () => {
  for (const sign of [-1, 1]) {
    const quick = fixture();
    quick.fire('pointerdown', 0);
    quick.fire('pointermove', sign * 20);
    quick.fire('pointermove', sign * 41);
    quick.fire('pointerup', sign * 42);
    await quick.settle();
    assert.deepEqual(quick.commits, [[quick.stage, -sign]]);
    const slow = fixture();
    slow.fire('pointerdown', 0);
    slow.fire('pointermove', sign * 42);
    slow.fire('pointerup', sign * 42, 0, slow.target, 1, 140);
    await slow.settle();
    assert.equal(slow.commits.length, 0);
    assert.equal(slow.stage.querySelector('preview-window'), undefined);
  }
});

test('changing directions mid-drag replaces the preview and resolves using the final direction', async () => {
  const f = fixture();
  f.fire('pointerdown', 0);
  f.fire('pointermove', 35);
  assert.equal(f.stage.querySelector('preview').child.side, 'previous');
  f.fire('pointermove', -115);
  assert.equal(f.stage.querySelector('preview').child.side, 'next');
  f.fire('pointerup', -115);
  await f.settle();
  assert.deepEqual(f.commits, [[f.stage, 1]]);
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
  f.fire('pointerdown', 0);
  f.fire('pointermove', 120);
  f.fire('pointerup', 120);
  await f.settle();
  f.fire('click', 0, 0, f.dot, 0);
  await f.settle();
  assert.equal(f.effects.length, 0);
  assert.deepEqual(f.commits.map(c => c[1]), [1,-1,1]);
});

test('continuation callback throws or rejects without permanently locking swipes', async () => {
  for (const fail of [() => { throw Error('unavailable'); }, () => Promise.reject(Error('unavailable'))]) {
    const f = fixture(true, fail);
    f.fire('pointerdown', 0);
    f.fire('pointermove', -120);
    f.fire('pointerup', -120);
    await f.settle();
    assert.equal(f.stage.dataset.cardShuffleActive, undefined);
    f.fire('pointerdown', 0);
    f.fire('pointermove', 120);
    f.fire('pointerup', 120);
    await f.settle();
    assert.deepEqual(f.commits.map(c => c[1]), [1,-1]);
  }
});

test('a missed terminal event on a detached swipe stage cannot lock its replacement', async () => {
  const f = fixture(true);
  f.fire('pointerdown', 0);
  f.fire('pointermove', -120);
  f.stage.isConnected = false;
  const g = fixture(true);
  f.fire('pointerdown', 0, 0, g.target);
  f.fire('pointermove', 120, 0, g.target);
  f.fire('pointerup', 120, 0, g.target);
  await f.settle();
  assert.deepEqual(f.commits, [[g.stage,-1]]);
});

test('animation remains deliberate at low speed and accelerates evenly in both directions', () => {
  assert.equal(shuffleDuration(.2), 520);
  assert.equal(shuffleDuration(-2), shuffleDuration(2));
  assert.ok(shuffleDuration(2) < shuffleDuration(.8));
  assert.equal(shuffleDuration(99), 225);
});

test('three rapid committed gestures accelerate the first transition and replay in order', async () => {
  const f = fixture(false, undefined, 'author');
  for (const dx of [-120, 120, -120]) {
    f.fire('pointerdown', 0);
    f.fire('pointermove', dx);
    f.fire('pointerup', dx);
  }
  assert.equal(f.effects[0].rate, 2.75);
  assert.equal(f.commits.length, 0);
  for (let i = 0; i < 3; i++) await f.settle();
  assert.deepEqual(f.commits.map(c => c[1]), [1, -1, 1]);
});

test('vertical and cancelled rapid input never enqueue a second shuffle', async () => {
  const f = fixture(false, undefined, 'author');
  f.fire('pointerdown', 0);
  f.fire('pointermove', -120);
  f.fire('pointerup', -120);
  f.fire('pointerdown', 0);
  f.fire('pointermove', 8, 50);
  f.fire('pointerup', 8, 50);
  f.fire('pointerdown', 0);
  f.fire('pointermove', 120);
  f.fire('pointercancel', 120);
  await f.settle();
  assert.deepEqual(f.commits.map(c => c[1]), [1]);
});

test('a fresh touch on the review ribbon is not mistaken for the swipe-generated click', async () => {
  const f = fixture(true, () => Promise.resolve(true), 'author');
  const ribbon = { closest: selector => selector === '[data-review-continuation]' ? ribbon : null };
  f.fire('pointerdown', 0);
  f.fire('pointermove', -120);
  f.fire('pointerup', -120);
  await f.settle();
  assert.equal(f.fire('click', -120, 0, ribbon).stopped, true, 'swipe-generated click is still suppressed');
  f.fire('pointerdown', 0);
  f.fire('pointermove', -120);
  f.fire('pointerup', -120);
  await f.settle();
  f.fire('pointerdown', -120, 0, ribbon);
  assert.equal(f.fire('click', -120, 0, ribbon).stopped, undefined, 'second intentional touch activates the ribbon');
});

test('final-card forward nudge checks once and never paints the first card underneath', async () => {
  const probes = [];
  const f = fixture(false, (_, signal) => { probes.push(signal); return Promise.resolve(true); });
  f.fire('pointerdown', 0);
  f.fire('pointermove', -20);
  assert.equal(f.stage.dataset.continuationNudge, 'left');
  assert.equal(f.stage.dataset.cardShuffleActive, '');
  assert.equal(f.stage.querySelector('preview'), undefined);
  assert.match(f.front.style.transform, /^translateX\(-[0-9.]+px\) rotate\(0deg\)$/);
  f.fire('pointermove', -120);
  assert.equal(f.front.style.transform, 'translateX(-24px) rotate(0deg)');
  f.fire('pointerup', -120);
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await f.settle();
  assert.equal(probes.length, 1);
  assert.equal(probes[0].aborted, false);
  assert.equal(f.commits.length, 0);
  assert.equal(f.stage.dataset.continuationNudge, undefined);
});

test('short or vertical gestures never keep a provisional continuation', async () => {
  const probes = [];
  const f = fixture(false, (_, signal) => { probes.push(signal); return Promise.resolve(true); });
  f.fire('pointerdown', 0);
  f.fire('pointermove', -12, 35);
  f.fire('pointerup', -12, 35);
  assert.equal(probes.length, 0);
  f.fire('pointerdown', 0);
  f.fire('pointermove', -18);
  f.fire('pointerup', -18, 0, f.target, 1, 180);
  await f.settle();
  assert.equal(probes.length, 1);
  assert.equal(probes[0].aborted, true);
  assert.equal(f.commits.length, 0);
  assert.equal(f.stage.dataset.continuationNudge, undefined);
});
