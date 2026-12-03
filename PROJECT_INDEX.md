Warning: truncated output (original token count: 8209)
Total output lines: 552

# PlayPrint project index

## Current release: V6.11.22 Tier List Drag & Drop Polish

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

## Previous release: …5209 tokens truncated…email address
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
