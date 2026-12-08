import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSearchHistory } from '../app/state/search-history.js';

function fixture() {
  const data = new Map();
  const storage = () => ({ getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) });
  return { data, history: createSearchHistory(storage), reopen: () => createSearchHistory(storage) };
}

test('recent searches keep ten items per category, newest first, with normalized deduplication', () => {
  const { history, reopen } = fixture();
  for (let i = 0; i < 13; i++) history.remember('one', 'Games', 'Game ' + i);
  history.remember('one', 'Users', 'Jacob');
  history.remember('one', 'Games', '   game   5 ');
  history.remember('one', 'Games', 'g');
  const games = reopen().list('one', 'Games');
  assert.equal(games.length, 10);
  assert.deepEqual(games.slice(0, 3), ['game 5', 'Game 12', 'Game 11']);
  assert(!games.includes('Game 5') && !games.includes('Game 2'));
  assert.deepEqual(reopen().list('one', 'Users'), ['Jacob']);
});

test('remove and clear stay scoped to the account and category; guest history is not persisted', () => {
  const { data, history, reopen } = fixture();
  history.remember('one', 'Games', 'Zelda');
  history.remember('one', 'Games', 'Halo');
  history.remember('two', 'Games', 'Portal');
  history.remember('one', 'Users', 'Player');
  history.remember(null, 'Games', 'Guest search');
  assert.equal(data.size, 2);
  assert.deepEqual(reopen().list(null, 'Games'), []);
  assert.deepEqual(history.list(null, 'Games'), ['Guest search']);
  history.resetGuest();
  history.remove('one', 'Games', 'zelda');
  assert.deepEqual(reopen().list('one', 'Games'), ['Halo']);
  history.clear('one', 'Games');
  assert.deepEqual(reopen().list('one', 'Games'), []);
  assert.deepEqual(reopen().list('one', 'Users'), ['Player']);
  assert.deepEqual(reopen().list('two', 'Games'), ['Portal']);
  assert.deepEqual(history.list(null, 'Games'), []);
});

test('bad local storage is nonfatal and does not cross account boundaries', () => {
  const blocked = createSearchHistory(() => { throw Error('blocked'); });
  assert.doesNotThrow(() => blocked.remember('owner', 'Games', 'Safe'));
  assert.deepEqual(blocked.list('owner', 'Games'), []);
  const corrupt = createSearchHistory(() => ({ getItem: () => '{not valid', setItem() {} }));
  assert.deepEqual(corrupt.list('owner', 'Users'), []);
});

function source(path) { return readFileSync(new URL('../app/' + path, import.meta.url), 'utf8'); }
function extract(code, start, end) {
  const a = code.indexOf(start), b = code.indexOf(end, a + 1);
  assert.ok(a >= 0 && b > a);
  return code.slice(a, b).replaceAll('export ', '');
}

test('empty history view centers, and usable top space is kept under a small keyboard viewport', () => {
  const fn = new Function(extract(source('ui/explore-search.js'), 'export function searchEmptyTop', 'export function exploreSearchBarMarkup') +
    'return searchEmptyTop')();
  assert.equal(fn(800, 48, 100), 326);
  assert.equal(fn(280, 48, 220), 12);
  assert.equal(fn(320, 48, 170), 51);
});

test('blank Games and Users searches do not invoke catalog or profile queries', async () => {
  const el = { hidden: false, dataset: {}, closest: () => undefined, replaceChildren() {} };
  const input = { value: '  ' };
  const document = { querySelector: selector => selector === '#pp651results' ? el : input };
  const profileConnection = { activeTab: 'Games' };
  const code = extract(source('services/profiles.js'), 'export function exploreSearchResultKey', 'function pp651Art');
  const run = new Function('document', 'profileConnection', 'cancelGameSearch', 'pp652GameSearch', 'db', 'fs',
    'let searchEpoch = 0;\n' + code + 'return pp651SearchRun')(
    document, profileConnection, () => {}, () => assert.fail('blank game query'), {}, {
      query: () => assert.fail('blank profile query'),
    });
  await run();
  profileConnection.activeTab = 'Users';
  await run();
  assert.equal(el.dataset.ppSearchRequest, undefined);
});

test('which history events count as a completed search', () => {
  const ui = source('ui/explore-search.js');
  const input = extract(ui, 'const onInput = ', 'const onHistory = ');
  assert.doesNotMatch(input, /remember\(/);
  assert.match(ui, /event.key === 'Enter'[\s\S]*?remember\(\)/);
  assert.match(ui, /button.hasAttribute\('data-652gameview'\) \|\| button.hasAttribute\('data-651open'\)[\s\S]*?remember\(\)/);
});
