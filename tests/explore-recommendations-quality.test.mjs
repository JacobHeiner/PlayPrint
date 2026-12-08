import test from 'node:test';
import assert from 'node:assert/strict';
import { exactDiscoveryRecommendations as recommend } from '../app/domain/explore-discovery.js';
import { createRecommendationCache, recommendationSignature, recommendationTTL } from '../app/state/recommendation-cache.js';

const art = 'https://images.igdb.com/igdb/image/upload/t_cover_big/game.jpg';
const row = (id, name, genres, fields = {}) => ({
  id: 'igdb:' + id, name, cover: fields.art === false ? undefined : art,
  meta: {genres, label: 'Main Game', released: '2010', igdbRatingCount: 100, ...fields},
});
const ids = result => result.items.map(x => x.game.id);
const favorites = (...games) => new Set(games.map(x=>x.id));
const taste = (game, score) => ({id:game.id,score});
const adventure = row(10,'Zelda-like favorite',['Adventure','Puzzle','Role-playing (RPG)'],{mechanics:['dungeon exploration'],franchises:['Test series']});
const sequel = row(11,'Related classic',['Adventure','Puzzle'],{mechanics:['dungeon exploration'],franchises:['Test series'],released:'1995',igdbRatingCount:22});
const obscure = row(194671,'Short Circuit',['Adventure'],{released:'1987',igdbRatingCount:0});
const unrelated = row(12,'Popular but unrelated',['Adventure'],{igdbRatingCount:2300});
const platform = row(13,'Portal-like favorite',['Puzzle','Platform'],{summary:'A puzzle-platformer.',developers:['Valve']});
const linked = row(14,'Related physics puzzles',['Puzzle','Platform'],{similarGameIds:['igdb:13'],released:'2004'});
const another = row(15,'Adventure with dungeons',['Puzzle','Adventure'],{mechanics:['dungeon exploration']});
const shooter = row(16,'Unloved co-op shooter',['Shooter','Tactical'],{mechanics:['first-person shooting']});
const shooterPeer = row(17,'Another shooter',['Shooter','Tactical'],{mechanics:['first-person shooting'],igdbRatingCount:400});
const candidatePool = [adventure,sequel,obscure,unrelated,platform,linked,another,shooter,shooterPeer];

test('favorites-only: a well-matched older game stays; broader popular or low-evidence games do not displace it', () => {
  const result = recommend(candidatePool, favorites(adventure), [], new Set());
  assert.equal(result.personalized,true);
  assert.deepEqual(ids(result),[sequel.id,another.id]);
  assert.match(result.items[0].reason, /Same series/);
  assert(!ids(result).includes(obscure.id) && !ids(result).includes(unrelated.id));
});

test('diverse positive review history uses exact related games and penalties for disliked gameplay', () => {
  const scores = [taste(adventure,94),taste(platform,96),taste(shooter,28),taste(unrelated,82),taste(obscure,48)];
  const result = recommend(candidatePool,new Set(),scores,new Set());
  assert.equal(result.personalized,true);
  assert.deepEqual(new Set(ids(result)),new Set([sequel.id,linked.id,another.id]));
  assert.match(result.items.find(x=>x.game.id===linked.id).reason,/Similar to Portal-like favorite/);
});

test('narrow tastes and extensive backlog never recommend reviewed, completed or dropped exact IDs', () => {
  const exclusions = new Set([sequel.id, another.id, ...Array.from({length:180},(_,i)=>'igdb:'+String(1000+i))]);
  const result = recommend(candidatePool,favorites(adventure),[taste(platform,96),taste(shooter,15)],exclusions);
  assert.equal(result.personalized,true);
  assert.deepEqual(ids(result),[linked.id]);
});

test('new users get supported external picks without a personal label or unverified low-evidence candidates', () => {
  const result = recommend(candidatePool,new Set(),[],new Set());
  assert.equal(result.personalized,false);
  assert.equal(ids(result)[0],unrelated.id);
  assert(!ids(result).includes(obscure.id));
  assert(result.items.every(x=>x.reason===undefined));
});

test('a single edition shows on the shelf, but an explicitly excluded edition does not bar a distinct one', () => {
  const original = row(30,'Example',['Puzzle','Platform'],{igdbRatingCount:530});
  const remake = row(31,'Example Remake',['Puzzle','Platform'],{label:'Remake',igdbRatingCount:340});
  const pool = [original,remake];
  assert.deepEqual(ids(recommend(pool,new Set(),[],new Set())),[original.id]);
  assert.deepEqual(ids(recommend(pool,new Set(),[],new Set([original.id]))),[remake.id]);
  const noArt = row(32,'Unverified art',['Puzzle'],{art:false,igdbRatingCount:500});
  assert.deepEqual(ids(recommend([noArt],new Set(),[],new Set())),[]);
});

test('cache reuses recommendations across sessions for 72 h, reranks bounded preference changes, and isolates accounts', () => {
  const values=new Map();
  const storage=()=>({getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)});
  let now=999_000, calculations=0;
  const cache=()=>createRecommendationCache(storage,()=>now);
  const games = new Map([sequel,linked,another].map(game=>[game.id,game]));
  const resolve = id=>games.get(id);
  const load=(client,uid,signature,excluded,items)=>client.get(uid,signature,excluded,resolve,()=>{
    calculations++;return {personalized:true,items:items.map(game=>({game}))};
  });
  const first=cache(), second=cache(), none=new Set();
  assert.deepEqual(ids(load(first,'one','v1',none,[sequel,linked])),[sequel.id,linked.id]);
  assert.deepEqual(ids(load(second,'one','v1',none,[another])),[sequel.id,linked.id]);
  assert.equal(calculations,1);
  now+=500;
  assert.deepEqual(ids(load(first,'one','v2',new Set([sequel.id]),[another])),[linked.id]);
  assert.equal(calculations,1);
  now+=4100;
  assert.deepEqual(ids(load(first,'one','v2',new Set([sequel.id]),[another])),[another.id]);
  assert.deepEqual(ids(load(first,'two','v2',none,[linked])),[linked.id]);
  assert.equal(calculations,3);
  now+=recommendationTTL;
  assert.deepEqual(ids(load(cache(),'one','v2',none,[linked])),[linked.id]);
  assert.equal(calculations,4);
  load(first,null,'v2',none,[sequel]);
  assert.equal(values.size,2);
});

test('cache key changes for score, favorite and backlog changes, not array ordering', () => {
  const f=favorites(adventure), e=new Set([linked.id]);
  const rated=[taste(adventure,99),taste(platform,77)];
  const baseline=recommendationSignature(f,rated,e);
  assert.equal(baseline,recommendationSignature(f,[...rated].reverse(),e));
  assert.notEqual(baseline,recommendationSignature(f,[taste(adventure,95),taste(platform,77)],e));
  assert.notEqual(baseline,recommendationSignature(favorites(adventure,platform),rated,e));
  assert.notEqual(baseline,recommendationSignature(f,rated,new Set([linked.id,another.id])));
});
