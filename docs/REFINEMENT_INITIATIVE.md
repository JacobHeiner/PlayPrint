# Application refinement initiative

The December 11 creator brief authorizes six phases, independently verified
and released where practical. Existing performance safeguards and stored
data, calculations, animations, privacy, and synchronization are invariants.
No production rules, migrations, or paid infrastructure without separate
creator approval. Each user-facing release uses a new version and the existing
once-per-version update popup. Work stays on JacobHeiner/PlayPrint main.

| Phase | Status / outstanding |
|---|---|
| 1. Design system | V7.1.10 first slice: shared color picker in Appearance, Journal, and the existing Icon Editor; four opt-in button roles; themed profile image errors, Journal link entry, sign-out and feed-review confirmation. V7.1.12 makes swatches single-row with brighter expanded choices. V7.1.11 adds review link/discard, comment deletion and collection naming controls. Remaining: broader button/dialog/selection migration and hover/focus coverage. Keep auth collision/sync recovery dialogs and native OS file/permission interactions until safe substitutions are verified. Do not replace specialized components indiscriminately. |
| 2. Journal | V7.1.11: chronological list only, compact muted cards, status-heading/platform text. V7.1.12 clarifies title/date hierarchy and faithfully displays saved entry colors. V7.1.13: top-right pencil menus, private synchronized bookmarks and Bookmarked filter. Preserve status reaction/comment IDs. Entry-level publishing remains gated; do not expose historical journal content. |
| 3. Profile/Emblems | V7.1.14: separate photo/emblem controls, saved-photo restoration, visible configured borders, and birth-year control removed without erasing stored year. V7.1.15: 36 separately drawn outlined/filled pairs, persistent preview, and optional border. Legacy icons and saved photos remain unchanged until edited. V7.1.16: new-account-only ghost default and one-time suggested border for an unconfigured emblem, applied on explicit save. V7.1.17: optional two-layer editor with independent transforms/color/style, order, and preview drag. Public output uses a compatible PNG and stable fallback icon ID; the editable layers and saved photo are never published together. A device running an older editor should update before editing an emblem with layers. |
| 4. User discovery | V7.1.18: Discover Players on the Users empty state, manual Users search and Games history preserved. Up to two public directory queries (8 documents each) per 90-second interval on open, shared only within the same session/account. Followed accounts and the viewer are excluded with the existing graph. Review totals appear only when the public projection explicitly permits them. Recently Joined and achievement totals are approval-gated. No account-blocking model was found; this release does not add one. |
| 5. Onboarding and tutorials | V7.1.19: Settings library with skippable guide steps, replay/reset/disable, eleven topics and a scoring guide checked against the engine. V7.1.20: an optional first-account tour and inline, dismissible-by-use contextual shortcuts across Home, Explore, the review flow, and profile sections. Formulas, storage, and update announcements unchanged. |
| 6. Responsive | V7.1.21: wide left navigation, persistent top Search using the existing Browse view, retained compact navigation and in-place resizing. V7.1.22: shared controls for opted-in display carousels: desktop drag, wheel edge release, native trackpad/touch, keyboard, and desktop arrows. Favorites editor and review deck gestures stay separate. V7.1.23: bounded wide reading surfaces, more covers visible in Explore, and two-column player discovery. CSS only; existing carousel and deck gestures are not changed. Physical foldable and installed PWA verification remain outstanding. |

## Firebase review queue (investigation required before approval)

- Journal: existing private per-account preferences are appropriate for
  private synchronized bookmarks after confirming merge/ownership behavior.
  Public opt-in entries need a separately authorized publication model; do
  not repurpose private journal preferences as public or backfill them.
- Emblem: existing avatar image field renders flattened emblems for visitors
  without exposing private editable layer definitions or saved photos. This
  split does not require a schema or rules change.
- Discovery: verify lawful public join date and existing count projections,
  repeat-read cost and already-followed/blocked eligibility. Consolidate any
  new rules/index requests together. No background listener for discovery.

For each released slice document its limits and rollback checkpoint. A phase
is complete only after all requirements are validated or explicitly deferred.

Private Journal bookmarks reuse the account preference merge; unbookmark stamps are retained to prevent stale devices restoring removed selections. No new realtime listener, visibility projection, or public field.
