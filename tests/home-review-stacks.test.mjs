import assert from 'node:assert/strict';
import test from 'node:test';
import { HomeReviewStacks } from '../app/domain/home-review-stacks.js';

const review = (authorId, time, local = false) =>
  ({ type:'review', authorId, time, postId:`review-${authorId}-${time}`, gameId:'g', local });
const status = (authorId, time) =>
  ({ type:'status', authorId, time, postId:encodeURIComponent(authorId + ':status:v7-delete-aware:' + time),
     gameId:'g', status:'Playing', feedShared:true });
const ids = rows => rows.map(row => row.postId);
const a = review('a', 90), a2 = review('a', 80), a3 = review('a', 10);
const b = review('b', 100), b2 = review('b', 70);
const me = review('me', 130, true), meStatus = status('me', 150);
const aStatus = status('a', 99), bStatus = status('b', 85);
const rows = [a3,a,me,a2,b2,b,aStatus,meStatus,bStatus,{...a, name:'duplicate'}];

test('newest friend reviews lead without taking statuses out of the chronological feed', () => {
  const layout = new HomeReviewStacks().layout(rows, 'me');
  assert.deepEqual(ids(layout.primary), ids([b,aStatus,a,bStatus,meStatus,me]));
  assert.deepEqual(ids(layout.stacks.get('a').available), ids([a2,a3]));
  assert.deepEqual(ids(layout.stacks.get('b').available), ids([b2]));
  assert.deepEqual(ids(layout.hidden), ids([a2,b2,a3]));
  assert.equal(layout.primary[2], a, 'render uses the original authorized review');
});

test('opening, closing and revisiting do not re-introduce explored reviews as new', () => {
  const state = new HomeReviewStacks();
  state.layout(rows, 'me');
  assert.equal(state.open('a'), true);
  assert.equal(state.open('a'), false);
  assert.deepEqual(ids(state.layout(rows,'me').stacks.get('a').expanded), ids([a2,a3]));
  assert.equal(state.close('a'), true);
  assert.equal(state.close('a'), false);
  const closed = state.layout(rows,'me');
  assert.equal(closed.stacks.has('a'), false);
  assert.deepEqual(ids(closed.hidden), ids([b2]));
  assert.equal(state.open('b'), true);
  state.collapseAll();
  assert.equal(state.layout(rows,'me').stacks.size, 0);
  assert.equal(new HomeReviewStacks().layout(rows,'me').hidden.length, 3, 'a new session can discover them');
});

test('bottom reveal appends only remaining hidden reviews in order and consumes the affordance', () => {
  const state = new HomeReviewStacks();
  state.layout(rows, 'me');
  assert.equal(state.reveal(), 3);
  assert.equal(state.reveal(), 0);
  const revealed = state.layout(rows.concat(a2), 'me');
  assert.deepEqual(ids(revealed.appended), ids([a2,b2,a3]));
  assert.deepEqual(ids(revealed.primary), ids([b,aStatus,a,bStatus,meStatus,me]));
  assert.equal(revealed.hidden.length, 0);
  assert.equal(revealed.stacks.size, 0);
  const appendedAfterLeadDeleted = state.layout(rows.filter(row => row.postId !== a.postId), 'me');
  assert.deepEqual(ids(appendedAfterLeadDeleted.appended), ids([a2,b2,a3]));
  assert.ok(!appendedAfterLeadDeleted.primary.some(row => row.postId === a2.postId));
});

test('revoking rows immediately removes open and appended records; a new leading review remains eligible', () => {
  const state = new HomeReviewStacks();
  state.layout(rows, 'me');
  state.open('b');
  state.reveal();
  const newA = review('a', 150), moreB = review('b', 60);
  const permitted = rows.filter(row => row.postId !== b2.postId && row.postId !== a2.postId).concat(newA,moreB);
  const next = state.layout(permitted,'me');
  assert.equal(next.primary[0], newA);
  assert.deepEqual(ids(next.appended), ids([a3]));
  assert.deepEqual(ids(next.hidden), ids([moreB]));
  assert.deepEqual(next.stacks.get('b').expanded, []);
  const reinstated = state.layout(rows.concat(newA,moreB),'me');
  assert.deepEqual(ids(reinstated.appended), ids([a3]));
  assert.deepEqual(ids(reinstated.hidden), ids([moreB]));
  assert.equal(state.reveal(),1);
  assert.deepEqual(ids(state.layout(rows.concat(newA,moreB),'me').appended), ids([a3,moreB]));
});

test('account switch clears grouping history so one account cannot hide another’s unseen reviews', () => {
  const state = new HomeReviewStacks();
  state.layout(rows,'me');
  state.open('a');
  state.reveal();
  const fresh = state.layout(rows, 'b');
  assert.equal(fresh.appended.length,0);
  assert.deepEqual(ids(fresh.stacks.get('a').available), ids([a2,a3]));
  assert.ok(fresh.primary.includes(b2), 'viewer’s own cards are not stacked');
});

test('shuffle always advances in cyclic order, retains the author slot, and excludes seen cards from bottom reveal', () => {
  const state = new HomeReviewStacks();
  let layout = state.layout(rows, 'me');
  assert.equal(layout.stacks.get('a').front, a);
  for (const [from, to, index] of [[a,a2,1],[a2,a3,2],[a3,a,0]]) {
    assert.equal(state.rotate('a', from.postId), true);
    assert.equal(state.rotate('a', from.postId), false, 'stale gesture cannot advance again');
    layout = state.layout(rows, 'me');
    assert.equal(layout.stacks.get('a').front, to);
    assert.equal(layout.stacks.get('a').index, index);
    assert.equal(layout.primary[2], a, 'the chronological feed slot is unchanged');
    assert.equal(layout.stacks.get('b').front, b);
  }
  assert.deepEqual(ids(layout.hidden), ids([b2]));
  assert.equal(state.reveal(), 1);
  assert.deepEqual(ids(state.layout(rows, 'me').appended), ids([b2]));
});

test('reverse returns to the previous review and wraps without duplicating or reordering other authors', () => {
  const state = new HomeReviewStacks();
  let layout = state.layout(rows, 'me');
  assert.equal(layout.stacks.get('a').previous, a3);
  for (const [from, to, step, index] of [[a,a3,-1,2],[a3,a2,-1,1],[a2,a3,1,2],[a3,a,1,0],[a,a2,1,1],[a2,a,-1,0]]) {
    assert.equal(state.rotate('a', from.postId, step), true);
    assert.equal(state.rotate('a', from.postId, step), false);
    layout = state.layout(rows, 'me');
    assert.equal(layout.stacks.get('a').front, to);
    assert.equal(layout.stacks.get('a').index, index);
    assert.equal(layout.primary[2], a);
    assert.equal(layout.stacks.get('b').front, b);
  }
  assert.deepEqual(ids(layout.hidden), ids([b2]));
});

test('expand from a swiped card without replacing the front or showing any review twice', () => {
  const state = new HomeReviewStacks();
  state.layout(rows, 'me');
  assert.ok(state.rotate('a', a.postId));
  state.layout(rows, 'me');
  assert.ok(state.open('a'));
  const expanded = state.layout(rows.concat(review('a', 2)), 'me').stacks.get('a');
  assert.equal(expanded.front, a2);
  assert.deepEqual(ids(expanded.expanded), ids([a,a3]));
  assert.equal(state.rotate('a', a2.postId), false);
  assert.ok(state.close('a'));
  const fresh = state.layout(rows.concat(review('a', 2)), 'me');
  assert.equal(fresh.stacks.get('a').front, a);
  assert.deepEqual(ids(fresh.stacks.get('a').available), ids([review('a',2)]));
});

test('deletion, new leaders, route changes and account changes cannot resurrect a shuffled card', () => {
  const state = new HomeReviewStacks();
  state.layout(rows, 'me');
  assert.ok(state.rotate('a', a.postId));
  const revoked = state.layout(rows.filter(row => row !== a2), 'me').stacks.get('a');
  assert.equal(revoked.front, a);
  assert.equal(revoked.next, a3);
  assert.equal(state.rotate('a', a2.postId), false);
  state.collapseAll();
  const newLead = review('a', 101);
  const updated = state.layout(rows.concat(newLead), 'me');
  assert.equal(updated.stacks.get('a').front, newLead);
  assert.equal(updated.hidden.includes(a2), false);
  const switched = state.layout(rows, 'someone-else');
  assert.equal(switched.stacks.get('a').front, a);
  assert.equal(switched.hidden.includes(a2), true);
});

test('windowed Home stacks every recent post by type and author; old statuses never appear', () => {
  const state = new HomeReviewStacks();
  const recentReviews = Array.from({length: 26}, (_, i) => review('friend', 100 + i));
  const recentStatuses = Array.from({length: 22}, (_, i) => status('friend', 90 + i));
  const oldReview = review('friend', 70);
  const other = review('other', 45);
  const noRecentReview = review('other', 30);
  const oldStatus = status('friend', 40);
  const posts = [...recentReviews, ...recentStatuses, oldReview, other, noRecentReview, oldStatus];
  let view = state.layout(posts, 'me', 90);
  assert.deepEqual(ids(view.primary), ids([recentReviews.at(-1), recentStatuses.at(-1), other]));
  assert.equal(view.stacks.get('friend').available.length, 25);
  assert.equal(view.stacks.get('status:friend').available.length, 21);
  assert.ok(view.hidden.every(row => row.type === 'review' && row.time >= 90));
  assert.ok(state.rotate('status:friend', recentStatuses.at(-1).postId, -1));
  view = state.layout(posts, 'me', 90);
  assert.equal(view.stacks.get('status:friend').front, recentStatuses[0]);
  assert.ok(state.rotate('status:friend', recentStatuses[0].postId, 1));
  assert.equal(state.layout(posts, 'me', 90).stacks.get('status:friend').front, recentStatuses.at(-1));
  assert.ok(state.open('friend'));
  assert.ok(state.close('friend'));
  state.collapseAll();
  view = state.layout(posts, 'me', 90);
  assert.equal(view.stacks.get('friend').available.length, 25, 'viewed reviews remain reachable by swipe');
  assert.equal(view.hidden.length, 0, 'viewed reviews are not offered again as unseen');
});

test('a longer catch-up shows more of both types without duplicating or mixing them', () => {
  const rows = [review('a', 40), review('a', 35), review('a', 15), status('a', 30), status('a', 20)];
  const state = new HomeReviewStacks();
  let view = state.layout(rows, 'me', 35);
  assert.deepEqual(view.primary.map(x => x.time), [40]);
  view = state.layout(rows, 'me', 20);
  assert.deepEqual(view.primary.map(x => x.time), [40,30]);
  assert.deepEqual(view.stacks.get('status:a').available.map(x => x.time), [20]);
  assert.deepEqual(view.stacks.get('a').available.map(x => x.time), [35]);
  assert.deepEqual(state.layout(rows.slice(0,4), 'me', 20).stacks.get('a').available.map(x => x.time), [35]);
});

test('cover flow can select a loaded card directly without marking skipped cards as seen', () => {
  const model = new HomeReviewStacks();
  const a = review('friend', 30), b = review('friend', 20), c = review('friend', 10);
  assert.equal(model.layout([a,b,c], 'viewer').stacks.get('friend').deck.length, 3);
  assert.equal(model.select('friend', a.postId, 3), false);
  assert.equal(model.select('friend', a.postId, 2), true);
  const result = model.layout([a,b,c], 'viewer');
  assert.equal(result.stacks.get('friend').front.postId, c.postId);
  assert.deepEqual(result.hidden.map(row => row.postId), [b.postId]);
});

test('rerendering Home from the current rows preserves the selected review and open deck until revoked', () => {
  const state = new HomeReviewStacks();
  state.layout(rows, 'me', 0);
  assert.ok(state.rotate('a', a.postId));
  assert.equal(state.layout(rows, 'me', 0).stacks.get('a').front, a2);
  assert.ok(state.open('a'));
  const reopened = state.layout(rows, 'me', 0).stacks.get('a');
  assert.equal(reopened.front, a2);
  assert.deepEqual(ids(reopened.expanded), ids([a,a3]));
  assert.equal(state.layout(rows.filter(row => row !== a2), 'me', 0).stacks.get('a').front, a);
});
