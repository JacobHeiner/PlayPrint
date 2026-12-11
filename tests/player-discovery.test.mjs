import test from 'node:test';
import assert from 'node:assert/strict';
import { discoveryDisplayLimit, discoveryPivot, eligibleDiscoveryPlayers, publicDiscoveryPlayer } from '../app/domain/player-discovery.js';

test('cached discovery rechecks account, current following, and exclusions at render time', () => {
  const ids = ['person_A','person_B','person_C','person_C','person_D','person_E','person_F','person_G','person_H','person_I'];
  const rows = ids.map(id => publicDiscoveryPlayer(id,{displayName:id}));
  const shown = eligibleDiscoveryPlayers(rows,'person_A',new Set(['person_B']),new Set(['person_D']));
  assert.equal(shown.length,discoveryDisplayLimit);
  assert.deepEqual(shown.map(row=>row.id), ['person_C','person_E','person_F','person_G','person_H']);
  assert.equal(eligibleDiscoveryPlayers(rows,'person_C',new Set()).some(row=>row.id==='person_C'),false);
});

test('only public review counts and profile display fields are retained', () => {
  const p = {displayName:'Player',bio:'Plays strategy',reviewCount:4,reviewSummary:[{}],artwork:'unused'};
  assert.equal(publicDiscoveryPlayer('uid',{...p,visibility:{reviews:'public',statistics:'private'}}).reviews,undefined);
  assert.equal(publicDiscoveryPlayer('uid',{...p,visibility:{reviews:'friends',statistics:'public'}}).reviews,undefined);
  assert.equal(publicDiscoveryPlayer('uid',p).reviews,undefined);
  const row=publicDiscoveryPlayer('uid',{...p,visibility:{reviews:'public',statistics:'public'}});
  assert.equal(row.reviews,4);
  assert.equal(row.profile.artwork,undefined);
  assert.equal(row.profile.reviewSummary,undefined);
  assert.equal(publicDiscoveryPlayer('bad/id',p),null);
});

test('daily directory pivots are safe and repeatable', () => {
  const now=Date.UTC(2026,11,11);
  assert.match(discoveryPivot('owner',now),/^[a-z]$/);
  assert.equal(discoveryPivot('owner',now+1000),discoveryPivot('owner',now));
  assert.ok(new Set(Array.from({length:14},(_,i)=>discoveryPivot('owner',now+i*86400000))).size>1);
});
