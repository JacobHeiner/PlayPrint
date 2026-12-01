import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import test from 'node:test';
import { formatGameRelease } from '../app/domain/game-metadata.js';
import { platformIcons } from '../app/domain/platform-icons.js';

test('platform IDs take priority, aliases deduplicate, and generations are distinct', async () => {
  const platforms = platformIcons(['PS4', { id: 48, name: 'Different label' }, 'PlayStation-5',
    'Switch', { id: 508, name: 'Switch sequel' }, 'original Xbox', 'Xbox 360', 'Xbox Series X/S',
    'Windows PC', 'Steam', 'Steam Deck', 'Unlisted console']);
  assert.deepEqual(platforms.map(({ name }) => name), ['PlayStation 4', 'PlayStation 5', 'Nintendo Switch',
    'Nintendo Switch 2', 'Xbox', 'Xbox 360', 'Xbox Series X|S', 'PC (Microsoft Windows)', 'Unlisted console']);
  assert.deepEqual(platforms.map(({ asset, mark }) => [asset, mark]), [
    ['ps4', undefined], ['ps5', undefined], ['switch', undefined], ['switch', '2'],
    ['xbox', undefined], ['xbox', '360'], ['xbox', 'X|S'], ['windows', undefined], ['controller', undefined],
  ]);
  await Promise.all(platforms.map(({ asset }) =>
    access(new URL('../assets/platforms/' + asset + '.svg', import.meta.url))));
});

test('complete and partial game release dates retain their available precision', () => {
  assert.equal(formatGameRelease('2024-09-26'), 'September 26, 2024');
  assert.equal(formatGameRelease('2024-09'), 'September 2024');
  assert.equal(formatGameRelease('2024'), '2024');
  assert.equal(formatGameRelease('Q3 2024'), 'Q3 2024');
  assert.equal(formatGameRelease('2024-02-30'), '2024-02-30');
  assert.equal(formatGameRelease(), '');
});
