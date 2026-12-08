import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserHistoryCoordinator } from '../app/state/browser-history.js';

function harness(initialState = null, saved = '[]') {
  const stack = [{ state: initialState, url: '/' }];
  const storage = new Map([['playprint.browserHistory.v1', saved]]);
  let index = 0, replacements = 0;
  const history = {
    get state() { return stack[index].state; },
    pushState(state, _unused, url) {
      stack.splice(index + 1);
      stack.push({ state, url });
      index++;
    },
    replaceState(state, _unused, url) { replacements++; stack[index] = { state, url }; },
    go(delta = 0) { index = Math.max(0, Math.min(stack.length - 1, index + delta)); },
  };
  const restored = [];
  const coordinator = createBrowserHistoryCoordinator({
    history,
    storage: {
      getItem(key) { return storage.get(key) ?? null; },
      setItem(key, value) { storage.set(key, value); },
    },
    onPop(entry) { restored.push(entry); },
    getScroll() { return 0; },
    getUrl() { return '/'; },
  });
  return { coordinator, history, stack, restored, get index() { return index; }, get replacements() { return replacements; } };
}

const route = (identity, data = {}, scroll = 0, overlays = []) => ({ identity, data, scroll, overlays });

test('on-screen back to a known screen reuses browser history instead of adding a duplicate', () => {
  const h = harness();
  h.coordinator.start(route('home', { page: 'home' }));
  h.coordinator.sync(route('settings', { page: 'section', section: 'Settings' }));
  assert.equal(h.stack.length, 2);
  h.coordinator.sync(route('home', { page: 'home' }));
  assert.equal(h.index, 0);
  assert.equal(h.stack.length, 2);
  h.coordinator.pop(h.history.state);
  assert.equal(h.restored.at(-1).data.page, 'home');
});

test('review history stores screen coordinates only and restores without a rating snapshot', () => {
  const h = harness();
  h.coordinator.start(route('review:overall', { page: 'review', reviewStage: 'overall' }));
  h.coordinator.sync(route('review:group:0', { page: 'review', reviewStage: 'group', reviewGroup: 0 }));
  h.coordinator.pop(h.stack[0].state);
  assert.deepEqual(h.restored[0].data, { page: 'review', reviewStage: 'overall' });
  assert.equal(Object.hasOwn(h.restored[0].data, 'ratings'), false);
});

test('dialog history is a separate entry and closing it returns to the underlying screen', () => {
  const h = harness();
  h.coordinator.start(route('profile', { page: 'profile' }));
  h.coordinator.sync(route('profile|overlay:comments', { page: 'profile' }, 0, ['comments']));
  assert.equal(h.stack.length, 2);
  h.coordinator.sync(route('profile', { page: 'profile' }));
  assert.equal(h.index, 0);
  h.coordinator.pop(h.history.state);
  assert.equal(h.restored.at(-1).overlays.length, 0);
});

test('forward navigation restores the saved route data', () => {
  const h = harness();
  h.coordinator.start(route('home', { page: 'home' }));
  h.coordinator.sync(route('explore:music', { page: 'explore', routeKey: 'explore:music' }));
  h.coordinator.pop(h.stack[0].state);
  h.coordinator.pop(h.stack[1].state);
  assert.equal(h.restored.at(-1).data.routeKey, 'explore:music');
});

test('refresh restores the active app route without replacing its history entry', () => {
  const active = { identity: 'review:adjust', data: { page: 'review', reviewStage: 'adjust' }, scroll: 14, overlays: [], id: 'current' };
  const state = { __playPrintHistory: true, entry: active };
  const h = harness(state, JSON.stringify([active]));
  h.coordinator.start(route('home', { page: 'home' }));
  assert.equal(h.restored[0].data.reviewStage, 'adjust');
  assert.equal(h.history.state.entry.id, 'current');
});

test('an overlay entry refreshes into the underlying route, and the base entry allows normal exit', () => {
  const active = { identity: 'home|overlay:menu', data: { page: 'home' }, scroll: 0, overlays: ['menu'], id: 'overlay' };
  const state = { __playPrintHistory: true, entry: active };
  const h = harness(state, JSON.stringify([active]));
  h.coordinator.start(route('home', { page: 'home' }));
  assert.deepEqual(h.history.state.entry.overlays, []);
  assert.equal(h.history.state.entry.identity, 'home');
  assert.equal(h.coordinator.back(), false);
});

test('explicitly opening a previously visited game creates a back entry for the review', () => {
  const h = harness();
  h.coordinator.start(route('game:one'));
  h.coordinator.sync(route('review:one', { selectedReview: 'one' }));
  h.coordinator.sync(route('game:one'), true);
  assert.equal(h.stack.length, 3);
  assert.equal(h.coordinator.back(), true);
  h.coordinator.pop(h.history.state);
  assert.equal(h.restored.at(-1).data.selectedReview, 'one');
});

test('committing a review type replaces the picker entry and Back restores the original route', () => {
  const h = harness();
  const saved = route('saved:review', { page: 'reviewdetail', selectedReview: 'saved-review' });
  const game = route('game:one', { page: 'gameprofile', game: { id: 'game-one' } });
  h.coordinator.start(saved);
  h.coordinator.sync(game);
  h.coordinator.sync(route('game:one|overlay:review-type', game.data, 0, ['review-type']));
  h.coordinator.replaceCurrent(route('review:overall', { page: 'review', reviewStage: 'overall' }));
  assert.equal(h.stack.length, 3);
  assert.equal(h.coordinator.back(), true);
  h.coordinator.pop(h.history.state);
  assert.deepEqual(h.restored.at(-1).data, game.data);
  assert.equal(h.coordinator.back(), true);
  h.coordinator.pop(h.history.state);
  assert.equal(h.restored.at(-1).data.selectedReview, 'saved-review');
});

test('Explore search is an in-page history entry that restores discovery scroll and stores no query', () => {
  const h = harness();
  const discovery = route('browse', { page: 'browse', exploreSearchOpen: false }, 420);
  const search = route('browse:explore-search', { page: 'browse', exploreSearchOpen: true });
  h.coordinator.start(discovery);
  h.coordinator.sync(search, true);
  assert.equal(h.stack.length, 2);
  assert.equal(h.coordinator.back(), true);
  h.coordinator.pop(h.history.state);
  assert.deepEqual(h.restored.at(-1).data, discovery.data);
  assert.equal(h.restored.at(-1).scroll, 420);
  h.coordinator.pop(h.stack[1].state);
  assert.deepEqual(h.restored.at(-1).data, { page: 'browse', exploreSearchOpen: true });
});

test('repeated cosmetic changes do not write unchanged history in WebKit', () => {
  const h = harness();
  h.coordinator.start(route('home', { page: 'home' }));
  for (let n = 0; n < 160; n++) {
    h.coordinator.sync(route('home', { page: 'home' }));
    h.coordinator.updateScroll();
  }
  assert.equal(h.replacements, 1);
  h.coordinator.sync(route('home', { page: 'home', tierKey: 'new' }));
  assert.equal(h.replacements, 2, 'genuine state changes persist');
});
