import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validPlayHours } from '../app/domain/playtime.js';
import { platformContextLabel } from '../app/domain/play-platform.js';

const generated = name => readFileSync(new URL('../app/ui/' + name + '.js', import.meta.url), 'utf8');
const functionBetween = (source, from, until) => source.slice(source.indexOf('export function ' + from) + 'export '.length, source.indexOf(until));
const esc = content => String(content).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const pp645statusCard = new Function('platformContextLabel','esc','validPlayHours','pp645id',
  'const pp64meta=()=>["#000"], pp64mark=()=>"", pp64word=x=>x.status, pp644date=()=>"Dec 8", pp644time=()=>"7:00", pp645social=()=>"", pp64svg=()=>"";'+
  functionBetween(generated('activity'), 'pp645statusCard(', 'let pp646busy')+'return pp645statusCard;')(platformContextLabel,esc,validPlayHours,entry=>String(entry.time));
const journal = entries => new Function('pp645statusCard','esc','pp645entries',
  'let pp644indices;'+functionBetween(generated('journal'), 'pp64entries(', 'export function pp64journal(')+'return pp64entries;')(pp645statusCard,esc,()=>entries);

test('status-derived Journal cards show platform by the date without adding an empty label', () => {
  const entry = { status:'Completed', time:42, gameId:'igdb:1', note:'Old note' };
  const completed = journal([{ ...entry, platform:'Nintendo 3DS' }])('igdb:1');
  assert.match(completed, /Dec 8 · 7:00 · Completed on Nintendo 3DS/);
  assert.match(completed, /Old note/);
  for (const prior of [entry, { ...entry, platform:null }]) {
    const old = journal([prior])('igdb:1');
    assert.match(old, /Dec 8 · 7:00<\/small>/);
    assert.doesNotMatch(old, /Completed on|No platform/);
  }
});
