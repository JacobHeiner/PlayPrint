import test from 'node:test';
import assert from 'node:assert/strict';
import { activityStatusWording, intentionalStatusUpdate } from '../app/domain/status-update.js';
import { isPlayingStatus } from '../app/domain/currently-playing.js';
import { continuingPrimaryGame } from '../app/domain/primary-game.js';
import { friendGameStatus } from '../app/domain/friend-game-activity.js';
import { enteredPlayHours, newestPlayHours } from '../app/domain/playtime.js';
import { changeJournalPin, journalIsPinned, mergeJournalPinOverrides } from '../app/domain/journal-pins.js';
import { mergeActivityHistory } from '../app/domain/status-history.js';
import { averageReportedPlaytime, publicPlaytimeReports } from '../app/domain/reported-playtime.js';

test('intentional repeated statuses get a historical entry but are not new transitions', () => {
  assert.equal(intentionalStatusUpdate('Playing',{status:'Playing'},false,true).save,true);
  assert.equal(intentionalStatusUpdate('Playing',{status:'Playing'},false,true).achievementTransition,false);
  assert.equal(intentionalStatusUpdate('Completed',{status:'Completed'}).achievementTransition,false);
  assert.equal(activityStatusWording('Playing',{status:'Playing'}),'Still playing');
  assert.equal(activityStatusWording('Playing',{status:'Completed'}),'Started replaying');
  assert.equal(activityStatusWording('Playing Regularly'),'Playing regularly');
  assert.equal(isPlayingStatus({action:'Still playing'}),true);
  assert.equal(isPlayingStatus({action:'Playing regularly'}),false);
  assert.equal(friendGameStatus({action:'Playing regularly'}),'Playing Regularly');
});

test('an uninterrupted Still playing update can keep the existing Primary Game', () => {
  const g=(id,time,status,action)=>({id,time,status,action,gameId:'a'});
  const a=g('a',1,'Playing','Started playing'), b=g('b',2,'Playing','Still playing');
  assert.equal(continuingPrimaryGame([a,b],{gameId:'a',eventId:'a'},x=>x.id),b);
  const paused=g('break',3,'Paused','Paused playing');
  const resumed=g('resume',4,'Playing','Resumed playing');
  assert.equal(continuingPrimaryGame([a,b,paused,resumed],{gameId:'a',eventId:'a'},x=>x.id),undefined);
});

test('playtime is optional, validated, and selected as a total rather than a sum', () => {
  assert.deepEqual(enteredPlayHours(''),{valid:true});
  assert.deepEqual(enteredPlayHours('45.5'),{valid:true,hours:45.5});
  for (const raw of ['NaN','Infinity','0','-1','0.01','90000','1e2']) assert.equal(enteredPlayHours(raw).valid,false);
  assert.equal(newestPlayHours([{time:1,hours:25},{time:2,hours:40},{time:3,hours:45},{time:4,hours:undefined}]),45);
});

test('explicitly unpinning an active game survives sync and can be restored', () => {
  const local=changeJournalPin({},'game',false,1), remote=changeJournalPin({},'another',true,2);
  const merged=JSON.parse(mergeJournalPinOverrides(JSON.stringify(remote),JSON.stringify(local)));
  assert.equal(journalIsPinned('game',[],true,merged),false);
  assert.equal(journalIsPinned('another',[],false,merged),true);
  assert.equal(journalIsPinned('game',[],true,changeJournalPin(merged,'game',true,3)),true);
});

test('concurrent intentional events keep both IDs, while edit retries do not add a second event', () => {
  const row=(id,time,note,editedAt)=>({id,time,note,editedAt,gameId:'g',name:'Game',status:'Playing'});
  const prior=row('a',1,'initial',1), edit=row('a',1,'revised',4);
  const left=row('b',2,'left',2), right=row('c',3,'right',3);
  const actual=JSON.parse(mergeActivityHistory(JSON.stringify([prior]),JSON.stringify([prior,left]),JSON.stringify([edit,right]),x=>x.id));
  assert.deepEqual(actual.map(x=>[x.id,x.note]),[['c','right'],['b','left'],['a','revised']]);
  assert.equal(JSON.parse(mergeActivityHistory(JSON.stringify(actual),JSON.stringify(actual),JSON.stringify(actual),x=>x.id)).length,3);
});

test('averages each player’s newest public reported total once, regardless of completion', () => {
  const edition='igdb:321';
  const read=(id,uid,time,hours,kind='review',gameId=edition)=> ({
    postId:id, authorId:uid, gameId, time, type:kind,
    ...(kind === 'review' ? { reviewHoursTenths:hours, reviewHoursUpdatedAt:time } :
      { action:'Dropped',statusHoursTenths:hours,statusHoursUpdatedAt:time }),
  });
  const rows=[
    read('a0','a',1,50), read('a1','a',2,120,'status'),
    read('b0','b',1,80), read('b1','b',2,null),
    read('c','c',1,200), read('d','d',1,90), read('e','e',1,60), read('f','f',1,30),
    read('other-edition','a',9,999,'review','igdb:322'),
    { ...read('playing-only','a',8,999,'status'), action:'Started playing' },
  ];
  const reports=publicPlaytimeReports(rows,edition,id=>id,10);
  assert.deepEqual(averageReportedPlaytime(reports),{hours:10,count:5});
  // An unseen/denied activity audience cannot contribute. An older public review from that player can.
  assert.deepEqual(averageReportedPlaytime(reports.filter(r=>r.id!=='a1')),{hours:8.6,count:5});
  assert.equal(averageReportedPlaytime(reports.filter(r=>r.authorId!=='f')),undefined);
  assert.ok(!reports.some(r=>r.id==='other-edition'||r.id==='playing-only'));
});
