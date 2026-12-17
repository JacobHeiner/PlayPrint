import test from 'node:test';
import assert from 'node:assert/strict';
import { ReviewPager } from '../app/services/review-feeds.js';

function setup(bulk = false) {
  const root = 'apps/playprint/activity', firestore = {};
  const rows = new Map();
  const audience = new Map([['public', 'public'], ['mutual', 'friends'], ['one-way', 'friends'], ['hidden', 'private']]);
  const fetched = [];
  const section = (author, name) => ['apps', 'playprint', 'profileSections', author, 'sections', name].join('/');
  const doc = (id, values) => ({ id, data: () => values });
  const list = (path, ...posts) => rows.set(path, posts);
  const review = (authorId, time, id = String(time)) => doc(id, { authorId, time, type: 'review' });
  const status = (authorId, time, feedShared, id = String(time)) => doc(
    encodeURIComponent(authorId + ':status:v7-delete-aware:' + id),
    { authorId, time, type: 'status', feedShared, gameId: 'edition', action: 'Paused playing' });
  list(root, review('public', 100), review('public', 400), status('public', 200, true),
    status('public', 500, false), status('public', 600, undefined),
    status('mutual', 700, true), status('one-way', 800, true), status('hidden', 900, true));
  list(section('mutual', 'activity') + '/posts', status('mutual', 350, true));
  list(section('mutual', 'reviews') + '/posts', review('mutual', 250));
  list(section('one-way', 'activity') + '/posts', status('one-way', 801, true));
  if (bulk) {
    list(root, ...Array.from({ length: 14 }, (_, i) => review('public', 1000 - i)),
      ...Array.from({ length: 14 }, (_, i) => status('public', 900 - i, true)),
      review('one-way', 600), review('mutual', 500), review('hidden', 400));
  }
  const fs = {
    doc: (_, ...parts) => ({ path: parts.join('/') }),
    collection: (base, leaf) => ({ path: base.path + '/' + leaf }),
    where: (key, op, value) => ({ key, op, value }),
    orderBy: () => ({}),
    startAfter: row => ({ after: row.id }),
    limit: n => ({ limit: n }),
    query: (base, ...filters) => ({ path: base.path, constraints: [...(base.constraints || []), ...filters] }),
    getDocFromServer: async ref => ({ data: () => ({ audience: audience.get(ref.path.split('/')[3]), content: {} }) }),
    getDocsFromServer: async request => {
      fetched.push(request);
      let docs = (rows.get(request.path) || []).slice().sort((a, b) => b.data().time - a.data().time);
      for (const filter of request.constraints) {
        if (filter.key) docs = docs.filter(row => filter.op === 'in'
          ? filter.value.includes(row.data()[filter.key]) : row.data()[filter.key] === filter.value);
        if (filter.after) docs = docs.slice(docs.findIndex(row => row.id === filter.after) + 1);
        if (filter.limit) docs = docs.slice(0, filter.limit);
      }
      return { docs, size: docs.length };
    },
  };
  const make = enabled => new ReviewPager('Friends', fs, { path: root, firestore }, 'viewer',
    new Set(['public', 'mutual', 'one-way', 'hidden']), new Set(['mutual']), enabled);
  return { make, fs, audience, fetched, section };
}

test('mixed Friends pager reads only the allowed status source, in strict chronology', async () => {
  const { make, fetched, section } = setup();
  const results = new Map();
  assert.equal(await make(true).page(results, () => true), false);
  assert.deepEqual([...results.values()].map(({ time, type }) => [time, type]),
    [[400, 'review'], [350, 'status'], [250, 'review'], [200, 'status'], [100, 'review']]);
  assert.equal(fetched.some(query => query.path === section('one-way', 'activity') + '/posts'), false);
});

test('mixed pager removes an entire public status page if audience changes during the read', async () => {
  const { make, fs, audience } = setup();
  const old = fs.getDocsFromServer;
  fs.getDocsFromServer = async request => {
    const page = await old(request);
    if (request.constraints.some(item => item.key === 'type' && item.value === 'status')) audience.set('public', 'private');
    return page;
  };
  const results = new Map();
  await make(true).page(results, () => true);
  assert.equal([...results.values()].some(post => post.type === 'status' && post.authorId === 'public'), false);
  assert.equal([...results.values()].some(post => post.type === 'review' && post.authorId === 'public'), true);
});

test('default Friends pager remains review-only and does not touch activity archives', async () => {
  const { make, fetched } = setup();
  const results = new Map();
  await make(false).page(results, () => true);
  assert.equal([...results.values()].some(post => post.type === 'status'), false);
  assert.equal(fetched.some(query => query.path.endsWith('/activity/posts')), false);
});

test('cutoff stops old status streams and never pages through old review history for a fallback', async () => {
  const {fs, fetched, section} = setup();
  const root = 'apps/playprint/activity';
  const pager = new ReviewPager('Friends', fs, { path:root, firestore:{} }, 'viewer',
    new Set(['public', 'mutual']), new Set(['mutual']), true, 300);
  const data = new Map();
  assert.equal(await pager.page(data, () => true), false);
  assert.deepEqual([...data.values()].map(({time,type})=>[time,type]), [[400,'review'],[350,'status'],[250,'review']]);
  assert.equal(fetched.filter(x=>x.path===section('mutual','reviews')+'/posts').length, 2);
  assert.ok(fetched.every(q=>!q.constraints.some(item=>item.after==='100')));
});


test('Friends Home spreads authors before repeat cards and stops each busy stream at five', async () => {
  const {fs, fetched} = setup(true);
  const pager = new ReviewPager('Friends', fs, {path:'apps/playprint/activity', firestore:{}}, 'viewer',
    new Set(['public', 'one-way', 'hidden']), new Set(), true, 0, true);
  const rows = new Map();
  assert.equal(await pager.page(rows, () => true), true);
  assert.deepEqual([...rows.values()].slice(0, 3).map(post => post.authorId), ['public', 'one-way', 'hidden']);
  while (await pager.page(rows, () => true)) {}
  const busyRows = [...rows.values()].filter(post => post.authorId === 'public');
  assert.equal(busyRows.filter(post => post.type === 'review').length, 5);
  assert.equal(busyRows.filter(post => post.type === 'status').length, 5);
  const busy = fetched.filter(query => query.constraints.some(item => item.key === 'authorId' && item.value === 'public'));
  assert.equal(busy.length, 10);
  assert.ok(busy.every(query => query.constraints.some(item => item.limit === 1)));
});

test('first admitted review stack is complete when the first page resolves and stops at the cutoff', async () => {
  const {fs} = setup(true);
  const pager = new ReviewPager('Friends', fs, {path:'apps/playprint/activity', firestore:{}}, 'viewer',
    new Set(['public', 'one-way', 'hidden']), new Set(), true, 0, true, 998);
  const rows = new Map();
  await pager.page(rows, () => true, 1);
  assert.deepEqual([...rows.values()].map(post => post.time), [1000,999,998]);
});

test('Home reuses the authorized historical head instead of querying the same post twice', async () => {
  const {fs, fetched, section} = setup();
  const pager = new ReviewPager('Friends', fs, {path:'apps/playprint/activity', firestore:{}}, 'viewer',
    new Set(['public','mutual']), new Set(['mutual']), false, 800, true, 800);
  const rows = new Map();
  assert.equal(await pager.page(rows, () => true), false);
  assert.deepEqual([...rows.values()].map(row => row.time), [400,250]);
  assert.equal(fetched.length, 3);
  assert.equal(fetched.filter(query => query.path === section('mutual','reviews') + '/posts').length, 1);
});

test('Home retry does not repeat an already successful review head query', async () => {
  const {fs, fetched} = setup();
  const original = fs.getDocsFromServer;
  let fail = true;
  fs.getDocsFromServer = query => {
    if (fail && query.constraints.some(c => c.key === 'authorId' && c.value === 'one-way')) {
      fail = false;
      throw Error('temporary test failure');
    }
    return original(query);
  };
  const pager = new ReviewPager('Friends', fs, {path:'apps/playprint/activity', firestore:{}}, 'viewer',
    new Set(['public','one-way']), new Set(), false, 1000, true);
  const rows = new Map();
  await assert.rejects(pager.page(rows, () => true), /temporary test failure/);
  await pager.page(rows, () => true);
  assert.equal(fetched.filter(query => query.constraints.some(c => c.key === 'authorId' && c.value === 'public')).length, 1);
  assert.equal(rows.get('400')?.authorId, 'public');
});
