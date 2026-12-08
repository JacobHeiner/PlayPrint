import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeCatalogPreferences, needsAchievementMetadata, needsGameMetadata } from '../app/domain/game-metadata.js';
import { rankGames } from '../app/domain/search.js';
import {
  gameFor, gameKey, gameMetadataFor, loadGameCatalog, mapGameMatches, onGameMetadata,
  pp660Register, pp660Restore, recoverGameMetadata, recoverSavedGameMetadata,
} from '../app/services/catalog.js';
import { session } from '../app/services/runtime.js';
import { combined, loadReviewLibrary } from '../app/state/review-library.js';

const catalogKey = 'playprint.igdbCatalog';
const cover = 'https://images.igdb.com/igdb/image/upload/t_cover_big/co123.jpg';
const record = (id, overrides = {}) => ({
  id, name: 'Saved game', cover,
  meta: { image: cover, released: '2001-01-01', developers: ['Studio'], genres: ['Action'],
    platforms: ['PC'], summary: 'Description', label: 'Main Game' },
  ...overrides,
});
const workerRow = (id, overrides = {}) => ({
  id, name: 'Recovered ' + id, cover: { image_id: 'co123' }, first_release_date: 978307200,
  involved_companies: [{ developer: true, company: { name: 'Studio' } }],
  genres: [{ name: 'Action' }], platforms: [{ name: 'PC' }], summary: 'Description',
  game_type: { type: 'Main Game' },
  ...overrides,
});

test('account merge preserves unrelated IDs, fills blanks, and keeps valid fields', () => {
  const a = [record('igdb:1', { name: 'igdb:1', meta: { genres: ['Existing'], summary: '' } }), record('igdb:2')];
  const b = [record('igdb:1'), record('igdb:3')];
  const merged = JSON.parse(mergeCatalogPreferences(JSON.stringify(a), JSON.stringify(b)));
  assert.deepEqual(merged.map(game => game.id), ['igdb:1', 'igdb:2', 'igdb:3']);
  assert.equal(merged[0].name, 'Saved game');
  assert.equal(merged[0].meta.summary, 'Description');
  assert.deepEqual(merged[0].meta.genres, ['Existing']);
  assert.equal(mergeCatalogPreferences(JSON.stringify(merged), JSON.stringify(b)), JSON.stringify(merged));
});

test('newly retrieved cover revisions survive local and cross-device catalog merges', () => {
  const oldCover = 'https://images.igdb.com/igdb/image/upload/t_cover_big/co-old.jpg';
  const newCover = 'https://images.igdb.com/igdb/image/upload/t_cover_big/co-new.jpg';
  const stale = record('igdb:998', { cover: oldCover, meta: { ...record('igdb:998').meta, image: oldCover } });
  const refreshed = record('igdb:998', { cover: newCover, meta: { ...record('igdb:998').meta, image: newCover } });
  loadGameCatalog();
  pp660Register(stale);
  const registered = pp660Register(refreshed);
  assert.equal(registered.meta.image, newCover);
  assert.ok(registered.meta.artworkUpdatedAt > 0);

  for (const [current, incoming] of [[stale, [registered]], [[registered], stale]]) {
    const merged = JSON.parse(mergeCatalogPreferences(JSON.stringify(current), JSON.stringify(incoming)));
    assert.equal(merged[0].meta.image, newCover);
    assert.equal(merged[0].cover, newCover);
    assert.equal(merged[0].meta.artworkUpdatedAt, registered.meta.artworkUpdatedAt);
  }
});

test('IGDB metadata retains explicit identity fields without treating date precision as a release time', () => {
  loadGameCatalog();
  const game = mapGameMatches([workerRow(321, {
    first_release_date: 978307200,
    genres: [{ id: 8, name: 'Adventure' }, { id: 32, name: 'Indie' }],
    platforms: [{ id: 130, name: 'Nintendo Switch' }, { id: 508, name: 'Nintendo Switch 2' }],
    involved_companies: [
      { developer: true, company: { id: 40, name: 'Studio' } },
      { developer: false, company: { id: 41, name: 'Publisher' } },
    ],
    franchises: [{ id: 500, name: 'Series' }],
    collections: [{ id: 600, name: 'Bundle' }],
  })])[0];
  assert.equal(game.meta.released, '2001-01-01');
  assert.equal(game.meta.releaseDatePrecision, 'date');
  assert.equal(game.meta.releaseTimestamp, undefined);
  assert.deepEqual(game.meta.genreDetails, [{ id: 8, name: 'Adventure' }, { id: 32, name: 'Indie' }]);
  assert.equal(game.meta.indieClassification, 'indie');
  assert.deepEqual(game.meta.platformDetails.map(row => row.id), [130, 508]);
  assert.deepEqual(game.meta.developerDetails, [{ id: 40, name: 'Studio' }]);
  assert.deepEqual(game.meta.franchiseDetails, [{ id: 500, name: 'Series' }]);
  assert.ok(game.meta.franchises.includes('Bundle'), 'legacy recommendation metadata retains collection names');

  const noIndieEvidence = mapGameMatches([workerRow(322, { genres: [{ id: 8, name: 'Adventure' }] })])[0];
  assert.equal(noIndieEvidence.meta.indieClassification, undefined, 'absence of an Indie genre is not a confirmed negative');

  const alternativeTitle = mapGameMatches([workerRow(323, {
    alternative_names: [{ name: 'Biohazard 4' }, { name: 'Resident Evil 4 HD' }],
  })])[0];
  assert.deepEqual(alternativeTitle.meta.alternativeNames, ['Biohazard 4', 'Resident Evil 4 HD']);
  assert.equal(rankGames([alternativeTitle], 'Biohazard 4')[0].id, alternativeTitle.id);
});

test('complete older reviewed catalog metadata refreshes once in bounded resumable batches', async t => {
  const prefs = new Map();
  session.storage = { read: key => prefs.get(key) ?? null, write: (key, value) => prefs.set(key, value) };
  const saved = Array.from({ length: 12 }, (_, index) => record(`igdb:${2100 + index}`));
  const reviews = saved.map(game => ({ id: game.id, gameId: game.id, name: game.name, saved: 1 }));
  prefs.set(catalogKey, JSON.stringify(saved));
  prefs.set('playprint.reviews.v1', JSON.stringify(reviews));
  loadGameCatalog();
  pp660Restore();
  assert.equal(needsAchievementMetadata(gameFor(saved[0].id)), true);
  assert.equal(needsGameMetadata(gameFor(saved[0].id)), false);

  const requests = [];
  t.mock.method(globalThis, 'fetch', async value => {
    const id = Number(new URL(value).searchParams.get('id'));
    requests.push(id);
    return Response.json(workerRow(id, {
      franchises: [{ id: 900, name: 'Example Franchise' }],
      involved_companies: [{ developer: true, company: { id: 901, name: 'Example Developer' } }],
    }));
  });
  recoverSavedGameMetadata();
  await new Promise(resolve => setTimeout(resolve, 3600));
  assert.equal(requests.length, 10);
  const enriched = JSON.parse(prefs.get(catalogKey));
  assert.equal(enriched.filter(game => game.meta.metadataSchemaVersion === 2).length, 10);
  assert.equal(enriched.filter(game => !game.meta.metadataSchemaVersion).length, 2);

  recoverSavedGameMetadata();
  await new Promise(resolve => setTimeout(resolve, 900));
  assert.equal(requests.length, 12, 'the next startup resumes with the remaining reviewed records');
  assert.equal(JSON.parse(prefs.get(catalogKey)).every(game => game.meta.metadataSchemaVersion === 2), true);
});

test('recovery uses exact identity, deduplicates views, preserves reviews, and survives reload', async t => {
  const getReview = (gameId, name) => ({
    id: gameId, gameId, name, saved: 1, overall: 7, deep: false, weights: [],
    details: [], direct: [], awards: {}, note: '', cursor: [], collapsed: [], expanded: [],
  });
  const reviews = [getReview('igdb:1020', 'igdb:1020'), getReview('igdb:1021', 'Already named')];
  const storedReviews = JSON.stringify(reviews);
  const prefs = new Map([
    ['playprint.reviews.v1', storedReviews],
    ['playprint.tierlists.v6', JSON.stringify([{ tiers: { S: ['igdb:1022'] }, pool: [] }])],
    [catalogKey, JSON.stringify([
      record('igdb:1020', { name: 'igdb:1020', cover: '', meta: {} }),
      record('igdb:1021', { name: 'Already named', meta: { developers: ['Existing studio'] } }),
      record('igdb:1023'),
    ])],
  ]);
  session.storage = { read: key => prefs.get(key) ?? null, write: (key, value) => prefs.set(key, value) };
  const requests = [];
  t.mock.method(globalThis, 'fetch', async value => {
    const url = new URL(value);
    assert.equal(url.pathname, '/game');
    const id = Number(url.searchParams.get('id'));
    requests.push(id);
    if (id === 1024) return new Response(null, { status: 404 });
    if (id === 1025) return Response.json(workerRow(2000));
    if (id === 1026 && requests.filter(value => value === id).length === 1) throw Error('offline');
    if (id === 1027) return Response.json({ id, name: '', genres: null });
    return Response.json(workerRow(id, id === 1022 ? { game_type: { type: 'DLC Addon' } } : {}));
  });
  loadGameCatalog();
  pp660Restore();
  loadReviewLibrary();
  const ranking = combined();
  recoverSavedGameMetadata();

  const coverUpdates = [];
  const titleUpdates = [];
  onGameMetadata(game => { if (game.id === 'igdb:1020') coverUpdates.push(game.cover); });
  onGameMetadata(game => { if (game.id === 'igdb:1020') titleUpdates.push(game.name); });
  const first = recoverGameMetadata('igdb:1020');
  assert.equal(first, recoverGameMetadata('igdb:1020'));
  const [recovered] = await Promise.all([
    first, recoverGameMetadata('igdb:1021'), recoverGameMetadata('igdb:1022'),
    recoverGameMetadata('igdb:1023'), recoverGameMetadata('igdb:1024'),
    recoverGameMetadata('igdb:1025'), recoverGameMetadata('igdb:1026'),
    recoverGameMetadata('igdb:1027'), recoverGameMetadata('igdb:invalid'),
  ]);

  assert.equal(recovered.name, 'Recovered 1020');
  assert.equal(needsGameMetadata(recovered), false);
  assert.deepEqual(coverUpdates, [cover]);
  assert.deepEqual(titleUpdates, ['Recovered 1020']);
  assert.equal(gameFor('igdb:1021').name, 'Already named');
  assert.equal(gameFor('igdb:1021').meta.summary, 'Description');
  assert.deepEqual(gameFor('igdb:1021').meta.developers, ['Existing studio']);
  assert.equal(gameFor('igdb:1022').meta.label, 'DLC Addon');
  assert.equal(gameFor('igdb:1024'), undefined);
  assert.equal(gameFor('igdb:1025'), undefined);
  assert.equal(gameFor('igdb:1027'), undefined);
  assert.ok(gameFor('igdb:1026'));
  assert.equal(gameKey({ name: 'Recovered 1022' }), 'custom:recovered 1022');
  assert.deepEqual(combined(), ranking);
  assert.equal(prefs.get('playprint.reviews.v1'), storedReviews);

  loadGameCatalog();
  pp660Restore();
  assert.equal(gameFor('igdb:1020').meta.image, cover);
  assert.ok(gameFor('igdb:1022'));
  const search = rankGames([gameFor('igdb:1020'), gameFor('igdb:1022')], 'Recovered');
  assert.deepEqual(search.map(game => game.id), ['igdb:1020']);
  assert.deepEqual(mapGameMatches([workerRow(4), workerRow(5, { category: 1 })]).map(game => game.id), ['igdb:4']);
  await recoverGameMetadata('igdb:1020');
  await recoverGameMetadata('igdb:1024');
  assert.deepEqual(requests.sort((a, b) => a - b), [1020, 1021, 1022, 1024, 1025, 1026, 1026, 1027]);
});

test('known legacy games bypass old search cooldowns and use exact IGDB IDs without syncing legacy records', async t => {
  const prefs = new Map();
  session.storage = { read: key => prefs.get(key) ?? null, write: (key, value) => prefs.set(key, value) };
  prefs.set('playprint.igdbRecovery.v1', JSON.stringify({
    'game-14': Date.now() + 24 * 60 * 60 * 1000,
    'game-15': Date.now() + 24 * 60 * 60 * 1000,
  }));
  loadGameCatalog();
  const requests = [];
  t.mock.method(globalThis, 'fetch', async value => {
    const url = new URL(value);
    assert.equal(url.pathname, '/game');
    const id = Number(url.searchParams.get('id'));
    requests.push(id);
    return Response.json(workerRow(id, { name: id === 212089 ? 'Lethal Company' : 'Boomerang Fu' }));
  });

  for (const [legacyId, name, externalId] of [
    ['game-15', 'Lethal Company', 212089], ['game-14', 'Boomerang Fu', 111529],
  ]) {
    const original = gameFor(legacyId);
    const recovered = await recoverGameMetadata(legacyId, name);
    assert.equal(recovered.id, legacyId);
    assert.equal(recovered.name, original.name);
    assert.equal(recovered.meta.developers[0], 'Studio');
    assert.equal(recovered.meta.image, cover);
    assert.equal(gameKey({ name }), legacyId);
    assert.equal(externalId, requests.at(-1));
  }
  assert.deepEqual(requests, [212089, 111529]);
  assert.ok(JSON.parse(prefs.get('playprint.igdbRecovery.v1'))['game-15'] > Date.now());
  assert.ok(JSON.parse(prefs.get('playprint.igdbRecovery.v1'))['game-14'] > Date.now());
  assert.equal(prefs.has(catalogKey), false, 'legacy enrichment remains in-memory and is not saved to account preferences');
});

test('known legacy covers map to their official IGDB image IDs', () => {
  const games = mapGameMatches([
    workerRow(111529, { name: 'Boomerang Fu', cover: { image_id: 'cocwpd' } }),
    workerRow(212089, { name: 'Lethal Company', cover: { image_id: 'co5ive' } }),
  ]);
  assert.deepEqual(games.map(game => [game.id, game.cover]), [
    ['igdb:111529', 'https://images.igdb.com/igdb/image/upload/t_cover_big/cocwpd.jpg'],
    ['igdb:212089', 'https://images.igdb.com/igdb/image/upload/t_cover_big/co5ive.jpg'],
  ]);
});

test('empty legacy search failures retry after a short cooldown instead of suppressing artwork for a day', async t => {
  const prefs = new Map();
  session.storage = { read: key => prefs.get(key) ?? null, write: (key, value) => prefs.set(key, value) };
  loadGameCatalog();
  const now = { value: 1_800_000_000_000 };
  t.mock.method(Date, 'now', () => now.value);
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async value => {
    assert.match(String(value), /\/search\?/);
    requests++;
    return requests === 1
      ? Response.json([])
      : Response.json([workerRow(1800, { name: 'Super Mario Odyssey' })]);
  });

  const first = await recoverGameMetadata('game-20', 'Super Mario Odyssey');
  assert.equal(first.meta, undefined);
  assert.equal(requests, 1);
  assert.ok(JSON.parse(prefs.get('playprint.igdbRecovery.v1'))['game-20'] <= now.value + 5 * 60 * 1000);

  now.value += 6 * 60 * 1000;
  const recovered = await recoverGameMetadata('game-20', 'Super Mario Odyssey');
  assert.equal(recovered.id, 'game-20');
  assert.equal(recovered.meta.image, cover);
  assert.equal(requests, 2);
});

test('failed artwork can request a bounded fresh metadata lookup while preserving saved game identity', async t => {
  const prefs = new Map();
  session.storage = { read: key => prefs.get(key) ?? null, write: (key, value) => prefs.set(key, value) };
  loadGameCatalog();
  const oldCover = 'https://images.igdb.com/igdb/image/upload/t_cover_big/co123.jpg';
  const newCover = 'https://images.igdb.com/igdb/image/upload/t_cover_big/co999.jpg';
  pp660Register(record('igdb:778', { name: 'Fresh cover', cover: oldCover, meta: {
    image: oldCover, released: '2001-01-01', developers: ['Studio'], genres: ['Action'],
    platforms: ['PC'], summary: 'Description', label: 'Main Game', metadataSchemaVersion: 2,
  } }));
  prefs.set('playprint.igdbRecovery.v1', JSON.stringify({ 'igdb:778': Date.now() + 24 * 60 * 60 * 1000 }));
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async value => {
    assert.match(String(value), /\/game\?id=778$/);
    requests++;
    return Response.json(workerRow(778, { cover: { image_id: 'co999' } }));
  });
  const refreshed = await recoverGameMetadata('igdb:778', 'Fresh cover', false, false, true);
  assert.equal(requests, 1);
  assert.equal(refreshed.id, 'igdb:778');
  assert.equal(refreshed.cover, newCover);
  assert.equal(refreshed.meta.image, newCover);
  assert.ok(JSON.parse(prefs.get('playprint.igdbRecovery.v1'))['artwork:igdb:778'] > Date.now());
});

test('IGDB search and metadata recovery share concurrent requests and cache empty results', async t => {
  const { fetchGameMatches } = await import('../app/services/catalog.js');
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json([]));
  loadGameCatalog();
  const abort = new AbortController();
  const cancelled = fetchGameMatches('Shared lookup', 'shared lookup', abort.signal);
  abort.abort();
  const active = fetchGameMatches('Shared lookup', 'shared lookup');
  await assert.rejects(cancelled, { name: 'AbortError' });
  assert.deepEqual(await active, []);
  assert.deepEqual(await fetchGameMatches('Shared lookup', 'shared lookup'), []);
  assert.equal(fetch.mock.callCount(), 1);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  now += 60 * 1000 + 1;
  assert.deepEqual(await fetchGameMatches('Shared lookup', 'shared lookup'), []);
  assert.equal(fetch.mock.callCount(), 2, 'an empty response expires after one minute');
});


test('an exact uncached edition never borrows a known sibling cover while legacy title fallback still works', async t => {
  loadGameCatalog();
  const title = 'Identical Fixture Title';
  pp660Register(record('igdb:9501', { name: title }));
  assert.equal(gameMetadataFor('igdb:9501', title)?.image, cover);
  assert.equal(gameMetadataFor('custom:identical-fixture-title', title)?.image, cover);
  assert.equal(gameMetadataFor('igdb:9502', title), undefined);
  const exactCalls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    exactCalls.push(new URL(url).searchParams.get('id'));
    return Response.json(workerRow(9502, { name: title, cover: { image_id: 'co9502' } }));
  });
  await recoverGameMetadata('igdb:9502', title);
  assert.deepEqual(exactCalls, ['9502']);
  assert.match(gameMetadataFor('igdb:9502', title)?.image || '', /co9502\.jpg$/);
  assert.equal(gameMetadataFor('igdb:9501', title)?.image, cover);
});

test('historical covers absent from the local catalog recover only for a unique exact title and keep the saved ID', async t => {
  const preferences = new Map();
  session.storage = { read: k => preferences.get(k) ?? null, write: (k, v) => preferences.set(k, v) };
  loadGameCatalog();
  const uncached = 'A unique historical title';
  const shared = 'Two historical editions';
  t.mock.method(globalThis, 'fetch', async value => {
    assert.match(String(value), /\/search\?/);
    return Response.json(String(value).includes('unique')
      ? [workerRow(991231, { name: uncached })]
      : [workerRow(991232, { name: shared }), workerRow(991233, { name: shared })]);
  });
  const recovered = await recoverGameMetadata('rawg:989691', uncached);
  assert.equal(recovered.id, 'rawg:989691');
  assert.equal(recovered.cover, cover);
  assert.equal(await recoverGameMetadata('rawg:989692', shared), undefined);
  assert.equal(gameFor('rawg:989692'), undefined);
  assert.equal(preferences.has(catalogKey), false, 'historical enrichment stays in memory');
});
