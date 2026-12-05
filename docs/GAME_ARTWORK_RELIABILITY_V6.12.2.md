# V6.12.2 Game Artwork Reliability

## Investigation findings

The issue was not caused by the domain migration, a service worker, or changes to the PlayPrint game IDs. The app does not register a service worker. Artwork across search, game details, profiles, GameShelf, collections, tier lists, activity, reviews, and feeds uses the shared `pp654Cover` / `pp666Info` path. The box viewer reads the same catalog cover data.

Two recovery and consistency defects affected the reported games:

- Lethal Company and Boomerang Fu are seeded as `game-15` and `game-14`. V6.12.1 only attempted exact-title search for legacy records. During the live reproduction, search returned partial results and the Lethal Company detail page had no image source. That route could fail to resolve the game even though its exact IGDB record existed. The app now looks up their known IGDB IDs directly, validates the returned title and release type, and maps details back to the original PlayPrint IDs. No user records are rewritten.
- A refreshed IGDB cover could be replaced by a different valid-looking image URL already held in local or synchronized catalog data. This could leave some screens using an older cover after successful recovery. New cover revisions now carry a local timestamp used when merging catalog copies, so a newer retrieved cover wins in either merge order.

Live V6.12.1 observation found Boomerang Fu artwork loading in search and game details. Its IGDB cover URL was `https://images.igdb.com/igdb/image/upload/t_cover_big/cocwpd.jpg` (264 by 352 pixels in the browser). Lethal Company failed to render in its game detail view; its local seeded record had no cover. The official IGDB image URL `https://images.igdb.com/igdb/image/upload/t_cover_big/co5ive.jpg` rendered in the browser at 264 by 352 pixels. These observations confirm that the source images exist and distinguish the app recovery issue from missing upstream artwork. They do not replace post-deployment verification inside the app.

## Corrections and limits

- Known legacy game lookups use IGDB IDs 111529 and 212089, then validate exact canonical names before applying results.
- Existing PlayPrint IDs, names, reviews, scores, rankings, collections, activity, and achievement links remain intact. Legacy enrichment stays in memory and is not written to user preferences or Firebase.
- Failed-artwork requests use a separate persisted cooldown from ordinary metadata recovery. Empty searches retry after five minutes rather than suppressing recovery for a day; successful changed-cover refreshes are bounded to one hour.
- Existing request timeouts, concurrency cap, duplicate request sharing, and short-lived search caches remain in place. No polling, Firebase reads or writes, production data migration, domain changes, or Firebase configuration changes are introduced.
- A failed refresh keeps available metadata. If the upstream service does not return the pinned record, the cover still cannot be recovered automatically; the retry remains bounded.

## Validation

- Automated targeted regression tests cover exact-ID recovery for both legacy games, stable PlayPrint IDs, known cover URL construction, local and cross-device cover merges, failed-cover refresh cooldowns, and the existing metadata recovery safeguards.
- Type checking and production build results are recorded in the release completion report.
- Live browser inspection before this release reproduced the V6.12.1 Lethal Company failure, observed Boomerang Fu working, and loaded both official IGDB cover URLs directly. Live verification of artwork rendered by the deployed V6.12.2 app must be recorded separately; metadata retrieval alone is not proof that an image displayed.
- Authenticated accounts and physical mobile devices were not used for this investigation.
