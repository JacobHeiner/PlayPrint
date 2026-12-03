# PlayPrint project index

## Current release: V6.11.28 Friend Game Activity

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

## Previous release: V6.11.4 Native Back Navigat…3948 tokens truncated…flowchart TD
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
