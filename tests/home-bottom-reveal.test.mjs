import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attachHomeBottomReveal, homeBottomRevealMarkup, homeBottomRevealThreshold, homeBottomRevealTravel } from '../app/ui/home-bottom-reveal.js';

function fixture({ reduced = false, supportsHaptic = true } = {}) {
  class Element extends EventTarget {
    constructor() {
      super();
      this.dataset = {};
      this.style = { setProperty() {}, removeProperty() {} };
      this.scrollHeight = 500;
      this.clientHeight = 500;
      this.scrollWidth = 300;
      this.clientWidth = 300;
      this.isConnected = true;
      this.textContent = '';
      this.elements = new Map();
    }
    querySelector(selector) { return this.elements.get(selector) ?? null; }
    closest(selector) { return this.isButton && /button|data-home-bottom-reveal/.test(selector) ? this : null; }
  }
  const haptics = [], root = new Element(), scroller = new Element(), card = new Element();
  const slot = new Element(), button = new Element(), label = new Element(), announcement = new Element();
  let ready = true, count = 0;
  scroller.scrollHeight = 1100;
  scroller.scrollTop = 600;
  slot.elements.set('[data-home-bottom-reveal] span', label);
  slot.elements.set('[data-home-bottom-announcement]', announcement);
  root.elements.set('[data-home-bottom-slot]', slot);
  root.elements.set('[data-home-bottom-reveal]', button);
  card.parentElement = root;
  button.parentElement = slot;
  button.isButton = true;
  const view = Object.assign(new EventTarget(), {
    Element, matchMedia: () => ({ matches: reduced }),
    getComputedStyle: node => node.style,
    navigator: supportsHaptic ? { vibrate: duration => haptics.push(duration) } : {},
  });
  root.ownerDocument = { defaultView: view, scrollingElement: scroller };
  const detach = attachHomeBottomReveal({root, isReady: () => ready, reveal: () => count++});
  const coordinate = (dy=0, dx=0) => ({ identifier: 8, clientX: 120 + dx, clientY: 160 - dy });
  function send(type, {dy, dx, target=card, cancelable=true, second=false}={}) {
    const touch = coordinate(dy, dx);
    const touchEvent = type.startsWith('touch');
    const event = new Event(type, { cancelable });
    Object.defineProperty(event, 'target', {value: target});
    if (touchEvent) Object.assign(event, {
      touches: type === 'touchend' ? [] : second ? [touch, {...touch, identifier: 9}] : [touch],
      changedTouches: [touch],
    });
    root.dispatchEvent(event);
    return event.defaultPrevented;
  }
  return { send, button, card, slot, label, announcement, scroller, detach, haptics, root, count: () => count, ready: value => { ready = value; } };
}

test('bottom control is noninteractive before pagination has genuinely exhausted', () => {
  assert.equal(homeBottomRevealMarkup(false, false), '');
  assert.match(homeBottomRevealMarkup(true, false), /<button .*aria-label="Reveal more reviews".*>/);
  assert.match(homeBottomRevealMarkup(true, false), /aria-live="polite"/);
  assert.match(homeBottomRevealMarkup(false, true), /You’re all caught up/);
  assert.doesNotMatch(homeBottomRevealMarkup(false, true), /<button/);
});

test('only a deliberate upward pull at the boundary arms once and reveals after release', async () => {
  const f = fixture();
  f.send('touchstart');
  assert.equal(f.send('touchmove', {dy: homeBottomRevealThreshold - 14}), true);
  assert.equal(f.label.textContent, 'Pull for more reviews');
  assert.equal(f.send('touchmove', {dy: homeBottomRevealThreshold + 5}), true);
  assert.equal(f.label.textContent, 'Release to reveal');
  assert.equal(f.announcement.textContent, 'Release to reveal');
  assert.equal(f.count(), 0);
  f.send('touchmove', {dy: 200});
  assert.deepEqual(f.haptics, [8]);
  f.send('touchend');
  f.send('click', {target:f.button});
  assert.equal(f.count(), 1, 'a synthetic click in the same turn cannot repeat reveal');
  assert.equal(f.scroller.scrollTop, 600, 'gesture never rewinds the feed');
  f.detach();
});

test('normal scroll, horizontal gestures, downward pulls and nested scrolling are not intercepted', () => {
  const f = fixture();
  for (const [dy,dx] of [[-100, 0], [10, 75]]) {
    f.send('touchstart');
    assert.equal(f.send('touchmove', {dy,dx}),false);
    f.send('touchend');
  }
  f.scroller.scrollTop=420;
  f.send('touchstart');
  assert.equal(f.send('touchmove', {dy: 120}),false);
  f.send('touchend');
  f.scroller.scrollTop=600;
  f.card.style.overflowX='auto'; f.card.scrollWidth=700;
  f.send('touchstart');
  assert.equal(f.send('touchmove', {dy: 120}),false);
  f.send('touchend');
  assert.equal(f.count(),0);
  f.detach();
});

test('reversing, visibility loss, and un-cancelable streams abandon the gesture', () => {
  const f = fixture();
  f.send('touchstart');
  f.send('touchmove',{dy:80});
  f.send('touchmove',{dy:50});
  f.send('touchend');
  assert.equal(f.slot.dataset.bottomPhase, undefined);
  f.send('touchstart');
  f.send('touchmove',{dy:80});
  f.ready(false);
  f.send('touchend');
  f.ready(true);
  f.send('touchstart');
  assert.equal(f.send('touchmove',{dy:80,cancelable:false}), false);
  f.send('touchend');
  f.send('touchstart');
  f.send('touchmove',{dy:80});
  f.send('touchcancel');
  f.send('touchend');
  assert.equal(f.count(),0);
  f.detach();
});

test('short feeds, reduced motion, unavailable haptics and keyboard clicks still work', async () => {
  for (const options of [{reduced:true},{supportsHaptic:false}]) {
    const f = fixture(options);
    f.scroller.scrollHeight=f.scroller.clientHeight;
    f.scroller.scrollTop=0;
    f.send('touchstart');
    f.send('touchmove',{dy:80});
    assert.equal(f.label.textContent,'Release to reveal');
    f.send('touchend');
    assert.equal(f.count(),1);
    assert.deepEqual(f.haptics,[]);
    await Promise.resolve();
    assert.equal(f.send('click',{target:f.button}),true);
    assert.equal(f.count(),2);
    f.detach();
  }
});

test('distance tracks the finger initially and adds resistance without acceleration', () => {
  assert.equal(homeBottomRevealTravel(9),0);
  assert.equal(homeBottomRevealTravel(15),6);
  assert.ok(homeBottomRevealTravel(65)-homeBottomRevealTravel(55) < homeBottomRevealTravel(45)-homeBottomRevealTravel(35));
  assert.ok(homeBottomRevealTravel(300) <= 20);
});
