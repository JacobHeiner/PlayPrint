# Performance initiative, Phase 1 · V7.1.6

Baseline and recovery checkpoint: V7.1.5 on main at
`e45f8e3f02418f79975038ce933b7517126dbf6a`. Revert the release normally
if needed; no data migration or rules change is required.

- Browser focus and visibility events arriving within 750 ms use one shared
  section sweep per account. This is not a general cache for permissions.
  Explicit edits, reconnect, pending-write retries, and restoration after
  errors keep their existing paths. The initial sweep is unchanged.
- The existing initial profile read can avoid writing an exact no-op only if
  the snapshot is server-confirmed, with no pending writes, and the same
  account/publication revision applies. A forced privacy update does not
  reuse that baseline. Independent audience checks can overlap.
- Home selects the same latest own review before constructing it. The valid
  timestamp path is linear, and a 1,000-review input formats and scores one
  card rather than 1,000. Original relative placement and ID tiebreaker remain.
  Legacy missing timestamp ordering uses the old comparator and stable sort.
- No new storage, listeners, database paths, Firebase rules, indexes, security
  grants, visual changes, or paid services. Startup readiness and cartridge
  sequence are unchanged. Full account restore, Home query fan-out and
  first-page game reviews remain separate work from this release.

## Evidence

A mobile-sized Chromium session ran V7.1.5 and V7.1.6 against the same seeded
Auth and Firestore emulator account, using an isolated host and verified
preference restore. On an unchanged reload, profile writes were **1 → 0**. A
visibility event plus two focus events produced **3 → 1** destination reads
each for Backlog, Tier Lists, Game Shelf and Statistics. The total instrumented
section-destination reads during that burst were **18 → 8**, including
achievement traffic outside the new coalescing gate. These are SDK-level
counts in a controlled fixture, not live Firebase billing or speed estimates.
The controlled fully public sweep model isolates the gate: 8 synthetic
events (including startup, reconnect and foreground bursts) produce 3 sweeps
instead of 8, or 27 instead of 72 projection reads assuming nine per pass.

Type check, build, application suite, and the Firestore rules suite ran
locally. The browser also checked account identity preservation and the new
version welcome shown once across reloads. No physical-device performance or
production signed-in timing is claimed.
