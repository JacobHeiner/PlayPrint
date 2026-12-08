import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePlayPlatform, platformContextLabel, validPlayPlatformOptions } from '../app/domain/play-platform.js';
import { mergePlayPlatformPreferences, playPlatformPreferencesKey, rememberPlayPlatform, suggestedPlayPlatform } from '../app/services/play-platform-preferences.js';
import { publishedPlayPlatform } from '../app/services/play-platform-capability.js';
import { session } from '../app/services/runtime.js';
import { achievementSignalsForPreferenceChange } from '../app/domain/achievement-activity.js';

test('supported platforms lead, normalize aliases and retain a valid older choice', () => {
  assert.deepEqual(validPlayPlatformOptions(['Nintendo 64', 'PC (Microsoft Windows)', 'PC', 'Xbox Series X / S'], 'Nintendo Switch 2'),
    ['Nintendo 64','PC','Xbox Series X|S','Nintendo Switch 2','Other','Multiple Platforms']);
  assert.ok(validPlayPlatformOptions().includes('PlayStation 5'));
  for (const input of ['', ' ', 'a\nb', 'a'.repeat(65), ['PC']]) assert.equal(normalizePlayPlatform(input),undefined);
  assert.equal(platformContextLabel(null,'Playing'),'');
  assert.equal(platformContextLabel('Multiple Platforms'),'Played on Multiple Platforms');
  assert.equal(platformContextLabel('Nintendo 3DS','Completed'),'Completed on Nintendo 3DS');
  assert.equal(platformContextLabel('PC','Started replaying'),'Playing on PC');
});

test('edition and account defaults stay separate; newer explicit clear survives sync merge', () => {
  const owner = new Map(), other = new Map();
  let map = owner;
  session.storage = { read: key => map.get(key) ?? null, write: (key,value) => map.set(key,value) };
  try {
    rememberPlayPlatform('igdb:1029', 'Nintendo 64');
    rememberPlayPlatform('igdb:405460', 'Nintendo Switch 2');
    assert.equal(suggestedPlayPlatform('igdb:1029'),'Nintendo 64');
    const older = owner.get(playPlatformPreferencesKey);
    rememberPlayPlatform('igdb:405460', undefined);
    assert.equal(suggestedPlayPlatform('igdb:405460'),undefined);
    const latest = owner.get(playPlatformPreferencesKey);
    assert.equal(mergePlayPlatformPreferences(older, latest),mergePlayPlatformPreferences(latest, older));
    assert.equal(JSON.parse(mergePlayPlatformPreferences(latest, older))['igdb:405460'].platform,null);
    map = other;
    assert.equal(suggestedPlayPlatform('igdb:1029'),undefined);
    assert.equal(other.size,0);
  } finally {session.storage=null;}
});

test('publication gates optional data and distinguishes omission from a clear', () => {
  assert.deepEqual(publishedPlayPlatform('PC',false),{});
  assert.deepEqual(publishedPlayPlatform(undefined,true),{});
  assert.deepEqual(publishedPlayPlatform(null,true),{ platform:null });
  assert.deepEqual(publishedPlayPlatform('PC (Microsoft Windows)',true),{ platform:'PC' });
});

test('platform-only updates cannot form review achievement evidence', () => {
  const old = { id:'review1', gameId:'igdb:405460', name:'Game', saved:1,
    finalScore:100, calculatedScore:100, overall:100, note:'Sample', awards:{} };
  for (const current of [{ ...old, platform:'PC' }, { ...old,platform:null }]) {
    assert.deepEqual(achievementSignalsForPreferenceChange('playprint.reviews.v1',
      JSON.stringify([old]),JSON.stringify([current]),{}),[]);
  }
});
