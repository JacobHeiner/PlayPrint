import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  achievementCatalog,
  collectionBonusMilestones,
  nonlegacyAchievementCount,
} from '../app/domain/achievement-catalog.js';
import {
  emptyAchievementState,
  reduceAchievementActivity,
} from '../app/domain/achievement-engine.js';
import {
  achievementCelebrationArrivalDelay,
  achievementCelebrationCollectionDelay,
  achievementCelebrationGridLayout,
  achievementCelebrationGridSpec,
  achievementIndividualEntranceDurationMs,
  achievementIndividualEntranceTurnFrames,
  achievementIndividualHapticBuildup,
  achievementIndividualHapticCrackles,
  achievementIndividualHapticImpact,
  settleIndividualEntranceTransform,
} from '../app/domain/achievement-celebration.js';
import { tierMetalSequence } from '../app/domain/achievement-metal.js';
import {
  collectionBonusRewards,
  playerLevelProgress,
  totalXPForLevel,
  xpForNextLevel,
} from '../app/domain/achievement-progression.js';
import {
  avatarRingGeometry,
  buildAchievementCards,
  buildPublicAchievementSnapshot,
  earnedNonlegacyFamilyCount,
  highestEarnedGalleryCards,
} from '../app/domain/achievement-presentation.js';
import {
  initializeAchievementStore,
  claimAchievementCelebration,
  acknowledgeAchievementCelebration,
  flushAchievementOutbox,
  flushSocialAchievementEvidence,
  queueSocialAchievementEvidence,
  readAchievementState,
  recordAchievementActivity,
  recordLegacyAchievementAward,
  runAchievementMigration,
} from '../app/services/achievement-store.js';
import { achievementSignalsForPreferenceChange } from '../app/domain/achievement-activity.js';
import { syncProfileSection } from '../app/services/profile-sections.js';
import { isAchievementExperienceEnabled } from '../app/domain/achievement-release.js';
import { isAchievementMigrationDataRestored } from '../app/domain/achievement-migration.js';
import { achievementReleaseConfiguration, isAchievementDevelopmentPreview, isLegacyAchievementEligible } from '../app/domain/achievement-release.js';

Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const localValues = new Map();
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: key => localValues.get(key) ?? null,
  setItem: (key, value) => localValues.set(key, String(value)),
  removeItem: key => localValues.delete(key),
}, configurable: true });

const repo = resolve(import.meta.dirname, '..');

test('achievement catalog exactly maps the approved numbered artwork index', () => {
  const rows = readFileSync(resolve(repo, 'assets/achievements/index.csv'), 'utf8').trim().split('\n').slice(1);
  const indexed = rows.map(line => {
    const [number, name, filename] = line.split(',');
    return { number: Number(number), name, filename };
  });
  assert.equal(indexed.length, 61);
  assert.equal(achievementCatalog.length, 61);
  assert.equal(nonlegacyAchievementCount, 59);
  assert.ok(achievementCatalog.every(item => item.badgeShape === 'roundedSquare'));
  assert.deepEqual(indexed.map(row => row.number), achievementCatalog.map(item => item.number));
  for (const row of indexed) {
    const definition = achievementCatalog.find(item => item.number === row.number);
    assert.equal(definition.name, row.name);
    assert.equal(definition.artworkPath, `assets/achievements/${row.filename}`);
    const bytes = readFileSync(resolve(repo, definition.artworkPath));
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  }
  const numbers = readdirSync(resolve(repo, 'assets/achievements'))
    .filter(name => /^\d{3}\.png$/.test(name)).map(name => Number(name.slice(0, 3))).sort((a, b) => a - b);
  assert.deepEqual(numbers, indexed.map(row => row.number));
  for (const gap of [48, 58, 62]) assert.equal(numbers.includes(gap), false);
  assert.equal(achievementCatalog.find(item => item.number === 64).name, 'The Founding Few');
  assert.equal(achievementCatalog.find(item => item.number === 63).legacyEligibility, 'beforePublicLaunchConfig');
  assert.equal(achievementCatalog.find(item => item.number === 64).legacyEligibility, 'foundingFewConfig');
  assert.equal(achievementCatalog.find(item => item.number === 63).retroactiveSupport, 'partial');
  assert.equal(achievementCatalog.find(item => item.number === 64).retroactiveSupport, 'partial');
  assert.equal(achievementCatalog.filter(item => item.retroactiveSupport === 'full').length, 13);
  assert.equal(achievementCatalog.filter(item => item.retroactiveSupport === 'partial').length, 45);
  assert.equal(achievementCatalog.filter(item => item.retroactiveSupport === 'unsupported').length, 3);
  assert.equal(achievementCatalog.filter(item => item.retroactiveSupport === 'pending').length, 0);
  for (const number of [14, 15, 16, 17, 18, 19, 25, 27, 28, 33, 37, 46, 47, 49, 50, 55, 56, 59, 60, 61]) {
    assert.notEqual(achievementCatalog.find(item => item.number === number).retroactiveSupport, 'pending');
  }
  assert.equal(achievementCatalog.find(item => item.number === 57).retroactiveSupport, 'unsupported');
});

test('achievement preview is publicly active while the development tester remains available', () => {
  assert.equal(achievementReleaseConfiguration.officialReleaseEnabled, true);
  assert.equal(isAchievementExperienceEnabled({ hostname: 'jacobheiner.github.io', search: '' }), true);
  assert.equal(isAchievementExperienceEnabled({ hostname: 'localhost', search: '' }), true);
  assert.equal(isAchievementExperienceEnabled({ hostname: 'jacobheiner.github.io', search: '?devPreview=achievement-celebration' }), true);
  assert.equal(isAchievementExperienceEnabled({ hostname: 'jacobheiner.github.io', search: '' }, true), true);
  assert.equal(isAchievementDevelopmentPreview({ hostname: 'jacobheiner.github.io', search: '?devPreview=achievement-celebration' }), true);
  assert.equal(isAchievementDevelopmentPreview({ hostname: 'localhost', search: '' }), true);
  assert.deepEqual(achievementReleaseConfiguration.legacyAwards, {
    'achievement-63': { enabled: true, cutoffAt: null },
    'achievement-64': { enabled: true, cutoffAt: null },
  });
  const profile = readFileSync(resolve(repo, 'src/ui/profile.ts'), 'utf8');
  const publicProfile = readFileSync(resolve(repo, 'src/ui/public-profile.ts'), 'utf8');
  const celebration = readFileSync(resolve(repo, 'src/ui/achievement-celebration.ts'), 'utf8');
  const release = readFileSync(resolve(repo, 'src/ui/release-notes.ts'), 'utf8');
  const shell = readFileSync(resolve(repo, 'src/ui/shell.ts'), 'utf8');
  assert.match(profile, /isAchievementExperienceEnabled\(\).*Achievements/s);
  assert.match(profile, /achievementCelebrationTesterMarkup\(\)/);
  assert.match(publicProfile, /isAchievementExperienceEnabled\(\).*pp689LoadShared/s);
  assert.match(celebration, /achievementReleaseConfiguration\.officialReleaseEnabled\s*\?\s*subscribeAchievementCelebrations/);
  assert.match(celebration, /showRecord\(simulated, true\)/);
  assert.match(release, /\['6\.12\.0', 'Achievement System Preview'/);
  assert.match(release, /Achievements, player levels, XP and collectible medals are now available for prelaunch testing!/);
  assert.match(release, /We're preparing for the official PlayPrint V7 release\. During this testing period, some achievement behavior may receive adjustments and improvements\./);
  assert.match(release, /Please report any unexpected behavior through the feedback feature\./);
  assert.match(shell, /readPref\('playprint\.lastWelcome', ''\) === version/);
  assert.match(shell, /writePref\('playprint\.lastWelcome', version\)/);
  assert.match(shell, /welcome\.message\.map/);
});

test('migration cannot run until the active account remote preferences have been restored', () => {
  assert.equal(isAchievementMigrationDataRestored('', 'account-a'), false);
  assert.equal(isAchievementMigrationDataRestored('account-a', 'account-b'), false);
  assert.equal(isAchievementMigrationDataRestored('account-a', 'account-a'), true);
  const source = readFileSync(resolve(repo, 'src/services/account-sync.ts'), 'utf8');
  assert.match(source, /pp680RestoredUid = u\.uid/);
  assert.match(source, /if \(!isAchievementMigrationDataRestored\(pp680RestoredUid, pp680Uid\)/);
  assert.match(source, /pp680RestoredUid !== auth\.currentUser\.uid[\s\S]*pp680Prepare\(auth\.currentUser as Account\)/);
});

test('group celebration bounds fit the measured available grid area at every requested batch size', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 10, 30].map(achievementCelebrationGridLayout), [
    'one', 'two', 'three', 'four', 'five', 'six', 'many', 'many', 'many',
  ]);
  for (const count of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30]) {
    for (const [width, height] of [[360, 390], [296, 320], [296, 185], [680, 475], [260, 220]]) {
      const grid = achievementCelebrationGridSpec(count, width, height, 6);
      assert.ok(grid.columns >= 1 && grid.columns <= count);
      assert.equal(grid.rows, Math.ceil(count / grid.columns));
      assert.ok(grid.medalSize >= 1);
      assert.equal(grid.scroll, false, `${count} medals fit ${width}x${height} without an inner scroll`);
      assert.ok(grid.columns * grid.medalSize + (grid.columns - 1) * grid.gap <= width, `${count} medal row fits measured width ${width}`);
      assert.ok(grid.rows * grid.medalSize + (grid.rows - 1) * grid.gap <= height, `${count} medal rows fit measured height ${height}`);
    }
  }
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(count => achievementCelebrationGridSpec(count, 680, 475, 6).columns), [1, 2, 3, 2, 3, 3]);
  for (const [width, height] of [[296, 320], [296, 185], [680, 475]]) {
    const exceptional = achievementCelebrationGridSpec(31, width, height, 6);
    assert.equal(exceptional.scroll, true);
    assert.ok(exceptional.columns * exceptional.medalSize + (exceptional.columns - 1) * exceptional.gap <= width);
    const visibleRows = Math.min(exceptional.rows, 4);
    assert.ok(visibleRows * exceptional.medalSize + (visibleRows - 1) * exceptional.gap <= height);
  }
});

test('group medal arrivals accelerate smoothly and adapt to batch size', () => {
  const delays30 = Array.from({ length: 30 }, (_, index) => achievementCelebrationArrivalDelay(index, 30));
  const delays6 = Array.from({ length: 6 }, (_, index) => achievementCelebrationArrivalDelay(index, 6));
  const intervals30 = delays30.slice(1).map((delay, index) => delay - delays30[index]);
  const intervals6 = delays6.slice(1).map((delay, index) => delay - delays6[index]);
  assert.equal(delays30[0], 0);
  assert.ok(intervals30.every((gap, index) => index === 0 || gap < intervals30[index - 1]));
  assert.ok(intervals6.every((gap, index) => index === 0 || gap < intervals6[index - 1]));
  assert.ok(delays30.at(-1) > delays6.at(-1));
  assert.ok(delays30.at(-1) + 430 <= 4800, 'large group arrival sequence stays capped');
  assert.ok(achievementCelebrationArrivalDelay(60, 61) > delays30.at(-1));
  assert.ok(achievementCelebrationArrivalDelay(60, 61) <= 4800);
});

test('medal collection stream accelerates smoothly and stays capped for large groups', () => {
  for (const count of [2, 6, 9, 15, 20, 30]) {
    const delays = Array.from({ length: count }, (_, index) => achievementCelebrationCollectionDelay(index, count));
    const intervals = delays.slice(1).map((delay, index) => delay - delays[index]);
    assert.equal(delays[0], 0);
    assert.ok(intervals.every((gap, index) => index === 0 || gap <= intervals[index - 1]));
  }
  assert.ok(achievementCelebrationCollectionDelay(5, 6) < achievementCelebrationCollectionDelay(29, 30));
  assert.ok(achievementCelebrationCollectionDelay(29, 30) <= 1320);
  assert.equal(achievementCelebrationCollectionDelay(0, 1), 0);
});

test('individual firework haptics build to a snap and diminish through trailing crackles', () => {
  const buildup = achievementIndividualHapticBuildup(1420);
  assert.deepEqual(buildup.map(step => step.pulse), [7, 10, 15, 21]);
  assert.ok(buildup.every((step, index) => index === 0 || step.at > buildup[index - 1].at));
  assert.ok(buildup.at(-1).at < 1420);
  assert.ok(achievementIndividualHapticImpact > buildup.at(-1).pulse);
  assert.deepEqual([...achievementIndividualHapticCrackles], [15, 34, 11, 45, 7]);
});

test('tiered medals use the approved adaptive ten-metal sequences', () => {
  const expected = {
    5: ['bronze', 'silver', 'gold', 'obsidian', 'iridescent'],
    6: ['bronze', 'silver', 'gold', 'amethyst', 'obsidian', 'iridescent'],
    7: ['bronze', 'silver', 'gold', 'emerald', 'amethyst', 'obsidian', 'iridescent'],
    8: ['bronze', 'silver', 'gold', 'titaniumBlue', 'emerald', 'amethyst', 'obsidian', 'iridescent'],
    9: ['bronze', 'silver', 'gold', 'platinum', 'titaniumBlue', 'emerald', 'amethyst', 'obsidian', 'iridescent'],
    10: ['bronze', 'silver', 'gold', 'roseGold', 'platinum', 'titaniumBlue', 'emerald', 'amethyst', 'obsidian', 'iridescent'],
  };
  for (const [count, sequence] of Object.entries(expected)) assert.deepEqual(tierMetalSequence(Number(count)), sequence);
});

test('individual entrance uses one monotonic Y turn and cancels at an equivalent transition-free resting transform', () => {
  const badgeStyles = readFileSync(resolve('styles/achievements.css'), 'utf8');
  const badgeSource = readFileSync(resolve('src/ui/achievement-badge.ts'), 'utf8');
  const celebrationSource = readFileSync(resolve('src/ui/achievement-celebration.ts'), 'utf8');
  const frames = achievementIndividualEntranceTurnFrames();
  const angles = frames.map(frame => Number(frame.transform.match(/rotateY\((-?\d+(?:\.\d+)?)deg\)/)?.[1]));
  assert.equal(achievementIndividualEntranceDurationMs, 1420);
  assert.deepEqual(angles, [0, 1440, 1728, 1788, 1800]);
  assert.ok(angles.every((angle, index) => index === 0 || angle > angles[index - 1]), 'turn only advances in one direction');
  assert.deepEqual(frames.map(frame => frame.offset), [0, .65, .88, .96, 1]);
  let canceledAt = '';
  const restingStyle = { transition: 'transform 300ms', transform: 'matrix3d(entrance frame)' };
  settleIndividualEntranceTransform(restingStyle, () => { canceledAt = `${restingStyle.transition}|${restingStyle.transform}`; }, 'rotateY(0deg)');
  assert.equal(canceledAt, 'none|rotateY(0deg)', 'disable interpolation and install the equivalent forward pose before removing the WAAPI effect');
  assert.equal(restingStyle.transform, 'rotateY(0deg)');
  const badge3dRule = badgeStyles.match(/\.ppBadge3d\s*\{([^}]+)\}/)?.[1] || '';
  assert.match(badge3dRule, /transform-style:\s*preserve-3d/);
  assert.doesNotMatch(badge3dRule, /filter\s*:/, 'filter flattening must stay outside the 3D element');
  assert.match(badgeStyles, /\.ppBadgeFaceBack\s*\{\s*transform:\s*rotateY\(180deg\) translateZ\(3px\)/);
  assert.doesNotMatch(badgeStyles, /ppMedalTurnIn|ppMedalScaleIn|@keyframes ppMedal/);
  assert.match(badgeStyles, /\.ppBadgeEntranceTurn\s*\{[^}]*transition:\s*none/);
  assert.match(celebrationSource, /entranceTurn\.animate\(achievementIndividualEntranceTurnFrames\(\)/);
  assert.match(celebrationSource, /entranceScale\.animate\(/);
  assert.match(celebrationSource, /settleIndividualEntranceTransform\(entranceTurn\.style,[\s\S]*?'rotateY\(0deg\)'\)/);
  assert.match(celebrationSource, /settleIndividualEntranceTransform\(entranceScale\.style,[\s\S]*?'scale\(1\)'\)/);
  assert.match(celebrationSource, /entranceAnimations\.forEach\(animation => animation\.cancel\(\)\)/);
  assert.doesNotMatch(celebrationSource, /animationstart|animationend|animationcancel|entranceTimer/);
  assert.match(celebrationSource, /ppCelebrationEntranceFinished/);
  assert.match(celebrationSource, /haptics\?\.start\(achievementIndividualEntranceDurationMs\)/);
  assert.match(celebrationSource, /haptics\?\.impact\(\)/);
  assert.match(celebrationSource, /haptics\?\.crackles\(\)/);
  assert.match(badgeStyles, /\.ppBadgeStage:focus[^}]*outline: none/);
  assert.match(badgeStyles, /\.ppGroupMedalButton:focus-visible[^}]*outline: 2px solid/);
  assert.match(badgeStyles, /\.ppAchievementGroupedDialog \.ppGroupMedalButton[^}]*margin:\s*0[^}]*padding:\s*0[^}]*border:\s*0/);
  assert.match(badgeStyles, /data-metal='iridescent'/);
  assert.match(badgeSource, /side === 'back'[\s\S]*ppBadgeReverseRelief/);
  assert.doesNotMatch(badgeSource, /ppBadgeEngravedLogo/);
  assert.match(badgeSource, /stage\?\.focus/);
});

test('rounded 3D face and depth layers clip the initial identity transform consistently', () => {
  const badgeStyles = readFileSync(resolve('styles/achievements.css'), 'utf8');
  const faceRule = badgeStyles.match(/\.ppBadgeFace\s*\{([^}]+)\}/)?.[1] || '';
  const faceInsetRule = badgeStyles.match(/\.ppBadgeFace::before\s*\{([^}]+)\}/)?.[1] || '';
  const depthRule = badgeStyles.match(/\.ppBadge3d::before\s*\{([^}]+)\}/)?.[1] || '';
  assert.match(faceRule, /border-radius:\s*18%/);
  assert.match(faceRule, /overflow:\s*hidden/);
  assert.match(faceInsetRule, /border-radius:\s*16%/);
  assert.match(depthRule, /border-radius:\s*18%/);
  assert.match(depthRule, /overflow:\s*hidden/);
  assert.match(depthRule, /clip-path:\s*var\(--ppBadgeClip\)/);
  assert.match(badgeStyles, /\.ppBadge3d\s*\{[^}]*transform-style:\s*preserve-3d/);
});

test('grouped celebrations size from the opened grid box and preserve inspectable controls without labels', () => {
  const source = readFileSync(resolve('src/ui/achievement-celebration.ts'), 'utf8');
  assert.match(source, /const bounds = grid\.getBoundingClientRect\(\)/);
  assert.match(source, /achievementCelebrationGridSpec\(buttons\.length, bounds\.width, bounds\.height, gap\)/);
  assert.match(source, /new ResizeObserver\(layout\)/);
  assert.match(source, /aria-label="Inspect \$\{esc\(label\)\}"/);
  assert.doesNotMatch(source, /ppGroupMedalLabel|ppGroupMedalTile/);
  assert.match(source, /data-celebration-continue disabled/);
  assert.match(source, /if \(continueButton\) \{\s*continueButton\.disabled = false/);
  assert.doesNotMatch(source, /data-celebration-reveal/);
  assert.match(source, /dismissingCelebrations\.has\(dialog\)/);
  assert.match(source, /acknowledged = await acknowledgeAchievementCelebration/);
  assert.match(source, /captureFlightMedals\(dialog, grouped\)/);
  assert.match(source, /if \(dialog\.open\) dialog\.close\(\);\s*void playCollectionFlights/);
  assert.match(source, /.ppAchievementFlightLayer/);
  assert.match(source, /pointerEvents = 'none'/);
  assert.match(source, /achievementCelebrationCollectionDelay\(index, medals\.length\)/);
});

test('celebration haptics follow the individual WAAPI lifecycle, respect reduced motion, and cancel on interruption', () => {
  const source = readFileSync(resolve('src/ui/achievement-celebration.ts'), 'utf8');
  assert.match(source, /prefers-reduced-motion: reduce/);
  assert.match(source, /haptics\?\.start\(achievementIndividualEntranceDurationMs\)/);
  assert.match(source, /haptics\?\.impact\(\)/);
  assert.match(source, /haptics\?\.crackles\(\)/);
  assert.match(source, /navigator\.vibrate\(0\)/);
  assert.match(source, /visibilitychange/);
  assert.match(source, /if \(started && supported\)/);
  assert.match(source, /if \(index < 6 && typeof navigator\.vibrate === 'function'\)/, 'group haptics keep the prior six-medal pattern');
});

test('tiered badge artwork and reverse surfaces use the selected matching metal without modifying source art', () => {
  const styles = readFileSync(resolve(repo, 'styles/achievements.css'), 'utf8');
  const tierArtwork = styles.match(/\.ppAchievementBadge\[data-metal-family='tiered'\] \.ppBadgeArtwork,[\s\S]*?\{([^}]+)\}/);
  assert.ok(tierArtwork, 'tiered badges have a dedicated artwork treatment');
  assert.match(tierArtwork[1], /mix-blend-mode:\s*multiply/);
  assert.doesNotMatch(tierArtwork[1], /invert\(/);
  assert.match(styles, /\.ppBadge3d\[data-metal-family='tiered'\] \.ppBadgeFace::before/);
  assert.match(styles, /repeating-linear-gradient\(112deg/);
  assert.match(styles, /--ppBadgeLightX/);
  assert.match(styles, /\.ppBadgeReverseRelief/);
  for (const asset of ['assets/achievements/001.png', 'assets/achievements/064.png']) {
    assert.ok(readFileSync(resolve(repo, asset)).byteLength > 0, `${asset} remains available and untouched`);
  }
});

test('approved unlimited level formula meets every published threshold and preserves XP carryover', () => {
  const thresholds = [
    [1, 0], [2, 500], [3, 1100], [4, 1800], [5, 2600], [6, 3500], [7, 4500],
    [8, 5600], [9, 6800], [10, 8100], [15, 16100], [20, 26600], [25, 39600],
    [30, 55100], [50, 142100], [100, 534600],
  ];
  for (const [level, xp] of thresholds) {
    assert.equal(totalXPForLevel(level), xp, `level ${level} threshold`);
    assert.equal(playerLevelProgress(xp).level, level, `level ${level} at threshold`);
    if (level > 1) assert.equal(playerLevelProgress(xp - 1).level, level - 1, `one XP before level ${level}`);
    assert.equal(playerLevelProgress(xp).xpTowardNextLevel, 0, `level ${level} starts at zero progress`);
  }
  assert.deepEqual([1, 2, 3, 4, 5, 10, 20, 50, 100].map(xpForNextLevel), [500, 600, 700, 800, 900, 1400, 2400, 5400, 10400]);
  assert.equal(playerLevelProgress(0).level, 1);
  assert.equal(playerLevelProgress(125).level, 1);
  assert.equal(playerLevelProgress(499).level, 1);
  assert.equal(playerLevelProgress(500).level, 2);
  assert.equal(playerLevelProgress(501).xpTowardNextLevel, 1);
  assert.equal(playerLevelProgress(1099).level, 2);
  assert.equal(playerLevelProgress(1100).level, 3);
  assert.equal(playerLevelProgress(2599).level, 4);
  assert.equal(playerLevelProgress(2600).level, 5);
  assert.deepEqual(playerLevelProgress(4750), {
    level: 7,
    lifetimeXP: 4750,
    xpTowardNextLevel: 250,
    xpRequiredForNextLevel: 1100,
    remainingXP: 850,
    progressPercent: 250 / 1100 * 100,
  });
  assert.equal(playerLevelProgress(8100).level, 10);
  assert.equal(playerLevelProgress(26600).level, 20);
  assert.equal(playerLevelProgress(142100).level, 50);
  assert.equal(playerLevelProgress(534600).level, 100);
  const veryHighXP = 1_000_000_000_000;
  const veryHigh = playerLevelProgress(veryHighXP);
  assert.ok(veryHigh.level > 100);
  assert.ok(totalXPForLevel(veryHigh.level) <= veryHighXP);
  assert.ok(totalXPForLevel(veryHigh.level + 1) > veryHighXP);
  assert.ok(veryHigh.progressPercent >= 0 && veryHigh.progressPercent < 100);
});

test('all personal and public progression UI uses the centralized level calculation', () => {
  const achievements = readFileSync(resolve('src/ui/achievements.ts'), 'utf8');
  const personalProfile = readFileSync(resolve('src/ui/profile.ts'), 'utf8');
  const publicProfile = readFileSync(resolve('src/ui/public-profile.ts'), 'utf8');
  assert.match(achievements, /playerLevelProgress\(Math\.max\(0, lifetimeXP!\)\)\.level/);
  assert.match(achievements, /playerLevelProgress\(Math\.max\(0, lifetimeXP!\)\)\.progressPercent/);
  assert.match(achievements, /const level = playerLevelProgress\(state\.lifetimeXP\)/);
  assert.match(personalProfile, /avatarProgressMarkup\(/);
  assert.match(personalProfile, /levelIndicatorMarkup\(/);
  assert.match(publicProfile, /avatarProgressMarkup\(/);
  assert.match(publicProfile, /levelIndicatorMarkup\(/);
});

test('development celebration previews bypass activity, XP, and acknowledgement writes', () => {
  const source = readFileSync(resolve('src/ui/achievement-celebration.ts'), 'utf8');
  const preview = source.match(/function startPreview\(\) \{([\s\S]*?)\n\}/)?.[1] || '';
  const continueFlow = source.match(/async function continueCelebration\([\s\S]*?\n\}/)?.[0] || '';
  assert.match(preview, /showRecord\(simulated, true\)/);
  assert.doesNotMatch(preview, /recordAchievementActivity|acknowledgeAchievementCelebration|claimAchievementCelebration/);
  assert.match(continueFlow, /let acknowledged = preview/);
  assert.match(continueFlow, /if \(!preview\) acknowledged = await acknowledgeAchievementCelebration/);
  assert.doesNotMatch(continueFlow, /recordAchievementActivity|applyXPRewards/);
});

test('profile ring uses one continuous clockwise arc for zero through full progress', () => {
  const track = avatarRingGeometry(0);
  assert.equal(track.fillLength, 0);
  assert.ok(Math.abs(track.circumference - 2 * Math.PI * 38) < 1e-12);
  assert.ok(Math.abs(track.visibleArc / track.circumference - 5 / 6) < 1e-12);
  assert.equal(track.rotationDegrees, 120);
  for (const percent of [25, 50, 75, 100]) {
    const ring = avatarRingGeometry(percent);
    assert.ok(Math.abs(ring.fillLength / ring.visibleArc - percent / 100) < 1e-12);
    assert.ok(Math.abs(ring.remainingLength + ring.fillLength - ring.circumference) < 1e-12);
  }
  assert.equal(avatarRingGeometry(-50).fillLength, 0);
  assert.ok(Math.abs(avatarRingGeometry(150).fillLength - track.visibleArc) < 1e-12);
});

test('collection filters preserve every earned tier and hide undiscovered hidden and super secret details', () => {
  let state = emptyAchievementState();
  state = reduceAchievementActivity(state, {
    id: 'review-progress', occurredAt: 100,
    progress: { 'achievement-1': 18 }, baseRewards: 50,
  }).state;
  state = reduceAchievementActivity(state, {
    id: 'perfect-review', occurredAt: 200, unlock: ['achievement-21'],
  }).state;
  const inProgress = buildAchievementCards(state, 'inProgress');
  const critic = inProgress.find(card => card.achievementId === 'achievement-1');
  assert.equal(critic.requirement, 'Review 25 different games');
  assert.equal(critic.progress, 18);
  assert.equal(critic.target, 25);
  assert.equal(critic.remaining, 7);
  assert.equal(critic.xp, 250);
  assert.equal(critic.artworkPath, 'assets/achievements/001.png');
  const all = buildAchievementCards(state, 'all');
  const criticProgress = all.find(card => card.key === 'achievement-1:progress');
  assert.equal(criticProgress.earnedTier, 3);
  const firstCompleted = all.findIndex(card => card.kind === 'completed');
  const lastUnfinished = all.findLastIndex(card => card.kind !== 'completed');
  assert.ok(firstCompleted > lastUnfinished, 'All places unfinished entries before completed entries');

  const completed = buildAchievementCards(state, 'completed');
  assert.deepEqual(completed.filter(card => card.achievementId === 'achievement-1').map(card => card.tier), [1, 2, 3]);
  const flawless = completed.find(card => card.achievementId === 'achievement-21');
  assert.equal(flawless.name, 'Flawless');
  assert.equal(flawless.xp, undefined);
  assert.ok(all.some(card => card.kind === 'hiddenPlaceholder'));
  assert.equal(all.some(card => card.achievementId === 'achievement-20'), false);
  assert.equal(all.some(card => card.achievementId === 'achievement-63'), false);
  assert.equal(earnedNonlegacyFamilyCount(state), 2);
});

test('unfinished achievement sorting uses next-milestone percentages and keeps hidden entries after known goals', () => {
  const state = emptyAchievementState();
  state.progress['achievement-1'] = 22;
  state.earned['achievement-1'] = { earnedAt: 1, tiers: [1, 2, 3], legacy: false };
  state.progress['achievement-2'] = 9;
  state.earned['achievement-2'] = { earnedAt: 2, tiers: [1], legacy: false };
  const all = buildAchievementCards(state, 'all');
  const activeNames = all.filter(card => card.kind === 'progress' && (card.progress || 0) > 0).map(card => card.name);
  assert.deepEqual(activeNames.slice(0, 2), ['Words of Wisdom', 'The Critic'], '90% progress sorts above 88% even with a smaller raw count');
  const inProgress = buildAchievementCards(state, 'inProgress');
  assert.deepEqual(inProgress.slice(0, 2).map(card => card.name), ['Words of Wisdom', 'The Critic']);
  const hiddenIndex = all.findIndex(card => card.kind === 'hiddenPlaceholder');
  const knownZeroIndex = all.findIndex(card => card.kind === 'progress' && !(card.progress || 0));
  assert.ok(hiddenIndex > knownZeroIndex, 'generic hidden entries follow known zero-progress goals');
  assert.ok(all.findIndex(card => card.kind === 'completed') > hiddenIndex, 'earned entries remain at the bottom of All');
});

test('Medal Gallery projection shows only the highest earned tier without changing owned tiers', () => {
  const state = emptyAchievementState();
  state.earned['achievement-1'] = { earnedAt: 1, tiers: [1, 2, 3], legacy: false };
  state.earned['achievement-2'] = { earnedAt: 2, tiers: [1, 2], legacy: false };
  state.earned['achievement-21'] = { earnedAt: 3, tiers: [], legacy: false };
  state.earned['achievement-64'] = { earnedAt: 4, tiers: [], legacy: true, verifiedAt: 4 };
  const completed = buildAchievementCards(state, 'completed');
  const gallery = highestEarnedGalleryCards(completed);
  assert.deepEqual(gallery.map(card => [card.achievementId, card.tier]), [
    ['achievement-1', 3], ['achievement-2', 2], ['achievement-21', undefined], ['achievement-64', undefined],
  ]);
  assert.deepEqual(state.earned['achievement-1'].tiers, [1, 2, 3], 'gallery projection leaves every owned tier intact');
  assert.equal(completed.filter(card => card.achievementId === 'achievement-1').length, 3, 'tier history remains fully available');
});

test('achievement interface keeps stationary controls and limits viewer navigation to earned gallery tiers', () => {
  const collectionSource = readFileSync(resolve('src/ui/achievements.ts'), 'utf8');
  const badgeSource = readFileSync(resolve('src/ui/achievement-badge.ts'), 'utf8');
  const styles = readFileSync(resolve('styles/achievements.css'), 'utf8');
  assert.match(collectionSource, /\$\{levelCard\(state\)\}\$\{galleryButton\}<div class="ppAchievementSummary"/);
  assert.match(collectionSource, /count\} \/ 59 achievements/);
  assert.match(collectionSource, /achievementCardProgressPercent|buildAchievementCards\(state, value\)/);
  assert.match(collectionSource, /prefers-reduced-motion: reduce/);
  assert.match(collectionSource, /familyTiers[\s\S]*earned\.filter/);
  assert.doesNotMatch(collectionSource, /\$\{artwork\(card, true, familyTiers\)\}<span>/, 'gallery controls stay free of visible name and tier labels');
  assert.match(collectionSource, /outgoing\.animate\([\s\S]*direction \* 18/);
  assert.match(collectionSource, /list\.animate\([\s\S]*direction \* 18/);
  assert.match(badgeSource, /hasTierNavigation = !!definition\.milestones && !!earnedTiers && earnedTiers\.length > 1/);
  assert.match(badgeSource, /Previous earned tier/);
  assert.match(badgeSource, /Next earned tier/);
  assert.match(badgeSource, /selectedMedal\.requirement/);
  assert.match(badgeSource, /currentStage\.outerHTML = stageMarkup/);
  assert.match(styles, /ppBadgeTierNavigable \.ppBadge3d/);
});

test('public progression snapshots omit hidden progress and unverified legacy claims', () => {
  const state = emptyAchievementState();
  state.lifetimeXP = 500;
  state.progress['achievement-1'] = 4;
  state.progress['achievement-21'] = 1;
  state.earned['achievement-21'] = { earnedAt: 20, tiers: [], legacy: false };
  state.earned['achievement-64'] = { earnedAt: 10, tiers: [], legacy: true };
  const snapshot = buildPublicAchievementSnapshot(state);
  assert.equal(snapshot.lifetimeXP, 500);
  assert.equal(Object.hasOwn(snapshot, 'progress'), false);
  assert.ok(snapshot.earned['achievement-21']);
  assert.equal(snapshot.earned['achievement-64'], undefined);
  assert.equal(Object.hasOwn(snapshot, 'rarity'), false);

  state.earned['achievement-64'].verifiedAt = 30;
  assert.equal(buildPublicAchievementSnapshot(state).earned['achievement-64'].legacy, true);
});

test('public achievement sharing follows existing section visibility and projects only approved fields', async () => {
  const values = new Map();
  const stateRef = 'apps/playprint/users/player-1/achievementState/summary';
  values.set(stateRef, {
    ...emptyAchievementState(),
    lifetimeXP: 900,
    progress: { 'achievement-1': 4, 'achievement-21': 1 },
  });
  const fs = {
    doc: (_db, ...parts) => ({ path: parts.join('/') }),
    runTransaction: async (_db, body) => body({
      get: async ref => ({ exists: () => values.has(ref.path), data: () => values.get(ref.path) }),
      set: (ref, value) => values.set(ref.path, value),
    }),
  };
  await syncProfileSection(fs, {}, 'player-1', 'achievements', 'public');
  const shared = values.get('apps/playprint/profileSections/player-1/sections/achievements');
  assert.equal(shared.audience, 'public');
  assert.equal(shared.content.progression.lifetimeXP, 900);
  assert.equal(Object.hasOwn(shared.content.progression, 'progress'), false);
  assert.equal(shared.content.progression.rarity, undefined);

  await syncProfileSection(fs, {}, 'player-1', 'achievements', 'private');
  assert.equal(values.get('apps/playprint/profileSections/player-1/sections/achievements').audience, 'private');
});

test('public collections render earned achievements only and do not expose legacy snapshot progress', () => {
  const source = readFileSync(resolve(repo, 'src/ui/achievements.ts'), 'utf8');
  const stateProjection = source.match(/export function sharedAchievementState\([\s\S]*?\n\}/)?.[0] || '';
  const renderer = source.match(/export function achievementCollectionMarkup\([\s\S]*?\n\}/)?.[0] || '';
  assert.match(stateProjection, /progress:\s*\{\}/);
  assert.match(renderer, /const publicOnly = !!options\.publicId/);
  assert.match(renderer, /filter = publicOnly \? 'completed' : filter/);
  assert.match(renderer, /publicOnly \? '' : `<div class="ppAchievementFilters"/);
  assert.match(renderer, /if \(options\.gallery\)/);
});

test('one first review plus Critic tier awards 125 XP and tier jumps pay each reached milestone once', () => {
  const first = reduceAchievementActivity(emptyAchievementState(), {
    id: 'review:game-a',
    occurredAt: 100,
    progress: { 'achievement-1': 1 },
    baseRewards: 50,
  });
  assert.equal(first.state.lifetimeXP, 125);
  assert.deepEqual(first.state.earned['achievement-1'].tiers, [1]);
  assert.equal(playerLevelProgress(first.state.lifetimeXP).level, 1);

  const allTiers = reduceAchievementActivity(emptyAchievementState(), {
    id: 'review-batch',
    occurredAt: 100,
    progress: { 'achievement-1': 1000 },
  });
  assert.equal(allTiers.rewards.reduce((sum, reward) => sum + reward.xp, 0), 5825);
  assert.deepEqual(allTiers.state.earned['achievement-1'].tiers, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('canonical account dimensions deduplicate simultaneous genres, platforms, decades, and release years', () => {
  let state = emptyAchievementState();
  const sameGenreA = reduceAchievementActivity(state, {
    id: 'dimension-device-a', occurredAt: 100,
    uniqueDimensions: { genres: [' Action  Adventure '], platforms: ['48'], decades: [1990], releaseYears: [1998], releaseDates: ['1998-01-02'] },
  });
  const sameGenreB = reduceAchievementActivity(sameGenreA.state, {
    id: 'dimension-device-b', occurredAt: 101,
    uniqueDimensions: { genres: ['action adventure'], platforms: ['48'], decades: [1990], releaseYears: [1998], releaseDates: ['1998-01-02'] },
  });
  assert.equal(sameGenreB.state.progress['achievement-9'], 1);
  assert.equal(sameGenreB.state.progress['achievement-10'], 1);
  assert.equal(sameGenreB.state.progress['achievement-11'], 1);
  assert.equal(sameGenreB.state.earned['achievement-9'], undefined);
  assert.equal(sameGenreB.state.earned['achievement-10'], undefined);
  assert.equal(sameGenreB.state.earned['achievement-11'], undefined);

  const next = reduceAchievementActivity(sameGenreB.state, {
    id: 'dimension-device-c', occurredAt: 102,
    uniqueDimensions: { genres: ['puzzle'], platforms: ['130'], decades: [1980], releaseYears: [1968], releaseDates: ['1968-01-02'] },
  });
  assert.equal(next.state.progress['achievement-9'], 2);
  assert.equal(next.state.progress['achievement-10'], 2);
  assert.equal(next.state.progress['achievement-11'], 2);
  assert.deepEqual(next.state.earned['achievement-9'].tiers, [1]);
  assert.deepEqual(next.state.earned['achievement-10'].tiers, [1]);
  assert.deepEqual(next.state.earned['achievement-11'].tiers, [1]);
  assert.ok(next.state.earned['achievement-41'], 'release year range is evaluated from transactionally merged dimensions');
  assert.equal(next.state.lifetimeXP, 475);
  state = reduceAchievementActivity(next.state, {
    id: 'dimension-device-c-retry', occurredAt: 103,
    uniqueDimensions: { genres: ['puzzle'], platforms: ['130'], decades: [1980], releaseYears: [1968], releaseDates: ['1968-01-02'] },
  }).state;
  assert.equal(state.progress['achievement-9'], 2);
  assert.equal(state.lifetimeXP, 475);
});

test('Generational Divide respects 29, 30, and 31 year metadata boundaries', () => {
  const evaluate = difference => {
    let state = reduceAchievementActivity(emptyAchievementState(), {
      id: `generation-old-${difference}`, occurredAt: 1,
      uniqueDimensions: { releaseYears: [1990], releaseDates: ['1990-06-01'] },
    }).state;
    const result = reduceAchievementActivity(state, {
      id: `generation-new-${difference}`, occurredAt: 2,
      uniqueDimensions: { releaseYears: [1990 + difference], releaseDates: [`${1990 + difference}-06-01`] },
    });
    state = result.state;
    return Boolean(state.earned['achievement-41']);
  };
  assert.equal(evaluate(29), false);
  assert.equal(evaluate(30), true);
  assert.equal(evaluate(31), true);
});

test('metadata evaluators use distinct canonical genres, supported platforms, and accurate decades', () => {
  const review = (id, meta) => achievementSignalsForPreferenceChange(
    'playprint.reviews.v1', '[]', JSON.stringify([{ id, gameId: id, saved: Date.UTC(2024, 0, 1), overall: 80 }]),
    { 'playprint.igdbCatalog': JSON.stringify([{ id, meta }]) },
  ).find(signal => signal.id === `review:${id}`);
  const first = review('g1', {
    genres: [' Action ', 'ACTION'], genreDetails: [{ id: 8, name: 'Action' }, { id: 8, name: 'ACTION' }],
    platforms: ['Nintendo Switch'], platformDetails: [{ id: 130, name: 'Nintendo Switch' }], released: '1989-12-31',
  });
  const next = review('g2', {
    genres: ['action', 'Puzzle'], platforms: ['Nintendo Switch 2'], released: '1990-01-01',
  });
  assert.deepEqual(first.uniqueDimensions.genres, ['action']);
  assert.deepEqual(first.uniqueDimensions.platforms, ['130']);
  assert.deepEqual(first.uniqueDimensions.decades, [198]);
  assert.deepEqual(next.uniqueDimensions.decades, [199]);
  assert.deepEqual(next.uniqueDimensions.platforms, ['nintendo switch 2']);
  assert.deepEqual(review('g3', {}).uniqueDimensions.decades, []);

  let state = emptyAchievementState();
  state = reduceAchievementActivity(state, { ...first, id: 'review:g1' }).state;
  state = reduceAchievementActivity(state, { ...next, id: 'review:g2' }).state;
  assert.equal(state.progress['achievement-9'], 2);
  assert.equal(state.progress['achievement-10'], 2);
  assert.equal(state.progress['achievement-11'], 2);
  assert.ok(state.earned['achievement-11']);
});

test('indie, old school, recent release, birth year, franchise, and developer evaluators require reliable metadata', () => {
  const makeSignals = (id, saved, meta, preferences = {}) => achievementSignalsForPreferenceChange(
    'playprint.reviews.v1', '[]', JSON.stringify([{ id, gameId: id, saved, overall: 80 }]),
    { 'playprint.igdbCatalog': JSON.stringify([{ id, meta }]), ...preferences },
  );
  const day = value => Date.parse(value + 'T00:00:00Z');
  const indie = makeSignals('indie1', day('2024-01-01'), { genres: ['Indie'] });
  assert.equal(indie.find(signal => signal.id === 'indie-game:indie1')?.progress['achievement-12'], 1);
  assert.equal(makeSignals('unknown', day('2024-01-01'), { genres: ['Adventure'] }).some(signal => signal.progress?.['achievement-12']), false);

  const oldAtAnniversary = makeSignals('old-a', day('2020-01-01'), { released: '2000-01-01' });
  const oldAfterAnniversary = makeSignals('old-b', day('2020-01-02'), { released: '2000-01-01' });
  assert.equal(oldAtAnniversary.some(signal => signal.progress?.['achievement-13']), false);
  assert.equal(oldAfterAnniversary.some(signal => signal.progress?.['achievement-13']), true);
  assert.equal(makeSignals('old-missing', day('2024-01-01'), {}).some(signal => signal.progress?.['achievement-13']), false);

  const releaseTime = Date.parse('2024-01-01T12:00:00Z');
  const exactRelease = { released: '2024-01-01', releaseDatePrecision: 'timestamp', releaseTimestamp: releaseTime };
  assert.deepEqual(makeSignals('early-exact', releaseTime + 6 * 60 * 60 * 1000, exactRelease)
    .flatMap(signal => signal.unlock || []), ['achievement-20', 'achievement-38']);
  assert.equal(makeSignals('early-before', releaseTime - 1, exactRelease).some(signal => signal.unlock?.includes('achievement-20')), true, 'release-day eligibility is calendar based, not timestamp based');
  assert.equal(makeSignals('early-late', releaseTime + 24 * 60 * 60 * 1000 + 1, exactRelease).some(signal => signal.unlock?.includes('achievement-20')), false);
  assert.equal(makeSignals('date-only-day', day('2024-01-01') + 12 * 60 * 60 * 1000, { released: '2024-01-01' }).some(signal => signal.unlock?.includes('achievement-38')), true);
  assert.equal(makeSignals('date-only-valid', day('2024-01-02'), { released: '2024-01-01' }).some(signal => signal.unlock?.includes('achievement-38')), true);
  assert.equal(makeSignals('date-only-late', day('2024-01-08'), { released: '2024-01-01' }).some(signal => signal.unlock?.includes('achievement-38')), false);

  const birthYear = makeSignals('born-before', day('2024-01-01'), { released: '1997-06-01' }, { 'playprint.birthYear': '1998' });
  assert.deepEqual(birthYear.flatMap(signal => signal.unlock || []), ['achievement-37']);
  assert.equal(makeSignals('same-birth-year', day('2024-01-01'), { released: '1998' }, { 'playprint.birthYear': '1998' }).some(signal => signal.unlock?.includes('achievement-37')), false);

  const related = makeSignals('related-game', day('2024-01-01'), {
    franchiseDetails: [{ id: 77, name: 'Series' }], franchises: ['Unrelated Collection'],
    developerDetails: [{ id: 88, name: 'Studio' }], developers: ['Publisher must not be used'],
  });
  assert.deepEqual(related.map(signal => signal.metadataGroup).filter(Boolean), [
    { type: 'franchise', identity: 'franchise:igdb:77', gameId: 'related-game' },
    { type: 'developer', identity: 'developer:igdb:88', gameId: 'related-game' },
  ]);
});

test('franchise and developer counts are transactional by identity and unique reviewed game', () => {
  let state = emptyAchievementState();
  let unlocks = [];
  for (let index = 1; index <= 10; index += 1) {
    const result = reduceAchievementActivity(state, {
      id: `developer-${index}`, occurredAt: index,
      metadataGroup: { type: 'developer', identity: 'developer:igdb:8', gameId: `game-${index}` },
    });
    state = result.state;
    unlocks = [...unlocks, ...result.unlocks.map(item => item.achievementId)];
  }
  assert.equal(state.metadataGroups['developer:developer:igdb:8'], 10);
  assert.ok(unlocks.includes('achievement-43'));

  for (let index = 1; index <= 5; index += 1) state = reduceAchievementActivity(state, {
    id: `franchise-${index}`, occurredAt: index,
    metadataGroup: { type: 'franchise', identity: 'franchise:igdb:77', gameId: `series-game-${index}` },
  }).state;
  assert.ok(state.earned['achievement-42']);
});

test('review edits can unlock new criteria without replaying review XP or unique-review progress', () => {
  const before = [{ id: 'game-1', gameId: 'game-1', saved: 100, overall: 80, note: '' }];
  const after = [{ ...before[0], saved: 200, overall: 100, note: 'Good game' }];
  const signals = achievementSignalsForPreferenceChange(
    'playprint.reviews.v1', JSON.stringify(before), JSON.stringify(after),
    { 'playprint.igdbCatalog': JSON.stringify([{ id: 'game-1', meta: { genres: ['Action'], platforms: ['PC'], released: '2020-01-01' } }]) },
  );
  assert.equal(signals.some(signal => signal.baseRewards), false);
  assert.equal(signals.some(signal => signal.progress?.['achievement-1']), false);
  assert.ok(signals.some(signal => signal.progress?.['achievement-2'] === 1));
  assert.ok(signals.some(signal => signal.unlock?.includes('achievement-21')));
  assert.ok(signals.some(signal => signal.unlock?.includes('achievement-53')));
});

test('review metadata signals carry canonical dimensions for transactional account deduplication', () => {
  const before = [{ id: 'game-1', gameId: 'game-1', saved: Date.UTC(2020, 0, 1), overall: 80, note: 'Review' }];
  const after = [...before, { id: 'game-2', gameId: 'game-2', saved: Date.UTC(2022, 0, 1), overall: 80, note: '' }];
  const metadata = [
    { id: 'game-1', meta: { genres: ['Action'], platforms: ['PC'], released: '2000-01-01' } },
    { id: 'game-2', meta: { genres: ['action', 'Strategy'], platforms: ['PC', 'Switch'], released: '2001-01-01' } },
  ];
  const signals = achievementSignalsForPreferenceChange(
    'playprint.reviews.v1', JSON.stringify(before), JSON.stringify(after),
    { 'playprint.igdbCatalog': JSON.stringify(metadata) },
  );
  const review = signals.find(signal => signal.id === 'review:game-2');
  assert.equal(signals.length, 2);
  assert.equal(review.baseRewards, 50);
  assert.deepEqual(review.uniqueDimensions.genres, ['action', 'strategy']);
  assert.deepEqual(review.uniqueDimensions.platforms, ['pc', 'switch']);
  assert.deepEqual(review.uniqueDimensions.decades, [200]);
  assert.deepEqual(review.uniqueDimensions.releaseYears, [2001]);
  assert.equal(review.progress['achievement-11'], undefined);
  assert.equal(review.progress['achievement-13'], undefined);
  assert.ok(signals.some(signal => signal.progress?.['achievement-13'] === 1));
});

test('metadata refresh re-evaluates only affected retained reviews with stable reward IDs', () => {
  const reviews = JSON.stringify([
    { id: 'game-a', gameId: 'game-a', saved: Date.UTC(2024, 0, 1), overall: 80 },
    { id: 'game-b', gameId: 'game-b', saved: Date.UTC(2024, 0, 2), overall: 80 },
  ]);
  const before = JSON.stringify([{ id: 'game-a', meta: { genres: ['Action'] } }]);
  const after = JSON.stringify([
    { id: 'game-a', meta: { genres: ['Action'] } },
    { id: 'game-b', meta: { genres: ['Indie'], released: '2000-01-01' } },
  ]);
  const signals = achievementSignalsForPreferenceChange('playprint.igdbCatalog', before, after, { 'playprint.reviews.v1': reviews });
  assert.ok(signals.some(signal => signal.id === 'indie-game:game-b' && signal.progress['achievement-12'] === 1));
  assert.ok(signals.some(signal => signal.id === 'old-school-game:game-b' && signal.progress['achievement-13'] === 1));
  assert.equal(signals.some(signal => signal.details?.gameId === 'game-a'), false);
  assert.equal(achievementSignalsForPreferenceChange('playprint.igdbCatalog', after, after, { 'playprint.reviews.v1': reviews }).length, 0);
});

test('completion replay and backlog signals keep unique activity rewards separate', () => {
  const first = { id: 'status-1', gameId: 'game-1', name: 'Game', status: 'Completed', time: 100 };
  const playing = { id: 'status-2', gameId: 'game-1', name: 'Game', status: 'Playing', time: 150 };
  const second = { id: 'status-3', gameId: 'game-1', name: 'Game', status: 'Completed', time: 200 };
  const firstCompletion = achievementSignalsForPreferenceChange(
    'playprint.activity.v1', '[]', JSON.stringify([first]), {},
  ).find(signal => signal.id === 'completed-game:game-1');
  assert.equal(firstCompletion.baseRewards, 25);
  const statusSignals = achievementSignalsForPreferenceChange(
    'playprint.activity.v1', JSON.stringify([first]), JSON.stringify([first, playing, second]), {},
  );
  const replay = statusSignals.find(signal => signal.id === 'repeat-completion:status-3');
  assert.deepEqual(replay.unlock, ['achievement-50']);
  assert.equal(replay.baseRewards, undefined);
  assert.equal(statusSignals.filter(signal => signal.id === 'completed-game:game-1').length, 1);

  const backlogSignals = achievementSignalsForPreferenceChange(
    'playprint.backlog.v1', '[]', JSON.stringify(['game-1', 'game-1']),
    { 'playprint.backlogDates': JSON.stringify({ 'game-1': 100 }) },
  );
  assert.equal(backlogSignals.filter(signal => signal.id === 'backlog-game:game-1').length, 1);
  assert.equal(backlogSignals[0].progress['achievement-17'], 1);
});

test('qualifying journal entries receive one ten XP activity signal', () => {
  const entry = { id: 'journal-1', gameId: 'game-1', time: 100, text: 'A journal note' };
  const first = achievementSignalsForPreferenceChange('playprint.journal.v1', '[]', JSON.stringify([entry]), {});
  const repeated = achievementSignalsForPreferenceChange('playprint.journal.v1', JSON.stringify([entry]), JSON.stringify([entry]), {});
  assert.equal(first.length, 1);
  assert.equal(first[0].baseRewards, 10);
  assert.deepEqual(first[0].progress, { 'achievement-18': 1 });
  assert.equal(repeated.length, 0);
});

test('collection bonuses count 59 families once and exclude legacy achievements', () => {
  const progress = Object.fromEntries(Array.from({ length: 19 }, (_, index) => [
    `achievement-${index + 1}`,
    index === 14 ? 5 : index >= 8 && index <= 10 ? 2 : 1,
  ]));
  const legacyNumbers = new Set([63, 64]);
  const singles = achievementCatalog.filter(item => !item.milestones && !legacyNumbers.has(item.number));
  const award = reduceAchievementActivity(emptyAchievementState(), {
    id: 'all-families',
    occurredAt: 100,
    progress,
    unlock: singles.map(item => item.id),
  });
  assert.equal(Object.keys(award.state.earned).length, 59);
  assert.equal(award.rewards.filter(reward => reward.source === 'collection').reduce((sum, reward) => sum + reward.xp, 0), 19250);
  assert.deepEqual(Object.keys(award.state.collectionBonuses).sort(), ['10', '20', '30', '40', '50', '59']);
  assert.equal(collectionBonusMilestones.reduce((sum, item) => sum + item.xp, 0), 19250);
  assert.equal(collectionBonusRewards(59, new Set()).reduce((sum, item) => sum + item.xp, 0), 19250);

  const tierAgain = reduceAchievementActivity(award.state, {
    id: 'critic-tier-two', occurredAt: 200, progress: { 'achievement-1': 5 },
  });
  assert.equal(Object.keys(tierAgain.state.earned).length, 59);
  assert.equal(tierAgain.rewards.filter(reward => reward.source === 'collection').length, 0);
});

test('client activity cannot award the super-secret legacy achievements', () => {
  const award = reduceAchievementActivity(emptyAchievementState(), {
    id: 'untrusted-legacy-claim',
    occurredAt: 100,
    unlock: ['achievement-63', 'achievement-64'],
  });
  assert.deepEqual(award.state.earned, {});
  assert.equal(award.state.lifetimeXP, 0);
  assert.deepEqual(award.unlocks, []);
});

test('legacy availability switches are independent and cutoff dates preserve pre-cutoff accounts', () => {
  const before = structuredClone(achievementReleaseConfiguration.legacyAwards);
  try {
    assert.deepEqual(before['achievement-63'], { enabled: true, cutoffAt: null });
    assert.deepEqual(before['achievement-64'], { enabled: true, cutoffAt: null });
    achievementReleaseConfiguration.legacyAwards['achievement-63'] = { enabled: true, cutoffAt: null };
    achievementReleaseConfiguration.legacyAwards['achievement-64'] = { enabled: true, cutoffAt: null };
    assert.equal(isLegacyAchievementEligible('achievement-63', 100), true);
    assert.equal(isLegacyAchievementEligible('achievement-64', 100), true);
    achievementReleaseConfiguration.legacyAwards['achievement-63'] = { enabled: false, cutoffAt: 500 };
    assert.equal(isLegacyAchievementEligible('achievement-63', 499), true);
    assert.equal(isLegacyAchievementEligible('achievement-63', 500), false);
    assert.equal(isLegacyAchievementEligible('achievement-64', 500), true);
    achievementReleaseConfiguration.legacyAwards['achievement-64'] = { enabled: false, cutoffAt: null };
    assert.equal(isLegacyAchievementEligible('achievement-64', 100), false);
    achievementReleaseConfiguration.legacyAwards['achievement-63'] = { enabled: true, cutoffAt: null };
    assert.equal(isLegacyAchievementEligible('achievement-63', 100), true);
    achievementReleaseConfiguration.legacyAwards['achievement-64'] = { enabled: true, cutoffAt: null };
    assert.equal(isLegacyAchievementEligible('achievement-64', 100), true);
    achievementReleaseConfiguration.legacyAwards['achievement-63'] = { enabled: false, cutoffAt: null };
    achievementReleaseConfiguration.legacyAwards['achievement-64'] = { enabled: false, cutoffAt: null };
    assert.equal(isLegacyAchievementEligible('achievement-63', 100), false);
    assert.equal(isLegacyAchievementEligible('achievement-64', 100), false);
    assert.equal(isLegacyAchievementEligible('achievement-63', NaN), false);
  } finally {
    achievementReleaseConfiguration.legacyAwards['achievement-63'] = before['achievement-63'];
    achievementReleaseConfiguration.legacyAwards['achievement-64'] = before['achievement-64'];
  }
});

test('legacy awards use the normal account transaction, give zero XP, and group without collection credit', async () => {
  const cloud = fakeFirestore();
  initializeAchievementStore(cloud.api, cloud.db, 'legacy-user');
  const [a, b] = await Promise.all([
    recordLegacyAchievementAward('achievement-63', 100),
    recordLegacyAchievementAward('achievement-64', 100),
  ]);
  assert.equal(a, true);
  assert.equal(b, true);
  await recordLegacyAchievementAward('achievement-63', 100);
  const state = await readAchievementState();
  assert.equal(state.lifetimeXP, 0);
  assert.deepEqual(state.earned['achievement-63'], { earnedAt: state.earned['achievement-63'].earnedAt, tiers: [], legacy: true, verifiedAt: state.earned['achievement-63'].verifiedAt });
  assert.equal(state.earned['achievement-64'].legacy, true);
  assert.equal(state.progress['achievement-63'], undefined);
  assert.equal(state.progress['achievement-64'], undefined);
  assert.deepEqual(state.collectionBonuses, {});
  const celebrations = [...cloud.docs.entries()].filter(([path]) => path.includes('/celebrations/')).map(([, data]) => data);
  assert.equal(celebrations.length, 1);
  assert.equal(celebrations[0].unlocks.length, 2);
  assert.equal(celebrations[0].totalXP, 0);
  assert.deepEqual(celebrations[0].rewards, []);
  const before = structuredClone(achievementReleaseConfiguration.legacyAwards);
  achievementReleaseConfiguration.legacyAwards['achievement-63'] = { enabled: false, cutoffAt: null };
  achievementReleaseConfiguration.legacyAwards['achievement-64'] = { enabled: false, cutoffAt: null };
  try {
    assert.equal(await recordLegacyAchievementAward('achievement-63', 100), false);
    assert.equal(await recordLegacyAchievementAward('achievement-64', 100), false);
    assert.ok((await readAchievementState()).earned['achievement-63']);
    assert.ok((await readAchievementState()).earned['achievement-64']);
  } finally {
    achievementReleaseConfiguration.legacyAwards['achievement-63'] = before['achievement-63'];
    achievementReleaseConfiguration.legacyAwards['achievement-64'] = before['achievement-64'];
  }
  const celebrationSource = readFileSync(resolve(repo, 'src/ui/achievement-celebration.ts'), 'utf8');
  assert.equal((celebrationSource.match(/xp > 0 \? `<p class="ppCelebrationXP">/g) || []).length, 2, 'zero XP awards omit misleading XP lines in individual and grouped views');
});

test('release-date achievements use the stored publication calendar date and qualify offsets zero through six', () => {
  const releaseDate = '2024-12-05';
  const reviewSignals = (publishedLocalDate, saved = Date.parse(publishedLocalDate + 'T12:00:00Z'), officialReleaseDate = releaseDate) => {
    const gameId = 'igdb:release-date-test';
    const review = { id: gameId, gameId, name: 'Release date test', saved, publishedLocalDate, overall: 50, details: [] };
    const preferences = { 'playprint.igdbCatalog': JSON.stringify([{ id: gameId, meta: { released: officialReleaseDate, releaseDatePrecision: 'date' } }]) };
    return achievementSignalsForPreferenceChange('playprint.reviews.v1', null, JSON.stringify([review]), preferences);
  };
  const has = (signals, number) => signals.some(signal => signal.unlock?.includes(`achievement-${number}`));
  assert.equal(has(reviewSignals('2024-12-04'), 20), false);
  assert.equal(has(reviewSignals('2024-12-04'), 38), false);
  for (let offset = 0; offset <= 7; offset += 1) {
    const day = new Date(Date.parse(releaseDate + 'T00:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
    const signals = reviewSignals(day);
    assert.equal(has(signals, 20), offset === 0, `same release date eligibility at day ${offset}`);
    assert.equal(has(signals, 38), offset <= 6, `six following calendar days eligibility at day ${offset}`);
  }
  assert.equal(has(reviewSignals('2025-01-01'), 20), false);
  assert.equal(has(reviewSignals('2025-01-01'), 38), false);
  assert.equal(has(reviewSignals('2024-03-06', Date.parse('2024-03-06T12:00:00Z'), '2024-02-29'), 38), true);
  assert.equal(has(reviewSignals('2024-03-07', Date.parse('2024-03-07T12:00:00Z'), '2024-02-29'), 38), false);
});

test('release-date eligibility preserves publication day across timezone changes, ignores edits, and supports metadata refresh', () => {
  const gameId = 'igdb:local-day-test';
  const review = { id: gameId, gameId, name: 'Local date test', saved: Date.parse('2025-01-01T01:00:00Z'), publishedLocalDate: '2024-12-31', publishedTimeZone: 'America/Los_Angeles', overall: 50, details: [] };
  const makeMeta = released => JSON.stringify([{ id: gameId, meta: released ? { released, releaseDatePrecision: 'date' } : {} }]);
  const reviews = JSON.stringify([review]);
  const preferences = { 'playprint.igdbCatalog': makeMeta('2024-12-31') };
  const signals = achievementSignalsForPreferenceChange('playprint.reviews.v1', null, reviews, preferences);
  assert.ok(signals.some(signal => signal.unlock?.includes('achievement-20')));
  const edited = { ...review, overall: 70, publishedLocalDate: '2025-01-01', publishedTimeZone: 'Asia/Tokyo' };
  const edits = achievementSignalsForPreferenceChange('playprint.reviews.v1', reviews, JSON.stringify([edited]), { ...preferences, 'playprint.reviews.v1': JSON.stringify([edited]) });
  assert.equal(edits.some(signal => signal.id.startsWith('early-release:') || signal.id.startsWith('fresh-release:')), false);
  const refreshed = achievementSignalsForPreferenceChange('playprint.igdbCatalog', makeMeta(undefined), makeMeta('2024-12-31'), { ...preferences, 'playprint.reviews.v1': reviews });
  assert.ok(refreshed.some(signal => signal.unlock?.includes('achievement-20') && signal.retroactive));
  assert.ok(refreshed.some(signal => signal.unlock?.includes('achievement-38') && signal.retroactive));
  const missing = achievementSignalsForPreferenceChange('playprint.reviews.v1', null, JSON.stringify([{ ...review, publishedLocalDate: undefined }]), { 'playprint.igdbCatalog': makeMeta(undefined) });
  assert.equal(missing.some(signal => signal.unlock?.includes('achievement-20') || signal.unlock?.includes('achievement-38')), false);
});

function fakeFirestore() {
  const docs = new Map();
  let queue = Promise.resolve();
  let failAfterTransactions = -1;
  let failSetDoc = false;
  const ref = (parent, ...parts) => ({ path: [...(parent?.path ? parent.path.split('/') : []), ...parts].join('/') });
  const snapshot = path => ({ exists: () => docs.has(path), data: () => docs.get(path) });
  const api = {
    doc: ref,
    collection: ref,
    query: (collection, ...constraints) => ({ ...collection, constraints }),
    orderBy: (field, direction = 'asc') => ({ type: 'orderBy', field, direction }),
    limit: count => ({ type: 'limit', count }),
    async getDocsFromServer(collection) {
      const prefix = collection.path + '/';
      let rows = [...docs.entries()].filter(([path]) => path.startsWith(prefix) && !path.slice(prefix.length).includes('/'))
        .map(([path, data]) => ({ ref: { path }, id: path.slice(prefix.length), data: () => data }));
      const order = collection.constraints?.find(item => item.type === 'orderBy');
      if (order) rows.sort((a, b) => {
        const left = a.data()[order.field]?.toMillis?.() ?? a.data()[order.field] ?? 0;
        const right = b.data()[order.field]?.toMillis?.() ?? b.data()[order.field] ?? 0;
        return (left < right ? -1 : left > right ? 1 : 0) * (order.direction === 'desc' ? -1 : 1);
      });
      const max = collection.constraints?.find(item => item.type === 'limit')?.count;
      if (max) rows = rows.slice(0, max);
      return { docs: rows };
    },
    async setDoc(document, value) {
      if (failSetDoc) throw Object.assign(new Error('permission denied'), { code: 'permission-denied' });
      docs.set(document.path, structuredClone(value));
    },
    async deleteDoc(document) { docs.delete(document.path); },
    serverTimestamp: () => Date.now(),
    getDocFromServer: async document => snapshot(document.path),
    runTransaction(_db, callback) {
      const task = queue.then(async () => {
        const writes = [];
        const transaction = {
          get: async document => snapshot(document.path),
          set: (document, value) => writes.push(['set', document.path, structuredClone(value)]),
          update: (document, value) => writes.push(['update', document.path, structuredClone(value)]),
        };
        const result = await callback(transaction);
        if (failAfterTransactions === 0) {
          failAfterTransactions = -1;
          throw new Error('simulated interrupted write');
        }
        if (failAfterTransactions > 0) failAfterTransactions -= 1;
        for (const [kind, path, value] of writes) {
          if (kind === 'set') docs.set(path, value);
          else docs.set(path, { ...(docs.get(path) || {}), ...value });
        }
        return result;
      });
      queue = task.catch(() => {});
      return task;
    },
  };
  return { api, db: {}, docs, failAfter: count => { failAfterTransactions = count; }, failSetDoc: value => { failSetDoc = value; } };
}

test('completed-account sync removes stale unfinished progress from an existing public snapshot', async () => {
  localValues.clear();
  const cloud = fakeFirestore();
  cloud.docs.set('apps/playprint/users/snapshot-owner/achievementState/summary', {
    ...emptyAchievementState(),
    migration: { version: 3, status: 'complete', sourceHash: 'known' },
  });
  const sharedPath = 'apps/playprint/profileSections/snapshot-owner/sections/achievements';
  cloud.docs.set(sharedPath, {
    audience: 'public',
    content: { progression: { lifetimeXP: 0, earned: {}, progress: { 'achievement-1': 7 } } },
  });
  initializeAchievementStore(cloud.api, cloud.db, 'snapshot-owner');
  await runAchievementMigration(() => { throw new Error('completed migration must not rescan history'); });
  const progression = cloud.docs.get(sharedPath).content.progression;
  assert.equal(Object.hasOwn(progression, 'progress'), false);
  assert.equal(progression.lifetimeXP, 0);
});

test('recipient inbox processing is account isolated, durable, and idempotent', async () => {
  localValues.clear();
  const cloud = fakeFirestore();
  const inboxPath = 'apps/playprint/socialAchievementInboxes/recipient/events/post__actor';
  cloud.docs.set(inboxPath, {
    kind: 'reaction', recipientUid: 'recipient', actorUid: 'actor', postId: 'post',
    postType: 'review', reaction: 'like', createdAt: { toMillis: () => 100 },
  });
  initializeAchievementStore(cloud.api, cloud.db, 'other-account');
  await flushSocialAchievementEvidence();
  assert.equal((await readAchievementState()).lifetimeXP, 0);

  initializeAchievementStore(cloud.api, cloud.db, 'recipient');
  await flushSocialAchievementEvidence();
  const state = await readAchievementState();
  assert.equal(state.progress['achievement-4'], 1);
  assert.equal(state.lifetimeXP, 75);
  assert.equal(cloud.docs.has(inboxPath), false);
  assert.ok(cloud.docs.has('apps/playprint/users/recipient/achievementState/summary/activityEvents/received-reaction%3Apost%3Aactor'));

  const commentInbox = 'apps/playprint/socialAchievementInboxes/recipient/events/post__comment__comment-1';
  cloud.docs.set(commentInbox, {
    kind: 'comment', recipientUid: 'recipient', actorUid: 'commenter', postId: 'post',
    postType: 'review', collectionName: 'comments', commentId: 'comment-1', text: 'Hello',
    createdAt: { toMillis: () => 101 },
  });
  await flushSocialAchievementEvidence();
  const withComment = await readAchievementState();
  assert.equal(withComment.progress['achievement-6'], 1);
  assert.equal(withComment.lifetimeXP, 150);
  assert.equal(cloud.docs.has(commentInbox), false);

  const replyInbox = 'apps/playprint/socialAchievementInboxes/recipient/events/post__comment__reply-1';
  cloud.docs.set(replyInbox, {
    kind: 'comment', recipientUid: 'recipient', actorUid: 'replier', postId: 'post',
    postType: 'review', collectionName: 'commentReplies', commentId: 'reply-1', text: 'A reply',
    createdAt: { toMillis: () => 102 },
  });
  await flushSocialAchievementEvidence();
  assert.equal((await readAchievementState()).progress['achievement-6'], 2,
    'incoming replies use the same durable recipient path as comments');
  assert.equal(cloud.docs.has(replyInbox), false);

  cloud.docs.set(inboxPath, {
    kind: 'reaction', recipientUid: 'recipient', actorUid: 'actor', postId: 'post',
    postType: 'review', reaction: 'like', createdAt: { toMillis: () => 100 },
  });
  await flushSocialAchievementEvidence();
  assert.equal((await readAchievementState()).lifetimeXP, 150, 'reprocessing cannot pay XP twice');
  assert.equal(cloud.docs.has(inboxPath), false);
});

test('recipient inbox stays durable offline and resumes safely after an interrupted transaction', async () => {
  localValues.clear();
  const cloud = fakeFirestore();
  const firstEvent = 'apps/playprint/socialAchievementInboxes/offline-recipient/events/post__actor-a';
  const secondEvent = 'apps/playprint/socialAchievementInboxes/offline-recipient/events/post__actor-b';
  for (const [path, actorUid] of [[firstEvent, 'actor-a'], [secondEvent, 'actor-b']]) {
    cloud.docs.set(path, {
      kind: 'reaction', recipientUid: 'offline-recipient', actorUid, postId: 'post',
      postType: 'review', reaction: 'like', createdAt: { toMillis: () => actorUid === 'actor-a' ? 100 : 101 },
    });
  }
  navigator.onLine = false;
  initializeAchievementStore(cloud.api, cloud.db, 'offline-recipient');
  await flushSocialAchievementEvidence();
  assert.ok(cloud.docs.has(firstEvent) && cloud.docs.has(secondEvent), 'offline recipient leaves evidence in Firestore');
  assert.equal((await readAchievementState()).lifetimeXP, 0);

  navigator.onLine = true;
  cloud.failAfter(1);
  await flushSocialAchievementEvidence();
  assert.ok(cloud.docs.has(firstEvent) && cloud.docs.has(secondEvent), 'interruption before group completion preserves all evidence');
  assert.equal((await readAchievementState()).lifetimeXP, 75, 'the first committed event is retained once');

  await flushSocialAchievementEvidence();
  assert.equal((await readAchievementState()).progress['achievement-4'], 2);
  assert.equal((await readAchievementState()).lifetimeXP, 75, 'retry cannot repay a committed event');
  assert.equal(cloud.docs.has(firstEvent), false);
  assert.equal(cloud.docs.has(secondEvent), false);
});

test('sender-side social evidence intent retries after permission denial without affecting the source action', async () => {
  localValues.clear();
  const cloud = fakeFirestore();
  initializeAchievementStore(cloud.api, cloud.db, 'actor');
  const intent = {
    id: 'post__actor', actorUid: 'actor', recipientUid: 'owner', kind: 'reaction',
    postId: 'post', postType: 'review', reaction: 'like',
  };
  assert.equal(queueSocialAchievementEvidence(intent), true);
  cloud.docs.set('apps/playprint/activity/post/reactions/actor', { reaction: 'like', createdAt: 1 });
  cloud.failSetDoc(true);
  await flushSocialAchievementEvidence();
  assert.equal(cloud.docs.has('apps/playprint/socialAchievementInboxes/owner/events/post__actor'), false);
  assert.ok(localValues.get('playprint.account.playprint-4fae8.actor.socialEvidenceOutbox.v1'));

  // Existing social writes are independent: this source interaction commits while inbox access is denied.
  assert.deepEqual(cloud.docs.get('apps/playprint/activity/post/reactions/actor'), { reaction: 'like', createdAt: 1 });
  cloud.failSetDoc(false);
  initializeAchievementStore(cloud.api, cloud.db, 'actor');
  await flushSocialAchievementEvidence();
  assert.equal(cloud.docs.get('apps/playprint/socialAchievementInboxes/owner/events/post__actor').reaction, 'like');
  assert.equal(localValues.has('playprint.account.playprint-4fae8.actor.socialEvidenceOutbox.v1'), false);
});

test('inbox recipient evaluates current per-post reaction and unique-commenter thresholds without combining posts', async () => {
  localValues.clear();
  const cloud = fakeFirestore();
  const inbox = (postId, actorUid, kind = 'reaction', reaction = 'like') => cloud.docs.set(
    `apps/playprint/socialAchievementInboxes/threshold-owner/events/${postId}__${actorUid}`,
    { kind, recipientUid: 'threshold-owner', actorUid, postId, postType: 'review', reaction,
      createdAt: { toMillis: () => 100 } },
  );
  for (let index = 0; index < 13; index++) {
    cloud.docs.set(`apps/playprint/activity/post-a/reactions/reactor-${index}`, { reaction: 'like', createdAt: index });
    cloud.docs.set(`apps/playprint/activity/post-b/reactions/reactor-${index + 20}`, { reaction: 'like', createdAt: index });
  }
  inbox('post-a', 'reactor-0');
  inbox('post-b', 'reactor-20');
  initializeAchievementStore(cloud.api, cloud.db, 'threshold-owner');
  await flushSocialAchievementEvidence();
  assert.equal((await readAchievementState()).earned['achievement-32'], undefined,
    'reactions on distinct posts cannot combine into the 25-reaction award');

  for (let index = 13; index < 25; index++) {
    cloud.docs.set(`apps/playprint/activity/post-a/reactions/reactor-${index}`, { reaction: 'like', createdAt: index });
  }
  inbox('post-a', 'reactor-13');
  await flushSocialAchievementEvidence();
  assert.ok((await readAchievementState()).earned['achievement-32'], '25 simultaneous reactions on one review unlock Standing Ovation');

  for (let index = 0; index < 10; index++) {
    const collection = index < 5 ? 'comments' : 'commentReplies';
    cloud.docs.set(`apps/playprint/activity/post-c/comment${collection === 'comments' ? 's' : 'Replies'}/comment-${index}`,
      { authorId: `commenter-${index}`, text: 'Hello', createdAt: index });
  }
  inbox('post-c', 'commenter-0', 'comment');
  const commentInbox = cloud.docs.get('apps/playprint/socialAchievementInboxes/threshold-owner/events/post-c__commenter-0');
  commentInbox.collectionName = 'comments';
  commentInbox.commentId = 'comment-0';
  commentInbox.text = 'Hello';
  await flushSocialAchievementEvidence();
  assert.ok((await readAchievementState()).earned['achievement-36'], '10 unique commenters on one post unlock Look Who’s Talking');

  for (const [postId, reaction, achievementId] of [
    ['post-funny', 'funny', 'achievement-34'],
    ['post-love', 'love', 'achievement-35'],
  ]) {
    for (let index = 0; index < 10; index++) {
      cloud.docs.set(`apps/playprint/activity/${postId}/reactions/reactor-${index}`, { reaction, createdAt: index });
    }
    inbox(postId, 'reactor-0', 'reaction', reaction);
    await flushSocialAchievementEvidence();
    assert.ok((await readAchievementState()).earned[achievementId],
      `${reaction} threshold unlocks from inbox synchronization without opening the affected post`);
  }
});

test('transactional event IDs prevent duplicate XP across retries and devices', async () => {
  const cloud = fakeFirestore();
  initializeAchievementStore(cloud.api, cloud.db, 'user-a');
  const signal = { id: 'review:one-game', occurredAt: 100, progress: { 'achievement-1': 1 }, baseRewards: 50 };
  await Promise.all([recordAchievementActivity(signal), recordAchievementActivity(signal)]);
  initializeAchievementStore(cloud.api, cloud.db, 'user-a');
  await recordAchievementActivity(signal);
  const state = await readAchievementState();
  assert.equal(state.lifetimeXP, 125);
  assert.deepEqual(state.earned['achievement-1'].tiers, [1]);
  const celebrationPath = [...cloud.docs.keys()].find(path => path.includes('/celebrations/'));
  const celebrationId = cloud.docs.get(celebrationPath).id;
  assert.equal(await acknowledgeAchievementCelebration(celebrationId), true);
  initializeAchievementStore(cloud.api, cloud.db, 'user-a');
  await recordAchievementActivity(signal);
  assert.equal(await acknowledgeAchievementCelebration(celebrationId), false);
  assert.equal((await readAchievementState()).lifetimeXP, 125, 'celebration acknowledgement and activity replay do not award XP twice');
});

test('concurrent metadata events from separate devices count shared dimensions once transactionally', async () => {
  localValues.clear();
  const cloud = fakeFirestore();
  initializeAchievementStore(cloud.api, cloud.db, 'metadata-user');
  await Promise.all([
    recordAchievementActivity({ id: 'metadata-a', occurredAt: 100, uniqueDimensions: { genres: ['action'], platforms: ['48'], decades: [1990] } }),
    recordAchievementActivity({ id: 'metadata-b', occurredAt: 101, uniqueDimensions: { genres: [' Action '], platforms: ['48'], decades: [1990] } }),
  ]);
  let state = await readAchievementState();
  assert.equal(state.progress['achievement-9'], 1);
  assert.equal(state.progress['achievement-10'], 1);
  assert.equal(state.progress['achievement-11'], 1);
  await Promise.all([
    recordAchievementActivity({ id: 'metadata-c', occurredAt: 102, uniqueDimensions: { genres: ['puzzle'], platforms: ['130'], decades: [1980] } }),
    recordAchievementActivity({ id: 'metadata-d', occurredAt: 103, uniqueDimensions: { genres: ['strategy'], platforms: ['130'], decades: [1980] } }),
  ]);
  state = await readAchievementState();
  assert.equal(state.progress['achievement-9'], 3);
  assert.equal(state.progress['achievement-10'], 2);
  assert.equal(state.progress['achievement-11'], 2);
  assert.deepEqual(state.earned['achievement-9'].tiers, [1]);
  assert.deepEqual(state.earned['achievement-10'].tiers, [1]);
  assert.deepEqual(state.earned['achievement-11'].tiers, [1]);
});

test('celebration claims serialize playback across devices and acknowledgement is idempotent', async () => {
  const cloud = fakeFirestore();
  initializeAchievementStore(cloud.api, cloud.db, 'user-claims');
  await recordAchievementActivity({ id: 'unlock:flawless', occurredAt: 100, unlock: ['achievement-21'] });
  const path = [...cloud.docs.keys()].find(value => value.includes('/celebrations/'));
  const id = cloud.docs.get(path).id;
  assert.equal(await claimAchievementCelebration(id, 'tab-a', 1000, 5000), true);
  assert.equal(await claimAchievementCelebration(id, 'tab-b', 2000, 5000), false);
  assert.equal(await claimAchievementCelebration(id, 'tab-b', 6000, 5000), true);
  assert.equal(await acknowledgeAchievementCelebration(id), true);
  assert.equal(await acknowledgeAchievementCelebration(id), false);
  assert.equal(await claimAchievementCelebration(id, 'tab-c', 7000, 5000), false);
  assert.equal(cloud.docs.get(path).acknowledgedAt > 0, true);
});

test('offline activity remains queued and synchronizes when connectivity returns', async () => {
  localValues.clear();
  const cloud = fakeFirestore();
  initializeAchievementStore(cloud.api, cloud.db, 'user-offline');
  navigator.onLine = false;
  const signal = { id: 'review:offline-game', occurredAt: 100, progress: { 'achievement-1': 1 }, baseRewards: 50 };
  assert.equal(await recordAchievementActivity(signal), false);
  assert.equal(localValues.size, 1);
  navigator.onLine = true;
  await flushAchievementOutbox();
  const state = await readAchievementState();
  assert.equal(state.lifetimeXP, 125);
  assert.equal(localValues.size, 0);
});

test('retroactive migration resumes after an interrupted activity transaction', async () => {
  const cloud = fakeFirestore();
  initializeAchievementStore(cloud.api, cloud.db, 'user-migration');
  const signals = [
    { id: 'historical:game-a', occurredAt: 100, progress: { 'achievement-1': 1 }, baseRewards: 50 },
    { id: 'historical:game-b', occurredAt: 200, unlock: ['achievement-21'] },
  ];
  cloud.failAfter(1);
  assert.equal(await runAchievementMigration(() => signals), false);
  assert.equal(await runAchievementMigration(() => signals), true);
  const state = await readAchievementState();
  assert.equal(state.migration.status, 'complete');
  assert.equal(state.migration.version, 3);
  assert.ok(state.migration.sourceHash);
  assert.equal(state.lifetimeXP, 250);
  assert.deepEqual(state.earned['achievement-1'].tiers, [1]);
  const celebrationPath = [...cloud.docs.keys()].find(path => path.includes('/celebrations/'));
  assert.ok(celebrationPath);
  assert.equal(cloud.docs.get(celebrationPath).retroactive, true);
  assert.equal(cloud.docs.get(celebrationPath).unlocks.length, 2);
  assert.equal(cloud.docs.get(celebrationPath).totalXP, 250);
  let builds = 0;
  assert.equal(await runAchievementMigration(() => { builds += 1; return signals; }), true);
  assert.equal(builds, 0);
});

test('migration upgrades completed v1 records without repeating their existing rewards', async () => {
  const cloud = fakeFirestore();
  initializeAchievementStore(cloud.api, cloud.db, 'user-v1-upgrade');
  const summary = 'apps/playprint/users/user-v1-upgrade/achievementState/summary';
  cloud.docs.set(summary, {
    ...emptyAchievementState(),
    lifetimeXP: 125,
    progress: { 'achievement-1': 1 },
    earned: { 'achievement-1': { earnedAt: 100, tiers: [1], legacy: false } },
    migration: { version: 1, status: 'complete', source: 'account-activity', completedAt: 200 },
  });
  cloud.docs.set(`${summary}/activityEvents/old%3Areview`, { id: 'old:review' });
  assert.equal(await runAchievementMigration(() => [{
    id: 'old:review', occurredAt: 100, progress: { 'achievement-1': 1 }, baseRewards: 50,
  }]), true);
  const state = await readAchievementState();
  assert.equal(state.lifetimeXP, 125);
  assert.deepEqual(state.earned['achievement-1'].tiers, [1]);
  assert.equal(state.migration.version, 3);
  assert.equal(state.migration.status, 'complete');
});

test('metadata migration v3 reevaluates new metadata achievements without replaying v2 rewards', async () => {
  const cloud = fakeFirestore();
  initializeAchievementStore(cloud.api, cloud.db, 'user-metadata-v3');
  const summary = 'apps/playprint/users/user-metadata-v3/achievementState/summary';
  cloud.docs.set(summary, {
    ...emptyAchievementState(),
    lifetimeXP: 125,
    progress: { 'achievement-1': 1 },
    earned: { 'achievement-1': { earnedAt: 100, tiers: [1], legacy: false } },
    migration: { version: 2, status: 'complete', source: 'account-activity', completedAt: 200 },
  });
  cloud.docs.set(`${summary}/activityEvents/review%3Agame-a`, { id: 'review:game-a', rewardIds: ['base:review:game-a', 'achievement:achievement-1:tier:1'] });
  assert.equal(await runAchievementMigration(() => [
    { id: 'review:game-a', occurredAt: 100, progress: { 'achievement-1': 1 }, baseRewards: 50 },
    { id: 'indie-game:game-a', occurredAt: 100, progress: { 'achievement-12': 1 } },
  ]), true);
  const state = await readAchievementState();
  assert.equal(state.migration.version, 3);
  assert.equal(state.lifetimeXP, 200);
  assert.deepEqual(state.earned['achievement-1'].tiers, [1]);
  assert.deepEqual(state.earned['achievement-12'].tiers, [1]);
});

test('retroactive migration skips unsupported awards and cannot directly award legacy definitions', async () => {
  const cloud = fakeFirestore();
  initializeAchievementStore(cloud.api, cloud.db, 'user-retro-metadata');
  assert.equal(await runAchievementMigration(() => [
    { id: 'unsupported:social', occurredAt: 100, unlock: ['achievement-3'] },
    { id: 'legacy:claim', occurredAt: 101, unlock: ['achievement-64'] },
    { id: 'supported:perfect-score', occurredAt: 102, unlock: ['achievement-21'] },
  ]), true);
  const state = await readAchievementState();
  assert.deepEqual(Object.keys(state.earned), ['achievement-21']);
  assert.equal(state.lifetimeXP, 125);
});
