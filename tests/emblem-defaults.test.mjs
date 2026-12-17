import test from 'node:test';
import assert from 'node:assert/strict';
import { isEligibleForNewAccountEmblem as isNew, initialGhostEmblem, hasExplicitEmblemBorder } from '../app/domain/emblem-defaults.js';
import { achievementSignalsForPreferenceChange } from '../app/domain/achievement-activity.js';

test('default emblem requires a recent first sign-in, not an older or returning account', () => {
  const before = 'Fri, 11 Dec 2026 23:19:59 GMT';
  const after = 'Fri, 11 Dec 2026 23:20:01 GMT';
  assert.equal(isNew(after, after), true);
  assert.equal(isNew(before, before), false);
  assert.equal(isNew(before, after), false);
  assert.equal(isNew(after, 'Fri, 11 Dec 2026 23:20:02 GMT'), false);
  assert.equal(isNew(after, undefined), false);
  assert.equal(isNew('invalid', 'invalid'), false);
});

test('default ghost does not award profile customization XP and explicit border settings stay intact', () => {
  const profile = initialGhostEmblem('Test Player');
  assert.deepEqual(profile, { name: 'Test Player', icon: 0, color: '#8265bd', iconColor: '#ffffff', ringColor: '#ffffff', image: '' });
  assert.deepEqual(achievementSignalsForPreferenceChange('playprint.profile64', null, JSON.stringify({...profile,bio:'Test biography'}), {}), []);
  assert.equal(hasExplicitEmblemBorder('transparent'), true);
  assert.equal(hasExplicitEmblemBorder('#8265bd'), true);
  assert.equal(hasExplicitEmblemBorder(undefined), false);
});

test('clearing the final emblem restores a photo or default without changing profile metadata', async () => {
  const { clearedEmblemFields } = await import('../app/domain/emblem-defaults.js');
  const previous = { name: 'Tester', bio: 'Bio', image: '', savedImage: 'photo', emblemLayers: [{}],
    emblemRecoveredImage: 'raster', emblemBorderThickness: 8, ringColor: '#123456' };
  const deleted = { ...previous, ...clearedEmblemFields(previous) };
  assert.equal(deleted.name,'Tester');
  assert.equal(deleted.bio,'Bio');
  assert.equal(deleted.image,'photo');
  assert.equal(deleted.savedImage,'photo');
  assert.equal(deleted.emblemCleared,true);
  assert.equal(deleted.emblemLayers,undefined);
  assert.equal(deleted.emblemRecoveredImage,undefined);
  assert.equal(deleted.emblemBorderThickness,undefined);
  assert.equal(clearedEmblemFields({ name: 'Other' }).icon,0);
});
