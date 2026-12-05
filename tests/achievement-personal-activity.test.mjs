import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  achievementSignalsForPreferenceChange as evaluate,
  achievementTimedEligibilitySignals,
  invalidReviewAttemptSignal,
  localCalendarStamp,
} from '../app/domain/achievement-activity.js';

const json = value => JSON.stringify(value);
const ids = signals => signals.flatMap(signal => signal.unlock || []);
const progress = (signals, key) => signals.reduce((sum, signal) => sum + (signal.progress?.[key] || 0), 0);
const activity = (gameId, status, time, id = `${gameId}-${status}-${time}`) => ({ id, gameId, status, time });
const review = (gameId, score, saved, extra = {}) => ({
  id: `review-${gameId}`, gameId, saved, finalScore: score, calculatedScore: score, details: [], note: '',
  ...extra,
});

test('backlog lifetime signals survive removal and readdition without counting the same game twice', () => {
  const first = evaluate('playprint.backlog.v1', '[]', json(['g1']), { 'playprint.backlogDates': json({ g1: 100 }) });
  const readded = evaluate('playprint.backlog.v1', '[]', json(['g1']), { 'playprint.backlogDates': json({ g1: 300 }) });
  assert.equal(progress(first, 'achievement-17'), 1);
  assert.equal(first[0].id, readded[0].id);
  assert.equal(progress(readded, 'achievement-17'), 1);
  const hundred = evaluate('playprint.backlog.v1', '[]', json(Array.from({ length: 100 }, (_, i) => `g${i}`)), {});
  assert.ok(ids(hundred).includes('achievement-61'));
  assert.equal(ids(evaluate('playprint.backlog.v1', json(Array.from({ length: 100 }, (_, i) => `g${i}`)), json(['g1']), {})).includes('achievement-61'), false);
});

test('backlog Slayer and Better Late Than Never use an uninterrupted backlog interval at completion', () => {
  const completion = activity('g1', 'Completed', 40_000_000_000);
  const interval = { id: 'period-1', gameId: 'g1', addedAt: 1_000, removedAt: completion.time + 1 };
  const qualifying = evaluate('playprint.achievementStatusHistory.v1', '[]', json([completion]), {
    'playprint.backlogHistory.v1': json([interval]),
  });
  assert.equal(progress(qualifying, 'achievement-16'), 1);
  assert.equal(progress(qualifying, 'achievement-14'), 1);
  assert.ok(ids(qualifying).includes('achievement-49'));
  const removedBefore = evaluate('playprint.achievementStatusHistory.v1', '[]', json([completion]), {
    'playprint.backlogHistory.v1': json([{ ...interval, removedAt: 2_000 }]),
  });
  assert.equal(progress(removedBefore, 'achievement-14'), 0);
  assert.equal(ids(removedBefore).includes('achievement-49'), false);
  const readd = evaluate('playprint.achievementStatusHistory.v1', '[]', json([completion]), {
    'playprint.backlogHistory.v1': json([
      { id: 'old', gameId: 'g1', addedAt: 1_000, removedAt: 2_000 },
      { id: 'new', gameId: 'g1', addedAt: 30_000_000_000, removedAt: completion.time + 1 },
    ]),
  });
  assert.equal(progress(readd, 'achievement-14'), 1);
  assert.equal(ids(readd).includes('achievement-49'), false);
});

test('six month backlog eligibility is reevaluated at account activity without polling', () => {
  const now = Date.UTC(2026, 10, 30);
  const start = Date.UTC(2026, 4, 30);
  const prefs = {
    'playprint.backlog.v1': json(['g1']),
    'playprint.backlogDates': json({ g1: start }),
    'playprint.backlogHistory.v1': json([{ id: 'p', gameId: 'g1', addedAt: start }]),
  };
  assert.ok(ids(achievementTimedEligibilitySignals(prefs, now)).includes('achievement-60'));
  assert.deepEqual(achievementTimedEligibilitySignals({ ...prefs, 'playprint.backlog.v1': '[]' }, now), []);
});

test('daily backlog additions count unique games by stored player-local date', () => {
  const records = Array.from({ length: 10 }, (_, index) => ({ id: `p${index}`, gameId: `g${index}`, addedAt: index + 100, localDate: '2026-12-04', timeZone: 'America/Denver' }));
  const signals = evaluate('playprint.backlogHistory.v1', '[]', json([...records, { ...records[0], id: 'readded' }]), {});
  assert.ok(ids(signals).includes('achievement-59'));
  assert.equal(signals.filter(signal => signal.id === 'backlog-ten-day:2026-12-04').length, 1);
  assert.equal(localCalendarStamp(Date.UTC(2026, 2, 8, 8), 'America/Denver').date, '2026-03-08');
  assert.equal(localCalendarStamp(Date.UTC(2026, 2, 9, 6), 'America/Denver').date, '2026-03-09');
});

test('status achievements require real transitions and honor their duration boundaries', () => {
  const secondChance = [activity('g1', 'Dropped', 1), activity('g1', 'Playing', 2), activity('g1', 'Completed', 3)];
  assert.ok(ids(evaluate('playprint.achievementStatusHistory.v1', '[]', json(secondChance), {})).includes('achievement-46'));
  const replay = [activity('g2', 'Completed', 1), activity('g2', 'Playing', 2), activity('g2', 'Completed', 3)];
  assert.ok(ids(evaluate('playprint.achievementStatusHistory.v1', '[]', json(replay), {})).includes('achievement-50'));
  const pause = [activity('g3', 'Paused', 1), activity('g3', 'Paused', 2), activity('g3', 'Playing', 30 * 86_400_000 + 1)];
  assert.ok(ids(evaluate('playprint.achievementStatusHistory.v1', '[]', json(pause), {})).includes('achievement-47'));
  assert.equal(ids(evaluate('playprint.achievementStatusHistory.v1', '[]', json([
    ...Array.from({ length: 6 }, (_, index) => activity('g4', index % 2 ? 'Playing' : 'Paused', index + 1)),
  ]), {})).includes('achievement-56'), true);
  assert.equal(ids(evaluate('playprint.achievementStatusHistory.v1', '[]', json([
    activity('g5', 'Playing', 1), activity('g5', 'Playing', 2), activity('g5', 'Playing', 3),
  ]), {})).includes('achievement-56'), false);
});

test('immutable status sync does not reevaluate an event already processed from play activity', () => {
  const saved = activity('g1', 'Playing', 10);
  const signals = evaluate('playprint.achievementStatusHistory.v1', '[]', json([saved]), {
    'playprint.activity.v1': json([saved]),
  });
  assert.deepEqual(signals, []);
});

test('first completion awards base XP once, while a valid replay earns only One More Round', () => {
  const first = activity('g1', 'Completed', 100);
  const signals = evaluate('playprint.activity.v1', '[]', json([first]), {});
  const completion = signals.find(signal => signal.id === 'completed-game:g1');
  assert.equal(completion.baseRewards, 25);
  assert.equal(progress(signals, 'achievement-16'), 1);
  const replay = evaluate('playprint.activity.v1', json([first]), json([first, activity('g1', 'Playing', 200), activity('g1', 'Completed', 300)]), {});
  assert.ok(ids(replay).includes('achievement-50'));
  assert.equal(replay.find(signal => signal.id === 'completed-game:g1')?.id, 'completed-game:g1');
});

test('Lightning Fast requires a qualifying playing session, completion and review within 24 hours', () => {
  const start = activity('g1', 'Playing', 1_000);
  const completed = activity('g1', 'Completed', 60_000_000);
  const savedReview = review('g1', 80, 80_000_000);
  const activityFirst = evaluate('playprint.achievementStatusHistory.v1', '[]', json([start, completed]), { 'playprint.reviews.v1': json([savedReview]) });
  assert.ok(ids(activityFirst).includes('achievement-28'));
  const reviewFirst = evaluate('playprint.reviews.v1', '[]', json([savedReview]), { 'playprint.activity.v1': json([start, completed]) });
  assert.ok(ids(reviewFirst).includes('achievement-28'));
  const late = evaluate('playprint.achievementStatusHistory.v1', '[]', json([start, activity('g1', 'Completed', 86_400_001)]), { 'playprint.reviews.v1': json([review('g1', 80, 90_000_000)]) });
  assert.equal(ids(late).includes('achievement-28'), false);
});

test('review edits unlock Change of Heart at 20 points without replaying base review XP', () => {
  for (const [difference, expected] of [[19, false], [20, true], [21, true]]) {
    const previous = review('g1', 50, 100);
    const updated = review('g1', 50 + difference, 100);
    const signals = evaluate('playprint.reviews.v1', json([previous]), json([updated]), {});
    assert.equal(ids(signals).includes('achievement-25'), expected);
    assert.equal(signals.some(signal => signal.baseRewards), false);
  }
});

test('Tough but Fair rechecks unique review average after publication and score edits', () => {
  const under = Array.from({ length: 10 }, (_, index) => review(`g${index}`, 59, index + 1));
  const eligible = evaluate('playprint.reviews.v1', '[]', json(under), {});
  assert.ok(ids(eligible).includes('achievement-27'));
  const boundary = under.map(item => ({ ...item, finalScore: 60, calculatedScore: 60 }));
  assert.equal(ids(evaluate('playprint.reviews.v1', json(under), json(boundary), {})).includes('achievement-27'), false);
});

test('You’re on Fire uses immutable local publication dates and unique games', () => {
  const five = Array.from({ length: 5 }, (_, index) => review(`g${index}`, 70, index + 1, { publishedLocalDate: '2026-12-04', publishedTimeZone: 'America/Denver' }));
  const signals = evaluate('playprint.reviews.v1', '[]', json([...five, { ...five[0], finalScore: 90 }]), {});
  assert.ok(ids(signals).includes('achievement-33'));
  assert.equal(signals.find(signal => signal.id === 'review:g0')?.baseRewards, 50);
  const withoutDate = evaluate('playprint.reviews.v1', '[]', json(five.map(({ publishedLocalDate, ...item }) => item)), {});
  assert.equal(ids(withoutDate).includes('achievement-33'), false);
});

test('birth year remains optional and only older reliable release years qualify', () => {
  const reviews = [review('old', 70, 1), review('same', 70, 2), review('new', 70, 3), review('missing', 70, 4)];
  const catalog = ['old', 'same', 'new'].map((id, index) => ({ id, meta: { released: ['1997-01-01', '1998-01-01', '1999-01-01'][index] } }));
  const signals = evaluate('playprint.birthYear', null, '1998', { 'playprint.birthYear': '1998', 'playprint.reviews.v1': json(reviews), 'playprint.igdbCatalog': json(catalog) });
  assert.deepEqual(signals.map(signal => signal.id), ['before-my-time:old']);
  assert.equal(evaluate('playprint.birthYear', null, null, { 'playprint.reviews.v1': json(reviews) }).length, 0);
  const lateMetadata = evaluate('playprint.igdbCatalog', '[]', json(catalog), {
    'playprint.birthYear': '1998', 'playprint.reviews.v1': json(reviews),
    'playprint.igdbCatalog': json(catalog),
  });
  assert.ok(lateMetadata.some(signal => signal.unlock?.includes('achievement-37')));
});

test('Making It Mine accepts supported customization and meaningful bio, not unchanged defaults', () => {
  const defaults = { icon: 0, color: '#8265bd', bio: 'Hello' };
  assert.equal(ids(evaluate('playprint.profile64', null, json(defaults), {})).includes('achievement-55'), false);
  for (const profile of [
    { image: 'data:image/png;base64,abc', bio: 'Hello' },
    { savedImage: 'data:image/png;base64,abc', bio: 'Hello' },
    { icon: 3, bio: 'Hello' },
    { icon: 0, color: '#ff0000', bio: 'Hello' },
  ]) assert.ok(ids(evaluate('playprint.profile64', null, json(profile), {})).includes('achievement-55'));
  assert.equal(ids(evaluate('playprint.profile64', null, json({ icon: 3, bio: '   ' }), {})).includes('achievement-55'), false);
});

test('journal activity excludes blank content and missing games while preserving one-time rewards', () => {
  const valid = { id: 'j1', gameId: 'g1', time: 1, text: 'A note' };
  const entries = [valid, { id: 'j2', gameId: 'g1', time: 2, text: ' &nbsp; ' }, { id: 'j3', time: 3, text: 'no game' }];
  const signals = evaluate('playprint.journal.v1', '[]', json(entries), {});
  assert.equal(signals.length, 1);
  assert.equal(signals[0].baseRewards, 10);
  assert.equal(progress(signals, 'achievement-18'), 1);
  assert.equal(evaluate('playprint.journal.v1', json(entries), json(entries), {}).length, 0);
});

test('GameShelf and custom tier lists count unique saved identities, not duplicates or edits', () => {
  const collectionBefore = [{ id: 'c1', games: ['g1'] }, { id: 'c2', games: [] }];
  const collectionAfter = [{ id: 'c1', games: ['g1', 'g2'] }, { id: 'c2', games: ['g2'] }];
  const games = evaluate('playprint.collections.v6', json(collectionBefore), json(collectionAfter), {});
  assert.equal(progress(games, 'achievement-15'), 1);
  const list = { id: 'custom-1', name: 'List', tiers: {}, pool: [] };
  assert.equal(progress(evaluate('playprint.tierlists.v6', '[]', json([list]), {}), 'achievement-19'), 1);
  assert.equal(evaluate('playprint.tierlists.v6', json([list]), json([{ ...list, name: 'Renamed' }]), {}).length, 0);
  assert.equal(ids(evaluate('playprint.collections.v6', '[]', json([{ id: 'c', games: Array.from({ length: 25 }, (_, i) => `g${i}`) }]), {})).includes('achievement-54'), true);
});

test('invalid review signal remains separate from review publication and duplicate attempts have stable identity', () => {
  const source = readFileSync(new URL('../src/ui/review-events.ts', import.meta.url), 'utf8');
  const first = invalidReviewAttemptSignal('draft-1', 'g1', 'Game', 10);
  const retry = invalidReviewAttemptSignal('draft-1', 'g1', 'Game', 20);
  assert.deepEqual(first.unlock, ['achievement-57']);
  assert.equal(first.id, retry.id);
  assert.equal(first.baseRewards, undefined);
  assert.match(source, /recordAchievementActivity\(invalidReviewAttemptSignal/);
  assert.match(source, /ppMissing\(true\)/);
  assert.equal(evaluate('playprint.reviews.v1', '[]', '[]', {}).some(signal => signal.baseRewards), false);
});
