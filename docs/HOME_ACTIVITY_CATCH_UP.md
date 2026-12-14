# Home activity windows and catch-up

Recovery point: `84acf8a505b8246b2650c48b31e4e6cc22a56543` on
`JacobHeiner/PlayPrint` main. Revert the release to roll back. No Firestore
rule or index change, backfill, journal change, or post deletion is required.

## Feed policy

- Friends Home retains the existing followed-account and visibility filters.
  Its primary cards are ordered by the leading eligible post. A friend's
  reviews and shared status posts form separate decks. A single item needs no
  deck. Both types reuse the existing card renderer and forward/reverse shuffle.
- The normal cutoff is seven rolling days. For a returning account whose
  previous visit was earlier, the cutoff includes the previous visit. One
  previous-visit value is held for the lifetime of the browser-tab session.
  Refresh, route transitions and backgrounding don't update that value.
- The first pageable slice uses the existing chronological merge. Each cursor
  stops at the first page that crosses the cutoff; the app does not scan past
  it. After recent activity is exhausted, an author without a qualifying
  recent review can contribute at most one older review. Each fallback uses a
  bounded one-document lookup per applicable source. Old status posts never
  get a fallback. Marking a review seen does not remove it from its deck;
  the existing bottom reveal only offers unseen reviews, and moves the
  chosen reviews rather than duplicating them. Pagination still loads
  more eligible posts as requested.
- Friends Are Playing reads its own playing records and keeps its existing
  status, privacy and artwork logic. The activity window is not passed to it.
- Public new-post notifications reuse the existing polling cadence. Status
  notifications load their cards through the normal audience-checked Friends
  pager, rather than displaying the raw public probe. Friends-only posts are
  discoverable through the existing Home refresh.

## Visit tracking and costs

One owner-only metadata document,
`apps/playprint/users/{uid}/preferences/homeVisitV1`, stores the last visit as
a server timestamp. A new tab reads the old value and saves its own visit in
one transaction under existing owner-only rules. This avoids per-render
reads, repeated writes on reload or focus, and timestamp races between
devices. A later session on another device uses the updated account
checkpoint; an already-open session keeps its own window. If the server
read is slow, Home starts with the seven-day default after a bounded wait
and loads the expanded window when the checkpoint arrives. Failed or
offline visits do not fabricate a server checkpoint. The browser session
keeps only the previous timestamp, not copies of other people's posts.

Reviewed previous release: V7.1.24. Static startup budget is preserved by
loading the older version history only when it is opened; the current version,
announcement and recent version history stay immediately available.

## Validation

- Production build, type check, startup size gate, and 447 app tests passed.
  Another 26 Firestore rules tests passed using the local emulator, including
  cross-account denial for the private checkpoint.
- Signed-in mobile-size Chromium used two sessions of the same test account:
  verified a 14-day window, refresh retaining it, the newer session using
  seven days, bidirectional status shuffle and a 22-day-old game remaining
  in Friends Are Playing. Also verified older release history and the
  once-per-version announcement. No physical-device tests.
- Static startup JS: 1,539,117 raw bytes vs. 1,575,427 at the recovery
  checkpoint. This is bundle size, not a claim about live load times.
