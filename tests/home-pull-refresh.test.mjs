import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attachHomePullRefresh, homePullRefreshThreshold, homePullSideways, homePullTravel } from '../app/ui/home-pull-refresh.js';

function fixture(reduced = true) {
  const timers = new Map();
  const haptics = [];
  let nextTimer = 0, clock = 0, observer;
  let home = true, calls = 0, settled = 0, finish, reject;
  class Element extends EventTarget {
    constructor() {
      super();
      this.dataset = {};
      this.style = { setProperty: () => {} };
      this.classList = { toggle: () => {}, remove: () => {} };
      this.attributes = new Map();
      this.childrenBySelector = new Map();
      this.textContent = '';
      this.scrollTop = 0;
    }
    getBoundingClientRect() { return { width: 390, left: 0 }; }
    querySelector(selector) {
      if (!this.childrenBySelector.has(selector)) this.childrenBySelector.set(selector, new Element());
      return this.childrenBySelector.get(selector);
    }
    setAttribute(key, value) { this.attributes.set(key, value); }
    closest() { return null; }
    remove() { this.removed = true; }
  }
  const view = Object.assign(new EventTarget(), {
    Element, innerWidth: 390, navigator: { vibrate: duration => haptics.push(duration) }, matchMedia: () => ({ matches: reduced }),
    requestAnimationFrame(fn) { return view.setTimeout(() => fn(clock), 16); },
    cancelAnimationFrame(id) { view.clearTimeout(id); },
    MutationObserver: class { constructor(callback) { observer = callback; } observe() {} disconnect() {} },
    setTimeout(fn, ms) { timers.set(++nextTimer, { fn, time: clock + ms }); return nextTimer; },
    clearTimeout(id) { timers.delete(id); },
  });
  const root = new Element(), scroller = new Element();
  let overlay, announce;
  root.ownerDocument = {
    createElement: () => new Element(), defaultView: view, scrollingElement: scroller,
    documentElement: new Element(), body: { append(a) { announce = a; } },
  };
  const slot = root.querySelector('[data-home-pull-space]');
  slot.append = child => { overlay = child; child.parentElement = slot; };
  const cleanup = attachHomePullRefresh({
    root, isHome: () => home, onSettled: () => { settled++; },
    refresh: () => { calls++; return new Promise((resolve, denied) => { finish = resolve; reject = denied; }); },
  });
  const p = (identifier, clientX, clientY) => ({ identifier, clientX, clientY });
  function dispatch(type, points, changed = [], cancelable = true) {
    const event = Object.assign(new Event(type, { cancelable }), { touches: points, changedTouches: changed });
    Object.defineProperty(event, 'timeStamp', { value: clock });
    root.dispatchEvent(event);
    return event;
  }
  return {
    cleanup, overlay, announce, slot, view, scroller, haptics, settled: () => settled, calls: () => calls, resolve: value => finish(value), reject: () => reject(Error('offline')),
    move: (dy, dx = 0, cancelable = true) => dispatch('touchmove', [p(1, 100 + dx, 80 + dy)], [], cancelable),
    start: () => dispatch('touchstart', [p(1, 100, 80)]),
    second: () => dispatch('touchstart', [p(1, 100, 80), p(2, 140, 81)]),
    end: () => dispatch('touchend', [], [p(1, 100, 80)]),
    cancel: () => dispatch('touchcancel', [], [p(1, 100, 80)]),
    route(value) { home = value; observer(); },
    tick(ms) {
      const end = clock + ms;
      for (;;) {
        const next = [...timers].sort((a, b) => a[1].time - b[1].time)[0];
        if (!next || next[1].time > end) break;
        clock = next[1].time;
        timers.delete(next[0]);
        next[1].fn();
      }
      clock = end;
    },
  };
}

const flush = () => new Promise(resolve => setImmediate(resolve));
const coordinates = value => value.match(/-?[0-9.]+/g).map(Number);
function assertCableAnchors(overlay) {
  const attributes = selector => overlay.querySelector(selector).attributes;
  const [controllerX, controllerY] = coordinates(attributes('.ppPullRefreshController').get('transform'));
  const plug = coordinates(attributes('.ppPullRefreshPlug').get('transform'));
  const path = coordinates(attributes('.ppPullRefreshCable').get('d'));
  assert.deepEqual(path.slice(0, 2), [controllerX, controllerY - 11]);
  assert.deepEqual(path.slice(-2), plug);
  return plug;
}

test('pulling deforms connected cable and does not submit until threshold release', async () => {
  const f = fixture();
  assert(f.overlay.hidden);
  assert.match(f.overlay.innerHTML, /playprint-symbol\.png/);
  f.start();
  assert(f.move(35, 8).defaultPrevented);
  const wire = f.overlay.querySelector('.ppPullRefreshCable');
  const connected = wire.attributes.get('d');
  assert.deepEqual(assertCableAnchors(f.overlay), [120, 51]);
  assert.equal(f.overlay.dataset.phase, 'pulling');
  f.move(homePullRefreshThreshold + 5, 18);
  assert.notEqual(wire.attributes.get('d'), connected);
  assert.notDeepEqual(assertCableAnchors(f.overlay), [120, 51]);
  assert.equal(f.overlay.dataset.phase, 'armed');
  assert.equal(f.calls(), 0);
  f.end();
  await flush();
  assert.equal(f.calls(), 1);
  assert.equal(f.overlay.dataset.phase, 'refreshing');
  assert.match(f.announce.textContent, /^Refreshing feed/);
  f.start();
  f.move(homePullRefreshThreshold + 20);
  f.end();
  await flush();
  assert.equal(f.calls(), 1);
  f.resolve(true);
  await flush();
  assert.equal(f.overlay.dataset.phase, 'success');
  assert.equal(f.announce.textContent, 'Feed refreshed');
  assert.equal(f.settled(), 0);
  f.tick(1000);
  assert.equal(f.settled(), 1);
  assert(f.overlay.hidden);
  f.cleanup();
  assert(f.overlay.removed);
});

test('non-Home, scrolled, horizontal, upward, noncancelable, reversed, and cancelled touches never refresh', async () => {
  const f = fixture();
  const over = homePullRefreshThreshold + 10;
  f.route(false);
  f.start();
  assert(!f.move(over).defaultPrevented);
  f.end();
  f.route(true);
  f.scroller.scrollTop = 30;
  f.start();
  assert(!f.move(over).defaultPrevented);
  f.end();
  f.scroller.scrollTop = 0;
  for (const [dy, dx, cancelable] of [[14, 80, true], [-55, 0, true], [over, 0, false]]) {
    f.start();
    assert(!f.move(dy, dx, cancelable).defaultPrevented);
    f.end();
  }
  f.start();
  f.move(40);
  f.end();
  f.start();
  f.move(over);
  f.move(45);
  f.end();
  f.start();
  f.move(over);
  f.second();
  f.end();
  f.start();
  f.move(over);
  f.cancel();
  f.end();
  await flush();
  assert.equal(f.calls(), 0);
  assert(f.overlay.hidden);
  f.cleanup();
});

test('failed or abandoned refresh never shows success and cannot erase or replace feed content', async () => {
  const f = fixture();
  const pull = () => { f.start(); f.move(homePullRefreshThreshold); f.end(); };
  pull();
  await flush();
  f.reject();
  await flush();
  assert.equal(f.overlay.dataset.phase, 'failure');
  assert.match(f.announce.textContent, /Couldn’t refresh/);
  f.tick(2000);
  pull();
  await flush();
  f.tick(12_000);
  assert.equal(f.overlay.dataset.phase, 'failure');
  f.tick(2000);
  pull();
  await flush();
  assert.equal(f.calls(), 2, 'a request timed out visually but is still in-flight');
  f.resolve(true);
  await flush();
  assert(f.overlay.hidden, 'late completion cannot show a false success');
  pull();
  await flush();
  f.route(false);
  f.resolve(true);
  await flush();
  assert(f.overlay.hidden, 'a different page never receives Home feedback');
  assert.equal(f.settled(), 0);
  f.cleanup();
});

test('normal motion waves only while detached, then visibly reconnects before showing success', async () => {
  const f = fixture(false);
  f.start();
  f.move(homePullRefreshThreshold);
  const consoleBody = f.overlay.querySelector('.ppPullRefreshConsole');
  const plug = f.overlay.querySelector('.ppPullRefreshPlug');
  const hand = f.overlay.querySelector('.ppPullRefreshController');
  assert.equal(consoleBody.attributes.has('transform'), false);
  assert.notEqual(plug.attributes.get('transform'), hand.attributes.get('transform'));
  f.end();
  await flush();
  const startingPlug = plug.attributes.get('transform');
  f.tick(100);
  assert.notEqual(plug.attributes.get('transform'), startingPlug);
  assert.equal(consoleBody.attributes.has('transform'), false);
  f.resolve(true);
  await flush();
  assert.equal(f.overlay.dataset.phase, 'reconnecting');
  f.tick(220);
  assert.equal(f.overlay.dataset.phase, 'success');
  assert.equal(plug.attributes.get('transform'), 'translate(120 51)');
  assert.deepEqual(assertCableAnchors(f.overlay), [120, 51]);
  almost(coordinates(hand.attributes.get('transform'))[1], 83);
  f.tick(440);
  assert.equal(f.overlay.dataset.phase, 'returning');
  assert.equal(f.settled(), 0);
  f.tick(250);
  assert.equal(f.settled(), 1);
  assert(f.overlay.hidden);
  f.cleanup();
});

test('the shared travel starts at zero, follows 1:1, then resists monotonically to a finite maximum', () => {
  assert.equal(homePullTravel(7), 0);
  assert.equal(homePullTravel(8), 1);
  let last = homePullTravel(0), previousDelta = 0;
  for (let finger = 1; finger <= 350; finger++) {
    const height = homePullTravel(finger), delta = height - last;
    assert(height <= finger && delta >= 0 && delta <= 1);
    if (finger > 72) assert(delta <= previousDelta + 1e-9);
    last = height;
    previousDelta = delta;
  }
  assert(homePullTravel(1e6) <= 99);
});

const almost = (a, b) => assert(Math.abs(a - b) < 1e-8, `${a} differs from ${b}`);
test('the after-carousel slot tracks the scaled controller from startup and holds its exact release gap', async () => {
  const f = fixture();
  const height = () => Number.parseFloat(f.overlay.style.height);
  const hand = () => .6 * coordinates(f.overlay.querySelector('.ppPullRefreshController').attributes.get('transform'))[1];
  assert.equal(f.overlay.parentElement, f.slot);
  f.start();
  f.move(8);
  assert.equal(height(), 1);
  let prior = { height: height(), hand: hand() };
  for (const finger of [28, 56, 95, 106, 140]) {
    f.move(finger);
    almost(hand() - prior.hand, height() - prior.height);
    assert(height() <= finger);
    prior = {height: height(), hand: hand()};
  }
  const atRelease = height();
  f.end();
  await flush();
  assert.equal(height(), atRelease, 'release holds the same layout displacement');
  f.resolve(true);
  await flush();
  f.tick(1200);
  assert.equal(height(), 0);
  assert(f.overlay.hidden);
  f.cleanup();
});

test('one control snap pulses the scaled controller and actual feed layout together, without exceeding pull travel', () => {
  for (const reduced of [false, true]) {
    const f = fixture(reduced);
    const measure = () => ({
      gap: Number.parseFloat(f.overlay.style.height),
      hand: .6 * coordinates(f.overlay.querySelector('.ppPullRefreshController').attributes.get('transform'))[1],
    });
    f.start();
    f.move(homePullRefreshThreshold - 1);
    const before = measure();
    f.move(homePullRefreshThreshold);
    const armed = measure();
    assert.equal(f.overlay.dataset.phase, 'armed');
    assert(armed.gap - before.gap <= 1, 'threshold never introduces a layout step');
    f.tick(96);
    const peak = measure();
    if (reduced) almost(peak.gap, armed.gap);
    else assert(peak.gap - armed.gap > 3 && peak.gap - armed.gap <= 4);
    almost(peak.hand - armed.hand, peak.gap - armed.gap);
    assert(peak.gap < homePullRefreshThreshold);
    f.tick(200);
    almost(measure().gap, armed.gap);
    f.move(homePullRefreshThreshold - 15);
    f.move(homePullRefreshThreshold + 3);
    assert.notEqual(f.overlay.dataset.phase, 'armed', 'the same reversed touch cannot disconnect twice');
    assert.deepEqual(f.haptics, reduced ? [] : [8], 'one haptic pulse per gesture');
    f.cleanup();
  }
});

test('quick pulls, a slow straight pull and minor drift do not swing the controller sideways', () => {
  for (const [dx, dy, time] of [[25, 105, 75], [7, 75, 250], [0, 98, 450], [20, 110, 145]]) {
    assert.equal(homePullSideways(dx, dy, time, false), 0);
  }
  assert.ok(homePullSideways(28, 55, 240, false) > 0);
  assert.ok(homePullSideways(-28, 55, 240, false) < 0);
  assert.equal(homePullSideways(75, 105, 240, true), 4);
  const fast = fixture(false);
  fast.start();
  fast.tick(75);
  fast.move(108, 30);
  const x = selector => coordinates(fast.overlay.querySelector(selector).attributes.get('transform'))[0];
  assert.equal(x('.ppPullRefreshController'), 120);
  assert.equal(x('.ppPullRefreshPlug'), 120);
  assert.deepEqual(fast.haptics, [8]);
  fast.cancel();
  fast.cleanup();
});

test('a deliberate slow diagonal stays controlled before and after disconnection', async () => {
  const f = fixture(false);
  f.start();
  f.tick(180);
  f.move(48, -29);
  const x = () => coordinates(f.overlay.querySelector('.ppPullRefreshController').attributes.get('transform'))[0];
  assert.ok(x() < 120 && x() >= 108);
  f.tick(150);
  f.move(104, -42);
  const armedX = x();
  assert.ok(armedX >= 116 && armedX < 120);
  f.move(165, -77);
  assert.equal(x(), armedX, 'further pull cannot swing the detached controller');
  assert.deepEqual(f.haptics, [8]);
  f.end();
  await flush();
  assert.equal(f.calls(), 1);
  assert.equal(x(), armedX);
  f.resolve(true);
  await flush();
  f.tick(260);
  assert.equal(x(), 120);
  assert.equal(f.overlay.dataset.phase, 'success');
  f.cleanup();
});

test('a supported visual pull does not depend on device vibration support', async () => {
  const f = fixture(false);
  delete f.view.navigator.vibrate;
  f.start();
  f.tick(60);
  assert.equal(f.move(homePullRefreshThreshold + 6, 20).defaultPrevented, true);
  assert.equal(f.overlay.dataset.phase, 'armed');
  f.end();
  await flush();
  assert.equal(f.calls(), 1);
  f.resolve(true);
  await flush();
  f.tick(900);
  assert.equal(f.overlay.dataset.phase, 'idle');
  assert.equal(f.settled(), 1);
  f.cleanup();
});
