import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canAutoPageHomeFeed } from '../app/domain/home-activity.js';

const built = readFileSync(new URL('../app/services/community-feed.js', import.meta.url), 'utf8');
const implementation = built.slice(built.indexOf('function requestHomePage('), built.indexOf('let homeDemandFrame'));

test('the Home sentinel de-duplicates requests and rearms only on new user demand', () => {
  const state = { loaded: true, more: true, loading: false, error: false };
  const window = { scrollY: 0 };
  let now = 2000;
  let requests = 0;
  const request = new Function('navigation', 'document', 'pp655Tab', 'cacheFor', 'applying', 'publicFeed',
    'homePullTab', 'mixedRefresh', 'waitingForInitialFriends', 'window', 'homeAutoPageAt', 'canAutoPageHomeFeed',
    'Date', 'loadFeedPage', implementation + ';return requestHomePage;')(
    { page: 'home' }, { hidden: false }, 'Friends', () => state, new Set(), {}, undefined, undefined,
    () => false, window, new WeakMap(), canAutoPageHomeFeed, { now: () => now },
    () => { requests++; state.loading = true; },
  );
  const sentinel = { isConnected: true };
  request(sentinel);
  for (let i = 0; i < 20; i++) request(sentinel, true);
  assert.equal(requests, 1);
  state.loading = false;
  for (let i = 0; i < 20; i++) request(sentinel);
  assert.equal(requests, 1, 'a replacement sentinel cannot trigger a request storm');
  window.scrollY = 80;
  request(sentinel);
  assert.equal(requests, 2);
  state.loading = false;
  now += 120;
  request(sentinel, true);
  assert.equal(requests, 2);
  now += 800;
  request(sentinel, true);
  assert.equal(requests, 3, 'deliberate bottom-edge input can reach the next sparse page');
  state.loading = false;
  now += 800;
  state.error = true;
  request(sentinel, true);
  state.error = false;
  state.more = false;
  request(sentinel, true);
  assert.equal(requests, 3, 'persistent error and end-of-feed both suppress auto paging');
});
