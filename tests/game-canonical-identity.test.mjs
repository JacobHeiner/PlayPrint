import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canVerifyGameIdentity, catalogAliases, catalogCanonicalId, gameFor,
  gameKey, gameMetadataFor, loadGameCatalog, mapGameMatches, pp660Register,
  recoverGameMetadata, rememberBundledRawg,
} from '../app/services/catalog.js';
import { session } from '../app/services/runtime.js';

const setup = () => {
  const storage = new Map();
  session.storage = { read: key => storage.get(key) ?? null, write: (key, value) => storage.set(key, value) };
  loadGameCatalog();
  return storage;
};
const fixture = (id, name, date, platform = 'Nintendo Switch', label = 'Main Game') => ({
  id, name, first_release_date: Date.parse(date) / 1000, game_type: { type: label },
  platforms: [{ name: platform }], cover: { image_id: 'co' + id }, summary: 'Description',
  genres: [{ name: 'Action' }], involved_companies: [{ developer: true, company: { name: 'Studio' } }],
});

test('an existing verified seed collapses a historical ID for discovery without altering saved game IDs', () => {
  const storage = setup();
  assert.equal(catalogCanonicalId('game-14', 'Boomerang Fu'), 'igdb:111529');
  assert.deepEqual(catalogAliases('igdb:111529'), ['igdb:111529', 'game-14']);
  assert.equal(catalogCanonicalId('game-14', 'Another edition'), 'game-14');
  assert.equal(catalogCanonicalId('custom:boomerang fu', 'Boomerang Fu'), 'custom:boomerang fu');
  assert.equal(gameMetadataFor('game-14', 'Boomerang Fu')?.released, '2020-08-13');
  assert.equal(gameKey({ name: 'Boomerang Fu', gameId: 'game-14' }), 'game-14');
  assert.equal(gameKey({ name: 'Boomerang Fu' }), 'game-14');
  assert.equal(storage.has('playprint.igdbCatalog'), false);
});

test('legacy proof requires the known provider identity and reuses the exact cover without copying persisted IDs', async t => {
  const storage = setup();
  assert.equal(canVerifyGameIdentity('game-15', 'Lethal Company'), true);
  assert.equal(canVerifyGameIdentity('game-15', 'Wrong title'), false);
  const request = t.mock.method(globalThis, 'fetch', async value => {
    const url = new URL(value);
    assert.equal(url.pathname, '/game');
    assert.equal(url.searchParams.get('id'), '212089');
    return Response.json(fixture(212089, 'Lethal Company', '2023-10-23', 'PC (Microsoft Windows)'));
  });
  await recoverGameMetadata('game-15', 'Lethal Company');
  assert.equal(catalogCanonicalId('game-15'), 'igdb:212089');
  assert.equal(gameFor('igdb:212089').id, 'igdb:212089');
  assert.equal(gameFor('game-15').id, 'game-15');
  assert.equal(gameMetadataFor('game-15').image, gameMetadataFor('igdb:212089').image);
  assert.equal(canVerifyGameIdentity('game-15'), false);
  assert.equal(storage.has('playprint.igdbCatalog'), false);
  assert.equal(request.mock.callCount(), 1);
});

test('source-bound full date and platform distinguish exact editions with the same title', async t => {
  setup();
  const title = 'The Legend of Zelda: Ocarina of Time';
  const rows = [
    fixture(1029, title, '1998-11-21', 'Nintendo 64'),
    fixture(1039, title + ' 3D', '2011-06-16', 'Nintendo 3DS', 'Remake'),
    fixture(405460, title, '2026-11-05', 'Nintendo Switch', 'Remake'),
  ];
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json(rows));
  rememberBundledRawg({ id: 'rawg:1019942', name: title, meta: { rawgId: 1019942, released: '2026-11-05', platforms: ['Nintendo Switch'] } });
  assert.equal(canVerifyGameIdentity('rawg:1019942', title), true);
  await recoverGameMetadata('rawg:1019942', title);
  assert.equal(catalogCanonicalId('rawg:1019942', title), 'igdb:405460');
  assert.match(gameMetadataFor('rawg:1019942', title).image, /co405460\.jpg$/);
  mapGameMatches(rows).forEach(game => pp660Register(game));
  assert.deepEqual(catalogAliases('igdb:1029'), ['igdb:1029']);
  assert.deepEqual(catalogAliases('igdb:1039'), ['igdb:1039']);
  assert.deepEqual(catalogAliases('igdb:405460'), ['igdb:405460', 'rawg:1019942']);
  assert.equal(catalogCanonicalId('game-01', title), 'game-01');
  assert.equal(catalogCanonicalId('custom:ocarina of time', title), 'custom:ocarina of time');
  assert.equal(request.mock.callCount(), 1);
});

test('actual conflicting Ocarina platform tags do not certify a merge or lend remake artwork to the original seed', async t => {
  setup();
  const title = 'The Legend of Zelda: Ocarina of Time';
  const remake = fixture(405460, title, '2026-11-05', 'Nintendo Switch 2', 'Remake');
  const original = fixture(1029, title, '1998-11-21', 'Nintendo 64');
  pp660Register(mapGameMatches([remake])[0]);
  assert.equal(gameMetadataFor('game-01', title), undefined);
  t.mock.method(globalThis, 'fetch', async () => Response.json([remake, original]));
  rememberBundledRawg({ id: 'rawg:1019942', name: title, meta: { rawgId: 1019942, released: '2026-11-05', platforms: ['Nintendo Switch'] } });
  await recoverGameMetadata('rawg:1019942', title);
  assert.equal(catalogCanonicalId('rawg:1019942', title), 'rawg:1019942');
  assert.equal(gameMetadataFor('rawg:1019942', title)?.image, undefined);
});

test('an ambiguous date and platform never groups legacy IDs or borrows competing artwork', async t => {
  setup();
  const title = 'Ambiguous edition fixture';
  const rows = [fixture(9001, title, '2025-01-01'), fixture(9002, title, '2025-01-01')];
  t.mock.method(globalThis, 'fetch', async () => Response.json(rows));
  rememberBundledRawg({ id: 'rawg:9000', name: title, meta: { rawgId: 9000, released: '2025-01-01', platforms: ['Nintendo Switch'] } });
  assert.equal(await recoverGameMetadata('rawg:9000', title), undefined);
  mapGameMatches(rows).forEach(game => pp660Register(game));
  assert.equal(catalogCanonicalId('rawg:9000', title), 'rawg:9000');
  assert.equal(gameMetadataFor('rawg:9000', title)?.image, undefined);
  assert.deepEqual(catalogAliases('igdb:9001'), ['igdb:9001']);
  assert.deepEqual(catalogAliases('igdb:9002'), ['igdb:9002']);
});

test('a partial update cannot erase existing valid artwork or release data', () => {
  setup();
  const [known] = mapGameMatches([fixture(9011, 'Saved title', '2023-01-01')]);
  pp660Register({ ...known, id: 'rawg:9010' });
  const updated = pp660Register({ id: 'rawg:9010', name: 'Saved title', meta: { image: '', released: '' } });
  assert.equal(updated.cover, known.cover);
  assert.equal(updated.meta.released, '2023-01-01');
});
