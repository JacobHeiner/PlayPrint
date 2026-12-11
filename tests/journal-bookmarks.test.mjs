import assert from 'node:assert/strict';
import test from 'node:test';
import { journalBookmarkId, journalBookmarks, mergeJournalBookmarks, setJournalBookmark } from '../app/domain/journal-bookmarks.js';

test('written bookmarks use stable edition and time while statuses use existing interaction identities', () => {
  const old = { gameId: 'igdb:12', time: 1100, title: 'Old title' };
  const id = journalBookmarkId(old);
  assert.equal(journalBookmarkId({ ...old, title: 'Edited', color: '#ff0000' }), id);
  assert.notEqual(journalBookmarkId({ ...old, gameId: 'igdb:123' }), id);
  assert.notEqual(journalBookmarkId({ ...old, time: 1101 }), id);
  assert.notEqual(journalBookmarkId({ ...old, status:'Playing' }, 'same-id'), id);
  assert.equal(journalBookmarkId({ ...old, status:'Completed' }, 'same-id'), 's:same-id');
});

test('unbookmark tombstones win ties and prevent stale devices from restoring entries', () => {
  const a = 'j:["igdb:1",20]', b = 's:status-2';
  const initial = setJournalBookmark({}, a, true, 100);
  const removed = setJournalBookmark(initial, a, false, 95);
  const other = setJournalBookmark(initial, b, true, 104);
  const left = JSON.stringify(removed), right = JSON.stringify(other);
  assert.equal(mergeJournalBookmarks(left,right),mergeJournalBookmarks(right,left));
  const merged = JSON.parse(mergeJournalBookmarks(left,right));
  assert.deepEqual(merged[a], { saved:false, at:101 });
  assert.deepEqual(merged[b], { saved:true, at:104 });
  assert.equal(JSON.parse(mergeJournalBookmarks(JSON.stringify(initial), JSON.stringify({[a]:{ saved:false, at:100 }})))[a].saved,false);
  assert.deepEqual(setJournalBookmark(merged, a, true, 99)[a], {saved:true, at:102});
});

test('malformed and oversized entries cannot be written to the bookmark map', () => {
  assert.deepEqual(Object.keys(journalBookmarks({ ['__proto__']:{saved:true,at:1}, 's:bad':{saved:'yes',at:0}, 's:bad-stamp':{saved:true,at:Infinity} })),[]);
  assert.equal(setJournalBookmark({}, 'j:'.padEnd(1025,'z'), true, 10),undefined);
  assert.equal(mergeJournalBookmarks('not JSON', null),'{}');
});
