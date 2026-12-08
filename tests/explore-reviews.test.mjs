import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { ExplorePublicReviews } from '../app/services/explore-reviews.js';
globalThis.document ??= { querySelector: () => null, createElement: () => ({ getContext: () => null }) };
globalThis.window ??= { history: {}, location: {} };
globalThis.IntersectionObserver ??= class {};
globalThis.ResizeObserver ??= class {};
const { exploreReviewsMarkup, exploreSortChoicesMarkup, exploreSortPosition } = await import('../app/ui/explore-reviews.js');

const doc = (id, row) => ({ id, data: () => row });
const review = (id, authorId, time) => doc(id, { type: 'review', authorId, time, gameId: 'a' });
const status = (id, time) => doc(id, { type: 'status', authorId: 'public', time, feedShared: true });
const error = code => Object.assign(new Error(code), { code });

function fixture(pages, audiences = {}) {
  const reads = [];
  const publicActivity = { firestore: {}, name: 'activity' };
  const fs = {
    orderBy: (field, direction) => ({ field, direction }),
    startAfter: cursor => ({ cursor }),
    limit: count => ({ count }),
    query: (collection, ...constraints) => ({ collection, constraints }),
    doc: (_db, ...path) => path.join('/'),
    getDocFromServer: async path => {
      reads.push(path);
      const author = path.split('/')[3];
      const result = audiences[author];
      const value = typeof result === 'function' ? result() : result;
      if (value instanceof Error) throw value;
      return { data: () => value };
    },
    getDocsFromServer: async query => {
      reads.push(query);
      const cursor = query.constraints.find(rule => rule.cursor)?.cursor;
      const page = cursor ? pages.findIndex(docs => docs.at(-1) === cursor) + 1 : 0;
      const docs = pages[page] ?? [];
      return { docs, size: docs.length };
    },
  };
  return { reads, stream: new ExplorePublicReviews(fs, publicActivity) };
}

test('Explore review tabs have unique connected panels and both requested Popular sorts', () => {
  const first = exploreReviewsMarkup();
  const second = exploreReviewsMarkup();
  for (const [slug, label] of [['popular', 'Popular Reviews'], ['global', 'Global Reviews']]) {
    assert.ok(first.includes(label));
    const pane = first.match(new RegExp('id="([^"]+)" aria-labelledby="[^"]+" data-explore-reviews-pane="' + slug + '"'));
    assert.ok(pane);
    assert.match(first, new RegExp('aria-controls="' + pane[1] + '"'));
    assert.doesNotMatch(second, new RegExp('id="' + pane[1] + '"'));
  }
  assert.match(first, /<button[^>]*data-explore-reviews-sort aria-haspopup="dialog" aria-expanded="false"/);
  assert.match(first, /Most reactions/);
  assert.doesNotMatch(first, /<select|<option/);
  const initial = exploreSortChoicesMarkup('reactions');
  assert.match(initial, /data-explore-reviews-choice="reactions" aria-pressed="true">/);
  assert.match(initial, /data-explore-reviews-choice="score" aria-pressed="false">/);
  assert.match(initial, /Highest overall score/);
  const selected = exploreSortChoicesMarkup('score');
  assert.match(selected, /data-explore-reviews-choice="reactions" aria-pressed="false">/);
  assert.match(selected, /data-explore-reviews-choice="score" aria-pressed="true">/);
});

test('sort popup anchors below or flips above, keeping bounds inside mobile and zoomed viewports', () => {
  const size = { width: 200, height: 85 };
  const viewport = { left: 0, top: 0, width: 320, height: 520 };
  assert.deepEqual(exploreSortPosition({ left: 20, top: 96, bottom: 128 },viewport,size), { left: 20, top: 134 });
  assert.deepEqual(exploreSortPosition({ left: 215, top: 460, bottom: 494 },viewport,size), { left: 112, top: 369 });
  assert.deepEqual(exploreSortPosition({ left: 400, top: 180, bottom: 210 },
    { left: 42, top: 170, width: 220, height: 130 },size), { left: 54, top: 207 });
});

test('Explore only returns server-visible public reviews in chronological order; no archive queries', async () => {
  const {reads, stream} = fixture([[
    review('r5', 'public', 5), status('s4', 4), review('r3', 'hidden', 3),
    review('r2', 'moving', 2), review('r1', 'mutual', 1), review('r0', 'public', 0),
  ]], { hidden: error('permission-denied'), moving: { audience: 'public', content: { moving: true } }, mutual: { audience: 'friends' } });
  assert.deepEqual((await stream.page()).map(row => row.postId), ['r5', 'r0']);
  assert.equal(stream.more, false);
  assert.deepEqual(reads.filter(x => typeof x === 'object')[0].constraints, [{ field: 'time', direction: 'desc' }, { count: 30 }]);
  assert.equal(reads.filter(x => typeof x === 'string' && x.includes('/public/')).length, 1, 'one audience check per author per page');
  assert.ok(reads.filter(x => typeof x === 'string').every(x => x.endsWith('/sections/reviews')));
});

test('Global pagination bounds scans and continues from the last server document', async () => {
  const rows = offset => Array.from({ length: 30 }, (_, i) => status('status-' + (i + offset), 100 - i - offset));
  const first = rows(0);
  const second = rows(30);
  const {reads, stream} = fixture([first, second, [review('review', 'public', 25)]]);
  assert.deepEqual(await stream.page(), []);
  assert.equal(stream.more, true);
  assert.equal(reads.length, 2, 'one user request scans at most two windows');
  assert.deepEqual((await stream.page()).map(row => row.postId), ['review']);
  assert.equal(reads.find(x => x.constraints?.some(rule => rule.cursor === second.at(-1))).collection.name, 'activity');
  assert.equal(stream.more, false);
});

test('buffered reviews check current audience before release; transient failure never advances the cursor', async () => {
  let audience = { audience: 'public' };
  const { stream, reads } = fixture([[
    review('a', 'public', 4), review('b', 'changing', 3), review('c', 'public', 2),
  ]], { changing: () => audience });
  assert.deepEqual((await stream.page(1)).map(row => row.postId), ['a']);
  audience = error('unavailable');
  await assert.rejects(() => stream.page(1), { code: 'unavailable' });
  audience = { audience: 'private' };
  assert.deepEqual(await stream.page(1), []);
  assert.deepEqual((await stream.page(1)).map(row => row.postId), ['c']);
  assert.equal(reads.filter(row => row === 'apps/playprint/profileSections/changing/sections/reviews').length, 3);
});

test('guest access permits the read-only Explore sort controls', () => {
  const auth = readFileSync(new URL('../src/ui/auth-screen.ts', import.meta.url), 'utf8');
  assert.match(auth, /\[data-explore-reviews-sort\], \[data-explore-reviews-choice\]/);
});
