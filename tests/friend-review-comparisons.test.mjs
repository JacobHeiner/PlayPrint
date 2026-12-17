import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('mutual friend comparisons do not start until Home is ready and query only public reviews', async () => {
  const api = [];
  const timers = [];
  let ready = false;
  const names = ['scope', 'window', 'document', 'navigator', 'readActivityAudience', 'readProtectedActivity',
    'fs', 'db', 'publicFeed', 'socialState', 'reviewLibrary', 'gameKey', 'gameFor', 'catalog', 'canonical',
    'score', 'activityPost', 'reviewGameIds', 'friendReviewComparisonSignal', 'recordAchievementActivity', 'errorCode'];
  const social = { following: new Set(['left','right']), followers: new Set(['left','right']) };
  const setup = ['viewer', { setTimeout: work => timers.push(work), addEventListener() {} },
    { visibilityState: 'visible', documentElement: { classList: { contains: () => ready } }, addEventListener() {} },
    { onLine: true }, async () => ({ audience: 'public', moving:false }), () => assert.fail('wrong archive'),
    { getDocsFromServer: async request => { api.push(request); return { docs: [] }; },
      query: (_, ...parts) => parts, where: (...part) => part, orderBy: (...part) => part },
    {}, {}, social, { library: [{id:'own-review',saved:1}] }, () => 'game', () => null, {}, {},
    () => 80, row => row, () => ['game'], () => null, () => assert.fail('unexpected write'), () => 'fixture'];
  const built = readFileSync(new URL('../app/services/friend-review-comparisons.js', import.meta.url), 'utf8')
    .replace(/^import .*;\r?$/gm, '').replace(/^export /gm, '');
  const queue = new Function(...names, built + ';return queueFriendReviewComparison;')(...setup);
  queue('left', true);
  queue('right', true);
  assert.equal(timers.length, 1);
  timers.shift()();
  assert.deepEqual(api, []);
  ready = true;
  timers.shift()();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(api, [[['authorId','==','left'],['type','==','review'],['time','desc']]]);
  timers.shift()();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(api.length, 2);
  assert.deepEqual(api[1][0], ['authorId','==','right']);
});
