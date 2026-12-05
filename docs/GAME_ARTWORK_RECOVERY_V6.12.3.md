# V6.12.3 Game Artwork Recovery Fix

## Follow-up finding

Live verification of V6.12.2 showed that Lethal Company still had no image in the app, even though the app's game lookup endpoint returned the correct IGDB record and cover ID. The remaining blocker was a per-game 24-hour cooldown saved by V6.12.1 after its legacy title search failed. V6.12.2's new direct lookup reused the same legacy cooldown key, so existing installations could continue skipping the exact lookup until that old timer expired.

After the cooldown correction was deployed, the live app still rendered no Lethal Company image. A request to the metadata Worker's `/game` and `/search` endpoints with `Origin: https://playprint.app` returned HTTP 200 and correct records, including Boomerang Fu (`111529`, cover `cocwpd`) and Lethal Company (`212089`, cover `co5ive`). Both responses set `Access-Control-Allow-Origin: https://jacobheiner.github.io` instead of the current application origin. Browsers therefore block the app's cross-origin response from playprint.app. This CORS mismatch is the confirmed production blocker and also explains incomplete live search results on the new domain.

## Correction

- Known legacy IDs now use a separate `identity:<game-id>` cooldown key for normal metadata recovery. A cooldown recorded by an older title search no longer suppresses the pinned exact-ID request.
- Failed-artwork refresh keeps its separate `artwork:<game-id>` cooldown. Both paths continue to use the existing request timeout, in-flight deduplication, two-request concurrency bound, and bounded retry intervals.
- Game IDs and user activity stay unchanged. Recovery is read-only with respect to account data and Firebase.

## Verification

- A regression test seeds future 24-hour cooldowns for both `game-14` and `game-15` and verifies the new exact IGDB requests still run, return the mapped cover data, retain each PlayPrint ID, and leave the old cooldowns untouched.
- Full automated tests, type checking, and production build results are recorded in the V6.12.3 completion report.
- The V6.12.3 app was live-tested as a guest. Lethal Company still had no image source and reported `naturalWidth: 0`; Boomerang Fu's V6.12.3 rendering was not independently checked. Direct Worker GET requests confirmed the external CORS header mismatch. A successful metadata response from a top-level browser navigation does not demonstrate that the app can read that response cross-origin.
- This repository does not contain the Worker deployment source. The Worker CORS allowlist must include `https://playprint.app` while retaining any still-needed origin. No Cloudflare setting was changed. After an authorized external allowlist update, repeat app-level search, game detail, navigation, and reload checks for both games before calling the artwork issue resolved.
