import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameActivityPageReader, gameActivityPageSize } from '../app/services/game-activity-pages.js';

function sdkFixture() {
  const calls = [];
  let failure;
  let unblock;
  const gate = new Promise(resolve => { unblock = resolve; });
  const sdk = {
    query: (...args) => args,
    where: (...args) => args,
    orderBy: (...args) => args,
    documentId: () => 'id',
    startAfter: doc => doc,
    limit: n => n,
    getDocsFromServer(query) {
      calls.push(query);
      return gate.then(() => {
        if (failure) throw failure;
        return { docs:[],size:0 };
      });
    },
  };
  return {sdk,calls,unblock,fail:value=>{failure=value}};
}

test('only equivalent, overlapping server activity pages share a pending request', async () => {
  const read=createGameActivityPageReader(), {sdk,calls,unblock}=sdkFixture();
  const feed={}, otherFeed={}; const a='igdb:1', b='igdb:2', cursor={id:'review-099'};
  const requests = [
    read(sdk,feed,'alice',[a,b]),
    read(sdk,feed,'alice',[b,a]),
    read(sdk,feed,'bob',[a,b]),
    read(sdk,otherFeed,'alice',[a,b]),
    read(sdk,feed,'alice',[a]),
    read(sdk,feed,'alice',[a,b],cursor),
    read(sdk,feed,'alice',[b,a],{...cursor}),
  ];
  assert.strictEqual(requests[0],requests[1]);
  assert.strictEqual(requests[5],requests[6]);
  unblock();
  await Promise.all(requests);
  assert.equal(calls.length,5);
  assert.equal(calls[0].at(-1),gameActivityPageSize);
  assert.equal(calls[4][1],cursor);
  await read(sdk,feed,'alice',[a,b]);
  assert.equal(calls.length,6,'settled pages are not cached');
});

test('visibility invalidation starts a separate read; a rejected shared page is retryable', async () => {
  const old=createGameActivityPageReader(), fresh=createGameActivityPageReader(), {sdk,calls,unblock,fail}=sdkFixture();
  const feed={}, game=['igdb:3'], error=Error('connection interrupted');
  fail(error);
  const a=old(sdk,feed,null,game);
  const b=fresh(sdk,feed,null,game);
  unblock();
  assert.deepEqual((await Promise.allSettled([a,b])).map(x=>x.reason),[error,error]);
  assert.equal(calls.length,2);
  fail(undefined);
  await fresh(sdk,feed,null,game);
  assert.equal(calls.length,3);
});
