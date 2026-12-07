import assert from 'node:assert/strict';
import test from 'node:test';
import { friendGameActivityEvidence, friendGameRequestBatch } from '../app/services/friend-game-activity-loader.js';

const game = 'igdb:42';
const status = (authorId, gameId = game, action = 'Started playing') =>
  ({ authorId, gameId, type: 'status', action, time: Date.now(), postId: authorId + ':' + gameId });
const deferred = () => {
  let resolve;
  const promise = new Promise(fin => { resolve = fin; });
  return { promise, resolve };
};
const flush = () => new Promise(resolve => setImmediate(resolve));

test('known public audience and unrelated protected reads start while a slow profile is pending', async () => {
  const delayedAvatar = deferred();
  const delayedPublicAudience = deferred();
  const calls = [];
  const load = friendGameActivityEvidence(['slow-public','protected','unrelated'], [game], [status('slow-public')], {
    readProfile: async id => {
      calls.push('profile:' + id);
      if (id === 'slow-public') return delayedAvatar.promise;
      return id === 'protected' ? { visibility: { activity: 'friends' }} : null;
    },
    readAudience: async id => {
      calls.push('audience:' + id);
      if (id === 'slow-public') return delayedPublicAudience.promise;
      return 'friends';
    },
    readArchive: async (id, ids) => {
      calls.push('archive:' + id);
      assert.deepEqual(ids, [game]);
      return [status(id)];
    },
    isCurrentFriend: () => true,
  });
  await flush();
  assert.ok(calls.includes('audience:slow-public'), 'public audience request does not wait on avatar');
  assert.ok(calls.includes('archive:protected'), 'protected data is not blocked on an unrelated slow profile');
  assert.ok(!calls.includes('audience:unrelated'), 'no audience request for a friend without a candidate');
  delayedAvatar.resolve({ displayName: 'Public' });
  delayedPublicAudience.resolve('public');
  const result = await load;
  assert.deepEqual(result.posts.map(post => post.authorId).sort(), ['protected','slow-public']);
  assert.equal(result.profiles.get('slow-public').displayName, 'Public');
});

test('fresh audience prevents stale public copies from showing after activity becomes friends-only or private', async () => {
  const { posts } = await friendGameActivityEvidence(['restricted','changed','public'], [game],
    [status('restricted'), status('changed'), status('public'), status('outsider')], {
      readProfile: async () => ({ visibility: { activity: 'public' }}),
      readAudience: async id => id === 'restricted' ? null : id === 'changed' ? 'friends' : 'public',
      readArchive: async id => {
        assert.equal(id, 'changed');
        return [status(id, game, 'Paused playing'), status('outsider'), status(id, 'igdb:43')];
      },
      isCurrentFriend: () => true,
    });
  assert.deepEqual(posts.map(({authorId,status}) => [authorId,status]), [['public','Playing'],['changed','Paused']]);
});

test('permission and network errors or a no-longer-mutual friend fail closed', async () => {
  const archive = deferred();
  const current = new Set(['mutual','revoked','denied','offline']);
  const load = friendGameActivityEvidence([...current], [game], [status('mutual'), status('denied'), status('offline')], {
    readProfile: async id => id === 'revoked' ? { visibility: { activity: 'friends' }} : null,
    readAudience: async id => {
      if (id === 'offline' || id === 'denied') throw Error('not accessible');
      return id === 'revoked' ? 'friends' : 'public';
    },
    readArchive: async () => archive.promise,
    isCurrentFriend: id => current.has(id),
  });
  await flush();
  current.delete('revoked');
  archive.resolve([status('revoked')]);
  assert.deepEqual((await load).posts.map(post => post.authorId), ['mutual']);
});

test('friend source work is bounded without truncating the friend list', async () => {
  const friends = Array.from({length: friendGameRequestBatch + 3}, (_, i) => 'friend-' + i);
  const first = deferred();
  const started = [];
  const load = friendGameActivityEvidence(friends, [game], [], {
    readProfile: async id => { started.push(id); await first.promise; return null; },
    readAudience: async () => { throw Error('unused'); },
    readArchive: async () => { throw Error('unused'); },
    isCurrentFriend: () => true,
  });
  await flush();
  assert.equal(started.length, friendGameRequestBatch);
  first.resolve();
  await load;
  assert.equal(started.length, friends.length);
});
