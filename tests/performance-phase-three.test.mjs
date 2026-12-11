import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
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

test('the browser startup static module graph excludes the QR encoder and keeps link routing', () => {
  const seen=new Set();
  function visit(file) {
    if(seen.has(file.href))return;
    seen.add(file.href);
    const ast=ts.createSourceFile(file.href,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
    for (const node of ast.statements) {
      if (!(ts.isImportDeclaration(node)||ts.isExportDeclaration(node)) || !node.moduleSpecifier) continue;
      const name=node.moduleSpecifier.text;
      if (name==='qrcode-generator') seen.add(name);
      if (name.startsWith('.')) visit(new URL(name,file));
    }
  }
  visit(new URL('../app/main.js',import.meta.url));
  assert.ok([...seen].some(path=>path.endsWith('/profile-link.js')));
  assert.ok(![...seen].some(path=>path.endsWith('/profile-qr.js') || path==='qrcode-generator'));
});
