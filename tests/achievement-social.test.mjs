import test from 'node:test';
import assert from 'node:assert/strict';
import {
  communityReviewAchievementSignal,
  communityReviewStatistics,
  friendReviewComparisonSignal,
  incomingCommentSignals,
  incomingReactionSignals,
  outgoingCommentSignal,
  outgoingReactionSignal,
  followerSignal,
  friendshipSignal,
} from '../app/domain/social-achievements.js';

const post = (authorId, score, time = 1, type = 'review') => ({ authorId, score, time, type, gameId: 'g1', postId: `${authorId}:${time}` });
const unlocks = signals => signals.flatMap(signal => signal.unlock || []);
const progress = (signals, id) => signals.reduce((sum, signal) => sum + (signal.progress?.[id] || 0), 0);

test('outgoing reactions count a post once and exclude self reactions', () => {
  const first = outgoingReactionSignal('me', 'p1', 'other', 10);
  const repeated = outgoingReactionSignal('me', 'p1', 'other', 20);
  assert.equal(first.id, repeated.id);
  assert.equal(progress([first], 'achievement-3'), 1);
  assert.notEqual(first.id, outgoingReactionSignal('me', 'p2', 'other', 10).id);
  assert.equal(outgoingReactionSignal('me', 'p1', 'me', 10), null);
});

test('incoming reaction progress is unique by actor and post and thresholds use actual types', () => {
  const rows = [
    ...Array.from({ length: 25 }, (_, i) => ({ actorId: `u${i}`, reaction: i < 10 ? 'funny' : i < 20 ? 'love' : 'like' })),
    { actorId: 'owner', reaction: 'funny' },
    { actorId: 'invalid', reaction: 'laugh' },
  ];
  const signals = incomingReactionSignals('owner', 'post', 'review', rows, 100);
  assert.equal(progress(signals, 'achievement-4'), 25);
  assert.deepEqual(new Set(unlocks(signals)), new Set(['achievement-32', 'achievement-34', 'achievement-35']));
  assert.equal(unlocks(incomingReactionSignals('owner', 'post2', 'review', rows.slice(0, 24), 100)).includes('achievement-32'), false);
  const same = incomingReactionSignals('owner', 'post', 'review', rows, 200);
  assert.deepEqual(signals.map(signal => signal.id), same.map(signal => signal.id));
  const changed = incomingReactionSignals('owner', 'post', 'review', [...rows, { actorId: 'u0', reaction: 'love' }], 300);
  assert.equal(progress(changed, 'achievement-4'), 25);
  assert.equal(unlocks(changed).includes('achievement-34'), false);
  assert.ok(unlocks(changed).includes('achievement-35'));
  assert.equal(unlocks(incomingReactionSignals('owner', 'post', 'status', rows, 100)).includes('achievement-32'), false);
});

test('a single retained offline reaction or comment never fabricates a simultaneous per-post threshold', () => {
  const reaction = incomingReactionSignals('owner', 'post', 'review', [
    { actorId: 'friend', reaction: 'funny' },
  ], 100);
  assert.equal(progress(reaction, 'achievement-4'), 1);
  assert.equal(unlocks(reaction).some(id => ['achievement-32', 'achievement-34', 'achievement-35'].includes(id)), false);

  const comment = incomingCommentSignals('owner', 'post', [
    { id: 'comments:c1', authorId: 'friend', text: 'Hello' },
  ], 100);
  assert.equal(progress(comment, 'achievement-6'), 1);
  assert.equal(unlocks(comment).includes('achievement-36'), false);
});

test('outgoing comments qualify once only when published on another player content', () => {
  const comment = { id: 'c1', authorId: 'me', text: 'A comment' };
  const signal = outgoingCommentSignal('me', 'p1', 'other', comment, 100);
  assert.equal(signal.progress['achievement-5'], 1);
  assert.equal(signal.id, outgoingCommentSignal('me', 'p1', 'other', comment, 200).id);
  assert.equal(outgoingCommentSignal('me', 'p1', 'me', comment, 100), null);
  assert.equal(outgoingCommentSignal('me', 'p1', 'other', { ...comment, text: '  ' }, 100), null);
  assert.equal(outgoingCommentSignal('me', 'p1', 'other', { ...comment, deleted: true }, 100), null);
});

test('incoming comments count unique published comments and unique commenters per post', () => {
  const comments = Array.from({ length: 10 }, (_, i) => ({ id: `c${i}`, authorId: `u${i}`, text: 'hello' }));
  comments.push(
    { id: 'self', authorId: 'owner', text: 'hello' },
    { id: 'empty', authorId: 'u11', text: '  ' },
    { id: 'deleted', authorId: 'u12', text: 'hello', deleted: true },
    { id: 'repeat', authorId: 'u0', text: 'another valid comment' },
  );
  const signals = incomingCommentSignals('owner', 'p1', comments, 100);
  assert.equal(progress(signals, 'achievement-6'), 11);
  assert.ok(unlocks(signals).includes('achievement-36'));
  assert.equal(new Set(signals.filter(signal => signal.progress).map(signal => signal.id)).size, 11);
});

test('friendship and follower evidence uses account IDs as permanent deduplication keys', () => {
  assert.equal(friendshipSignal('me', 'friend', 10).id, friendshipSignal('me', 'friend', 20).id);
  assert.equal(followerSignal('me', 'follower', 10).id, followerSignal('me', 'follower', 20).id);
  assert.equal(friendshipSignal('me', 'me', 10), null);
  assert.equal(followerSignal('me', 'me', 10), null);
});

test('friend review comparisons require mutual friendship and use exact saved score differences', () => {
  const evaluate = (score, mutual = true) => friendReviewComparisonSignal('me', 'friend', 'g1', 'r1', 70, score, mutual, 10);
  assert.deepEqual(unlocks([evaluate(70)]), ['achievement-30']);
  assert.equal(evaluate(41), null);
  assert.deepEqual(unlocks([evaluate(40)]), ['achievement-31']);
  assert.deepEqual(unlocks([evaluate(39)]), ['achievement-31']);
  assert.equal(evaluate(40, false), null);
});

test('community average matches the Game Page while review counts count unique players', () => {
  const stats = communityReviewStatistics([
    post('me', 90, 1), post('friend', 50, 1), post('friend', 40, 2),
    { ...post('hidden', 0, 3, 'status') }, { ...post('', 20, 4) }, post('other', 70, 5),
  ], 'me');
  assert.equal(stats.count, 3);
  assert.equal(stats.otherCount, 2);
  assert.equal(stats.average, (90 + 50 + 40 + 70) / 4);
});

test('community achievement thresholds handle exact boundaries and unavailable statistics', () => {
  const ten = Array.from({ length: 10 }, (_, i) => post(`u${i}`, 50, i + 1));
  assert.equal(communityReviewAchievementSignal('me', 'r', 'g', 90, ten, 10)?.unlock.includes('achievement-24'), false);
  const nine = ten.slice(0, 9);
  assert.ok(communityReviewAchievementSignal('me', 'r', 'g', 90, nine, 10)?.unlock.includes('achievement-24'));
  assert.ok(communityReviewAchievementSignal('me', 'r', 'g', 80, nine, 10)?.unlock.includes('achievement-44'));
  assert.ok(communityReviewAchievementSignal('me', 'r', 'g', 80, [post('u1', 50), post('u2', 50), post('u3', 50), post('u4', 50)], 10)?.unlock.includes('achievement-45'));
  assert.equal(communityReviewAchievementSignal('me', 'r', 'g', 80, [post('me', 80), post('u1', 50), post('u2', 50), post('u3', 50), post('u4', 50), post('u5', 50)], 10)?.unlock.includes('achievement-45'), false);
  assert.equal(communityReviewAchievementSignal('me', 'r', 'g', 80, null, 10), null);
  const average70 = [post('u1', 70), post('u2', 70)];
  assert.equal(communityReviewAchievementSignal('me', 'r', 'g', 99, average70, 10)?.unlock.includes('achievement-23'), false);
  const average69 = [post('u1', 69), post('u2', 69)];
  assert.ok(communityReviewAchievementSignal('me', 'r', 'g', 99, average69, 10)?.unlock.includes('achievement-23'));
  const average68 = [post('u1', 68), post('u2', 68)];
  assert.ok(communityReviewAchievementSignal('me', 'r', 'g', 99, average68, 10)?.unlock.includes('achievement-23'));
  assert.equal(communityReviewAchievementSignal('me', 'r', 'g', 79, average69, 10)?.unlock.includes('achievement-44'), false);
  assert.equal(communityReviewAchievementSignal('me', 'r', 'g', 80, [post('u1', 60), post('u2', 60)], 10)?.unlock.includes('achievement-44'), false);
});

test('community review thresholds count one player once even when the average includes every review', () => {
  const reviews = [...Array.from({ length: 9 }, (_, i) => post(`u${i}`, 90, i + 1)), post('u0', 90, 20)];
  const stats = communityReviewStatistics(reviews, 'me');
  assert.equal(stats.count, 9);
  assert.equal(stats.average, 90);
  assert.ok(communityReviewAchievementSignal('me', 'own', 'g1', 90, reviews, 30)?.unlock.includes('achievement-24'));
});
