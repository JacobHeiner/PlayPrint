# PlayPrint Achievement System

This document is the permanent source of truth for the approved achievement catalog, XP rules, progression, visibility, data handling, and release phases. The executable catalog in `src/domain/achievement-catalog.ts` must remain synchronized with this specification. Do not change requirements, thresholds, or rewards without an explicit approval.

## Release plan

1. Achievement foundation, persistence, XP, leveling, and retroactive migration.
2. Achievement collection interface and profile integration.
3. Metallic badges and interactive 3D viewing.
4. Individual achievement celebrations.
5. Grouped achievement celebrations.
6. Final validation, refinement, and public release.

Phase 1 must not expose an unfinished collection or celebration interface. Use incremental patch versions during development. The complete feature launches as PlayPrint V7.0.0. Do not use V7.0.0 before all six phases are approved and complete. V7.0.0's update popup introduces achievements, XP, levels, collectible metallic badges, and celebrations.

## Storage and trust model

- Achievement ownership, progress, XP, level, collection rewards, migration state, and celebration acknowledgements belong to the signed-in account and synchronize across devices.
- Store a versioned account summary and immutable, deterministic activity/reward identifiers under that user's existing private `apps/playprint/users/{uid}` data path. Use Firestore transactions to check the activity/reward identifier and update progress atomically.
- Keep artwork and catalog presentation separate from earned state. An artwork replacement must not affect ownership, XP, or progress.
- Ordinary activity removal never decrements lifetime progress or XP. A repeated save, edit, retry, refresh, sign-in, or second device must not grant the same reward again.
- Evaluate only the activity types affected by a change. Session startup must not repeatedly scan the full catalog or full history. A resumable migration may scan history once and record its completion.
- Firebase Spark remains the priority. Owner-only account data may be calculated on the signed-in user's device; perfect protection from intentional manipulation of that user's own progress is not a launch requirement. Do not weaken the existing rules or expose another user's private data.
- Clients must never write global rarity totals. Under the approved Phase 6.2.1 legacy decision, the two legacy awards may use explicit creator-controlled client configuration on Spark; this is personal progression, not authoritative or tamper resistant. No global registration allocator or Cloud Functions are required for those awards. Rarity remains concealed until trustworthy cached community statistics exist.
- Structure activity identifiers and stored records so the evaluator can later move to a trusted server without changing achievement IDs or the player-facing data model.
- Retroactive progress may use only reliable existing records. Do not invent timestamps, interactions, game metadata, or eligibility. Store migration status and cursor/checkpoint state so interrupted runs resume safely. Keep retroactive unlocks distinct from new unlocks for the future grouped celebration system.

## XP and player levels

Base activity XP is awarded once per qualifying item:

| Activity | XP |
| --- | ---: |
| Review a unique game | 50 |
| Complete a unique game | 25 |
| Publish a qualifying journal entry | 10 |

Achievement reward classes are 75, 125, 250, 500, 1,000, and 2,500 XP. Use the exact reward assigned to each achievement or tier below. Hidden achievements award at least 75 XP. Legacy achievements award no XP. XP never expires or decreases. Rarity never changes XP.

All players start at Level 1 with 0 XP. For current level `L`:

- XP required to reach the next level: `500 + 100 × (L − 1)`.
- Total lifetime XP required to reach level `L`: `500 × (L − 1) + 50 × (L − 1) × (L − 2)`.
- Levels are unlimited. Unspent XP carries forward.
- All interfaces use the same centralized level calculation and expose lifetime XP, current level, XP toward the next level, XP required for that level, remaining XP, and percentage progress.
- First unique review plus first Critic tier is 125 XP, below the 500 XP required for Level 2.

| Level | Lifetime XP | Level | Lifetime XP |
| ---: | ---: | ---: | ---: |
| 1 | 0 | 2 | 500 |
| 3 | 1,100 | 4 | 1,800 |
| 5 | 2,600 | 6 | 3,500 |
| 7 | 4,500 | 8 | 5,600 |
| 9 | 6,800 | 10 | 8,100 |
| 15 | 16,100 | 20 | 26,600 |
| 25 | 39,600 | 30 | 55,100 |
| 50 | 142,100 | 100 | 534,600 |

Collection bonuses count unique **nonlegacy families**, not tiers:

| Families earned | Bonus XP |
| ---: | ---: |
| 10 | 250 |
| 20 | 500 |
| 30 | 1,000 |
| 40 | 2,500 |
| 50 | 5,000 |
| All 59 | 10,000 |

Total possible collection bonus: 19,250 XP. Award every threshold once. Achievements 63 and 64 do not count.

## Visibility and artwork

- **Visible:** show name, requirement, and progress. Conceal unearned artwork behind a question mark.
- **Mysterious:** show name and an approved cryptic hint. Conceal artwork and undisclosed requirements. No current achievement uses this classification.
- **Hidden:** show a generic Hidden Achievement entry. Conceal name, artwork, and requirements until earned.
- **Super Secret:** omit from the collection until earned.
- Tiered achievements are Visible. Keep earned tier art while showing progress to the next tier.

Use original numbered artwork in `assets/achievements`. Preserve files and illustrations. Numbers 48, 58, and 62 are unused. Number 64 is *The Founding Few*.

| Artwork numbers | Shape | Metallic styling |
| --- | --- | --- |
| 1–19 | Rounded square | Progressive tier colors |
| 20–36 | Circle | Gold border |
| 37–51 | Circle | Blue border |
| 52–61 | Elongated hexagonal gemstone | Rose copper border |
| 63–64 | Shield | Platinum border |

Metallic frames, 3D interaction, and the dedicated unbranded metallic reverse belong to Phase 3, not Phase 1.

## Tiered achievements

All are Visible. Milestone rewards are in the same order as milestone thresholds.

| No. | Achievement | Requirement | Milestones | XP by milestone |
| ---: | --- | --- | --- | --- |
| 1 | The Critic | Review unique games. | 1, 5, 10, 25, 50, 100, 250, 500, 1,000 | 75, 125, 125, 250, 250, 500, 1,000, 1,000, 2,500 |
| 2 | Words of Wisdom | Publish written reviews. | 1, 10, 25, 50, 100, 250 | 75, 125, 250, 250, 500, 1,000 |
| 3 | Spread the Love | React to unique posts. | 1, 5, 10, 20, 50, 100, 500, 1,000, 5,000, 10,000 | 75, 75, 125, 125, 250, 250, 500, 1,000, 1,000, 2,500 |
| 4 | Fan Favorite | Receive unique reactions. | 1, 10, 25, 50, 100, 500, 1,000, 5,000, 10,000 | 75, 125, 125, 250, 250, 500, 1,000, 1,000, 2,500 |
| 5 | Conversation Starter | Publish qualifying comments. | 1, 5, 10, 25, 50, 100, 500, 1,000 | 75, 75, 125, 125, 250, 500, 1,000, 2,500 |
| 6 | Worth Talking About | Receive qualifying comments. | 1, 10, 25, 50, 100, 500 | 75, 125, 125, 250, 500, 1,000 |
| 7 | Build a Party | Add unique friends. | 1, 5, 10, 25, 50, 100, 500, 1,000 | 75, 125, 125, 250, 500, 1,000, 2,500, 2,500 |
| 8 | Familiar Face | Receive unique followers. | 1, 10, 25, 50, 100, 500, 1,000 | 75, 125, 125, 250, 500, 1,000, 2,500 |
| 9 | Genre Tourist | Review games across different genres. | 2, 5, 10, 15, 20 | 75, 125, 250, 500, 1,000 |
| 10 | Platform Hopper | Review games across different gaming platforms. | 2, 5, 10, 15, 20 | 75, 125, 250, 500, 1,000 |
| 11 | Time Traveler | Review games from different release decades. | 2, 3, 4, 5, 6 | 75, 125, 250, 500, 1,000 |
| 12 | Indie Spirit | Review unique indie games. | 1, 10, 25, 50, 100 | 75, 125, 250, 500, 1,000 |
| 13 | Old School | Review unique games released at least 20 years ago. | 1, 5, 10, 25, 50 | 75, 125, 250, 500, 1,000 |
| 14 | Backlog Slayer | Complete unique games previously added to the backlog. | 1, 5, 10, 25, 50, 100, 500 | 75, 125, 250, 250, 500, 1,000, 2,500 |
| 15 | The Collector | Add unique games to GameShelf. | 5, 10, 25, 50, 100, 500, 1,000 | 75, 125, 125, 250, 500, 1,000, 2,500 |
| 16 | Game Over | Mark unique games as completed. | 1, 10, 25, 50, 100, 500 | 75, 125, 250, 500, 1,000, 2,500 |
| 17 | Backlog Beast | Add unique games to the backlog. | 1, 5, 10, 25, 50, 100 | 75, 125, 125, 250, 500, 1,000 |
| 18 | Dear Diary | Publish qualifying journal entries. | 1, 5, 10, 25, 50, 100, 500 | 75, 125, 125, 250, 500, 1,000, 2,500 |
| 19 | Matter of Taste | Create and save unique custom tier lists. | 1, 5, 10, 25, 50 | 75, 125, 250, 500, 1,000 |

## Hidden achievements

All achievements below are Hidden. Do not disclose their names, requirements, or artwork before they are earned.

| No. | Achievement | Requirement | XP |
| ---: | --- | --- | ---: |
| 20 | Early Worm Gets the Bird | Publish a review on the game's official release date. | 250 |
| 21 | Flawless | Give a game a perfect overall score of 100. | 125 |
| 22 | Not My Cup of Tea | Review a game graded D or F by PlayPrint's existing grading system. | 75 |
| 23 | Against the Grain | Give a game an overall score at least 30 points from the community average. | 250 |
| 24 | Hidden Gem | Give a game with fewer than 10 community reviews a score of at least 90. | 250 |
| 25 | Change of Heart | Change an existing review score by at least 20 points. | 125 |
| 26 | The Middle Ground | Give a game an overall score of exactly 50. | 125 |
| 27 | Tough but Fair | Review 10 games with an average personal score below 60. | 250 |
| 28 | Lightning Fast | Complete and review a game within 24 hours of marking it as playing. | 500 |
| 29 | Emotional Rollercoaster | Give one review both the highest and lowest possible category scores. | 500 |
| 30 | Great Minds Think Alike | Match a friend's exact overall score for the same game. Both qualifying friends receive it; no time limit between reviews. | 125 |
| 31 | A Friendly Debate | Differ from a friend's overall score by at least 30 for the same game. Both qualifying friends receive it; no time limit between reviews. | 125 |
| 32 | Standing Ovation | Receive 25 reactions on one review. | 500 |
| 33 | You're on Fire | Publish reviews for five unique games in one day. | 250 |
| 34 | Comedy Gold | Receive 10 laughing reactions on one post. | 250 |
| 35 | Made Someone's Day | Receive 10 heart reactions on one post. | 250 |
| 36 | Look Who's Talking | Receive comments from 10 unique commenters on one post. | 500 |
| 37 | Before My Time | Review a game released before the user's optional birth year. Birth year must remain private. | 125 |
| 38 | Fresh Out of the Oven | Publish a review on the game's release date or within the following six calendar days. | 125 |
| 39 | A Long Way Around | Review games from five different decades. | 250 |
| 40 | A Little Bit of Everything | Review games across 10 genres. | 250 |
| 41 | Generational Divide | Review two games released at least 30 years apart. | 250 |
| 42 | Family Reunion | Review five games from one franchise. | 250 |
| 43 | Familiar Territory | Review 10 games from one developer. | 250 |
| 44 | The Underdog | Give a game with a community score below 60 a personal score of at least 80. | 250 |
| 45 | Deep Cut | Review a game with fewer than five other PlayPrint reviews, excluding the user's review. | 125 |
| 46 | A Second Chance | Complete a game previously marked as stopped. | 250 |
| 47 | Welcome Back | Resume a game after it was paused for at least 30 days. | 125 |
| 49 | Better Late Than Never | Complete a game added to the backlog at least one year earlier. | 500 |
| 50 | One More Round | Complete a game again after previously completing it. No extra base completion XP. | 125 |
| 51 | My Faves | Fill every All Time Favorites slot. | 125 |
| 52 | The Novelist | Publish a written review of at least 1,000 words. | 250 |
| 53 | Short and Sweet | Publish a written review of one to five words. | 75 |
| 54 | The Curator | Create a custom collection with at least 25 unique games. | 250 |
| 55 | Making It Mine | Customize both profile picture and bio. | 125 |
| 56 | Indecisive | Change one game's play status five times. | 125 |
| 57 | Nice Try | Attempt to submit a review without required scoring categories. Preserve current validation. | 75 |
| 59 | Just One More | Add 10 unique games to the backlog in one day. | 125 |
| 60 | I'll Get to It | Leave a game in the backlog at least six months. | 125 |
| 61 | The Backlog Strikes Back | Have at least 100 games in the backlog simultaneously. | 250 |

## Super-secret legacy achievements

Both achievements below stay completely absent until earned. They award no XP and do not count toward collection bonuses.

| No. | Achievement | Eligibility |
| ---: | --- | --- |
| 63 | Before It Was Cool | Available to existing and newly registered accounts while the creator-controlled award configuration is enabled. The creator disables new awards when PlayPrint officially launches publicly. |
| 64 | The Founding Few | Available to existing and newly registered accounts while the creator-controlled award configuration is enabled. Approximately 50 recipients is the intended target, not a strict limit; the creator manually disables new awards when reached. |

## Activity and metadata handling

Use existing activity records and metadata where sufficient. Review edits do not count as new unique reviews; changing scores may unlock achievement 25 once. Replayed completions do not award base completion XP. Reaction identity is per actor and target post, so unreacting and reacting again does not increase lifetime unique progress. Friend score comparisons award both people independently and only after each account's eligibility is confirmed.

The application currently stores play status history, review history, journal entries, backlog dates, favorites, collections, tier lists, profile settings, game genres/platforms/franchises/developers, and release dates in account data or catalog metadata. These records are client-synchronized and can be edited by their account owner. Missing records or metadata must not be fabricated.

Known limitations to resolve without silently changing requirements:

- Incoming reactions and comments belong to other users' documents. On Spark, this app cannot securely push awards into another user's private achievement record; the existing rules deny it. Reliable, efficient automatic handling needs a trusted event processor or a separately authorized safe design.
- The approved simplified legacy design does not use a global registration roster or exact first-50 allocator. Achievements 63 and 64 use independent creator-controlled availability settings and reliable Firebase Auth creation timestamps where available.
- IGDB metadata currently stores release dates as calendar dates. Achievements 20 and 38 compare those dates with the original review publication calendar date and do not require a verified release time.
- The game's metadata may omit genres, platforms, release dates, franchises, or developers. Do not treat missing values as a match.
- PlayPrint community averages and reviewer counts require current, privacy-eligible community records. IGDB aggregate ratings/counts are not PlayPrint community scores.
- Achievement 37 uses the optional private-only birth year field and excludes it from public profile and sharing data.
- Phase 6.2.1 approved the player's local calendar day for achievements 33 and 59. Store a consistent local date when qualifying activity occurs and deduplicate it across sync, timezone changes, and retries. Older records without a reliable local date remain unsupported retroactively.
- Existing status history supports starts, pauses, stops, resumes, completion, and replay actions, but edited/deleted entries cannot prove activity that no longer exists.
- The application can evaluate personal conditions on-device under Spark, with the approved risk that determined account owners can manipulate their own client-calculated awards. Do not publish rarity without trustworthy community data.

## Phase 6.2.4 game metadata implementation

The metadata evaluator reuses the existing IGDB catalog and cache. Current game results provide genres, supported platforms, `first_release_date`, developer companies marked as developers, and explicit franchise relationships where the existing Worker response includes them. The catalog now retains relationship IDs when supplied, original names for compatibility, release-date precision, explicit Indie genre status, and a metadata schema version. No new metadata service, API route, or request was added.

Genre identities use normalized names so older saved catalog records and current ID-enriched records do not split the same genre. Platform Hopper preserves the earlier identity rule: use the IGDB platform ID when present and normalized platform names otherwise. Supported game platforms remain the established definition; console generations remain distinct. Release decades and years remain account-scoped sets merged inside the existing Firestore transaction; Generational Divide stores only the earliest and latest reliable release dates needed for its comparison. Family Reunion uses explicit franchise relationships only and excludes collection names. Familiar Territory uses developer-marked companies only and prefers stable IDs, falling back to normalized developer names when IDs are unavailable. Publishers, similar titles, and assumed parent-company relationships are not used.

Indie Spirit qualifies only when IGDB supplies the explicit Indie genre. Missing Indie metadata is unknown, not confirmed non-Indie. Old School compares the retained review publication timestamp with the release date. For date-only releases, eligibility begins the day after the twentieth anniversary to avoid assuming a release time. Early Worm Gets the Bird qualifies only when the stored original review publication date equals the official release date. Fresh Out of the Oven qualifies on that date and the following six calendar days. The original stored local publication date is preferred; older reviews without it use their retained publication timestamp's UTC date. Missing or incomplete release dates do not qualify either achievement. Lightning Fast remains unawardable from current IGDB date-only data because a verified release time is unavailable.

Catalog metadata changes reevaluate retained reviews only for records that changed. Migration version 3 rebuilds retroactive metadata signals after synchronized account restoration and uses the existing stable event/reward ledger so prior XP is not paid again. Missing historical reviews or metadata are not fabricated. Newly available metadata can establish unresolved eligibility, and metadata corrections do not revoke earned ownership. Retroactive metadata support is partial where records may be incomplete. These are client-calculated personal achievements under the approved Spark trust model.

V6.11.59 adds a bounded metadata enrichment pass for existing reviewed IGDB records whose cached data predates the explicit metadata fields. It schedules at most ten stale reviewed records per app start through the existing two-request queue. Successful catalog writes mark schema version 2, so later starts skip those records; unsuccessful entries can resume on a later start using existing retry cooldowns. This is limited to games with retained reviews and uses the existing synchronized catalog preference rather than a separate database path or external service.

## Phase 6.2.5 legacy awards and release-date corrections

V6.11.60 changes Early Worm Gets the Bird (20) to require a review published on the game's official release date. Fresh Out of the Oven (38) requires publication on release day or during the next six calendar days. Both use a valid full calendar release date from the existing metadata cache and the review's immutable `publishedLocalDate` when present. Older retained reviews without that field use their original `saved` timestamp's UTC date as a stable fallback, never the current device timezone. Missing or incomplete release dates do not qualify. Ordinary edits do not create a new publication; metadata refresh can reevaluate retained reviews with reliable dates. The two achievements may unlock from one review and each keeps its approved reward, artwork, name, and Hidden classification.

Before It Was Cool (63) and The Founding Few (64) use the normal account-owned achievement transaction and celebration queue. The independent, initially enabled configuration lives at `achievementReleaseConfiguration.legacyAwards` in `src/domain/achievement-release.ts`. On successful account preference restoration, the evaluator uses the signed-in, non-anonymous Firebase Auth user's `metadata.creationTime`. A missing or invalid creation timestamp is not inferred. Awards use deterministic per-account event IDs, write `verifiedAt` for the existing super-secret display safeguard, grant zero XP, and do not add collection progress or count toward the 59 ordinary achievements. If both qualify, their unlocks share one grouped celebration record. The ordinary achievement release switch remains false, so interfaces and genuine celebration playback remain hidden until official activation; pending unlock records remain queued.

To close either award, in a separately authorized application update set only that entry's `enabled` value to `false` and its `cutoffAt` to the chosen UTC Unix timestamp in milliseconds. An account with a reliable Auth creation timestamp earlier than the cutoff remains eligible when it returns later. Accounts created at or after the cutoff are not eligible. Setting `enabled` false with `cutoffAt: null` closes awards without a retroactive cutoff exception; existing ownership is never revoked. The two initial entries are both `{ enabled: true, cutoffAt: null }`. The Founding Few intentionally has no hard recipient limit or registration counter. This client-side design is not tamper resistant, as accepted by the creator. No global allocator, backend service, Firebase rule or billing change is introduced.

Legacy eligibility is evaluated after successful synchronized account restoration and runs through the existing private account path and transaction ledger. It does not run from the Celebration Tester. Development previews remain isolated. No manual production migration, account repair, security-rule change, or production data write was performed as part of preparing this release; legitimate eligibility can be recorded during normal account restoration after this version is deployed.

## Phase 6.2.6 recovery and functional verification

V6.11.62 adds a bounded sender outbox for incoming reaction and comment evidence and a separate account-scoped recipient inbox at `/apps/playprint/socialAchievementInboxes/{uid}/events/{eventId}`. Sender intents are saved before the existing interaction write and retried on explicit account initialization, reconnect, or focus. Inbox permission denial does not block the social interaction. The recipient reads at most 200 events per sync, processes at most five posts, commits progress through stable activity markers and the transactional XP ledger, and deletes evidence only after successful processing. Duplicate processing is harmless. Switching accounts stops the active drain.

Inbox synchronization evaluates achievements 4 and 6 from individual incoming evidence and evaluates achievements 32, 34, 35, and 36 from a current bounded snapshot of the affected post. Reactions from separate posts and historical inbox events are never combined into simultaneous thresholds. Ten unique commenters count across comments and replies on the same post. Qualifying thresholds can be awarded during inbox synchronization without opening the affected post. Very old interactions outside the current query limits can be missed until a later event; a threshold reached and lost while the owner was offline is not reconstructed.

The exact proposed match is in `docs/PHASE_6_2_6_FIRESTORE_RULES_PROPOSAL.md` and is synchronized into `firestore.rules`. The creator reports manual publication on 2026-12-05. Dedicated Firebase Emulator tests pass against the synchronized repository rules, but production permissions have not been independently authenticated. The rule binds evidence to an actor-owned source interaction and a visible recipient-owned post. It does not permit other accounts to read or delete the inbox or write the recipient's achievement summary, activity markers, reward ledger, or celebrations. Evidence is client-originated, not a trusted server event, and is unsuitable for security decisions or rarity.

The achievement release switch remains independent of patch version and disabled, the preview route remains present, and the catalog artwork map covers all 61 entries while IDs 48, 58, and 62 are intentionally unused. Automated coverage includes evaluator boundaries, stable reward identities, migration resume, account-scoped transactions, celebrations, release gating, privacy presentation, and metadata fallback. Authorized production account testing, cross-device restoration, and physical haptic and animation checks remain outstanding.

## Phase 1 implementation record

The Phase 1 foundation is intentionally invisible in the production interface. It uses the signed-in user's existing private Firestore path, not the separate read-only `/apps/playprint/achievements/{uid}` path. Each accepted activity signal is applied in a Firestore transaction with an immutable per-user activity marker, reward ledger identifiers, account summary, and a persistent celebration group. Typical activity transactions read the marker and summary, then write those records; threshold events add reward and celebration writes. There are no achievement listeners or polling loops. Existing account preference synchronization supplies the personal activity changes.

The versioned migration checks its persisted status before constructing historical signals. Current migration version 3 waits for remote preference restoration, fingerprints its signal source, resumes from a matching checkpoint, and uses deterministic event IDs and idempotent transactions. A changed source restarts from the beginning safely because transaction markers prevent reward duplication. All version 3 unlocks share the `retroactive:migration:v3` celebration group. Playback and acknowledgement are separate from ownership and XP. This client-side path is appropriate only for personal progression under the approved Spark trust model; an account owner can still manipulate their own client-calculated state.

The following bullets preserve the Phase 1 implementation audit and its accepted historical limitations. Later phase records supersede its trigger-status statements where noted. The current evaluator has signals for unique reviews and written-review tiers, score conditions, review metadata dimensions when present, status/completion/backlog history, outgoing unique-post reactions, mutual friendships, GameShelf additions, saved custom tier lists, qualifying journal entries, favorites, and profile customization. Remaining caveats are:

- Incoming reactions and comments use the V6.11.62 recipient inbox path documented in Phase 6.2.6. The revised match is synchronized in `firestore.rules`; the creator reports manually publishing it on 2026-12-05. Automated Emulator tests pass against the repository rules, while production permissions have not been independently authenticated. Community-score comparisons, friend score comparisons, and reviewer counts use current application review activity. Received-follower totals use current follow edges. Client writes to another user's private awards remain prohibited.
- Phase 6.2.1 approved qualifying comments as any nonempty published comment or reply on another player's content. Each comment counts once; edits do not count again; deletion does not reverse lifetime progress; comments on one's own content do not qualify. Current-snapshot incoming comment evaluation and bounded offline evidence processing are wired. Production permission behavior still needs authorized two-account verification.
- Achievement 12 uses IGDB's explicit Indie genre; absent classification remains unknown. Achievements 20 and 38 use date-only calendar comparisons as documented below. Achievement 37 uses the optional private birth-year field. Achievement 57 needs a review-validation-attempt signal without changing existing validation.
- Achievements 33 and 59 use the approved player-local calendar day. Reliable historical local-date evidence is needed for retroactive evaluation; do not infer a date from UTC or a current timezone.
- Achievement 28 is wired across retained play-start, completion, and review timestamps. Historical eligibility remains partial when any timestamp is missing.
- Backlog dates currently retain one add timestamp per game, not a full add/remove history. Achievements 14 and 49 can only use that recorded timestamp; a later re-add can overwrite the earlier eligibility evidence. Missing or overwritten history must not be reconstructed.
- Achievements 63 and 64 use independent creator-controlled availability switches in `src/domain/achievement-release.ts`. Both initially start enabled. While enabled, they are available to existing and new registered accounts with a reliable Firebase Auth creation timestamp. To close one, the creator authorizes an application update that sets that achievement's `enabled` to `false` and `cutoffAt` to the UTC Unix timestamp in milliseconds. A reliably timestamped account created before the cutoff remains eligible if it signs in later; after-cutoff accounts are not. If no cutoff is established, disabling prevents new awards without revoking existing ownership. The Founding Few target is approximately 50, not a strict limit. Existing ownership remains permanent. The client-calculated design is not tamper resistant; older cached clients may temporarily retain old settings. No allocator, Cloud Functions, paid infrastructure, or security-rule change is used.
- Existing outgoing reaction history is not stored as a reliable per-account lifetime ledger. New unique reactions are tracked from this phase forward; no historical reaction count is fabricated.

The `assets/achievements/index.csv` catalog index and all 61 mapped PNG files are verified by the automated achievement test. Artwork numbers 48, 58, and 62 remain absent by design; 64 maps to *The Founding Few*. Source images and filenames remain untouched.

## Future celebration behavior

Ownership and XP are committed before any celebration. Persist an unlock-event record with unlock/tier identity, XP total, origin (`new` or `retroactive`), and acknowledgement state. Playback must never award XP. Acknowledged events never replay across refresh, sign-in, or device changes. Phase 4 handles one unlock; Phase 5 groups simultaneous unlocks and retroactive migrations in a single adaptive grid, caps duration and haptics, honors reduced motion, and preserves earned records when playback is interrupted.

## Phase 2 approved interface and implementation record

- The personal profile adds a thin blue XP ring around the existing avatar, with the bottom gap running clockwise from seven o'clock to five o'clock. It uses current-level progress from the centralized formula, rounded ends, and a neutral gray track. Level appears in a small muted pill beside the username. The existing profile grid retains its Achievements button without counts or XP totals.
- The Achievements page order is header/back navigation, player level card, unique-family summary, All/In Progress/Completed filters, and a vertically scrollable card list. The level card shows lifetime XP, progress toward the next level, next level, and remaining XP. The summary counts each of the 59 nonlegacy families once.
- In Progress shows upcoming milestones only for visible achievements. Hidden requirements, names, artwork, and rewards stay concealed. All shows visible progress and earned tiers alongside generic hidden entries. Completed retains every earned tier as a revisitable entry and omits historical XP. Legacy entries require a verified award marker before appearing.
- Public progression and achievements use the existing Achievements profile visibility section. Newly generated shared content contains lifetime XP and earned achievement records only. It never includes unfinished achievement progress. Public collection rendering shows completed ownership only. The existing section access rules enforce public/friends/private access. Private profiles do not publish progression data. Client-written legacy claims are not treated as verified.
- The interface uses approved artwork as supplied, in neutral reusable containers carrying the future badge shape metadata. It does not add metallic effects, rotation, celebrations, or XP to completed cards. Community rarity remains hidden unless a cached value has a valid percentage, sample size, and calculation time from a trusted source. No such source currently exists.
- Opening a collection does not scan history, reevaluate achievements, or award rewards. It reads the cached account summary, refreshing the owner summary at most once per short cache window. Public views read the existing shared Achievements section and do not add listeners. The owner summary mirror is updated only when shared visibility is enabled and its projected content changes.
- Phase 2's original comment and legacy assumptions were superseded by the Phase 6.2.1 creator decisions below. Rarity remains hidden pending trustworthy data; incoming social activity still needs a feasible privacy-preserving trigger.

Phases 3–5 implement the approved badge and celebration behaviors above; do not expose them as placeholders before those phases.

## Phase 3 approved badge and viewer decisions

- The All filter is stably partitioned into unfinished entries followed by completed entries. Tiered families with an upcoming milestone stay in the unfinished group, while each earned tier remains available in the completed group. Fully earned families therefore appear only in the completed group. Completed cards carry a subtle checkmark; In Progress and Completed filters retain their Phase 2 behavior.
- The shared badge face is used in collection cards and the interactive viewer, and is structured for reuse by later celebration phases. Original PNG files and names remain unchanged. Artwork is loaded from the catalog asset path and displayed through CSS clipping and filters. Unearned art stays a question mark; hidden and super secret disclosure rules are unchanged.
- Tiered achievements use the adaptive metallic progression recorded in the Phase 5.1 section below. That material sequence supersedes earlier tier color mappings and is selected from the achievement family's total milestones and the earned tier.
- Achievements 20–36 use circular gold medals; 37–51 except unused 48 use blue titanium circles; 52–61 except unused 58 use rose copper elongated hexagons; and verified earned legacy achievements 63–64 use platinum shields. All material treatments use reusable CSS gradients, bevels, highlights, inset shading, clipping, and simulated thickness. No metallic effect is baked into source art.
- Earned badges open a themed viewer with the achievement name, completed requirement, optional tier, and rarity only when a valid trusted rarity value is available. It displays no historical XP. Pointer dragging provides full horizontal rotation, bounded vertical tilt, and angle-responsive highlights; Front, Back, and Close controls are available. The reverse is a dedicated unbranded metallic surface. The creator approved the unbranded reverse; do not add a logo or mirrored achievement art. Viewing a badge does not read Firebase or modify achievement state.
- The viewer uses pointer capture and direct transform updates without a persistent animation loop. Reduced-motion preferences shorten settling transitions. Celebration playback remains unimplemented until Phases 4 and 5.
- Community rarity remains concealed because no trustworthy cached community ownership statistics source is available. The client-owned public profile snapshot is not suitable for global rarity. The Phase 6.2.1 legacy configuration decision supersedes the original trusted allocator requirement.

## Phase 3.1 metallic badge appearance amendment

This amendment supersedes the Phase 3 silhouette mapping above. Every badge uses the same rounded-square container in the achievement collection and interactive viewer, and future Medal Gallery and celebration interfaces must reuse the same shape and shared badge component. Metallic colors continue to distinguish categories: tiered achievements retain their progressive tier metals, 20–36 gold, 37–51 blue titanium, 52–61 rose copper, and verified legacy 63–64 platinum. Standalone and legacy illustrations remain full color. Existing category metal borders and reflective sheen are preserved.

Tiered illustrations remain source-file safe and monochromatic, with a light metallic glaze coordinated to their tier frame. The glaze preserves line contrast and details; silver and platinum-like tiers use a brighter neutral finish. Unearned artwork remains the question mark placeholder. The source artwork is never recolored or overwritten.

The viewer reverse is a dedicated unbranded metallic surface using the same material colors, texture, gradients, reflective highlights, rounded shape, and simulated thickness as the front. It does not show the achievement art or PlayPrint branding. No XP, ownership, or progression data changes when viewing badges.

The Medal Gallery reuses the shared badge renderer and is available from personal and permitted public achievement collections. It displays earned tiers only in a five-column grid, with a capped staggered entrance and occasional randomized metallic reflections. Reduced motion disables these effects.


## Phase 4 individual celebration implementation

- Newly earned, non-retroactive records containing exactly one achievement or tier can play an individual celebration. Existing grouped and retroactive records remain unacknowledged for Phase 5; Phase 4 never fans a group out into sequential popups.
- The popup embeds the shared two-sided medal renderer used in the collection and Medal Gallery. Its dedicated back is an unbranded metallic surface matching the badge material. Drag, tilt, reflective lighting, Front, and Back controls remain available during the celebration.
- The entrance uses a short medal drop, rapid rotation that settles front-facing, snap pulse, and a limited confetti burst. Achievement details and the reward amount appear after the entrance. Continue acknowledges the durable record first, then animates the medal toward Profile or the visible Achievements destination and briefly bounces that button without changing the current route. A failed acknowledgement leaves the celebration open for retry.
- A single account-scoped Firestore listener streams unacknowledged celebration records. A Firestore transaction claims a record for a browser tab before playback, with a renewable ten-minute lease; acknowledgement is transactional and idempotent. A crashed session leaves the record pending so it can be retried after the lease expires. Reward ownership and XP remain solely in the Phase 1 activity transaction and are never modified by playback.
- Reduced motion disables the drop, spin, confetti, and flight effects and keeps the controls usable. Pointer capture supports touch and mouse; Escape and backdrop clicks cannot discard a pending celebration. No animation loop runs outside an open celebration.
- Localhost, or the explicit `?devPreview=achievement-celebration` development preview query, reveals a Settings tester with actual catalog artwork, material/tier selection, a 1–30 simulated count, and repeatable playback. Preview mode does not call the reward store, claim/acknowledgement APIs, or write to Firebase.
- A newly opened tab on another device waits for an active ten-minute playback claim to expire if the claiming tab closes without acknowledging. Existing Spark client-side trust limitations, trusted legacy eligibility, reliable global rarity, and unresolved activity metadata are unchanged.

## Phase 5 grouped celebrations and animation polish

- Multiple unlocks persisted under one activity group display together in one rounded celebration. Small batches retain larger medals. The responsive grid centers incomplete rows and fits counts from 1 through 30 within the available popup area without an inner scroll, keeping the title, count, combined XP, and Continue visible. Exceptional batches above 30 use a contained, scrollable medal grid so every earned medal remains accessible.
- Grouped medal arrivals use a smooth exponential acceleration curve normalized to the batch size. The initial pace is comfortable, gaps shorten continuously, and total arrival timing is capped. Reduced-motion users see the medals immediately without the entrance sequence.
- Tapping a group medal opens a separate interactive inspection modal with its name, tier, completed requirement, and trusted rarity when available. Closing it returns to the unchanged group without replaying arrivals or acknowledging the celebration.
- Individual celebration entrances start centered at a very small size and grow in place while rotating continuously in one direction around the Y axis. The turn decelerates through an equivalent forward-facing angle, adds a restrained settling pulse, then releases into shared pointer interaction without an orientation reset. The entrance turns a separate wrapper; its final 1800-degree transform is committed inline before the entrance animation is removed, while the interactive badge starts at zero yaw. This prevents a second turn and leaves the medal still until interaction. Reduced-motion users see the settled state immediately.
- A focused non-interactive medal stage prevents the browser's initial focus outline from appearing as a square around the badge; real buttons retain keyboard focus indicators.
- Tiered medals map by family milestone count: every sequence starts Bronze, Silver, Gold; higher finishes are selected in established order from Rose Gold, Platinum, Titanium Blue, Emerald, Amethyst, and Obsidian; the final finish is always Iridescent. The approved sequences for five through ten tiers are respectively Bronze/Silver/Gold/Obsidian/Iridescent; Bronze/Silver/Gold/Amethyst/Obsidian/Iridescent; Bronze/Silver/Gold/Emerald/Amethyst/Obsidian/Iridescent; Bronze/Silver/Gold/Titanium Blue/Emerald/Amethyst/Obsidian/Iridescent; Bronze/Silver/Gold/Platinum/Titanium Blue/Emerald/Amethyst/Obsidian/Iridescent; and Bronze/Silver/Gold/Rose Gold/Platinum/Titanium Blue/Emerald/Amethyst/Obsidian/Iridescent.
- The shared renderer applies the material to the front, monochromatic illustration glaze, edges, thickness, and unbranded metallic reverse. Iridescent color shifts with the pointer-controlled reflection angle and does not use a continuous animation. Standalone and legacy medal finishes remain unchanged. The game-case gloss is moderately brighter and wider, with stronger angle response; favorites confirmation is unchanged.
- The current development tester continues to use the same renderer and celebration playback for individual previews and groups up to 30, without writing preview rewards or acknowledgements. Retroactive groups remain held until the official V7.0.0 release gate.
- Celebration ownership, XP, grouping, claims, acknowledgement, and Firebase reads/writes are unchanged by these presentation updates. Existing client-side trust limitations, trusted legacy eligibility, global rarity availability, and unresolved activity metadata remain. Authenticated celebration appearance still requires creator review. Phase 6 must wait for that approval.

## Phase 5.2 final visual corrections

- The individual entrance and pointer rotation use separate transform layers. The completed entrance remains frozen on its filled forward-facing turn while pointer interaction changes only the inner badge. This avoids removing the animation effect and normalizing its multiple turns back to the base transform.
- Source inspection found that the separate physical depth slab relied on `clip-path` alone for rounded corners. The slab and medal faces now also carry explicit matching corner radii; the face inset keeps its smaller radius. The preserve-3D hierarchy, face transforms, and clip paths remain intact. This addresses the suspected initial identity-transform compositor artifact, but requires visual confirmation in an authenticated browser before it can be reported as visually resolved.
- The previous grouped layout estimated from viewport dimensions, imposed minimum viewport sizes and medal sizes, reserved label height, and used a flex-wrapped card layout. In addition, generic dialog-button rules supplied margins, borders, and padding that were not fully reset. The grouped celebration now measures its actual open grid box after the title and count and the permanently visible XP and Continue area have taken their space. A layout search selects columns and medal size from that measured width, height, and row gap; a resize observer and visual-viewport/window resize handlers recalculate it. Incomplete rows are centered.
- Grouped medals are standalone accessible buttons with descriptive `aria-label` values. Their celebration grid has no individual rectangular tiles or name/tier labels. Tapping a medal continues to open the separate inspection dialog. The standard collection and Medal Gallery are unaffected.
- Up to 30 medals use a non-scrolling measured grid. Only groups above 30 use the existing contained scroll fallback, with sizing based on up to four visible rows; all earned medals remain in the scrollable collection. The heading, count, combined XP, and Continue control stay reserved and visible, and Continue remains disabled until arrivals finish. Actual layout bounds are covered by automated geometric tests across small, short, mobile-width, and desktop-width grid boxes. Authenticated browser visuals remain pending creator validation; passing geometry and source checks do not establish screenshot-level appearance.
- No achievement data, artwork, XP, level calculations, requirements, ownership, privacy, Firebase rules, account records, or celebration acknowledgment behavior changed. Phase 5.3 leveling rebalancing remains deferred.

## Phase 5.2.1 celebration bug fixes and collection polish

- The prior transform handoff removed `ppCelebrationEntranceActive` after writing an equivalent 1800-degree inline transform. That also removed the CSS animation's filled transform effect. The browser then had to decompose a multi-turn rotation into a normalized transform, which could visibly turn again. Keep the entrance class and its completed fill effect for the dialog lifetime; a separate finished marker enables the inner badge's pointer controls without changing the resting outer transform. The animation keyframes and timing remain unchanged. Code-level lifecycle checks pass, but the several-second stationary appearance still needs creator visual confirmation.
- Individual haptics are scheduled from the entrance animation's `animationstart`, with four increasingly long pulses, a stronger pulse on the actual entrance `animationend`, and diminishing crackles alongside the confetti callback. Reduced-motion users skip haptics. Unsupported vibration is a no-op, hidden-page interruption and dialog close cancel pending pulses, and the existing grouped per-arrival vibration remains untouched. Physical intensity and timing have not been verified on a supported device; creator device testing is required.
- Group Continue remained disabled because arrival completion queried `[data-celebration-reveal]`, which Phase 5.2 had removed when making the XP and Continue area permanently visible. Completion now enables and focuses the Continue button directly. The dialog close action is protected against repeated activation; failed real acknowledgements still restore the button and leave the pending dialog open. Preview acknowledgment remains local and bypasses all account writes.
- After successful acknowledgment, medal visuals are cloned into an inert, `aria-hidden`, pointer-transparent layer at their screen coordinates. The dialog closes synchronously before the flight starts, restoring normal app interaction. Individual medals wait briefly then fly and shrink to the current collection destination. Groups stream medals individually with progressively shorter departure intervals and an overall capped delay. Viewport changes or scrolling cancel the decorative flight and clean up its clones; a removed destination skips the bounce. Reduced motion fades the decoration without the full flight. No reward is issued during playback.
- Unit tests cover collection timing, haptic timing data, disabled-state completion contract, duplicate activation guard, preview separation, and overlay behavior in source. Build and DOM-level execution can verify logic, but an authenticated celebration visual run and physical haptic quality remain unverified here. The grouped medal sizing, spacing, and layout styles are unchanged.

## Phase 5.2.2 individual medal entrance rebuild

- The individual entrance no longer uses the previous CSS keyframes, CSS animation events, timeout fallback, or a filled CSS animation as the resting-state owner. One Web Animations API effect is the only entrance source for Y rotation; a separate effect controls scale. Both use the established 1.42-second presentation, with monotonically increasing Y angles ending at 1800 degrees and the existing scale settle.
- When both effects finish, the handoff writes the forward-equivalent `rotateY(0deg)` and settled `scale(1)` inline, disables transform interpolation first, then cancels the finished effects. The turn wrapper remains transition-free. The inner shared badge begins pointer interaction from its existing zero yaw. This removes the former dependency on browser normalization of a retained multi-turn transform and prevents a transition from animating between the equivalent endpoint and resting value.
- Haptic buildup starts with the replacement turn and the existing strongest pulse is triggered from its successful completion; the existing crackles stay aligned with confetti. Grouped haptics and reduced-motion behavior are unchanged. Closing the dialog cancels both entrance animations and pending haptics.
- Automated regression coverage verifies ordered, one-direction rotation values, the 1800-degree forward endpoint, the disabled-transition-before-cancel handoff, removal of the old keyframes and event callbacks, animation cleanup, and the existing haptic lifecycle. These checks do not establish the rendered appearance. No authenticated visual run or five-second post-entrance observation has been completed in this environment; creator visual confirmation remains required before proceeding to Phase 5.3.

## Phase 5.3 progression rebalancing

- The centralized level formula is `500 + 100 × (L − 1)` XP for the next level and `500 × (L − 1) + 50 × (L − 1) × (L − 2)` lifetime XP to reach level `L`. Levels remain unlimited, and unused XP carries forward. Level 100 requires 534,600 lifetime XP; this is a milestone, not a cap.
- XP audit: unique review, unique game completion, and qualifying journal activity signals use 50, 25, and 10 base XP. Review edits omit base review XP; repeat completions omit base completion XP. Transactional activity markers and reward IDs make retries, synchronization, and concurrent devices idempotent. Achievement tiers and one-time collection bonus IDs remain in the same transaction and the collection bonus total remains 19,250 XP.
- Retroactive migration reuses deterministic activity signals and stored completion status; it is not relaunched by changing the level formula. Celebration playback and transactional acknowledgement only update celebration claim/acknowledgement fields and do not award XP. The development tester creates local simulated records and calls the celebration renderer with preview mode; preview Continue bypasses acknowledgement writes and does not record activity.
- The account summary stores lifetime XP rather than a cached level. All profile rings, personal/public level indicators, and the achievement progression card derive their values from the centralized calculation. Applying the new formula therefore changes displayed levels without rewriting lifetime XP, achievement records, reward ledger entries, collection bonuses, activity history, or pending celebrations. No stored derived level needed reconciliation.
- The source audit found no duplicate reward path requiring a correction. Production account totals were not read or changed, so this audit does not determine whether any particular user's earned lifetime XP is accurate. Existing device synchronization and Spark architecture are unchanged.

## Phase 5.4 achievement interface refinement

- The achievement page orders its upper sections as player level, Medal Gallery control, collection summary, filters, and achievement list. The collection summary says “achievements” for players; internal counting still treats each nonlegacy achievement family as one unit out of 59.
- Filter changes update only the achievement list and filter selection, without reloading account data or moving the page header, level card, gallery control, summary, or filters. List content slides in the direction of the selected filter. Reduced-motion settings skip the transition, and rapid changes cancel the preceding motion.
- All and In Progress prioritize active goals by the displayed fraction toward the next unearned milestone, then known zero-progress goals. All follows with generic hidden entries and puts completed entries last. Ties retain catalog order; hidden details and super-secret visibility rules are unchanged.
- Medal Gallery renders one unlabeled medal control for each earned tiered achievement, using its highest owned tier, plus each earned standalone and verified legacy achievement. Controls retain descriptive accessible names. This is a presentation projection only: the completion list and account records continue to preserve every earned tier.
- Gallery medals carry only their earned tier list into the existing interactive viewer. Directional controls browse those earned tiers, update the material, artwork, tier label, requirement, and available rarity, and stop at either end. The popup and controls remain stationary, reduced motion is respected, and the existing drag-to-rotate interaction stays separate from tier navigation.
- The refinement uses loaded account and shared-profile snapshots only. It does not add Firebase reads, writes, listeners, migrations, rewards, or ownership changes. Celebration and progression systems are unchanged.

## Phase 3.1 completion record

- Earned tiers are grouped inside collapsible achievement-family cards. Each family summary prominently identifies its highest earned tier, and each previously earned tier remains individually accessible in the expanded list and Medal Gallery. Families with unfinished milestones remain in the unfinished portion of All; fully completed families stay in the completed portion.
- Profile XP rings now use a thicker stroke and more space around the existing avatar. Their continuous five-sixths arc still begins at seven o'clock and ends at five o'clock, using current-level progress. The level bubble appears beneath the bio. Personal and public indicators use synchronized progression subject to the existing Achievements visibility setting.
- The public Achievements section continues to use existing profile sharing permissions. Collection rendering and badge inspection reuse the already loaded shared snapshot and do not add Firebase reads, listeners, or writes. Public tier actions refresh the active public profile.
- Medal Gallery presents every earned standalone achievement and earned tier in a five-column grid. Tiles use the shared rounded-square metallic badge renderer, preserve original images, and support the same interactive front and reverse inspection. Entrance staggering is capped at 480ms; some badges receive one brief randomized reflection. Both effects honor reduced-motion preferences.
- Community rarity remains hidden unless trustworthy cached data becomes available. The later Phase 6.2.1 creator decision replaced the earlier proposal for official legacy verification and an exact first-50 allocator with independent manual switches; Phase 6.2.5 records the implementation. Celebration playback remains a Phase 4/5 task.


## Phase 3.2 metallic badge polish

- Tier artwork retains the original light image field and dark illustration details. CSS no longer inverts or screen-blends the illustrations. The light field multiplies into the brushed metal face beneath it, removing the visible rectangular image panel while keeping the original PNG files replaceable.
- The full tier badge face uses matching material gradients, fine brushed-metal texture, a restrained metallic glaze, and inset shading. The shared angle-responsive highlight passes over the artwork and frame together. Standalone and legacy illustrations retain their original full-color treatment.
- The interactive reverse uses a dedicated unbranded metallic surface with the same material, thickness, texture, and dynamic face-wide reflection as the front. The creator approved omission of reverse branding.
- No ownership, progress, XP, privacy, Firebase, or source-art data changes are made by rendering or inspecting badges. CSS effects remain local and lightweight; no continuous rendering loop or additional data request is introduced.


## Phase 6.2.1 foundation and data integrity decisions

This section supersedes conflicting Phase 1 through Phase 6.1 statements above. It records the approved decisions and the V6.11.55 foundation behavior. It does not claim that all individual evaluators are implemented.

- **Release gate:** `src/domain/achievement-release.ts` is the single explicit public-release switch. It stays false before official V7 activation. When the creator activates it for V7.0.0, keep it true in later releases. Until then, ordinary users do not see achievement navigation, level indicators, XP rings, collection pages, public achievement interfaces, or genuine celebrations. The existing localhost and `?devPreview=achievement-celebration` development preview remains available, and simulated Continue bypasses reward and acknowledgement writes. Activity recording remains intact.
- **Migration readiness:** remote preference restoration must succeed for the active UID before achievement migration runs. A failed restore leaves the migration pending and a single online handler retries restoration. Migration v2 fingerprints the deterministic signal source and uses its checkpoint only when the fingerprint matches; if not, it safely replays from the start under immutable activity markers. It upgrades completed v1 migration records without clearing existing XP or earned ownership. No production migration was run in this phase.
- **Dimension identity:** genres, platforms, release decades, and release years are canonicalized and unioned in the account summary transaction. This prevents duplicate dimensions across simultaneous events on current clients. Achievement 39, 40, and 41 evaluation uses the merged account dimensions rather than stale local review aggregates. Metadata refreshes can contribute dimensions later without re-awarding base review XP. Existing over-counts are not decremented or reconciled automatically; any account-specific repair needs separate authorization and reliable source evidence.
- **Outbox recovery:** when synchronized preferences differ from the stored last-sync base, their deterministic achievement signals are regenerated after remote restore and migration. Existing transaction markers prevent duplicate XP and ownership. If both the local outbox and the durable difference evidence are gone, an activity signal with no other synchronized evidence cannot be recovered; no recurring full-history scan was added.
- **Retroactive metadata:** every catalog entry carries one of `full`, `partial`, `unsupported`, or `pending`. Migration skips unsupported and pending progress/unlocks. Full and partial still mean the currently available source records may support some evaluation; they do not guarantee every historical qualifier exists. Update these values as later phases add or verify evaluators. The categories are listed in the catalog source and tested to cover all 61 definitions.
- **Qualifying comments:** any nonempty published comment or reply on another player's content qualifies. Each unique comment counts once. Editing does not add progress, deleting does not reduce lifetime progress, and comments on one's own content do not qualify. This definition applies to Conversation Starter and to received-comment achievement evaluation where the relevant event can be observed.
- **Qualifying journal entries:** any nonempty journal entry associated with a game qualifies. A unique entry adds 10 base XP and Dear Diary progress once. Editing does not reward or count it again; earned lifetime progress remains permanent.
- **Daily achievements:** You're on Fire and Just One More use the player's local calendar day. A qualifying event must store a stable local date and deduplicate that date across devices, retries, and later timezone changes. Older activity without reliable local-day evidence is not inferred.
- **Public privacy:** the existing Achievements section privacy remains authoritative. New public snapshots contain earned ownership and lifetime XP, never progress. Public collection rendering is completed-only and omits undiscovered hidden entries, unearned super-secret entries, and future tiers. Existing shared snapshots may contain stale progress fields created by older versions; this phase does not rewrite production snapshots or perform a bulk cleanup. When owners next publish or synchronize the section with this code, the newly generated snapshot omits progress. A separate authorized cleanup may be needed for inactive accounts whose old snapshot remains shared.
- **Rarity:** rarity remains concealed until trustworthy cached community ownership statistics are available. No estimated or client-manipulable percentage is displayed.
- **Legacy awards:** The approved independent creator-controlled switches and approximate Founding Few target were implemented in Phase 6.2.5. See that section for the exact source location, cutoff procedure, registration timestamp behavior, release-gate interaction, and limitations. There is no strict first-50 allocator.
- **Development tester:** keep the tester available during development. Disable ordinary production accessibility as part of the official V7.0.0 release process.

This phase only corrects release gating, migration safety, metadata identity, public snapshot privacy, retroactive catalog metadata, and the documentation above. Individual achievement evaluators remain subject to the Phase 6.1 audit and the following implementation phases.

## Phase 6.2.2 personal activity evaluator implementation

The V6.11.56 implementation adds account preference records `playprint.backlogHistory.v1` and `playprint.achievementStatusHistory.v1`. Backlog periods retain stable game IDs, addition time, local date/timezone, and removal time. A re-add starts a separate interval; it does not erase or extend the prior period. Play-status history records only new actual status transitions and is merged by stable event identity during account synchronization. Both remain client-calculated under the approved Spark architecture, with accepted account-owner manipulation risk.

- **Backlog:** Backlog Beast (17), The Collector (15), and Matter of Taste (19) use stable game/list identities and transactionally deduplicated activity signals. Removal, re-addition, duplicate games across shelves, and edits to existing lists cannot repeat lifetime progress. Game Over (16) and its 25 base XP use one permanent first-completion identity per game. Backlog Slayer (14) can count a unique completion inside any recorded backlog interval, including after a prior completion. Better Late Than Never (49) requires the current completion to occur after one uninterrupted recorded year-long interval. I'll Get to It (60) checks current backlog intervals during restored account synchronization and relevant activity, without polling. Just One More (59) uses the stored local date of each unique game's addition. The Backlog Strikes Back (61) checks simultaneous current unique membership and its ownership remains permanent.
- **Play status and timing:** Status history deduplicates event IDs and consecutive unchanged statuses. Indecisive (56) counts five actual transitions. A Second Chance (46) requires a stopped, then playing, then completed sequence. Welcome Back (47) uses the actual paused and resumed timestamps and a 30-day duration. One More Round (50) requires a completion, an intervening Playing state, and a later completion, with no additional base completion XP. Lightning Fast (28) requires Playing, then completion and first review publication within the same 24-hour window. If reliable historical transition evidence is absent, no historical eligibility is inferred.
- **Reviews and daily activity:** Change of Heart (25) compares the immediately previous and newly saved personal scores and requires a 20-point change. Tough but Fair (27) evaluates ten unique current personal scores and rechecks after publication or score edits. You're on Fire (33) counts five unique games with immutable first-publication local dates. Review edits retain that original date/timezone and never award the 50 XP base review reward again. Nice Try (57) records a stable invalid-submit signal from the existing validation path without changing validation or saving the invalid review; such attempts are not retroactive.
- **Journal:** Dear Diary (18) accepts only nonempty text associated with a game, emits one 10 XP reward and one progress event per stable entry ID, and ignores edits, whitespace-only entries, and entries without a game. Deletion does not reverse the ledger. Old retained entries are eligible only where their stable identity and content remain available.
- **Profile customization:** Before My Time (37) accepts an optional 1900-through-current-year birth year stored separately in private account preferences. It is absent from profile/public summary fields, editable/removable, and compares known release years strictly before the birth year. Supplying a year evaluates retained reviews with known release years and future review publications. Making It Mine (55) recognizes supported uploaded/saved images, a non-default built-in avatar or customized avatar color, and meaningful bio text. No minimum bio length is imposed.
- **Collection and unique lifetime activity:** The Collector deduplicates games across all custom shelves. Matter of Taste counts unique saved custom tier-list IDs, not edits, generated rankings, or repeat saves. The Curator (54) remains a one-time unlock for a custom collection with at least 25 distinct games. Reward IDs, existing transaction handling, and achievement ownership keep repeated evaluation from paying XP again.
- **Local-day convention:** Newly published reviews and backlog additions capture a stable `YYYY-MM-DD` local date plus IANA timezone at the activity timestamp. Synchronization preserves this value; later timezone changes do not reclassify it. Achievement 33 and 59 do not infer a local day for older records lacking reliable date evidence. Browser/client timezone claims remain subject to the accepted personal-progression trust limitation.
- **Retroactive classifications:** The catalog now marks 16, 18, 28, 33, 37, 59, and related retained-history evaluators as partial where records may be incomplete; 27, 55, and 61 can evaluate current retained state fully. Achievement 57 is unsupported retroactively because invalid attempts were not historically persisted. Other definitions retain their prior status. The actual values are centralized in `src/domain/achievement-catalog.ts`; migration continues to skip `unsupported` and `pending` signals.
- **Limitations:** Previously deleted reviews, journal entries, collections, lists, backlog intervals, or overwritten pre-implementation status records cannot be reconstructed without durable evidence. Legacy backlog timestamps can support current duration only when a trustworthy saved date exists. Some game metadata and release dates can be absent. New activity is tracked going forward; no production migration or repair is run by this release. No Cloud Functions, rules, billing, authentication, or permissions are changed.

All achievement definitions, thresholds, XP amounts, level formula, collection bonuses, artwork, interfaces, medals, and celebrations remain unchanged by this phase except for the optional private birth-year setting and the specified personal eligibility logic.

## Phase 6.2.3 social and community evaluator implementation

The V6.11.57 implementation adds `src/domain/social-achievements.ts` as a pure signal/evaluation layer. The existing account-owned transaction ledger remains the only path that changes achievement ownership or XP. Stable event IDs deduplicate actor/post reactions, individual comments, unique post commenters, mutual friend identities, follower identities, and qualifying review comparisons. Reactions use the supported `funny` and `love` types for laughing and heart milestones. Self reactions and self comments are excluded; friendship uses the existing mutual-follow definition. The current follower graph and existing mutual friendships are evaluated after synchronization. The first retained reaction/comment snapshot is grouped as retroactive evidence when available.

- **Spread the Love (3):** a newly selected reaction on another player's post emits one event per post. Changing type, removing, or re-adding the same reaction cannot create another lifetime event because the stable post event ID is preserved. Historical outgoing reaction records are not indexed by account and are not retroactively scanned.
- **Fan Favorite (4):** retained reaction rows on an owned post produce one lifetime event per reacting account and post, regardless of the reaction type. Rows are examined when an owned post's reaction snapshot is available. Removed reactions observed before they were recorded remain in the ledger; a reaction removed while the owner was offline leaves no retained evidence.
- **Conversation Starter (5) and Worth Talking About (6):** a published nonempty comment or reply to another player's post emits one actor-owned event. On opening comments for an owned post, current nonempty, nondeleted comments and replies from other accounts are scanned for recipient progress. Edits do not create a new event. Lifetime rewards already recorded are never reversed by deletion. Existing authored comment history is not globally indexed for retroactive evaluation.
- **Build a Party (7) and Familiar Face (8):** mutual friendship and active incoming follows are evaluated from the synchronized follow graph. Stable account IDs prevent restored edges from awarding a second time. If a follow or mutual relationship is created and removed while the recipient is offline, the deleted edge leaves no historical event for the recipient to recover.
- **Standing Ovation (32), Comedy Gold (34), and Made Someone's Day (35):** current interaction rows on an owned post are evaluated independently per post. Standing Ovation applies to reviews and counts unique nonself reactors. Comedy Gold uses `funny`; Made Someone's Day uses `love`. Achievement ownership stays permanent after the live count drops.
- **Look Who's Talking (36):** an owned post's retained top-level comments and replies are counted by distinct nonself commenter IDs. Empty, deleted, and self-authored records do not qualify. Historical comments deleted before an owner evaluates the post cannot be recovered.
- **Great Minds Think Alike (30) and A Friendly Debate (31):** the client evaluates exact saved scores only where both accounts currently have mutual friendship and the other review is readable under the current review audience. It evaluates the current player's ledger only. On friendship creation and restored account sync, currently permitted review records are checked; on review publication/edit and relevant game-page activity, public reviews and a narrow game-ID query for mutual friends' friends-only review archives are checked. The archive lookup is cached briefly and does not include private or transitioning sections. An offline friend receives no direct write; on return, their own restored mutual graph causes independent evaluation. Private review scores are not queried or placed in the other account's ledger.
- **Against the Grain (23), Hidden Gem (24), The Underdog (44), and Deep Cut (45):** evaluation uses the same successfully loaded, published PlayPrint review set used by the game community page. The average includes every unique published review post, preserving the existing Game Page average even when one player has reviewed the game more than once. Review-count thresholds count distinct authors; the current player's review is included only if it is present in the published set. Deep Cut always excludes the current player. An unavailable dataset is represented as unavailable and cannot prove eligibility; a successful empty result is a legitimate zero-review count. Current community data is used at evaluation time, not reconstructed historical community data.
- **Retroactive support:** IDs 4, 6, 7, 8, 23, 24, 30, 31, 32, 34, 35, 36, 44, and 45 are classified partial. IDs 3 and 5 are unsupported retroactively because outgoing reactions and authored comments are not indexed in synchronized account activity. These classifications indicate some retained records or current-state evaluation, not a complete history migration. Unsupported historical social activity is not inferred.

### Privacy, permissions, and operational limits

The recipient's own post interactions are read only where the existing post audience permits them. Public review statistics use published public review records. Friends-only comparison evidence is queried by game ID only for mutual friends and only while the friend's reviews section is readable; private or transitioning review sections are skipped. The owner ledger and XP remain under `users/{uid}` with existing owner-only rules. No security rules were changed.

Current Firestore rules do not provide an actor-writable recipient notification/event path, and the account-owned achievement ledger denies writes by other accounts. Therefore a client cannot durably notify an offline recipient of a reaction, comment, or follow, and the activity author cannot directly update that recipient's ledger. The Spark-compatible implementation evaluates retained evidence when the recipient's post interactions or relationship graph are loaded. It cannot guarantee immediate or comprehensive pending incoming progress on every return path. Deleted reaction documents, deleted replies, and removed follows have no durable evidence if the owner did not previously observe them. The smallest future permission design would be a narrowly scoped, append-only per-recipient social-evidence inbox that permits authenticated actors to create a bounded event referencing only a post they are allowed to interact with, while denying reads except to the recipient and denying all ledger/XP writes. This would require explicit review and authorization of security-rule changes; it is not implemented here.

No social base XP was added. Approved achievement rewards, leveling, collection bonuses, ownership, public privacy, artwork, collection interfaces, medals, celebrations, and the release gate are unchanged. Rarity remains concealed. No production migration, user data change, Firebase rule change, billing change, or authentication change was performed.
