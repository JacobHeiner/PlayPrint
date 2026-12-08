import test from 'node:test';
import assert from 'node:assert/strict';
import { keepOwnerCurrentStatus, keepSharedCurrentStatus } from '../app/services/current-status-policy.js';
import { latestActivityByGame } from '../app/domain/currently-playing.js';

test('approved reset hides only legacy Playing and does not revive an older label', () => {
  const entries = [
    {gameId:'1',time:4,status:'Playing',id:'status:old'},
    {gameId:'1',time:1,status:'Completed',id:'status:oldest'},
    {gameId:'2',time:3,status:'Playing',id:'status:v7-delete-aware:live'},
    {gameId:'3',time:2,status:'Paused',id:'status:older'},
  ];
  const snapshot = JSON.stringify(entries);
  const kept = latestActivityByGame(entries).filter(row => keepOwnerCurrentStatus(row,true));
  assert.deepEqual(kept.map(row=>[row.gameId,row.status]),[['2','Playing'],['3','Paused']]);
  assert.equal(JSON.stringify(entries),snapshot);
  assert.equal(keepOwnerCurrentStatus(entries[0],false),true);
});

test('shared status proof belongs to the author and never filters out other historical status types', () => {
  const post = {type:'status',authorId:'a',status:'Playing',postId:encodeURIComponent('a:status:v7-delete-aware:z')};
  assert.equal(keepSharedCurrentStatus(post,true),true);
  assert.equal(keepSharedCurrentStatus({...post,authorId:'b'},true),false);
  assert.equal(keepSharedCurrentStatus({...post,authorId:'b',status:'Completed'},true),true);
});
