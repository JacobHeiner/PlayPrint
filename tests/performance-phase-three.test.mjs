import test from 'node:test';
import assert from 'node:assert/strict';
import { startupFootprint, startupProblems, startupRawByteLimit } from '../scripts/check-startup-footprint.mjs';
import { summarizeJournals } from '../app/domain/journal-index.js';
import { journalIsPinned, journalPinLookup } from '../app/domain/journal-pins.js';

function previousJournalSummary(manual, events) {
  const entries = id => [
    ...manual.filter(row => row.gameId === id),
    ...events.filter(row => row.gameId === id),
  ].sort((a,b) => b.time - a.time);
  const ids = [...new Set([...manual, ...events].map(row => row.gameId))];
  return ids.sort((a,b) => entries(b)[0].time - entries(a)[0].time).map(gameId => ({
    gameId, count: entries(gameId).length, latest: entries(gameId)[0].time,
  }));
}

test('one Journal pass preserves entry counts, exact game IDs, and original order, including ties', () => {
  const manual = [{gameId:'igdb:1',time:10},{gameId:'igdb:2',time:20},{gameId:'igdb:3',time:20},
    {gameId:'rawg:2',time:3},{gameId:'igdb:1',time:5}];
  const activity = [{gameId:'igdb:1',time:40},{gameId:'igdb:2',time:20},{gameId:'igdb:3',time:9}];
  assert.deepEqual(summarizeJournals(manual,activity),previousJournalSummary(manual,activity));
  assert.deepEqual(summarizeJournals([],[]),[]);
  manual.push({gameId:'igdb:1'});
  assert.deepEqual(summarizeJournals(manual,activity),previousJournalSummary(manual,activity));
  const legacyDates = [{gameId:'a'}, {gameId:'a',time:99}, {gameId:'b',time:20}];
  assert.deepEqual(summarizeJournals(legacyDates,[]),previousJournalSummary(legacyDates,[]));
});

test('render-local journal pin resolver matches prior override, manual and active behavior', () => {
  const manual = ['manual','override-off'], auto = new Set(['currently','override-off']);
  const raw = {'override-off':{pinned:false,at:9},'override-on':{pinned:true,at:8},'bad':{pinned:false,at:-3}};
  const pinned = journalPinLookup(manual,auto,raw);
  for(const id of ['manual','currently','override-off','override-on','other','bad'])
    assert.equal(pinned(id),journalIsPinned(id,manual,auto.has(id),raw));
});

test('the built browser startup graph keeps link routing, defers QR, and fits the byte budget', () => {
  const footprint = startupFootprint();
  assert.ok(footprint.files.includes('app/domain/profile-link.js'));
  assert.deepEqual(startupProblems(footprint), []);
});

test('the startup guard rejects both eager QR loading and excess raw JavaScript', () => {
  assert.equal(startupProblems({ files: ['app/vendor/qrcode-generator.mjs'], rawBytes: 1 }).length, 1);
  assert.equal(startupProblems({ files: ['app/domain/profile-qr.js'], rawBytes: 1 }).length, 1);
  assert.equal(startupProblems({ files: [], rawBytes: startupRawByteLimit + 1 }).length, 1);
  assert.deepEqual(startupProblems({ files: [], rawBytes: startupRawByteLimit }), []);
});
