import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preview } from '../scripts/playing-reset-preview.mjs';
test('legacy Playing dry run preserves stored state, exact newer statuses, and audience boundaries', async () => {
  const { projected, friends, afterRevocation, impact } = await preview();
  assert.deepEqual(projected[0].after.playing, ['valid-active']);
  assert.equal(projected[0].after.primary, null);
  assert.deepEqual(projected[0].after.other,
    [['ended', 'Paused'], ['completed', 'Completed'], ['dropped', 'Dropped']]);
  assert.deepEqual(projected[1].after.playing, ['bob-active', 'valid-active']);
  assert.equal(projected[1].after.primary, 'valid-active');
  assert.deepEqual(friends, [
    { gameId: 'valid-active', players: 2, primary: true },
    { gameId: 'bob-active', players: 1, primary: false },
  ]);
  assert.deepEqual(afterRevocation, [{ gameId: 'valid-active', players: 1, primary: false }]);
  assert.deepEqual(impact, {
    syntheticAccounts: 2, storedStatuses: 14,
    currentPlayingBefore: 7, currentPlayingAfter: 3,
    clearedPrimaryBadges: 1, otherCurrentStatusesAfter: 3, sharedPostsPreserved: 1,
    unchangedHistoryAndAccountData: true, productionReads: 0, productionWrites: 0,
  });
});
