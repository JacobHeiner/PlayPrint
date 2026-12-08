import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attachHomePullRefresh, homePullRefreshThreshold } from '../app/ui/home-pull-refresh.js';

function fixture(reduced = true) {
  const timers = new Map();
  let nextTimer = 0, clock = 0, observer;
  let home = true, calls = 0, finish, reject;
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
    Element, innerWidth: 390, matchMedia: () => ({ matches: reduced }),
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
    documentElement: new Element(), body: { append(a, b) { overlay = a; announce = b; } },
  };
  const cleanup = attachHomePullRefresh({
    root, isHome: () => home,
    refresh: () => { calls++; return new Promise((resolve, denied) => { finish = resolve; reject = denied; }); },
  });
  const p = (identifier, clientX, clientY) => ({ identifier, clientX, clientY });
  function dispatch(type, points, changed = [], cancelable = true) {
    const event = Object.assign(new Event(type, { cancelable }), { touches: points, changedTouches: changed });
    root.dispatchEvent(event);
    return event;
  }
  return {
    cleanup, overlay, announce, view, scroller, calls: () => calls, resolve: value => finish(value), reject: () => reject(Error('offline')),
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
  assert.deepEqual(path.slice(0, 2), [controllerX, controllerY - 10]);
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
  f.tick(1000);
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
  assert.equal(hand.attributes.get('transform'), 'translate(120 83)');
  f.tick(705);
  assert.equal(f.overlay.dataset.phase, 'returning');
  f.tick(230);
  assert(f.overlay.hidden);
  f.cleanup();
});
