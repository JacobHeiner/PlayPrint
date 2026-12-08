import test from 'node:test';
import assert from 'node:assert/strict';
import { checkStatusFeedSharing, hasStatusFeedSharing } from '../app/services/status-feed-capability.js';

test('Share to Feed stays off under old rules and follows a verified rules permission change', async () => {
  const permissionError = Object.assign(Error('Unavailable'), { code: 'permission-denied' });
  let result = permissionError;
  let reads = 0;
  const fs = {
    doc: (_, ...segments) => segments.join('/'),
    getDocFromServer: async path => {
      assert.equal(path, 'apps/playprint/featureRules/statusFeedSharing');
      reads++;
      if (result) throw result;
      return { exists: () => false };
    },
  };
  assert.equal(hasStatusFeedSharing(), false);
  assert.deepEqual(await Promise.all([checkStatusFeedSharing(fs, {}), checkStatusFeedSharing(fs, {})]), [false, false]);
  assert.equal(reads, 1);
  result = null;
  assert.equal(await checkStatusFeedSharing(fs, {}), true);
  assert.equal(hasStatusFeedSharing(), true);
  result = permissionError;
  assert.equal(await checkStatusFeedSharing(fs, {}), false);
  assert.equal(hasStatusFeedSharing(), false);
});
