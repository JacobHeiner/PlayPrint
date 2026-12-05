# V6.12.3 Game Artwork Recovery Fix

## Follow-up finding

Live verification of V6.12.2 showed that Lethal Company still had no image in the app, even though the app's game lookup endpoint returned the correct IGDB record and cover ID. The remaining blocker was a per-game 24-hour cooldown saved by V6.12.1 after its legacy title search failed. V6.12.2's new direct lookup reused the same legacy cooldown key, so existing installations could continue skipping the exact lookup until that old timer expired.

## Correction

- Known legacy IDs now use a separate `identity:<game-id>` cooldown key for normal metadata recovery. A cooldown recorded by an older title search no longer suppresses the pinned exact-ID request.
- Failed-artwork refresh keeps its separate `artwork:<game-id>` cooldown. Both paths continue to use the existing request timeout, in-flight deduplication, two-request concurrency bound, and bounded retry intervals.
- Game IDs and user activity stay unchanged. Recovery is read-only with respect to account data and Firebase.

## Verification

- A regression test seeds future 24-hour cooldowns for both `game-14` and `game-15` and verifies the new exact IGDB requests still run, return the mapped cover data, retain each PlayPrint ID, and leave the old cooldowns untouched.
- Full automated tests, type checking, and production build results are recorded in the V6.12.3 completion report.
- V6.12.2 was observed live before this correction. Post-deployment V6.12.3 app image rendering must be checked separately; success from the metadata endpoint alone is insufficient.
