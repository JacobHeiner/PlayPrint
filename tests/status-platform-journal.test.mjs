import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validPlayHours } from '../app/domain/playtime.js';
import { journalPlatformHeading, platformContextLabel } from '../app/domain/play-platform.js';

const generated = name => readFileSync(new URL('../app/ui/' + name + '.js', import.meta.url), 'utf8');
const functionBetween = (source, from, until) => source.slice(source.indexOf('export function ' + from) + 'export '.length, source.indexOf(until));
const esc = content => String(content).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const pp645statusCard = new Function('platformContextLabel','journalPlatformHeading','esc','validPlayHours','pp645id',
  'const pp64meta=()=>["#000"], pp64mark=()=>"", pp64word=x=>x.action||x.status, pp644date=()=>"Dec 8", pp644time=()=>"7:00", pp645social=()=>"", pp64svg=()=>"";'+
  functionBetween(generated('activity'), 'pp645statusCard(', 'let pp646busy')+'return pp645statusCard;')(platformContextLabel,journalPlatformHeading,esc,validPlayHours,entry=>String(entry.time));
const journal = entries => new Function('pp645statusCard','esc','pp645entries',
  functionBetween(generated('journal'), 'pp64entries(', 'export function pp64journal(')+'return pp64entries;')(pp645statusCard,esc,()=>entries);

test('status-derived Journal cards put the platform in the heading without repeating it', () => {
  const entry = { status:'Completed', time:42, gameId:'igdb:1', note:'Old note' };
  const completed = journal([{ ...entry, platform:'Nintendo 3DS' }])('igdb:1');
  assert.match(completed, /<strong>Completed on Nintendo 3DS<\/strong><small>Dec 8 · 7:00<\/small>/);
  assert.match(completed, /Old note/);
  assert.equal(completed.match(/Nintendo 3DS/g)?.length, 1);
  const list = journal([{ ...entry, time:45, status:'Playing', action:'Still playing', platform:'PC' }, entry])('igdb:1');
  assert.equal(list.match(/<article/g)?.length, 2);
  assert.match(list, /Still playing on PC.*Completed/);
  assert.doesNotMatch(list, /data-644step|data-book/);
  assert.match(pp645statusCard({ ...entry, platform:'PC' }), /Dec 8 · 7:00 · Completed on PC/);
  assert.equal(journalPlatformHeading('Started replaying', 'Other'), 'Started replaying on another platform');
  for (const prior of [entry, { ...entry, platform:null }]) {
    const old = journal([prior])('igdb:1');
    assert.match(old, /Dec 8 · 7:00<\/small>/);
    assert.doesNotMatch(old, /Completed on|No platform/);
  }
});
