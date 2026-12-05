Warning: truncated output (original token count: 14183)
Total output lines: 738

# PlayPrint project index

## Current release: V6.11.56 Personal Activity Achievements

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
- Friend profile metadata is loaded through the existing cached public-profile loo…4183 tokens truncated…── preferences.ts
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
