# Currently Playing legacy reset: dry run and rollout

Release checkpoint: `JacobHeiner/PlayPrint/main`, V6.12.25 `5e065850d06144839f5fab59563627f5c45e01a2`. The creator authorized the read-time policy on December 7, 2026 (Mountain time). No production data migration or mass status change is part of this rollout.

## Recommended policy

Apply a reversible read-time distinction between legacy history and verified current state. Do not write production records or apply a date-based cutover. A qualifying Playing row needs the existing deletion-aware identity: an owner event ID beginning `status:v7-delete-aware:` with a nonempty suffix, or an audience-authorized published status with its author-bound encoded ID. A recent legacy row is not sufficient evidence; a valid deletion-aware current status predating the release is not stale solely because of its age. Exact catalog game IDs remain attached to the original records. Verified aliases may be used for card presentation and grouping, not rewritten into saved game IDs.

Remove known tombstoned records using their original event IDs. Sort the remaining valid rows, selecting the latest per exact game **before** testing eligibility. If that latest status says Playing but is legacy, the game becomes unset for current views rather than inheriting an older Playing, Paused or Completed label. Treat a conflicting same-time Playing and non-Playing or legacy row as unverified, consistent with Home's existing conservative reader. Do not interpret unavailable reads as empty. Only interpret Primary as active when it references the exact surviving current Playing event. Suppress a stale marker in the read-side view; retain the raw marker as the compare-and-set expectation when the player explicitly selects a new primary. Completing or pausing a different game must not affect the valid selection.

The reset should affect the owner profile activity badge and carousel, My Games, current-only picker suggestions, backlog state, Journal's current Playing badge/automatic pin, and visitor counterparts including the fallback preview and per-game Friend Activity. Keep raw account/public/archived activity, prior cards/comments/reactions, manual Journal pins and entries, review associations, rankings, favorites, earned achievement records and XP unchanged. Ensure Journal and any activity-based lifetime statistics continue to use historical inputs, not the reset current projection. Friends Are Playing already excludes unverified legacy rows; retain its privacy checks and verified multi-game behavior.

Renewals must make a fresh deletion-aware event, never edit an old status into verified/current history, and use existing sync, publication, authorization and tombstone paths. Do not republish deleted legacy records. A tombstoned newer row must not revive an older legacy Playing row. As already designed, a current status may have an authorized audience-visible projection even when it is not shared as a Home card; blank new Playing entries should keep that distinction. Privacy changes, failed requests and old cached rows must not be allowed to contribute unauthorized tiles.

## Synthetic dry run

Run `node scripts/playing-reset-preview.mjs` (JSON report) and `node --test tests/playing-reset-preview.test.mjs` (assertions). The fixtures are defined in code and the script has no network, configuration or account input.

- Two accounts, 14 originally stored status rows. Seven current Playing projections before, three valid Playing projections after. The four suppressed projections include stale legacy Playing, the legacy row behind a tombstoned newer entry, and one conflicting same-time case.
- One stale Primary badge is suppressed, one valid Primary remains, and the existing Paused, Completed and Dropped statuses remain exactly as recorded. A historical Completed for the reset game stays in history, but does not replace the unset current state.
- The same Home Friends Are Playing paging reader groups both permitted players under one game. Revoking one account's permitted audience removes that player and their Primary flag without losing the first player's still-eligible activity.
- All original fixture records, Journal, explicitly shared post, reviews and XP were byte-for-byte unchanged. Zero production reads and zero writes.

The owner projection is a simulation, not a claim that all UI entry points have implemented the policy. No production account count is known; the earlier bounded public sample cannot be extrapolated to private account history. Authenticated real-account behavior, old clients until refresh, and cross-device delivery are rollout checks, not confirmed by this simulation.

## Approval, rollout and recovery

The release enables only the versioned display projection; it does not rewrite records. A normal corrective release can undo the display policy without restoring data. Existing devices should refresh to the new version. Old clients do not interpret the new projection, and an older deleted event whose source and published copies were gone before this release cannot retroactively be identified.

## Deletion safety

An owner-initiated delete atomically records previously current, retained Playing IDs in the existing activity settings document, under that account's existing audience. If another client already removed the source row, the exact owned published/archived row can still provide the matching boundary. No deleted game, note, or timestamp goes into the guard. Only existing prior deletion-aware Playing IDs for verified matching games are eligible, and a fresh Playing event uses a new ID. Sync prunes IDs no longer present in retained history, keeping growth bounded by the existing activity document. This reuses reads already part of private status sync and audience checks for current shelves. Historical views still read the original records.

Local Firestore emulator checks exercised public, mutual-friends and private settings across separate account contexts. The reset dry run did not use production accounts. Physical devices and production accounts beyond public read-only checks were not exercised.
