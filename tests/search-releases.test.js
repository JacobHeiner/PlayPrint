import assert from 'node:assert/strict';
import {rankGames,eligibleRelease} from '../app/domain/search.js';
for(const label of ['Port','DLC Addon','Expansion','Standalone Expansion','Mod','Bundle','Fork','Update']) assert.equal(eligibleRelease(label),false,label);
for(const label of ['Main Game','Original release','Remake','Remaster','']) assert.equal(eligibleRelease(label),true,label);
const games=[{id:'game-01',name:'Ocarina of Time'},{id:'igdb:1',name:'Ocarina of Time',meta:{label:'Main Game'}},{id:'igdb:2',name:'Ocarina of Time 3D',meta:{label:'Remake'}},{id:'igdb:3',name:'Ocarina of Time',meta:{label:'Port'}}];
assert.deepEqual(rankGames(games,'Ocarina of Time').map(g=>g.id),['igdb:1','igdb:2']);
