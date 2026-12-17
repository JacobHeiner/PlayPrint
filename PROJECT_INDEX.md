# PlayPrint project index

## V7.4.11: Compact Home spacing
- The centered console loader uses half its previous artwork width. Pagination keeps its status label for assistive technology without adding an extra visible line.
- Review and status decks use tighter spacing around the dots. A swipe on the last review nudges the card aside and reveals verified continuation during the gesture. Ordinary shuffles and pagination are unchanged.

## V7.4.10: Home loading and physical shuffle
- Home reuses the approved pull-to-refresh console and controller. Initial and incremental loading are in flow; the bottom dock no longer hosts a loading widget.
- Friends and Global page automatically near the end. A single active request, cursor-scoped scroll demand, and a preserved visible anchor prevent duplicate loading and unexpected jumps.
- Physical decks adapt to swipe speed and accept the next gesture while a card settles. Cover Flow, dots and continuation ribbons remain available. Guided tour sources are unchanged.
- See [December 17 Home loading and shuffle](docs/DEC17_HOME_LOADING.md).

## V7.4.9: Home performance and guided tour
- Home resolves recent review decks before paint, retries temporary failures without clearing visible cards, and reuses the first eligible historical head instead of repeating its query.
- Friends Are Playing groups by verified game, limits Home to eight tiles, and offers an on-demand page and red pull tab. Both continuation tabs reveal the destination layout.
- Home decks clean up interrupted gestures, animate indicator navigation, and hide stray surfaces during Cover Flow.
- The Guide and Welcome reuse isolated app captures; interactive tutorial steps advance on action, with the animated circle and no arrow.
- See [December 17 Home validation](docs/DEC17_HOME_VALIDATION.md).

## V7.4.8: Rebuilt Welcome and PlayPrint Guide

- Settings contains Help & Tutorials. Visual walkthroughs use isolated app screenshots and can open the real feature. The signed-out guide stays read-only. Welcome can replay or reset without touching reviews or release announcements.
- The guided review waits on actual inputs and never publishes automatically. Focused targets, marker animations and keyboard/short viewport placement are covered in [PlayPrint Guide](docs/PLAYPRINT_GUIDE.md).
- Recovery checkpoint: `af20a32ab368ae142114ad3549b67e39eba3656a` (V7.4.7).

## V7.4.7: Friend review continuation

- An intentional forward swipe beyond the fifth review checks whether that author has a sixth in the same order. If eligible, a half-width pull tab lets you open the existing Reviews library at that review. Short pulls cancel; keyboard activation works without dragging.
- [Continuation, privacy, and bounded retrieval](docs/HOME_REVIEW_CONTINUATION.md) and [controlled startup baseline](docs/DEC16_POLISH_PERFORMANCE_BASELINE.md).
- Recovery checkpoint: `14235b3f05fa0cc177d3272605951bafbe7e4247` (V7.4.6).

## V7.4.6: Mobile framing and Home return

- The compact header wraps only when it runs out of space. Intentional horizontal rails and accessibility zoom are unchanged.
- Keep the selected Home card and Friends Are Playing offset on return. The automatic page checkpoint follows the cached feed rather than the disposable feed element. Cache invalidation and privacy boundaries are unchanged.
- Recovery checkpoint: `b2acdeabdbe99a6ee62e3c34ce82efab535af56b` (V7.4.5).

## V7.4.5: Emblem editing polish

- Add optional precision controls, adjust ring thickness, and manage saved emblems. The selected layer keeps editing priority in overlaps; Move closes without discarding changes.
- One compact library uses versioned Lucide geometry while existing saved artwork, borders and photos remain compatible. See [Emblem vector library](docs/EMBLEM_VECTOR_LIBRARY.md).
- Recovery checkpoint: `9a8a54c8289da76f4cdeb3b05ff3989bb55a197d` (V7.4.4).

## V7.4.4: Home deck Cover Flow

- Friends review and status stacks fan out from their existing dots. Tap a dot to select a card directly, or hold/drag to preview up to five already-loaded cards. Normal card swipes and vertical scrolling stay separate.
- Cover Flow uses inert previews and does not fetch feed data during expansion or scrubbing. Reduced-motion settings disable the fan transition; optional haptic ticks are rate-limited. Review continuation is not part of this release.
- Recovery checkpoint: `f2b50b3edf1226e069698e98b840ce88753ed3c2` (V7.4.3).

See the [public-launch roadmap](docs/V8_LAUNCH_ROADMAP.md) for milestone scope and approval gates.

## Current release: V7.4.3
- Friends and Global limit each author’s Home contribution to five reviews and five status updates, with a bounded scan and priority for accounts not already represented. Global remains review-only.
- Recovery checkpoint: `a378bd6225a0147f3452a0f219ae27d0c0d156d2` (V7.4.2).

## Previous release: V7.4.2
- Guests can open and browse the PlayPrint Guide. Account-only review, profile and publication actions still require sign-in.
- Recovery checkpoint: `1f5fb5d51a75e1826e3831ddbccd5bf8375cd4df` (V7.4.1).

## Previous release: V7.4.1
- Password-reset confirmation no longer discloses a missing account in the app. Connection failures retain existing retry feedback. No Firebase Authentication configuration changed; provider-level protection and live delivery are separate verification items.
- Recovery checkpoint: `6ea5c9e76b9f0ab05b90c9acbc771d02043c8b4e` (V7.4.0).

## Previous release: V7.4.0
- A new account can preview a developed PlayPrint through nine isolated, actual-app snapshots, then take the contextual walkthrough or explore independently. The existing score-preference setup remains.
- The permanent PlayPrint Guide offers categorized, replayable tips and progress. Removes the floating tip chips and adds a balance-scale icon to weighting controls without changing scoring.
- Recovery checkpoint: `51799eff69eaba46846e8cca605585ec2975d5bb` (V7.3.0). See [PlayPrint Guide](docs/PLAYPRINT_GUIDE.md).

## Previous release: V7.3.0
- Home offers Friends and Global. Global is chronological, public reviews from accounts outside the viewer’s follows, and includes older reviews after recent ones. Friends retains catch-up, activity stacks, and the independent Friends Are Playing shelf.
- Five eligible items per opened page; bounded transient retry, separate manual recovery and end states. Status cards use existing status colors and icons, with a distinct starting marker. See [Home V7.3](docs/HOME_FEED_V73.md).
- Recovery checkpoint: `3e813350a051463bc1f2b8b4afcf24b6239c2dfb` (V7.2.0).

## Previous release: V7.2.0
- The unified emblem canvas adds four independent shapes, direct transformations, a curated SVG library and a compact shared color picker.
- Preserves saved layers, photos, public avatar compatibility and profile privacy. See [Emblem vector library](docs/EMBLEM_VECTOR_LIBRARY.md).
- Recovery checkpoint: `d597ef09eed6b34c0483a659fe8cad0240518b4b` (V7.1.25).

## Previous release: V7.1.25
- Home groups recent reviews and status posts independently, with the existing bidirectional shuffle. Keeps an eligible latest review as a single fallback and does not expire active games from the friends carousel.
- See [Home feed windows and catch-up](docs/HOME_ACTIVITY_CATCH_UP.md). Recovery checkpoint: `84acf8a505b8246b2650c48b31e4e6cc22a56543` (V7.1.24 plus catalog update).

## Previous release: V7.1.24
- Uses themed, keyboard-accessible confirmations for review deletion, replacing a draft, changing rating modes, and removing collection games or saved tier lists.
- Cancel and Escape do not make changes. No score, sync, or storage changes.
- Recovery checkpoint: `4e1e1c6787bc9c7b07dacf09d04d0870b692e5d3` (V7.1.23).
- See [refinement closeout and proposed privacy controls](docs/REFINEMENT_CLOSEOUT.md).

## Previous release: V7.1.23
- Wide Home, profile, game details, Journal and Settings use bounded reading widths. Explore keeps covers at a comfortable size, and Discover Players uses two columns on wide screens.
- Uses layout only; preserves compact navigation and existing deck gestures. Long unbroken game titles wrap instead of widening the page.
- Recovery checkpoint: `f68eeb84bacb7f04b9425316cf27c62e23cdc955` (V7.1.22). No rules or migrations.

## Previous release: V7.1.22
- Makes supported Explore, Home friends, game, and profile browsing rails usable by mouse drag, wheel, keyboard, and wide-screen arrow buttons. Normal page scroll resumes at rail ends.
- Existing touch behavior, favorites editing, and Home review deck gestures stay separate. Loads carousel controls only when a supported rail is present.
- Recovery checkpoint: `ecf284f0ff903e11b45e6b4f08840fdb9dd30e2c` (V7.1.21). No rules or migrations.

## Previous release: V7.1.21
- Adds a left navigation rail and top Search at 1024 CSS px and above, retaining the compact layout below that width.
- Reuses the same navigation, active route, search, and browser history. Viewport resizing does not remount the editor.
- Recovery checkpoint: `1ebe9783d05238faca40b57b2c8d99399b95add3` (V7.1.20). No rules or migrations.

## Previous release: V7.1.20
- Adds an optional first-session tour, inline contextual help, and direct links to the relevant review score explanations. Seeing a hint is separate from completing the full guide.
- No automatic tip popups or scoring changes. Local tutorial progress remains distinct from release announcements.
- Recovery checkpoint: `363b99d289f794fb92858f970abd0053c56a3dd7` (V7.1.19). No rules or migrations.

## Previous release: V7.1.19
- Adds an on-demand Help & Tutorials library in Settings, including a six-step scoring guide, topic replay, local progress and reset, and an opt-out for helpful tips.
- Preserves the review scoring calculations, existing once-per-release popup, and per-account settings; new tutorial state stays on the current device.
- Recovery checkpoint: `540697fc64d11365c2af430ea43e8c50b1f2333e` (V7.1.18). No rules or migrations.

## Previous release: V7.1.18
- Users Search empty state offers Discover Players using bounded public profile reads and the existing follow graph; Games history and manual Users search are unchanged.
- Private review counts are excluded. Recently Joined and achievement totals remain approval-gated; no database rules or migrations.
- Recovery checkpoint: `fffa61ffdb8f65a536a22090ee0332fd1886b5f3` (V7.1.17).

## Previous release: V7.1.17
- Optional two-layer emblems with isolated colors, artwork styles, positions, size, rotation, ordering and preview dragging.
- Editable layers remain in the existing owner-only profile preference. Visitors get only the flattened avatar in the existing image field. A recovered flattened emblem is separate from uploaded photos.
- Recovery checkpoint: `4b68a6892fe07099a8196106aaed4655259842c8` (V7.1.16). No rules or data migration.

## Previous release: V7.1.16
- Verified new accounts without saved profiles start with a purple and white ghost. Existing avatars and default achievement eligibility are unchanged.
- The emblem editor suggests an icon-colored border only for older emblems with no saved border. Changing or disabling it stays explicit and is not reapplied.
- Recovery checkpoint: `4401514c013b3335001c4970d24bc505eaa6ca0a` (V7.1.15). No rules or data migration.

## Previous release: V7.1.15
- Adds 36 named vector icon pairs, a persistent emblem preview, and an optional border. Existing emblems keep their artwork until explicitly replaced.
- Public profiles reuse the existing numeric icon and border color fields; the previous border color stays in owner-only settings. No database rules or migrations.
- Recovery checkpoint: `dca824efac59c1ed0d163569e6559e479cbf578f` (V7.1.14).

## Previous release: V7.1.14
- Separates photo and emblem editing, restores a saved photo without recropping, and renders configured emblem borders in avatars.
- Removes the birth-year field from profile editing without touching stored preferences. No public profile fields or rules changed.
- Recovery checkpoint: `33567b0783c6fcf0f4d1a9bb2e04099884cf06d8` (V7.1.13).

## Previous release: V7.1.13
- Private bookmarks and filtering for written entries and play-status history, with compact top-right actions.
- Bookmarks reuse owner-only account preferences; no rules, schema migration, or change to public status access. Individual Journal sharing remains approval-gated.
- Recovery checkpoint: `c464a4048def765b22a94cd64d06a0c0227a6c92` (V7.1.12).

## Previous release: V7.1.12
- Journal titles and status headings lead each card with smaller, regular-weight date/time below. Custom entry colors are rendered directly with contrasting text.
- The shared picker has a compact single row of muted colors and a brighter second row.
- Recovery checkpoint: `68f6760cca5ac69753cd79a93a0b006361fd9a79` (V7.1.11). No rules or schema changes.

## Previous release: V7.1.11
- Journal entries open as a compact chronological list instead of Book View. Status headings include the selected platform without repeating it below; standalone activity history stays the same.
- Themed review link/discard, comment deletion and collection naming controls.
- Recovery checkpoint: `f014d7a2166b364ad0035cd7b805c09cb04a4054` (V7.1.10). No database rules or schema changes.
- See [remaining refinement work](docs/REFINEMENT_INITIATIVE.md).

## Previous release: V7.1.10
- First refinement design-system slice. Theme, Journal entry and the Icon Editor share one picker with presets and a custom color wheel.
- Adds opt-in standard button and dialog styles and migrates selected prompts. No database rules or schema changes.
- Recovery checkpoint: `1a8f2f0d05d0cec81923a416566535728490c0c6` (V7.1.9 plus performance maintenance).
- See [refinement phase tracking](docs/REFINEMENT_INITIATIVE.md).

## Previous release: V7.1.9
- Overlapping game-page display and achievement evidence loads can share exact public activity pages. The separate complete results, edition rules and visibility behavior are unchanged.
- Recovery baseline: V7.1.8 at `9d8ca0024efbac0ee0ef126661d8bbb074cf48a9`. No database changes.
- See [phase four verification and architecture proposal](docs/PERFORMANCE_PHASE_4.md) and [Performance validation and handoff](docs/PERFORMANCE_VALIDATION.md).

## Previous release: V7.1.8
- Removes the QR encoder from the startup module graph. The existing profile card still renders on demand, with idle preparation for signed-in sessions.
- Builds Journal listings from a single render-local game summary. Raw edition IDs, visibility, pin preferences, record ordering and detail views are unchanged.
- Recovery baseline: V7.1.7 at `ac5c5602e582b4f2718140df5b4d00694200ee11`. No database changes.
- See [phase three startup and Journal verification](docs/PERFORMANCE_PHASE_3.md).

## Previous release: V7.1.7
- Mixed Home batches public reviews by followed author. Existing private/friends-only feeds and status visibility checks are unchanged. Reuses overlapping setup checks and caps disposable artwork retry hints.
- Recovery baseline: V7.1.6 at `44529e66b9c589ffebe9ecadf2dcf35c323e4330`. No database changes.
- See [phase two performance verification](docs/PERFORMANCE_PHASE_2.md).

## Previous release: V7.1.6
- Coalesces paired foreground projection checks, skips an unchanged initial public profile write when the server snapshot confirms it, and builds only the latest own review shown on Home.
- Recovery baseline: V7.1.5 at `e45f8e3f02418f79975038ce933b7517126dbf6a`. No database rules, schema, features, or scoring changes.
- See [phase one performance verification](docs/PERFORMANCE_PHASE_1.md).

## Previous release: V7.1.5
- Home review decks cycle forward on a left swipe and backward on a right swipe. The existing forward shuffle remains; reversing lifts the previous card to the front. Pagination dots stay centered with less vertical space around them.
- Recovery baseline: main at `da1c5c6c137b99ecaf61becc2a0840ddbfd2f15c` (V7.1.4 plus documentation-only CSS comments). No Firebase, score, or saved data changes.
- See [card-shuffle behavior](docs/V7_BETA_RELEASE_CANDIDATE.md#playprint-card-shuffle-animation).

## Previous release: V7.1.4
- About the Game previews up to four wrapped lines before the centered half-width disclosure pill. Short descriptions have no pill; opening and closing still animate.
- Recovery baseline: V7.1.3 at `de5c9e451265adec989d3e073f8ea250926578c3`. No Firebase or game data changes.

## Previous release: V7.1.3
- The game metadata column is bounded by the existing cover height, with compact platform icons for larger lists and an accessible overflow fallback.
- About previews four complete sentences when available and uses one accessible toggle to animate the rest open and closed, with reduced-motion support.
- Recovery baseline: V7.1.2 at `e42e35a2ff99b704464a5a58cca030f619c4b569`. No Firebase rules, account, or game data changes.

## Previous release: V7.1.2
- Friends Are Playing and personal/public profile shelves show eligible Playing Regularly games after actual Playing games. The existing purple repeat artwork and visibility rules are reused.
- Primary and automatic Journal pins still apply only to actual Playing. Existing deletion guards also prevent old recurring statuses from resurfacing.
- Recovery baseline: V7.1.1 at `35892badd621822c646063aa6474bca0d528ed65`. No Firebase rules or user data changed by the release.

## Previous release: V7.1.1
- Home’s moving review lifts above adjacent reviews until the existing shuffle handoff, then returns behind the deck and below app navigation.
- The incoming review stays inside a transparent rounded preview window; no painted rectangular background, no change to the card’s existing styles or timing.
- Recovery baseline: V7.1.0 at `f7fdc0845c3cd6db10106a373016f280c5ce8a65`. No Firebase, account, or review data changes.

## Previous release: V7.1.0
- Game information page and Play Activity are easier to scan, including Playing Regularly, contextual status updates, private Journal history and owner-only automatic pin overrides.
- Review, Completed and Dropped submissions can report approximate hours. The game page averages each eligible player's newest public reported total for that exact edition. No completion estimate or inactivity inference.
- The creator published the additive posted-hours rules. See [V7.1 verification and recovery](docs/V7_1_GAME_EXPERIENCE_ARCHITECTURE.md).

## Previous release: V7.0.0
- The V7 welcome and release notes are live with the once-per-version behavior. The version badge says Beta.
- Home review stacks can cycle through reviews by the same author in either swipe direction, with compact position indicators. Existing card actions, expansion and additional review discovery remain in place.
- Game-page reaction ranking was deferred; All Reviews retains its existing chronological order.
- Recovery baseline: V6.12.37 at `5fcfa28b2cdd1932893304a75c63cd0af9b014d6`. See [release verification](docs/V7_BETA_RELEASE_CANDIDATE.md).

## Previous release: V6.12.37 better game recommendations
- Explore recommends based on exact game preferences, meaningful gameplay and franchise evidence, and catalog quality. A 72-hour account-scoped cache avoids rescoring on ordinary navigation. Exact titles already reviewed, completed, dropped, or in Backlog are excluded.
- No new database or catalog requests for ranking. See [recommendation assessment](docs/V6_RECOMMENDATIONS_STAGE5.md).
- Recovery baseline: V6.12.36 at `d49f872c1f3ed8ee141c82a31cbad6461c28a435`.

## Previous release: V6.12.36 Explore search history
- Dedicated Search centers the empty view and recent-history list, moves the controls above live results while typing, and retains the existing search matching and back route. History is kept per account, on-device only. Guests use session memory.
- No blank search queries or duplicate discovery shelves. The exact game-review reaction ranking is deferred at the creator’s direction.
- Recovery baseline: V6.12.35 at `a831397cd14e3b39e07d0550b1a1c7df1245a461`.

## Previous release: V6.12.35 compact Explore
- Explore puts the two popularity shelves first, then category shortcuts, recommendations, and IGDB attribution. The floating search, game-page reviews, and Home feed are unchanged.
- Popular Reviews and Global Reviews are temporarily disabled only in Explore. Their UI, sorting, and readers remain in source but are not started. See [review panel handoff](docs/V6_EXPLORE_STAGE2.md).
- Recovery baseline: V6.12.34 at `2d0996bd343fa7f2ff107dfcefc163cf397f75a7`.

## Previous release: V6.12.34 platform tracking
- Optional platform choices for reviews and play statuses, with subtle labels and remembered suggestions by game edition. Existing records need no migration.
- Recovery baseline: V6.12.33 at `23451f0eed24d18ff13444da76949bd9cc52036a`. See [platform tracking handoff](docs/V6_PLATFORM_STAGE1.md).

## Previous release: V6.12.33 review stack animation timing
- Slower opening and closing with clearer staggering; the card path, leading card, bottom reveal and reduced-motion behavior are unchanged.
- Recovery baseline: V6.12.32 at `468bd1ac7dba5c2a3494fbc1c1ac59ce13c3100e`.

## Previous release: V6.12.32 Home review stacks and bottom reveal
- Home shows one leading review per friend, retaining mixed statuses, existing cards and friends-before-own ordering. Accessible edges open at most two exposed layers and reveal loaded cards with a short dealing animation and Close; only the true end of existing pagination arms pull/tap-to-reveal.
- The account-scoped session tracks stable IDs for previously presented, expanded, hidden and appended reviews. Each paint uses authorized pager input only; no added reads or writes. A stationary, visible sentinel cannot repeatedly preload hidden-only pages. Cached deletions/visibility changes take effect when the existing pager invalidates or refreshes.
- Chromium fixtures verified two-layer geometry, independent card controls, short/slow gestures, reduced motion, status ordering, no duplicates and a zero-pixel anchor change on bottom append. Native mobile browser touch was simulated in Chromium; no physical or production-account verification.
- Recovery baseline: V6.12.31 at `22504e93177f5d4bacb28e2fe2f679f0f74185f5`.

## Previous release: V6.12.31 centered single startup
- Home prepaint and pending feed renders share one inline loading status. Only the existing authentication overlay owns the full-size startup cartridge; it stays mounted across account and first-page readiness without creating another loader after handoff.
- Startup uses symmetric safe-area padding, a small optical offset and a dynamic viewport-aware limit for short landscape screens. This does not change the SVG, keyframes, miniature pagination feedback, startup deadlines, caches, or optional warm-up strategy.
- Chromium layout fixtures verified stationary SVG bounds when the header and navigation appear, including 360 × 620, 390 × 844 and 850 × 350 viewports with light/dark and reduced-motion coverage. Physical browsers and PWA toolbar behavior still need manual evaluation.
- Recovery baseline: V6.12.30 at `cacc3267efffd366d26ff9145d3fd37b2bacbc96`.

## Previous release: V6.12.30 compact profiles
- Matched owner and visitor profile spacing around the current status, stats, favorites and Currently Playing. Existing typography, images, section and navigation order, and cover dimensions are unchanged.
- Reduced stats vertical padding from 14 to 11 px per side. Favorites Edit uses a 16 px visible pill without shrinking the original button box, with an enlarged upward hit region.
- Chromium layout fixture in light and dark at 360, 390, and 850 px moves Currently Playing 35 px higher and retains the original cover and navigation dimensions. No physical-device testing.
- Recovery baseline: V6.12.29 at `8289af0e9036fbeb3265bfd281ff89970d36a96d`.

## Previous release: V6.12.29 controller refresh direction
- Fast pulls and minor finger drift leave the controller centered. A deliberate slow diagonal has a limited sideways range, further reduced at disconnect and held until reconnection. Existing artwork, feed displacement, timing, success and failure behavior are unchanged.
- Mobile Chromium synthetic-touch and reduced-motion fixtures exercise centered fast pulls, limited diagonal motion, reconnect and stationary shelf bounds. Physical phone and haptic feel still require manual evaluation.
- Recovery baseline: V6.12.28 at `8f6ab779154a58a613cafd383dd5f3a15225bebb`.

## Previous release: V6.12.28 one-time Ocarina review association
- Creator-authorized, read-side correction for matching pre-cutoff review records with the unqualified starter ID. Use the exact Switch 2 remake for review display, review links, and Explore review aggregation. Explicit original and 3DS IDs, status history, achievement evidence, and saved document/interaction IDs are unchanged.
- The game-page public view confirms the audience for newly attached legacy public copies. Owner-local and authorized Explore results keep their separate visibility paths. No extra existing review access is granted, and no production records or rules were changed.
- Recovery baseline: V6.12.27 at `5c1d2f77ad926dd83ab9e443ff9daf38308f5541`.

## Previous release: V6.12.27 Home and Explore carousel placeholders
- Initial Home and Explore layouts reserve the existing cover and caption dimensions before the corresponding shelves finish loading. Home also reserves the first friend row; additional rows still use the existing player list layout.
- Placeholders do not accept input, respect reduced motion, and settle to the existing empty/error presentation. Explore retains checked data for background refresh and reserves the edition line when metadata arrives later.
- Recovery baseline: V6.12.26 at `c3bc728e5b59c8d2739df5996464c49724c0919e`. No production rules or data changes.

## Previous release: V6.12.26 V7 Currently Playing reliability
- Creator-approved read-side legacy Playing reset; no bulk edits or migrations. Verified current Playing remains eligible; a fresh status can renew older activity.
- Existing audience-scoped activity settings retain IDs of currently ineligible Playing history when a later status is explicitly deleted. Only ordinary player-initiated deletes update these guards. Prior history, shared posts, and achievement data are not rewritten by the release.
- Blank Playing updates appear in personal activity and the permitted Friends shelf but do not create Home cards; text and Share to Feed opt-in preserve normal sharing.
- Recovery: V6.12.25 commit `5e065850d06144839f5fab59563627f5c45e01a2`. See [reset dry run and rollout](docs/V7_PLAYING_RESET_DRY_RUN.md).

## Previous release: V6.12.25 V7 game identity follow-up
- Display aliases remain separate from the existing review evidence used for achievements in game pages. The same fetched sample is filtered, with no additional Firestore reads or data changes.
- Recovery baseline: V6.12.24 at `f92645242dd0b5c8f495d98ab4e5e3d31beec543`.

## Previous release: V6.12.24 V7 final reliability Stage 1

- Explore groups verified aliases without changing any saved identity or joining distinct editions. Covers and release details fill in when exact metadata arrives; separate catalog entries stay searchable.
- See [game identity and artwork by surface](docs/V7_GAME_IDENTITY_V6.12.24.md). Recovery baseline is V6.12.23 at `9c0d4abdff3f3ce8e3c0e573f298c073c8372909`. No production data or rules changed.

## Previous release: V6.12.23 V7 creator refinement Stage 5

- Home refresh uses a smaller version of the existing illustration. Distance, resistance, the disconnect snap, and the in-flow feed displacement share the same pull. It remains hidden idle and separated from the playing shelf.
- A single optional haptic signals when release can start the refresh. Suppress unchanged history writes to avoid the observed WebKit rate limit during animated updates. The success check appears only on reconnection after a successful refresh. Cancel and failure return to the normal layout, and reduced motion keeps the interaction without the embellishments.
- Recovery baseline: verified V6.12.22 commit `be77b2d57ef26653c107fc1406ae72b608c6dab0`. No Firebase or account changes.

## Previous release: V6.12.22 V7 creator refinement Stage 4

- The contents of the existing profile sharing card move together by 57 canvas pixels. The border, logo, QR, avatar, name, divider, statistics, and output dimensions retain their existing layout and styles. Preview, share, and download use the same aligned image.
- Recovery baseline: verified V6.12.21 commit `5fb6ceaee4dc3cb2cd65ac787c7371e95f1447e2`.

## Previous release: V6.12.21 V7 creator refinement Stage 3

- Popular Reviews uses a compact PlayPrint button and anchored popup in Explore. It retains both sort orders, marks the selected option, and dismisses on selection, tap outside, Escape, or browser Back. Ranking calculations, card designs, discovery shelves and review tab transitions are unchanged.
- Recovery baseline: verified V6.12.20 commit `16c98f6bf3a97370d0f57dcba9b8da3894a52576`.

## Previous release: V6.12.20 V7 creator refinement Stage 2

- Recognize playing statuses with equivalent capitalization and spacing, keeping Primary Game and edition keys exact. Slow profile lookups no longer block the shelf. Status reads have a bounded failure state and an explicit retry; a confirmed empty or unauthorized shelf remains hidden without taking space.
- A privacy signal now revokes an in-flight shelf scan as well as a completed scan. Reopening the shelf never substitutes a stale public copy for denied activity. Existing Friends feed ordering, cards, and controls are unchanged.
- Recent public activity may still be legacy-only. Such records lack the deletion guarantees of newer status entries and are not treated as current evidence. The shelf explains this without publishing or changing old records. See [Friends Are Playing verification](docs/V7_CREATOR_FRIENDS_V6.12.20.md).
- Recovery baseline: verified V6.12.19 commit `dff2f97bb9342181727ef4f7877cb84eb9f841f2`. No production rules, indexes or data changes.

## Previous release: V6.12.19 V7 creator refinement Stage 1

- Startup coordinates the initial Home feed, Friends Are Playing first paint, and Explore discovery against bounded budgets. Historical metadata recovery is deferred until after the startup cartridge.
- Returning to Home reuses the initial feed and keeps per-tab scroll. Explore shares pending and successfully loaded discovery results inside the active account session. Privacy and follow changes invalidate protected results.
- Current game cover dimensions and layout are unchanged; a reduced-motion-aware placeholder distinguishes recoverable loading from artwork absence or failure. See [Loading and artwork strategy](docs/V7_CREATOR_LOADING_V6.12.19.md).
- Recovery baseline: verified V6.12.18 commit `0ad7fbf879b51f3483aad18177421006f493bb6d`. No rules, indexes, auth configuration or data changes. V7.0.0 is not launched.

## Previous release: V6.12.18 V7 creator testing corrections

- Home begins with Friends Are Playing when there is qualifying activity. The rail loads additional permitted results as needed, keeps Primary Game and game/player navigation, and no longer shows a Show More button or a redundant Friends tab. Friends’ cards remain chronological and precede the viewer’s existing own-review preview.
- The pull-to-refresh controller uses a collapsible space between the rail and the activity list, rather than drawing over the page. Pulling, loading, and settling share the feed displacement; the carousel is refreshed afterward.
- Explore uses more compact discovery shelves and the existing deferred cover resolver, including exact game metadata. Verified IGDB editions do not borrow another edition’s cached cover. Popularity, recommendations, and floating search are unchanged.
- Recovery baseline: verified V6.12.17 commit `b2f669794d7959ea5dcc317cde46bfd187c8920f`. No rules, indexes, auth, billing, or account data changes. V7.0.0 remains reserved for creator approval.

## Previous release: V6.12.17 V7 prelaunch keyboard correction

- The active Explore search and its results use the same visible viewport top inset so the keyboard pan no longer places the search bar over the Games and Users tabs. Reduced motion, Back and game/player search behavior are unchanged.
- Recovery baseline: verified V6.12.16 commit `6fc05a75138d8fd7122ad4d8a29b2c5325562eba`.

## Previous release: V6.12.16 V7 Explore Search Polish

- Synchronizes the shipped Explore search with the verified source for keyboard positioning and return focus. No other feature, design, scoring, rules, indexes or data changes.
- Stable pre-Explore recovery checkpoint: V6.12.14 commit `568fd57bc055b31f9aed1f12c4aa141ae7c78703`.

## Previous release: V6.12.15 V7 Explore

- The existing Find destination is now Explore. Three discovery rails sit above the five unchanged category ranking buttons and the Popular/Global Reviews panel. Home remains focused on friends; existing review cards, interactions, and the dedicated Review action are unchanged.
- The floating search enters the current game/player search at the top and returns to the previous Explore position. Existing game identity and edition handling stay in the search pipeline.
- Discovery uses bounded privacy-aware 30-day samples and lightweight exact-edition recommendations. See [Explore discovery methodology](docs/EXPLORE_DISCOVERY_METHODOLOGY.md). Popular Reviews ranks a bounded recent public sample; Global Reviews remains chronological and paginated. No rules or indexes changed.
- Recovery baseline: verified V6.12.14 commit `568fd57bc055b31f9aed1f12c4aa141ae7c78703`.

## Previous release: V6.12.14 V7 Home and Profile Improvements

- Friends Are Playing groups followed players by exact game in the existing Home Friends view and uses the existing activity audience. Primary Game uses the activity settings and sorts a verified currently playing selection first. Visitor views only rank a primary marker when the exact eligible status is loaded.
- Home pull-to-refresh runs a scoped server refresh and preserves existing feed content on failure. The controller reconnects only after a successful refresh.
- The Share to Feed checkbox and mixed Friends feed from V6.12.13 remain in place. Firebase rules did not change in this release.
- Recovery baseline: verified V6.12.13 commit `19b4fa641acbd33103dae1e17904c2be300418c7`.

## Previous release: V6.12.13 V7 Share to Feed

- New eligible play status updates have a default-on Share to Feed option. Turning it off keeps Play Activity and Journal intact without adding a Home post or changing the underlying audience.
- The existing Home Friends tab mixes authorized shared updates and reviews in time order. Reactions, comments and notifications reuse the existing components. Turning sharing off or deleting the post makes its interactions inaccessible.
- The repository rules match the tested candidate the creator published manually. The app checks the live sharing capability; do not roll back the rules alone after new sharing flags have been stored. The separate Friends Are Playing rail, Primary Game and controller refresh are not in this release.
- Recovery baseline: verified V6.12.12 commit `e733c0b9ec0797f664a13577bc19c6a8f5eca908`.

## Previous release: V6.12.12 V7 Loading and Reliability

- The existing startup cartridge stays mounted until the initial account and page readiness checks settle or show a bounded fallback. Feed pagination uses a nonblocking miniature with the same cartridge design; both loader sizes use the official PlayPrint symbol.
- Friend Activity overlaps existing permission, player and status reads within bounded groups. The approved Achievement filter alignment follow-up keeps the two existing tabs and fills the available bar.
- The reported iPhone top-edge artifact could not be reproduced. No Safari or safe-area styling was changed speculatively. Follow-up evidence: an uncropped screen capture at rest and on scroll, with the exact screen, iOS version, and Safari versus installed-app mode.
- Recovery baseline: verified V6.12.11 commit `2c9a8cb2fce7b1e32c0827b15e6e958b571268e5`.

## Previous release: V6.12.11 V7 Profile Improvements

- V7 Phase 2 reorders the existing profile buttons, presents up to eight Favorites in their original section as a carousel, and adds a Currently Playing carousel immediately beneath it. Both profiles use the same section order, with existing privacy and owner controls. Currently Playing opens the displayed profile's Play Activity.
- Shared status deletion was brought forward as an approved dependency. The new visitor shelf only uses verifiable shared play updates; previously shared records are not backfilled or recreated. No rules changes or bulk account data cleanup.
- Recovery baseline: verified V6.12.10 at `8727b15bedd6cf7e04938da5066e10454446bad7`. This release was developed from that baseline, not the rolled-back V6.12.9 redesign.

## Previous release: V6.12.10 V7 Interface Polish

- V7 Phase 1 refines the existing profile share card, achievement filters, review-type picker, standalone popup cancel actions, and notification arrivals. This release does not activate the official V7 launch.
- Recovery baseline: V6.12.8, commit `70c533129042c1547f489c4a23356b7e23446a59`, verified against the original V6.12.8 app tree after the rejected V6.12.9 was reverted. The V6.12.9 redesign is not reused.

## Previous release: V6.12.8 Clearer Achievement Descriptions

- Player-facing achievement descriptions are concise and consistently worded across the collection, medal detail, and celebrations. Unlock criteria, thresholds, XP, artwork, and the visibility of hidden or unverified medals are unchanged.

## Previous release: V6.12.7 Smoother Notification Dismissal

- Swiped notices follow the gesture and slide out. The Dismiss button fades the notice out and the remaining notices slide into place. The panel respects system reduced-motion settings; notification actions and persistence are unchanged.

## Previous release: V6.12.6 Notification and DevNotes Improvements

- The notification bell shows a red unread count and briefly rings for newly received activity. Review notifications open the exact saved review; follow notifications open the sender profile with a separate Follow back action.
- Open, dismiss, swipe, or Clear all to remove notices from the panel without changing social activity. Dismissals are account-scoped on the current device. Review notifications reuse the existing bounded social evidence sync, not a new live or push subscription.
- DevNotes expands into a scrollable panel anchored to the version button without moving the page beneath it.

## Previous release: V6.12.5 Intelligent Game Search and Edition Discovery

- Search uses edition terms, release years, platforms, and available alternate titles to rank matching games without removing other relevant editions. Result selection retains the exact game ID and uses existing bounded search requests and caching. Metadata limits and validation: `docs/GAME_SEARCH_EDITION_DISCOVERY_V6.12.5.md`.

## Previous release: V6.12.4 Game Identity Integrity

- Reviews retain the selected permanent game ID through submission. Title lookup refuses to choose between independently cataloged editions with the same normalized title, and title keyed metadata fallbacks are disabled when titles are ambiguous. No production records or Firebase rules were changed. Identity audit and data recovery recommendation: `docs/GAME_IDENTITY_AUDIT_V6.12.4.md`.

## Previous release: V6.12.3 Game Artwork Recovery Fix

- Known legacy game recovery uses a separate cooldown key from older title-search failures, so a past failed lookup does not block the direct game identity lookup. Cover recovery remains bounded and retains existing PlayPrint game IDs. Live verification found the external metadata Worker's CORS response still permits the former GitHub Pages origin only, so requests from playprint.app remain blocked until that external allowlist is updated. Details and validation limits are in `docs/GAME_ARTWORK_RECOVERY_V6.12.3.md`.

## Previous release: V6.12.2 Game Artwork Reliability

- Known legacy games Lethal Company (`game-15`) and Boomerang Fu (`game-14`) recover metadata through their verified IGDB IDs while preserving their PlayPrint IDs and saved activity. Failed artwork refresh uses its own bounded retry cooldown. Freshly recovered cover URLs take precedence over older cached URLs during local and cross-device catalog merges. Details and validation limits are in `docs/GAME_ARTWORK_RELIABILITY_V6.12.2.md`.

## Previous release: V6.12.1 A New Home for PlayPrint

- The official app address is `https://playprint.app/`. Profile QR links, canonical and social metadata use this host; `CNAME` is tracked to retain the GitHub Pages custom domain across deployments. The prior GitHub Pages URL currently redirects to the custom domain.
- The manifest uses a root-relative `./` start URL and scope, and app assets remain relative. Browser storage, sign-in sessions, and installed PWAs remain tied to their original origin. Existing users should open the new domain and sign in to restore cloud-synced data, then install the app again from the new domain; local-only unsynced data does not transfer automatically.
- Legacy catalog games can retrieve missing metadata through a bounded exact-title search while retaining their existing game IDs. Search results expire from memory (15 minutes for results, one minute for empty results); failed image URLs trigger a bounded refresh. No production data or Firebase configuration is changed. Details and validation limits are in `docs/DOMAIN_MIGRATION_AND_GAME_RELIABILITY_V6.12.1.md`.

## Previous release: V6.12.0 Achievement System Preview

- The existing achievement system is available to all users for public prelaunch testing. V7.0.0 remains reserved for the official release. Achievement ownership, XP, collections, celebrations, privacy checks, and the existing synchronization and reward ledger remain in use.
- Both legacy awards, Before It Was Cool and The Founding Few, remain independently enabled with their manual availability controls and zero XP rewards. The development celebration tester remains available through its existing `?devPreview=achievement-celebration` access mechanism and does not write ownership, XP, or persistent celebration records.
- The once-per-version welcome popup introduces the prelaunch preview. Earned progression is retained for the later V7 release; no bulk production data changes are part of activation.
- Phase 6.2.7 activation and validation results are recorded in `docs/PHASE_6_2_7_PUBLIC_PRELAUNCH.md`.

- Reaction/comment intent is persisted to a bounded sender-account queue before the original social write. A successful interaction triggers delivery; reconnect/account initialization safely retries. The original social write remains independent of inbox permission. The sender checks that the matching interaction still exists, while recipient achievement ownership and XP continue through the existing deterministic transaction and ledger.
- Recipient inboxes use the separate `/apps/playprint/socialAchievementInboxes/{uid}/events/{eventId}` path, outside the recursive `/users/{uid}` rule. Phase 6.2.6B synchronized the exact emulator-tested proposal into `firestore.rules`. The creator reports manually publishing the revised rules on 2026-12-05. Emulator coverage verifies the repository rules, but production permissions were not independently authenticated or queried; two-account production testing remains open.
- On account resume, recipient sync reads at most 200 evidence events, groups them by post, processes a maximum of five posts, then checks current bounded reaction/comment snapshots for achievements 32, 34, 35, and 36. It never combines events from different posts or historical inbox rows into simultaneous thresholds. Relationship and friend-review achievements retain their existing triggers.
- Phase 6.2.6A and 6.2.6B results, limits, emulator coverage, reported publication, and creator actions are recorded in `docs/PHASE_6_2_6B_FINAL_VERIFICATION.md`, `docs/PHASE_6_2_6_RECOVERY.md`, and `docs/PHASE_6_2_6_FIRESTORE_RULES_PROPOSAL.md`. Repository rules are synchronized with the published proposal; only Emulator behavior was independently verified.

## Previous release: V6.11.61 Automatic Social Achievement Progress

- Initial recipient inbox processing for reactions and comments, with deterministic recipient event markers and transactionally deduplicated rewards. The V6.11.62 sender outbox and per-post threshold retry improvements supersede its best-effort sender delivery behavior.

## Previous release: V6.11.60 Legacy Medals and Release Date Achievements

- Early Worm Gets the Bird qualifies on the official release date. Fresh Out of the Oven qualifies on release day and the following six calendar days. Both use the review's stored original local publication date when available, and metadata-only reevaluation remains idempotent.
- Before It Was Cool and The Founding Few have independent enabled-by-default settings at `src/domain/achievement-release.ts`. Registration uses Firebase Auth's existing account creation timestamp. To close either award, set its `enabled` value to `false` and set `cutoffAt` to the UTC Unix timestamp in milliseconds. Accounts registered before the cutoff remain eligible when restored later; accounts without a reliable registration timestamp are not inferred eligible. The Founding Few has no strict count limit.
- Legacy ownership uses the account's existing transactional ledger, has zero XP, is excluded from the 59-achievement collection total, and remains hidden until earned. Ownership may be recorded while the official achievement interface gate is closed; pending celebrations remain hidden until public activation. The normal achievement release switch remains disabled.

- Older reviewed IGDB records are refreshed in batches of at most ten per app start, using the existing two-request queue and per-game cooldown. A successfully refreshed catalog entry records metadata schema version 2 and is skipped on later starts. Incomplete batches resume from still-stale reviewed records without a separate queue or Firebase writes.
- This recovers explicit franchise/developer identities for legacy reviewed records where the existing IGDB source supplies them. It uses the existing catalog preference synchronization and adds no new service, API route, or achievement-state write. XP, rewards, eligibility, interface, and achievement ownership are unchanged.

## Previous release: V6.11.58 Game Metadata Achievement Progress

- Achievement metadata now preserves explicit IGDB genre, platform, franchise, and developer identities alongside the existing catalog fields. Genre and platform progress keeps normalized names as its canonical key for compatibility with older cache entries; franchise and developer matching prefers IGDB company/relationship IDs and falls back to normalized names.
- Indie Spirit uses the explicit IGDB Indie genre only. Missing Indie metadata remains unknown. Collections are excluded from Family Reunion, publisher companies are excluded from Familiar Territory, and neither relationship is inferred from similar titles.
- Time Traveler and A Long Way Around share transactionally deduplicated release decades; Genre Tourist and A Little Bit of Everything share canonical genre progress. Familiar Territory and Family Reunion count unique reviewed games per developer or explicit franchise.
- Old School uses the review's stored publication time and reliable release dates, conservatively waiting through date-only anniversary boundaries. The release-date achievements now use calendar dates and do not require a verified release time. Before My Time continues to use the optional private birth year.
- Existing game-supported platform semantics are preserved. No new service, API request path, Firebase rule, billing, base XP, artwork, interface, or celebration behavior was added or changed.
- Retroactive migration advances to version 3 so previously restored accounts can evaluate newly supported metadata using the existing stable reward ledger and resumable transaction markers. Full historical eligibility remains partial where prior reviews or metadata are absent.

## Previous release: V6.11.57 Social and Community Achievement Progress

- Added transaction-ready social activity signals for unique reactions, qualifying comments and replies, mutual friendships, followers, per-post reaction/commenter thresholds, friend review comparisons, and community review eligibility.
- Reuse existing visible post interactions, follower edges, published PlayPrint reviews, and the account-owned achievement ledger. Current Firestore permissions still prevent one player from writing another player's private achievement state. Incoming retained interactions are evaluated when the owner loads the relevant post; current follower edges and existing mutual friendships are recovered during account sync.
- Community achievement calculations use published PlayPrint reviews only and preserve the existing Game Page average across every published review. Review-count thresholds count each player once, and Deep Cut excludes the current player. Unavailable statistics are distinct from a successfully loaded zero-review set; a player's review enters the average only when it is in the published set.
- Retroactive metadata now reflects the available social records. Outgoing reaction and comment histories are unsupported retroactively; incoming post activity, retained relationships, and review evidence are partial. Missing deleted reactions/comments and relationships removed before the recipient observed them cannot be reconstructed. No Firebase rules, billing, production data, rewards, artwork, interfaces, or celebration behavior changed.

## Previous release: V6.11.56 Personal Activity Achievements

- Added durable account-synced backlog membership periods and play-status history for lifetime personal achievement evaluation. Repeated status saves and backlog remove/re-add cycles do not inflate unique progress; historical periods stay separate.
- Completed personal evaluators for backlog duration and completion, replay and status transitions, unique reviews and score edits, local-day reviews/backlog additions, journal entries, GameShelf and custom tier lists, optional private birth year, profile customization, and invalid review attempts. Base XP remains one-time and tied to unique review, completion, and qualifying journal records.
- The optional birth year is stored in private account preferences, may be removed, and is evaluated only against known release years. Review publication local date and timezone are captured once and retained through edits.
- Migration eligibility metadata was updated to match available evidence. Unsupported legacy history is not inferred. Existing ownership, XP, catalog art, presentation, and celebrations are unchanged.

## Previous release: V6.11.55 Achievement Data Integrity Foundation

- A centralized release switch keeps ordinary users' achievement controls, profile progression, collections, galleries, and genuine celebrations concealed until official activation. The existing localhost and `?devPreview=achievement-celebration` preview remains isolated from reward and ownership writes; the production query preview is automatically disabled after the official switch is activated. The explicit switch stays on across later app versions.
- Retroactive migration now waits for successful remote preference restoration, uses a source fingerprint with a resumable cursor, and advances completed v1 records to an idempotent v2 metadata pass. Changed synchronized activity can recover missing outbox signals when the previous sync base still shows the change.
- Genres, platforms, decades, and release years are normalized and merged into account-owned dimension sets inside the same Firestore transaction as reward evaluation. Concurrent devices cannot count the same dimension twice on current clients. A Long Way Around, A Little Bit of Everything, and Generational Divide evaluate from the merged sets.
- Newly generated public achievement snapshots contain earned records and lifetime XP only. Public collection rendering is completed-only, with no in-progress, hidden, or super-secret entries. Existing privacy controls remain the gate.
- Catalog retroactive support now distinguishes full, partial, unsupported, and pending evaluation. Retroactive migration skips unsupported and pending unlock signals. Rarity remains hidden. Legacy eligibility is documented as creator-controlled client configuration with accepted account-owner manipulation risk, not an authoritative first-50 allocator.
- Phase 6.2.1 documents the approved comment, journal, local-calendar-day, simplified legacy, release-gating, and rarity decisions in `ACHIEVEMENT_SPEC.md`. No production account repair, Firebase rule change, billing change, or permission change was performed.

## Previous release: V6.11.54 Achievement Collection Refinements

- Achievement filters slide in the selected direction while the surrounding page stays in place. Active goals sort by the displayed progress percentage toward their next milestone, with known zero-progress, hidden, and completed entries following in that order.
- The collection summary uses “achievements” for players while counting each of 59 eligible nonlegacy achievement families once. The unlabeled Medal Gallery shows only the highest earned tier per tiered achievement, while all owned tiers remain in account data and the Completed history.
- Open a gallery medal at its highest earned tier and use directional controls to inspect only previously earned tiers. Artwork, metallic finish, requirement, tier, and available rarity follow the selection; drag rotation remains independent.
- Reduced motion skips filter and tier transitions. The interface uses already loaded progression data and adds no Firebase activity. XP, level progression, ownership, and celebration behavior are unchanged.

## Previous release: V6.11.53 More Meaningful Player Levels

- Player levels now require `500 + 100 × (current level − 1)` XP to advance. Lifetime thresholds use `500 × (L − 1) + 50 × (L − 1) × (L − 2)`. Progress is unlimited and carried XP is preserved.
- Profile labels and rings, public profile indicators, and the achievement progression card all derive from the centralized progression calculation. Account data stores lifetime XP, so existing levels recalculate without a migration or account write.
- XP sources, activity and reward IDs, achievement and collection rewards, retroactive records, celebrations, and the Phase 5.2.2 individual medal animation are unchanged. The XP audit found no duplicate reward path requiring a correction; no production account data was accessed or changed.
- Boundary and high-level progression tests cover the approved thresholds and XP carryover. The public formula and the audit record are in `ACHIEVEMENT_SPEC.md`.

## Previous release: V6.11.52 Achievement Medal Entrance Rebuild

- Individual celebrations now run a single Web Animations API Y turn and a separate scale animation. At the forward-facing endpoint, both effects are canceled only after transitions are disabled and equivalent resting styles are written. No CSS entrance keyframes or animation event callbacks remain in this lifecycle.
- The entrance uses the approved 1.42-second growth, decelerating turn, final scale settle, impact haptic, and confetti. Pointer interaction becomes available after the resting transforms are installed. The existing firework haptic schedule is started and completed from the same animation lifecycle.
- Grouped celebrations, their layout and haptics, Continue behavior, collection flights, medal rendering, progression, rewards, and data handling are unchanged.
- Automated handoff checks cover monotonic rotation frames and transition-free effect cancellation. Authenticated visual inspection and the five-second stationary check still require creator review.

## Previous release: V6.11.51 Achievement Celebration Collection Polish

- The individual Y-turn animation stays attached at its completed forward-facing frame instead of transferring its multi-turn rotation to a normalized CSS transform. Dragging continues to rotate the inner badge independently. Continue is unavailable only during the entrance.
- Individual unlocks use short, increasing device-vibration pulses during the entrance, a stronger snap pulse, then diminishing crackles with the confetti. Reduced motion and unsupported vibration skip the sequence; grouped haptics are unchanged.
- Group Continue is enabled directly when all arrivals finish. The prior disabled-state regression came from looking up a removed reward marker.
- After successful acknowledgment, a non-interactive, pointer-transparent layer preserves medal appearances and positions. The modal closes before individual or accelerating grouped collection flights begin, so the app can be used while the flight runs. Preview playback keeps bypassing all reward and acknowledgment writes.
- The approved grouped grid sizing, spacing, layout, metals, artwork, records, rewards, level formula, and Firebase behavior are unchanged.

## Previous release: V6.11.50 Achievement Celebration Visual Corrections

- Individual entrance rotation now animates on a separate 3D-preserving wrapper. Its final 1800-degree turn is retained as a static transform before the badge hands off to drag controls, avoiding a reset on the interactive medal.
- Interactive medal faces and the independent depth slab have explicit rounded corners as well as their existing clip paths. Initial identity transforms retain the rounded badge geometry; visual confirmation on the signed-in tester remains pending.
- Group celebration medals use bare, individually labeled badge buttons without achievement labels or card tiles. Layout is recomputed from the open grid's measured width and height, including resize and mobile visual viewport changes. Up to 30 medals have no inner scrolling; above 30, all medals remain available in a contained scroll grid.
- The group heading, medal count, combined XP, and disabled-until-arrival Continue control reserve space throughout the animation. Collection data, rewards, progression, ownership, privacy, Firebase activity, gallery layout, and the Phase 5.3 leveling deferral are unchanged.

## Previous release: V6.11.49 Achievement Medal Polish

- Individual celebration medals grow in place while turning continuously around the Y axis, then hand control to the shared drag interaction at the forward-facing resting angle. Grouped medal arrivals use a smooth batch-sized acceleration curve.
- Grouped celebrations fit up to 30 medals into a centered responsive grid while keeping the count, combined XP, and Continue control available. Only exceptional groups above 30 use a contained medal-grid scroll area. Medal inspection opens a separate modal and returns to the unchanged group.
- Tiered families use the approved adaptive Bronze, Silver, Gold, Rose Gold, Platinum, Titanium Blue, Emerald, Amethyst, Obsidian, and Iridescent palette. The unbranded metallic reverse remains intentional. Game-case reflections are more visible and continue to respond to rotation.
- The collection, Medal Gallery, celebrations, and development tester resolve each tier to its material from the shared renderer. No ownership, XP, level, migration, rarity, privacy, Firebase, or original artwork data changes.
- Visual appearance still requires creator approval before Phase 6. Authenticated live celebration visuals have not been independently reviewed.

## Previous release: V6.11.48 Grouped Achievement Celebrations

- Newly earned groups use one adaptive celebration with progressively faster medal arrivals, individual inspection, combined XP, confetti, and a single collection flight. Reduced-motion settings skip entrance effects and keep controls available.
- The shared two-sided medal retains its 3D context by keeping CSS filters off the rotating element. The entrance animation releases its transform when it ends so pointer rotation can control the medal.
- Pending records remain transactionally claimed and acknowledged across devices. Playback never awards XP. Retroactive groups remain queued until the official V7.0.0 release gate is enabled.
- Settings offers a development-only tester at `?devPreview=achievement-celebration`, with selectable artwork/material/tier and a 1–30 count selector. One selection plays the individual experience; larger counts play the group experience. Preview Continue never claims or acknowledges real records and never writes simulated state.
- Existing Spark trust limits and ten-minute crashed-session claim expiry remain. Authenticated live account playback requires signed-in creator testing.

## Previous release: V6.11.46 Metallic Achievement Artwork Refinement

- Earned tiers are grouped into expandable achievement families, with every previously earned badge still individually inspectable. The Medal Gallery displays earned badges in a five-column grid with a capped staggered entrance and occasional metallic reflections.
- Profile progression indicators use a thicker XP ring with a clear gap around the avatar, place the level bubble beneath the bio, and remain subject to existing public profile permissions.
- Tier illustrations blend into brushed metal surfaces without changing source artwork; the engraved PlayPrint reverse carries the same responsive metallic reflections.
- `ACHIEVEMENT_SPEC.md` records the Phase 3.1 and 3.2 implementation and remaining trust, metadata, rarity, legacy, and celebration limitations.

## Previous release: V6.11.41 Player Progress and Achievements

- Profile avatars show an XP progress arc and level label. The Achievements page presents level progress, collection counts, filters, earned tiers, hidden placeholders, and milestone progress for visible achievements.
- Public profile progression and collections use the existing Achievements visibility setting and a filtered shared snapshot. Unavailable rarity data remains hidden. Achievement UI uses approved source artwork and does not add metallic effects or celebration playback.
- `ACHIEVEMENT_SPEC.md` records the approved Phase 2 presentation and privacy decisions. Community rarity and verified legacy ownership remain unavailable without trusted data; Phase 1 metadata and qualification limitations remain.

## Previous release: V6.11.40 Account Progress Sync

- Personal account progress is stored under the signed-in user's private Firestore path and synchronized across devices. The achievement collection and celebration UI remain concealed until their later phases.
- `ACHIEVEMENT_SPEC.md` is the approved achievement source of truth. Phase 1 adds the catalog, personal activity evaluator, transactionally deduplicated XP and ownership, centralized unlimited level calculations, collection bonuses, resumable retroactive migration, and persistent grouped celebration records.
- No Firebase rules, billing settings, authentication configuration, or production data were changed. Client-calculated personal progress follows the approved Spark-first trust model. Community-wide awards and legacy ownership remain unavailable without trusted server processing; the evaluator rejects legacy claims, but current owner-writable private rules cannot prevent a determined owner from directly crafting their own summary document.
- Several approved criteria remain dormant where required source data or an approved qualifier is unavailable. See the Phase 1 limitations in `ACHIEVEMENT_SPEC.md`; do not substitute new thresholds or expose incomplete progress in the UI.

## Previous release: V6.11.39 Game Page and Play Activity Polish

- Game information cards and actions use shared theme-aware backgrounds with clearer separation. Empty personal and community scores share the same placeholder styling.
- Community Reviews switches between Friends and All Reviews without restarting the loader or requesting review data again. The Home feed keeps its existing per-tab cache and active-tab guard.
- Personal and public Play Activity status headings stay compact without expansion arrows; heading taps still expand and collapse game grids.

## Previous release: V6.11.38 Play Activity Redesign and Game Page Refinements

- Browse Play Activity games in compact status carousels that expand into cover grids, with personal status and history controls preserved.
- Use matching Activity navigation in personal and public profiles, with public activity opening first.
- Align game score cards and show a clear empty state when the community has no reviews.
- Center the Friends and All Reviews tabs within Community Reviews.

## Previous release: V6.11.37 Sharing and Public Profile Refinements

- Content share actions use a consistent compact blue Share pill while preserving existing image export flows. My PlayPrint evolution controls stay centered, with a sliding 1×, 2×, and 4× speed selector.
- Public Backlog and Play Activity use four-column game cover grids; Play Activity separates games from the chronological status feed. Public PlayPrint displays the official brand, full formation, stage, and review count.
- Public profile sections continue to use their existing audience checks and shared section records. Status activities remain separate from private journal entries.

## Previous release: V6.11.36 Profile Sharing Visual Polish

- The profile header has compact settings and QR controls. The Share Profile popup previews a themed card with a scannable QR code and matching image export.

## Previous release: V6.11.35 Shareable Profile Cards

- Share a themed profile card with a permanent profile QR link, profile details, and sharing and download options.

## Previous release: V6.11.34 My PlayPrint Refinements

- My PlayPrint retains its existing generated artwork and share flow, with a contextual information popup, centered evolution playback controls, pause/resume and replay, and milestone progress organized into completed, next, and future formations.
- Formation thresholds and progress are calculated from the owner's current review count. Completed formations open their historical artwork; future formations remain informational and locked.

## Previous release: V6.11.33 Tier List Sharing Refinements

- Use one floating circular blue Share button while viewing, creating, and editing authorized tier lists. Save pending list changes before exporting, keep existing edits and scroll position after sharing, and preserve sharing for visible lists on other profiles.
- Permanent design standard: keep the accessible blue circular Share button anchored at the lower right of tier list detail and editor screens, above device safe areas. Do not show it on the library overview or unrelated screens. Continue to use the complete tier-list image export and existing device share/download options.

## Previous release: V6.11.32 Branded Game Box Artwork

- Replace the neutral back-cover placeholder and plain spine with reusable PlayPrint-branded fallback surfaces built from the existing local fingerprint symbol and wordmark assets. Optional authentic back artwork takes precedence when supplied, and the existing front cover, case geometry, rotation, lighting, and controls remain unchanged.

## Previous release: V6.11.31 Game Box Back View

- Remove the parent filter that flattened the viewer's 3D transform stack. A regular box shadow retains depth without exposing the front cover as a mirrored back.

## Previous release: V6.11.30 Game Box Viewer Controls

- Allow guests to use the viewer's Front, Back, and Exit controls. The auth screen's guest click guard now exempts the read-only case viewer actions.

## Previous release: V6.11.29 Interactive Game Box Viewer

- Game page covers open a local CSS perspective viewer with a physically thick case, front cover art, neutral back, side faces, rotation-responsive reflection, pointer/touch rotation, Front/Back/Exit controls, native dialog dismissal, and reduced-motion handling. Rotation is temporary UI state only. A larger IGDB cover variant is requested only when the viewer opens, falling back to the already-loaded cover.
- The current catalog integration stores one standard front-cover ID per game. It does not retain IGDB artwork records or image classifications. IGDB's official API documentation describes cover and artwork images but does not document a dependable edition-matched back-cover field, so the viewer does not make extra catalog or Firebase reads and shows “Back cover artwork unavailable” on the back. Existing IGDB attribution remains intact.
- Friend Activity badges now sit absolutely within a fixed-size avatar wrapper, so they cannot alter profile-image centering. Selecting View Profile closes the activity popup before opening that friend's profile.

## Previous release: V6.11.28 Friend Game Activity

- Individual game pages show a compact, horizontally scrollable avatar bar for mutual friends with a current or recent status for that exact game. The empty bar is omitted.
- Existing public status posts are reused from the game page's game-ID query. No extra public feed reads are needed for them. Current activity visibility is checked against each author's server-side activity section before any public status is shown. Friends-only archives are queried only for mutual friends whose current audience is friends, filtered by the selected game IDs. Firestore rules independently enforce access; private or visibility-migrating activity is not displayed.
- Friend profile metadata is loaded through the existing cached public-profile lookup. Concurrent activity requests are deduplicated, but completed activity results are not cached, so each later page visit rechecks current privacy settings. There are no listeners, polling, or writes. A cold view can read one profile document per mutual friend when not already cached, one small activity-section document for each friend with a candidate status or friends-only visibility, and one narrow archive query per eligible friends-only friend per batch of up to 30 game IDs. Only matching status documents are returned. Existing profile and game review caches avoid repeat reads where safe.
- Statuses use the latest event per friend and game. Recently Completed follows the existing seven-day activity window; Stopped maps from the existing Dropped status and uses a provisional 30-day window.

## Previous release: V6.11.27 Game Page Refinements

- Unreviewed game pages show a neutral dash and Not Reviewed label without changing scores.
- Community reviews are divided into Friends and All Reviews. All Reviews retains the existing incremental loading and visibility filtering.
- The game page collection selector lists only custom GameShelf collections and supports creating a collection with the current game already included.
- Settings has a permanent Data Sources & Credits section for IGDB and future providers. Official IGDB attribution guidance calls for user-facing, visible static attribution; the Settings section retains this attribution.

## Previous release: V6.11.26 Rankings Navigation Cleanup

- Open Rankings directly on the unified tier list library for owners and visitors, including when there are no custom lists.
- Place Create Tier List and Rank by Category actions above one pinned automatic list and the existing custom list previews.
- Keep automatic, custom, and category detail navigation returning to the unified library, then back to the originating profile.
- Respect review and tier-list visibility while showing only visitor-authorized lists and actions.

## Previous release: V6.11.25 Tier List Editing Polish

- Add Return to Unassigned inside the tier reassignment menu for games currently assigned to a tier. The game stays in its list and autosaves in the unassigned pool.
- Drag previews are chosen at pickup: unassigned games use their cover; assigned games keep their full horizontal card appearance. Both remain inert visual clones.

## Previous release: V6.11.24 Unified Tier Lists & Rankings

- Rankings presents Tier Lists and Category Rankings only. Both default to the profile owner's full reviewed library.
- The Tier Lists library pins the automatic reviewed-games list above custom lists, supports compact grid and list views, and stores that display preference locally.
- Category selection uses a compact icon chooser; category ranking titles wrap inside consistent card widths.
- The existing tier list and review image sharing flows are available from list details and review details, subject to the existing visible-content permissions.

## Previous release: V6.11.23 Tier List Interaction Polish

- Keep the dragged tier-list preview at the source cover size and centered on the pointer while it moves.
- Show Return to Tier List only within the automatic or custom Tier Lists navigation while a saved editing session is active.
- Use PlayPrint’s shared pencil SVG for game tier reassignment controls.

## Previous release: V6.11.22 Tier List Drag & Drop Polish

- Keep Add Games clearly visible in the GameShelf and Tier List Maker selection bars in enabled and disabled states.
- Keep all custom tier lists in one library without draft labels or finish-created duplicates. Legacy unfinished lists migrate into the library, with ambiguous conflicts retained as private recovered copies.
- Move games between tiers, reorder them, and return them to the unassigned area with edge scrolling and drop indicators. Successful cross-tier moves retain the existing placement animation.
- Use the same management menu for every custom tier list and show Return to Tier List only while an active editing session can be resumed.

## Previous release: V6.11.21 Independent Tier Lists & Autosave

- Give every custom tier list its own ID, preserve parallel drafts, and resume the selected draft without replacing other lists.
- Persist editor changes locally as they happen and debounce synchronization through the existing account preference store. Existing saved lists stay completed while they are edited.
- Merge legacy draft and saved data by ID at startup. Identical overlap is deduplicated, while divergent offline copies are retained as recovered lists.
- Render Add Games and Cancel outside the scrolling app content so both remain viewport-anchored in GameShelf and Tier List Maker. Reserve space after results and account for safe areas and the mobile keyboard.
- Finish Editing moves a draft into the completed library; Clear List only clears the current list's games and assignments.

## Previous release: V6.11.20 GameShelf & Custom Tier Lists

- Present GameShelf collections with compact cover previews, and simplify collection actions.
- Create custom tier lists from complete collections and browse saved lists with miniature previews.
- Keep game selection controls visible while browsing and show the current selection count.

## Previous release: V6.11.19 Rankings & GameShelf Polish

- Keep all six tier jump buttons in one row and fix mobile content sizing across ranking and collection screens.
- Use matching ranking tabs and shared collection cards on owner and visitor profiles. Collection toolbar actions retain their existing behavior with one aligned icon each.

## Previous release: V6.11.18 Favorites Confirmation Simplified

- The All-Time Favorites confirmation keeps its existing cover snap and sweeping gleam, without dust, smoke, or particle effects.

## Previous release: V6.11.17 Favorites Animation Polish

- The favorites impact burst uses five small dust pieces and three soft puffs per cover, timed to the cover snap. The staggered 320ms gleam sweep keeps its prior timing and is hidden off-cover until it starts.

## Previous release: V6.11.16 Favorites Confirmation Animation

- `src/ui/favorites.ts` keeps the existing favorite save and rerender flow, then plays one confirmation sequence: a short cover snap, small impact puffs and dust, and a staggered gleam sweep. All effects are omitted for reduced-motion preferences and clean themselves up after finishing.
- `styles/profile-activity.css` contains the scoped gleam and dust appearance, with separate light-theme dust contrast.

## Previous release: V6.11.15 Loading Screen Refinements

- The shared cartridge loading SVG labels itself `LOADING`; typography, position, color, phase, and the 4.6-second loop are unchanged.
- `src/ui/shell.ts` captures loader geometry before rerendering and only clones the SVG when that loader is actually removed. Retained loading elements keep their animation instance.

## Previous release: V6.11.14 Cartridge Loading Animation Timing

- `src/ui/cartridge-loading.ts` offsets every V3 animation element by the same 3.45 seconds within its original 4.6-second loop, so loading begins just before the cartridge's final bounce and insertion. Existing wind-line stagger remains intact.

## Previous release: V6.11.13 Cartridge Loading Polish

- Fade a paused image of the cartridge loading animation as new content appears, then remove it when the fade completes.

## Previous release: V6.11.12 Cartridge Loading Animation

- `src/ui/cartridge-loading.ts` contains the inline V3 SVG loading animation and its exact 4.6-second CSS keyframes. It is used on startup, empty community feeds, visitor profile loading, and game community reviews.
- Loaded content replaces the animation immediately while a paused visual snapshot fades away. Reduced-motion settings show the cartridge seated without animation. Startup connection failures offer retry and guest access; feed and game review failures offer retry controls.

## Previous release: V6.11.11 Smarter New Reviews & Spoiler Protection

- Additional review buttons count only unseen reviews in the active feed and respect the existing 48-hour grouping and per-feed acknowledgement. Expanded rows stay in the current feed presentation after acknowledgment.
- `src/ui/spoilers.ts` stores viewer-specific reveal choices on the device. Shared review cards use the protected writing renderer in `src/ui/reviews.ts` and `src/ui/feed.ts`; missing spoiler flags remain disabled.
- Review spoiler state travels with the existing saved review and public activity post. Existing activity rules still restrict edits to the post author.

## Previous release: V6.11.10 Privacy & Visibility Redesign

- The Privacy dialog uses one inline audience control per section and saves through the existing Firestore sharing paths.
- An activity audience change stays in progress until the public and protected copies finish moving. An interrupted move can be resumed from Privacy.

## Previous release: V6.11.9 Favorites Editor Polish

- Swipes over covers can scroll the profile. Touch dragging takes over after a long press and keeps the initial touch target in place while the preview reorders.
- Opening the editor brings the grid into view. Confirming makes the localized particle burst more visible.

## Previous release: V6.11.8 All-Time Favorites Redesign

- Owner and public profiles share the responsive favorites showcase. The owner drafts additions, removals, cover URLs, and order inline, then confirms through the existing favorites preference.
- Older string IDs and empty slots still load. A favorite with a custom image stores its ID and HTTPS cover URL in the same list. The checked-in public profile rules already allow eight entries.

## Previous release: V6.11.7 Feed Refinements & Game Page Polish

- Home feed review eligibility, acknowledgement, and highlights follow the selected feed. Friends and Global share presentation for loaded 48-hour review groups.
- Game details use the local platform library in `src/domain/platform-icons.ts` and `assets/platforms/`. Platform IDs from existing IGDB responses take priority over legacy names.
- Expanded review titles and covers open game details. The game page’s score cards reuse personal review details and the community history dialog.

## Previous release: V6.11.6 Recent Review Discovery

- The Friends feed groups additional reviews from its loaded pages using a rolling 48 hour window. Revealing moves those cards in the current feed view without changing stored reviews or pagination.
- The chronological section shows at most the viewer’s latest review.

## Previous release: V6.11.5 Review Details Refinement

- `src/ui/reviews.ts` renders the shared Category Breakdown control for personal, friend, and public review details. It starts collapsed, animates open and closed, and keeps engagement controls and review actions outside the panel.

## Previous release: V6.11.4 Native Back Navigation

- `src/state/browser-history.ts` keeps meaningful PlayPrint screens in browser history, restores the current route after refresh, and preserves the browser’s normal exit behavior.
- `src/ui/shell.ts` synchronizes route identity, open dialogs, review stage, selected game, visitor profile, scroll position, and tier list view state with browser history.
- Review ratings and tier list state use the existing account preference persistence flow; history entries store navigation state only.

## Previous release context: V6.11.2 Stability and Design Restoration

- Owner profile markup remains anchored to the V6.10.3 layout. Current status is rendered once through `profileStatus()`; the former second status list is intentionally absent.
- Visitor profile sections load on demand in `src/ui/public-profile.ts`. Only the latest activity status is requested for the profile header; full review and activity histories load when opened. Requests are separately cached and deduplicated, and retry buttons clear only the affected section cache.
- `readSharedSection()` returns missing, available, and permission-restricted states distinctly. Unexpected Firestore failures remain errors and are retried only after an explicit user action.
- Shared ranking row lookup is indexed once per render rather than filtering and sorting the complete review history for every game.
- No Firebase rule or index deployment is part of V6.11.2; the owner reports the latest rules are already published.

PlayPrint is a static, browser-native app for reviewing, ranking, discovering, and sharing games. Start with this index to locate the owner of a change, then follow the imports from that module. The source of the browser app is `src/`. The checked-in JavaScript in `app/` lets GitHub Pages serve the same project URL from a branch.

## Run and build

```sh
npm ci
npm run typecheck
npm run build
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000/) in a browser. Run the server from the repository root so the browser can resolve the native ES modules, styles, manifest, and assets. Firebase and IGDB use the configured application endpoints at runtime. Guest mode can be used to check public screens. Use an authorized environment or fixtures when testing writes.

Rebuild `app/` with `npm run build` after changing TypeScript. Commit the regenerated JavaScript with its source. The browser imports use `.js` extensions so the same paths resolve in the compiled output. Firebase's npm package supplies compile-time types. The browser loads the pinned Firebase SDK from the CDN.

## Directory structure

```text
PlayPrint/
├── .github/
│   └── workflows/
│       └── rawg-refresh.yml
├── app/
│   ├── domain/
│   │   ├── color.js
│   │   ├── models.js
│   │   └── scoring.js
│   ├── services/
│   │   ├── account-sync.js
│   │   ├── auth.js
│   │   ├── catalog.js
│   │   ├── comments.js
│   │   ├── community-feed.js
│   │   ├── firebase-types.js
│   │   ├── preferences.js
│   │   ├── profiles.js
│   │   ├── reactions.js
│   │   └── runtime.js
│   ├── state/
│   │   ├── navigation.js
│   │   ├── review-library.js
│   │   └── review-session.js
│   ├── ui/
│   │   ├── activity.js
│   │   ├── artwork.js
│   │   ├── auth-screen.js
│   │   ├── avatar-editor.js
│   │   ├── backlog.js
│   │   ├── brand.js
│   │   ├── discovery.js
│   │   ├── dom.js
│   │   ├── feed.js
│   │   ├── game-artwork.js
│   │   ├── game-community.js
│   │   ├── game-search.js
│   │   ├── gestures.js
│   │   ├── icons.js
│   │   ├── journal.js
│   │   ├── profile.js
│   │   ├── public-profile.js
│   │   ├── release-notes.js
│   │   ├── review-events.js
│   │   ├── review-export.js
│   │   ├── reviews.js
│   │   ├── settings.js
│   │   ├── shell.js
│   │   ├── tier-export.js
│   │   └── tier-lists.js
│   ├── application.js
│   └── main.js
├── assets/
│   ├── playprint-symbol.png
│   ├── playprint-word-play.png
│   └── playprint-word-print.png
├── functions/
│   ├── index.js
│   └── package.json
├── rawg-games/
│   ├── 1019942.json
│   ├── 1020787.json
│   ├── 1020791.json
│   ├── 1020817.json
│   ├── 1020821.json
│   ├── 1020960.json
│   ├── 1020961.json
│   ├── 1020962.json
│   ├── 11164.json
│   ├── 22511.json
│   ├── 257377.json
│   ├── 25924.json
│   ├── 27015.json
│   ├── 28.json
│   ├── 28026.json
│   ├── 28589.json
│   ├── 327239.json
│   ├── 37130.json
│   ├── 54528.json
│   ├── 58751.json
│   ├── 619533.json
│   ├── 968329.json
│   ├── 972995.json
│   ├── 976564.json
│   └── index.json
├── scripts/
│   └── rawg_refresh.py
├── src/
│   ├── domain/
│   │   ├── color.ts
│   │   ├── models.ts
│   │   └── scoring.ts
│   ├── services/
│   │   ├── account-sync.ts
│   │   ├── auth.ts
│   │   ├── catalog.ts
│   │   ├── comments.ts
│   │   ├── community-feed.ts
│   │   ├── firebase-cdn.d.ts
│   │   ├── firebase-types.ts
│   │   ├── preferences.ts
│   │   ├── profiles.ts
│   │   ├── reactions.ts
│   │   └── runtime.ts
│   ├── state/
│   │   ├── navigation.ts
│   │   ├── review-library.ts
│   │   └── review-session.ts
│   ├── ui/
│   │   ├── activity.ts
│   │   ├── artwork.ts
│   │   ├── auth-screen.ts
│   │   ├── avatar-editor.ts
│   │   ├── backlog.ts
│   │   ├── brand.ts
│   │   ├── discovery.ts
│   │   ├── dom.ts
│   │   ├── feed.ts
│   │   ├── game-artwork.ts
│   │   ├── game-community.ts
│   │   ├── game-search.ts
│   │   ├── gestures.ts
│   │   ├── icons.ts
│   │   ├── journal.ts
│   │   ├── profile.ts
│   │   ├── public-profile.ts
│   │   ├── release-notes.ts
│   │   ├── review-events.ts
│   │   ├── review-export.ts
│   │   ├── reviews.ts
│   │   ├── settings.ts
│   │   ├── shell.ts
│   │   ├── tier-export.ts
│   │   └── tier-lists.ts
│   ├── application.ts
│   └── main.ts
├── styles/
│   ├── actions.css
│   ├── appearance.css
│   ├── artwork.css
│   ├── auth-community.css
│   ├── base.css
│   ├── community.css
│   ├── engagement.css
│   ├── layout-overrides.css
│   ├── onboarding-discovery.css
│   ├── profile-activity.css
│   ├── review-flow.css
│   ├── reviews.css
│   ├── tier-layout.css
│   └── tiers.css
├── .gitignore
├── PROJECT_INDEX.md
├── README.md
├── firebase.json
├── firestore.rules
├── icon.svg
├── index.html
├── manifest.webmanifest
├── package-lock.json
├── package.json
└── tsconfig.json
```

## Browser modules

| Source | Responsibility |
| --- | --- |
| `src/main.ts` | Entry point. Mounts auth, wires the pre-session handlers, and connects Firebase Auth. |
| `src/application.ts` | Starts the app after an account or guest storage adapter is ready. Loads saved data and registers delegated handlers in their required order. |
| `src/domain/models.ts` | Shared application and persistence types for reviews, games, profiles, journals, activity, and tier lists. |
| `src/domain/achievement-release.ts` | Central explicit achievement launch switch and the existing development preview check. |
| `src/domain/achievement-migration.ts` | Account identity check required before historical achievement migration may run. |
| `src/domain/achievement-engine.ts` | Transaction reducer for earned achievement tiers, unique game metadata dimensions, XP, and collection bonuses. |
| `src/services/achievement-store.ts` | Account-scoped reward ledger, achievement summary, migration checkpoints, and celebration records. |
| `src/domain/scoring.ts` | Pure scoring, exclusions, estimation, bonus rules, category display totals, and tier thresholds. |
| `src/domain/color.ts` | Color conversion and contrast calculations. |
| `src/state/navigation.ts` | Active route, profile section, selected review, and game-page return state. |
| `src/state/review-session.ts` | Active review draft, category cursor, scoring preferences, and rating updates. |
| `src/state/review-library.ts` | Load and save reviews, read the saved draft, and calculate per-game rankings. |
| `src/services/account-sync.ts` | Reconciles account preferences between local storage and Firestore, including backup and conflict handling. |
| `src/services/auth.ts` | Session resolution, guest storage, Firebase Auth loading, and app startup. |
| `src/services/catalog.ts` | Game IDs, seeded catalog, IGDB search requests, result mapping, and catalog persistence. |
| `src/services/comments.ts` | Comment counts, paginated threads, local drafts, and comment writes. |
| `src/services/community-feed.ts` | Shared catalog and community feed subscriptions, projection, and publishing. |
| `src/services/firebase-cdn.d.ts` | Associates pinned browser imports with Firebase's npm declarations. |
| `src/services/firebase-types.ts` | Firebase type aliases and error code extraction. |
| `src/services/preferences.ts` | JSON read/write API over the active session's storage adapter. |
| `src/services/profiles.ts` | Public profile search, follow graph, publishing, and feed avatar lookups. |
| `src/services/reactions.ts` | Reaction subscriptions, gesture picker, and Firebase transactions. |
| `src/services/runtime.ts` | Typed session identity, preference storage adapter, and community hooks used by browser modules. |
| `src/ui/activity.ts` | Play status, status dialogs, activity navigation, and image crop/drawing controls. |
| `src/ui/artwork.ts` | Generates the player's PlayPrint canvas and handles the evolution timeline. |
| `src/ui/auth-screen.ts` | Sign-in, enrollment, password reset, guest controls, and account gating. |
| `src/ui/avatar-editor.ts` | Profile image chooser, avatar icon editor, and color swatches. |
| `src/ui/backlog.ts` | Backlog order, sorting, add/remove controls, and play-status shortcuts. |
| `src/ui/brand.ts` | Shared PlayPrint brand markup used by sign-in and the app shell. |
| `src/ui/discovery.ts` | Browse screens, recommendations, statistics, and the game detail shell. |
| `src/ui/dom.ts` | App root, escaping, rich text sanitization, date formatting, and dialog creation. |
| `src/ui/feed.ts` | Feed cards, review details, local engagement, notification UI, and unseen indicators. |
| `src/ui/game-artwork.ts` | Game cover markup, artwork resolution and caching, and lazy image hydration. |
| `src/ui/game-community.ts` | Game community tab, public ratings and history, and game-page actions. |
| `src/ui/game-search.ts` | Debounces live search, discards stale results, and renders results with IGDB credit. |
| `src/ui/gestures.ts` | Touch overscroll behavior. |
| `src/ui/icons.ts` | Icon markup and the missing-rating selector used by review validation. |
| `src/ui/journal.ts` | Journal entry dialog, lists, book pagination, and swipe navigation. |
| `src/ui/profile.ts` | Personal profile, current play status, avatar display, and profile navigation. |
| `src/ui/public-profile.ts` | Read-only player profiles, summaries, and public activity. |
| `src/ui/release-notes.ts` | Version history and its disclosure control. |
| `src/ui/review-events.ts` | Delegated review and preference controls, draft actions, and review submission. |
| `src/ui/review-export.ts` | Canvas exports and sharing dialogs for reviews and PlayPrint artwork. |
| `src/ui/reviews.ts` | Review templates, history, score animation, and guided and expanded review flows. |
| `src/ui/settings.ts` | Onboarding, score preferences, theme, accent, and favorites. |
| `src/ui/shell.ts` | Main app shell, screen dispatch, and entrance transitions. |
| `src/ui/tier-export.ts` | Renders tier lists to images and handles their share/download preview. |
| `src/ui/tier-lists.ts` | Game Shelf, automatic rankings, custom tier lists, drafts, and drag-to-reorder handling. |

## HTML, assets, and backend

- `index.html` declares page metadata, stylesheet order, the app mount, and the JavaScript entry point.
- `styles/` contains app-wide styles followed by screen and component rules. The order in `index.html` preserves the cascade from the original page. `engagement.css` styles community reactions and both comment editors.
- `assets/` contains the original logo and wordmark images. `icon.svg` and `manifest.webmanifest` support site and installed app icons and metadata.
- `firebase.json` locates the Firebase Functions source and Firestore rules. `firestore.rules` governs the Firestore document paths used by PlayPrint.
- `functions/index.js` and `functions/package.json` define the deployed Firebase Functions package. The root TypeScript build covers the browser app.
- `rawg-games/index.json` lists the legacy metadata records in `rawg-games/`. `scripts/rawg_refresh.py` refreshes these records. `.github/workflows/rawg-refresh.yml` schedules that job.

## Data flow and dependency rules

```mermaid
flowchart TD
    Auth["Auth resolves session"] --> Storage["Install preference storage"]
    Storage --> Boot["Load state and attach handlers"]
    Boot --> Screen["Render screen"]
    Screen --> Action["Dispatch user action"]
    Action --> State["Update feature state"]
    State --> Score["Calculate or persist state"]
    Score --> Screen
```

- Keep scoring and shared models independent of DOM, Firebase, and browser storage. UI code calls the domain functions with the current review object.
- Keep navigation and active review data in their state modules. Review persistence goes through `preferences.ts`. Keep the existing account prefix, Firestore paths, preference keys, and saved-record format when reorganizing code.
- Keep IGDB fetch and catalog keys in `services/catalog.ts`. Picker debounce and markup belong to `ui/game-search.ts`. Cover-loading events belong to `ui/game-artwork.ts`.
- The community controllers coordinate Firestore writes with feed, profile, and comment rendering. Their shared session hooks are declared in `services/runtime.ts`. Some screen controllers import `ui/shell.ts` for rerendering, and the shell imports their render functions. Use those links at handler time, after startup.
- Shared click handlers depend on listener phase and registration order. Keep template and style work in the feature files. Coordinate changes to selectors, route names, event ordering, and shared models before editing more than one feature.
- For parallel work, assign separate feature paths from the table and coordinate any shared contract changes first. One workstream can regenerate the matching `app/` files after integration.

## Behavior verification

Compare guest entry, signed-in entry with saved account data, Browse and game pages, quick and detailed reviews, review history, custom tier drafts, and the main responsive layout. Exercise provider sign-in and community writes against a suitable Firebase environment when deploying changes to those integrations.

## Search (V6.9.0)
`src/domain/search.ts` owns search-only normalization, aliases, fuzzy relevance and ID-based result merging. Persistent canonical names and game IDs are unchanged. `src/ui/game-search.ts` combines local and live results, with up to three sequential query variants. Tier pickers retain their existing library scope. The external Worker is unchanged.

## Release URLs (V6.9.1)
The newest release notes entry supplies the shell version and popup. npm run build stamps the HTML title, CSS URLs, entry module and import map for all compiled modules. Commit index.html and app output together. No new hosting service or storage migration is required.

## Search eligibility (V6.9.2)
Search filters known nonstandard release labels and deduplicates normalized titles for display only. Existing IDs and saved reviews are not migrated. Missing metadata remains eligible unless an explicit fan-project title marker is present.

## Search eligibility (V6.9.3)
Filter known unofficial title markers and regional edition suffixes. Use legacy IGDB category, parent_game and version_parent when supplied by the existing Worker. Worker source is not changed; absent metadata limits classification. Existing review identities remain unchanged.

## Community feeds (V6.9.11)

`src/services/review-feeds.ts` owns cursor pagination. Global reads the activity
timeline in bounded pages. Friends needs one indexed head lookup per followed
account to order every friend's latest review, and loads older reviews only after
that group. `src/services/community-feed.ts` caches the loaded pages and checks
the rank index for new publications. `src/ui/feed-highlights.ts` tracks visibility
and persists viewed review IDs locally per account.

Popular uses server-maintained review ranks. Before enabling the full feed in
production, deploy Firestore rules and indexes and the two ranking functions.
Wait for indexes to finish building, then backfill ranks with an authorized
Application Default Credentials account from the repository root.

```sh
firebase deploy --project playprint-4fae8 --only firestore:rules,firestore:indexes,functions:syncNewReviewRank,functions:syncReviewReactionRank
npm install --prefix functions
node functions/backfill-review-ranks.js playprint-4fae8
```

The backfill is safe to restart. It recomputes each rank from existing posts and
reactions without changing those records.

## Community comments (V6.9.17)

Deploy the repository's Firestore rules and index to the PlayPrint Firebase
project from the repository root. The rules require a signed-in account for
comment reads and restrict changes to the author. The collection-scoped
`commentReplies` index orders replies by `parentId` (ascending) and
`createdAt` (ascending).

```sh
firebase deploy --project playprint-4fae8 --only firestore:indexes
firebase deploy --project playprint-4fae8 --only firestore:rules
```

Wait until the reply index is enabled in Firestore before testing replies.
Existing activity comments remain at their original paths and require no
backfill. New replies are stored in the activity post's `commentReplies`
collection. Deleting a parent clears its text while retaining the thread ID.
An empty deleted thread is hidden. Refresh older app tabs after the rules
deployment to use the updated delete action.

## Feedback (V6.9.19)

Create a Formspree form with email notifications sent to the intended recipient.
Verify the recipient in Formspree, then send a test from a local PlayPrint build
using its public `https://formspree.io/f/...` endpoint. Confirm the email reaches
the intended inbox. After verification, set `feedbackEndpoint` in
`src/ui/feedback.ts` to the public URL and run the normal release process.
The header omits Feedback when the URL is empty. Configure the email address
in Formspree.

## Database reliability (V6.9.25)

Activity receipts stay in the account's device storage. Publishing compares
changed posts against the matching private preference in a Firestore
transaction. Review deletion IDs are retained and merged across devices so a
stale review cannot restore a deleted public post. Older accounts establish
receipts on their first successful sync.

Reaction subscriptions follow the visible screen and pause when the document is
hidden. Follow graph and private catalog listeners remain active for the account
session. Comment totals and public profiles use short-lived caches. Shared
games load through bounded title queries, with a fallback for legacy title
records. New review checks read recent activity directly. If the ranking index
has no results or is unavailable, Popular shows a bounded recent review sample
and labels the fallback.

## Game search and community scores (V6.9.26)

Search ranks short queries with IGDB rating volume and gives exact queries title
priority. Meaningful editions remain distinct. Game pages resolve compatible
legacy IDs by title when an IGDB identity is unambiguous, and read existing
public review posts in pages. The same filtered posts supply the community
score, running average, and review count. Review cards render in batches.
The app caches game review queries briefly and refreshes after a local publish.
No additional Firestore documents or deployment are required.

## Profile visibility foundation

`profileSections/{uid}/sections/{section}` supports direct reads with owner,
mutual friends, or public access. The owner can write each section's audience
and shareable content together. Mutual access checks both current follow edges.
The app does not publish these section documents yet.

Before shipping visibility controls, route public profile reads and publishing
through audience-protected data. Migrate existing activity and review summaries,
and update feeds, game scores, rankings, comments, and reactions to respect
visibility. Existing public documents remain public until that migration. Do
not enable privacy controls until the query paths and rules pass emulator tests
and the rules are deployed.

## Backlog sharing (V6.10.2)

The private backlog preference remains the source of truth. The sharing
transaction reads that preference from Firestore and publishes only game IDs.
A missing section means Private. Switching to Private removes the shared
section while keeping the owner's backlog. Shared copies are refreshed after
account sync, and profile visitors fetch them from the server when opening
Backlog. The default project database needs the current `firestore.rules`
before the app can save sharing changes.

## Profile sharing (V6.10.3)

Backlog, saved Tier Lists, and Game Shelf publish explicit, audience-protected
copies of saved data. Tier drafts, unassigned games, and covers are excluded.
Reviews and Play Activity keep their legacy public default. Changing their
audience locks publishing for that section, moves its posts to or from the
protected collection, then commits the change and refreshes community caches.
If interrupted, reopen Privacy and tap the pending option to resume. Post IDs
and engagement records stay intact. Review visibility also gates the derived
profile summary and artwork.

Deploy the app and the rules from the same release. The app probes a new
rules-only document before enabling the activity controls. No Firestore
collections have to be created by hand. The migration runs per account only
when its owner changes an audience.

## Unified profiles and Personal Adjustment (V6.11)

`profile.ts` owns shared profile header/navigation rendering. Public profile reads
continue to use audience-protected sections and public/protected activity reads;
never load another account's private preference documents. Public rankings are
derived from reviews the current viewer is allowed to read. Saved colored tier
lists and backlog content come only from the corresponding shared section.

`src/domain/scoring.ts` keeps the existing weighted recommendation in
`calculatedScore()`. `personalAdjustment` is an integer point delta and `score()`
returns the official final score, clamped to 0–100 when adjustment data exists.
Legacy reviews without adjustment data keep their original score behavior.
Reviews persist `calculatedScore`, `personalAdjustment`, and `finalScore`; public
review posts carry the same values both at the post level and in the breakdown.
Category rankings continue to read individual category ratings.

Deploy the updated public-post validation rules before adjusted reviews can sync:

```sh
firebase deploy --project playprint-4fae8 --only firestore:rules
```

No new indexes, collections, functions, or paid Firebase services are required.

## Profile and sharing refinements (V6.11.1)

Profile navigation keeps Tier Lists inside Rankings. Visitor Rankings reuse the
colored tier section renderer and load the audience-protected tier list copy;
the automatic view and saved custom lists remain read-only for visitors. Public
review history uses compact rows that open the full social review detail view.
Expanded review and game information titles measure available width and shrink
only when needed to fit the longest whole word; compact titles keep ellipses.

Missing profile section audience settings default to Public. Explicit private or
friends-only values remain stored in their section document, including private
sections with an empty content map. The public profile document exposes only a
small audience map so visitors can receive accurate privacy messages. It does
not contain private section data. Existing section paths and preference keys
remain unchanged.

Deploy the updated rules before using the new section default and profile
visibility map:

```sh
firebase deploy --project playprint-4fae8 --only firestore:rules
```

No indexes, migrations, functions, or paid Firebase services are required.
