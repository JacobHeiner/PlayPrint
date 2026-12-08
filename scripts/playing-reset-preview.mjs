// An in-memory fixture, not a migration tool. This module has no account input,
// credentials, network client, filesystem writes, or reset switch.
import { isPlayingStatus } from '../app/domain/currently-playing.js';
import { activityStatusId, isDeletionAwareStatusPost } from '../app/services/activity-sync.js';
import { FriendsArePlayingPages } from '../app/services/friends-are-playing.js';
import { pathToFileURL } from 'node:url';

function status(gameId, status, time, id, feedShared = false) {
  return { gameId, name: gameId, status, time, ...(id ? { id } : {}), feedShared };
}
const verified = (n) => 'status:v7-delete-aware:fixture-' + n;
const aliceEvents = [
  status('legacy-active', 'Currently Playing', 100),
  status('legacy-active', 'Completed', 50),
  status('valid-active', 'Playing', 90, verified(1)),
  status('tombstoned-id', 'Playing', 130, verified(2)),
  status('tombstoned-id', 'Playing', 80), // not promoted after the new status was deleted
  status('ended', 'Paused', 125),
  status('ended', 'Playing', 100, verified(3)),
  status('dropped', 'Dropped', 110),
  status('completed', 'Completed', 115),
  status('tied', 'Playing', 105, verified(4)),
  status('tied', 'Playing', 105), // an equal-time ambiguity is not proof of active play
];
const bobEvents = [
  status('legacy-bob', 'Playing', 100),
  status('valid-active', 'Playing', 92, verified(5), true),
  status('bob-active', 'Playing', 101, verified(6)),
];

function published(uid, row) {
  return { ...row, authorId: uid, type: 'status',
    postId: encodeURIComponent(uid + ':' + activityStatusId(row)) };
}

const accounts = [
  { uid: 'fixture-alice', events: aliceEvents, tombstones: [verified(2)],
    primary: { gameId: 'legacy-active', eventId: 'status:legacy-active:100' },
    reviews: ['review-1'], xp: 100, journal: ['journal-1'] },
  { uid: 'fixture-bob', events: bobEvents, tombstones: [],
    primary: { gameId: 'valid-active', eventId: verified(5) },
    reviews: ['review-2'], xp: 200, journal: ['journal-2'] },
];
const snapshot = JSON.stringify(accounts);

// Model the proposed projection, independent of changing the current app.
// Group the latest exact event per game before suppressing any legacy row.
function currentProjection(account, reset) {
  const byGame = new Map();
  for (const row of [...account.events].sort((a, b) => b.time - a.time)) {
    if (account.tombstones.includes(activityStatusId(row))) continue;
    const old = byGame.get(row.gameId);
    if (!old) byGame.set(row.gameId, [row]);
    else if (old[0].time === row.time) old.push(row);
  }
  const rows = [...byGame.values()].flatMap(([latest, ...ties]) =>
    reset && isPlayingStatus(latest) && (!isDeletionAwareStatusPost(published(account.uid, latest)) ||
      ties.some(row => !isPlayingStatus(row) || !isDeletionAwareStatusPost(published(account.uid, row))))
      ? [] : [latest]);
  return {
    playing: rows.filter(isPlayingStatus).map(row => row.gameId),
    other: rows.filter(row => !isPlayingStatus(row)).map(row => [row.gameId, row.status]),
    primary: rows.some(row => isPlayingStatus(row) && row.gameId === account.primary.gameId &&
      activityStatusId(row) === account.primary.eventId) ? account.primary.gameId : null,
  };
}

export async function preview() {
  const projected = accounts.map(account => ({ uid: account.uid,
    before: currentProjection(account, false), after: currentProjection(account, true) }));
  // Exercise the same Friends paging entry point used by Home, with permitted
  // snapshots in memory. Shared copies of legacy rows intentionally remain.
  const appears = new Set(accounts.map(account => account.uid));
  const pages = new FriendsArePlayingPages(accounts.map(account => account.uid), {
    canView: (uid) => appears.has(uid),
    readPage: async (uid) => {
      const a = accounts.find(row => row.uid === uid);
      return { audience: 'friends', more: false, primaryGame: a.primary,
        rows: a.events.filter(row => !a.tombstones.includes(activityStatusId(row))).map(row => published(uid, row)) };
    },
    readProfile: async (uid) => ({ displayName: uid }),
  });
  await pages.next();
  const friends = pages.visible().map(tile => ({ gameId: tile.gameId, players: tile.players.length, primary: tile.primary }));
  appears.delete('fixture-bob');
  const afterRevocation = pages.visible().map(tile => ({ gameId: tile.gameId, players: tile.players.length, primary: tile.primary }));
  const total = (state, field) => projected.reduce((n, item) => n + item[state][field].length, 0);
  return {
    projected, friends, afterRevocation,
    impact: {
      syntheticAccounts: accounts.length, storedStatuses: aliceEvents.length + bobEvents.length,
      currentPlayingBefore: total('before', 'playing'),
      currentPlayingAfter: total('after', 'playing'),
      clearedPrimaryBadges: projected.filter(x => x.before.primary && !x.after.primary).length,
      otherCurrentStatusesAfter: total('after', 'other'),
      sharedPostsPreserved: accounts.flatMap(x=>x.events).filter(row=>row.feedShared).length,
      unchangedHistoryAndAccountData: snapshot === JSON.stringify(accounts),
      productionReads: 0, productionWrites: 0,
    },
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await preview(), null, 2));
}
