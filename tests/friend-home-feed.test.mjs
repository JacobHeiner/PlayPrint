import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.document = { querySelector: () => null, createElement: () => ({ getContext: () => null }) };
globalThis.window = { history: {}, sessionStorage: {} };
globalThis.IntersectionObserver = class {};
const { ReviewPager } = await import('../app/services/review-feeds.js');
import { additionalFriendReviews, friendsOrder, newest } from '../app/domain/feed-order.js';

const shared = (author, id) => encodeURIComponent(author + ':status:shared-v1:' + id);
const post = (postId, authorId, type, time) => ({
  postId: type === 'status' && !postId.startsWith('old-') ? shared(authorId, postId) : postId,
  authorId, type, time, gameId: 'fixture-game',
});
const A = 'apps/playprint/activity';
const archive = (uid, section) => 'apps/playprint/profileSections/' + uid + '/sections/' + section + '/posts';

function fixture(collections, denied = []) {
  const reads = [];
  const fs = {
    doc: (_db, ...parts) => ({path: parts.join('/')}),
    collection: (ref, name) => ({path: ref.path + '/' + name, filters: []}),
    query: (ref, ...filters) => ({...ref, filters:[...(ref.filters || []), ...filters]}),
    where: (key, op, value) => ({key, op, value}),
    orderBy: () => ({op:'order'}),
    startAfter: (row) => ({op:'after', value:row.id}),
    limit: (value) => ({op:'limit', value}),
    getDocsFromServer: async ({path,filters}) => {
      reads.push(path);
      if (denied.includes(path)) throw Object.assign(new Error('not shared'), {code:'permission-denied'});
      let rows = [...(collections[path] || [])].sort(newest);
      for (const {key,op,value} of filters) {
        if (op === '==') rows = rows.filter(r => r[key] === value);
        if (op === 'in') rows = rows.filter(r => value.includes(r[key]));
        if (op === 'after') rows = rows.slice(rows.findIndex(r => r.postId === value) + 1);
        if (op === 'limit') rows = rows.slice(0,value);
      }
      return {size:rows.length, docs:rows.map(r=>({id:r.postId, data:()=>r}))};
    },
  };
  return {fs,activity:{path:A,filters:[],firestore:{}},reads};
}

test('Friends pages load published play updates with reviews, and exclude other authors', async () => {
  const publicStatus=post('public-status', 'lee', 'status', 10);
  const friendReview=post('public-review', 'lee', 'review', 8);
  const oneWay=post('one-way', 'mo', 'status', 9);
  const x=fixture({
    [A]:[friendReview, publicStatus, oneWay, post('old-delete','lee','status',13), post('outside','stranger','status',11), post('own','me','status',12)],
    [archive('lee','activity')]:[publicStatus, post('shared-status','lee','status',6)],
    [archive('lee','reviews')]:[post('shared-review','lee','review',5)],
    [archive('mo','activity')]:[post('not-mutual','mo','status',14)],
  });
  const pager = new ReviewPager('Friends', x.fs, x.activity, 'me', new Set(['me','lee','mo']), new Set(['lee']));
  const rows = new Map();
  assert.equal(await pager.page(rows, () => true), false);
  assert.deepEqual(new Set(rows.keys()), new Set([shared('lee','public-status'),shared('mo','one-way'),'public-review',shared('lee','shared-status'),'shared-review']));
  assert(!x.reads.includes(archive('mo','activity')));
  const {latest, older} = friendsOrder([...rows.values()]);
  assert.deepEqual(latest.map(r=>r.postId), [shared('lee','public-status'),shared('mo','one-way')]);
  assert.deepEqual(additionalFriendReviews(latest, older, 12).get('lee').map(r=>r.postId),
    ['public-review','shared-review'], 'play updates never disappear into review-only groups');
});

test('An unreadable activity archive does not hide accessible reviews or play updates', async () => {
  const x=fixture({[A]:[post('r','lee','review',4),post('s','lee','status',5)]}, [archive('lee','activity')]);
  const rows = new Map();
  await new ReviewPager('Friends', x.fs, x.activity, 'me', new Set(['lee']), new Set(['lee'])).page(rows, () => true);
  assert.deepEqual([...rows.keys()], [shared('lee','s'),'r']);
});

test('The standalone Global reviews feed stays review-only', async () => {
  const x=fixture({[A]:[post('r','lee','review',4),post('s','lee','status',5),post('own','me','review',6)]});
  const rows = new Map();
  await new ReviewPager('Global', x.fs, x.activity, 'me', new Set()).page(rows, () => true);
  assert.deepEqual([...rows.keys()], ['r']);
});

test('Playing shelf counts distinct friends and respects newer paused or completed statuses', async () => {
  const { friendsPlayingNow } = await import('../app/domain/home-playing.js');
  const playing = (id, friend, gameId, time, action) => ({
    ...post(id, friend, 'status', time), gameId, name: gameId, action,
  });
  const rows = [
    playing('1','lee','Hades',1,'Started playing'),
    playing('2','lee','Hades',2,'Paused playing'),
    playing('3','mo','Hades',3,'Started playing'),
    playing('4','mo','Hades',4,'Resumed playing'),
    playing('5','sam','Hades',5,'Started replaying'),
    playing('6','lee','Elden Ring',6,'Started playing again'),
    playing('7','lee','Zelda',7,'Started playing'),
    playing('8','lee','Zelda',8,'Completed'),
    {...playing('9','me','Tetris',9,'Started playing'), local:true},
  ];
  assert.deepEqual(friendsPlayingNow(rows), [
    { id:'Elden Ring', name:'Elden Ring', playerCount:1 },
    { id:'Hades', name:'Hades', playerCount:2 },
  ]);
});
