import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tutorialTopics, tutorialFor } from '../app/ui/tutorial-topics.js';
import { calc, finalScore } from '../app/domain/scoring.js';

test('tutorial IDs are stable and review guide covers the existing six steps', () => {
  assert.equal(new Set(tutorialTopics.map(t=>t.id)).size,11);
  assert.equal(tutorialFor('review').steps.length,6);
  assert.equal(tutorialFor('unknown'),undefined);
  for (const t of tutorialTopics) assert.ok(t.steps.length >= 2 && t.steps.every(([title,copy])=>title.length && copy.length));
});

test('quick, weighted, excluded, and adjusted scores agree with the guide', () => {
  const draft = {deep:false,overall:4,weight:[],weights:[0,0,0],awards:{},expanded:[false,false,false],direct:[5,3,1],details:[]};
  assert.equal(calc(draft).base,80);
  assert.ok(Math.abs(calc({...draft,deep:true}).base-60)<1e-9);
  assert.equal(calc({...draft,deep:true,weights:[2,1,0],direct:[5,'NA',1]}).base,100);
  assert.equal(finalScore({...draft,personalAdjustment:-5}),75);
  assert.equal(finalScore({...draft,overall:5,ppNewFlow:true,quickBonus:2,personalAdjustment:0}),100);
});

test('Help state is independent from release popup and is not a Firebase sync preference', () => {
  const help=readFileSync(new URL('../src/ui/tutorials.ts',import.meta.url),'utf8');
  const sync=readFileSync(new URL('../src/services/account-sync.ts',import.meta.url),'utf8');
  assert.doesNotMatch(help,/lastWelcome|firebase|Firestore/);
  assert.doesNotMatch(sync,/tutorialSeen|helpTipsEnabled/);
  assert.match(help,/dialog\[open\]/);
});
