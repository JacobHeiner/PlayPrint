import assert from 'node:assert/strict';
import { rankGames, searchQueries } from '../app/domain/search.js';

const editions = [
  { id: 'igdb:oot-original', name: 'The Legend of Zelda: Ocarina of Time', meta: {
    label: 'Main Game', released: '1998-11-21', platforms: ['Nintendo 64'],
  } },
  { id: 'igdb:oot-3ds', name: 'The Legend of Zelda: Ocarina of Time 3D', meta: {
    label: 'Remake', released: '2011-06-16', platforms: ['Nintendo 3DS'],
  } },
  { id: 'igdb:re4-original', name: 'Resident Evil 4', meta: {
    label: 'Main Game', released: '2005-01-11', platforms: ['Nintendo GameCube'],
  } },
  { id: 'igdb:re4-remake', name: 'Resident Evil 4', meta: {
    label: 'Remake', released: '2023-03-24', platforms: ['PlayStation 5', 'Windows'],
  } },
  { id: 'igdb:dead-space-original', name: 'Dead Space', meta: {
    label: 'Main Game', released: '2008-10-14', platforms: ['Xbox 360'],
  } },
  { id: 'igdb:dead-space-remake', name: 'Dead Space', meta: {
    label: 'Remake', released: '2023-01-27', platforms: ['Xbox Series X'],
  } },
  { id: 'igdb:sh2-original', name: 'Silent Hill 2', meta: {
    label: 'Main Game', released: '2001-09-24', platforms: ['PlayStation 2'],
  } },
  { id: 'igdb:sh2-remake', name: 'Silent Hill 2', meta: {
    label: 'Remake', released: '2024-10-08', platforms: ['PlayStation 5', 'Windows'],
  } },
  { id: 'igdb:demons-original', name: "Demon's Souls", meta: {
    label: 'Main Game', released: '2009-02-05', platforms: ['PlayStation 3'],
  } },
  { id: 'igdb:demons-remake', name: "Demon's Souls", meta: {
    label: 'Remake', released: '2020-11-12', platforms: ['PlayStation 5'],
  } },
];

const firstId = query => rankGames(editions, query)[0]?.id;

for (const [query, expected] of [
  ['Ocarina of Time remake', 'igdb:oot-3ds'],
  ['Resident Evil 4 2023', 'igdb:re4-remake'],
  ['Dead Space original', 'igdb:dead-space-original'],
  ['Silent Hill 2 remake', 'igdb:sh2-remake'],
  ["Demon's Souls original", 'igdb:demons-original'],
  ['Ocarina of Time 3DS', 'igdb:oot-3ds'],
]) assert.equal(firstId(query), expected, query);

assert.equal(firstId('Resident Evil 4'), 'igdb:re4-original', 'plain title searches keep exact title relevance');
assert.equal(firstId('Dead Space 2008'), 'igdb:dead-space-original');
assert.equal(firstId('Silent Hill 2 PS5'), 'igdb:sh2-remake');
assert.ok(searchQueries('Ocarina of Time remake').every(query => !query.includes('remake')));
assert.ok(searchQueries('Resident Evil 4 2023').every(query => !query.includes('2023')));
assert.ok(searchQueries('Ocarina of Time 3DS').every(query => !query.includes('3ds')));
assert.ok(searchQueries('Resident Evil 4 remake').length <= 3);
assert.ok(searchQueries('Divinity Original Sin').some(query => query.includes('original sin')),
  'the word original remains part of a title unless used as an edition qualifier');

const alternate = { id: 'igdb:resident-evil', name: 'Resident Evil 4', meta: { alternativeNames: ['Biohazard 4'] } };
assert.deepEqual(rankGames([alternate], 'Biohazard 4'), [alternate], 'database supplied alternate names can match locally');
assert.deepEqual(rankGames([alternate], 'Biohazard 4', new Set([alternate.id])), [alternate],
  'a result returned for the primary database query remains discoverable when the source omits alternate-name metadata');
