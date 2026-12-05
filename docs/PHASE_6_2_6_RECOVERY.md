# Phase 6.2.6 recovery and launch readiness audit

## Phase 6.2.6B final verification addendum

This addendum supersedes the Phase 6.2.6A publication status and emulator availability statements below. Phase 6.2.6B used `JacobHeiner/PlayPrint` on `main`, starting at V6.11.62 commit `1f1e8e2dcbcda7b64b6232fc3db91bdbccd3bbc7`. The latest `main` head was checked and matched this commit before changes. No Lab repository was accessed.

- The exact top-level inbox match from `docs/PHASE_6_2_6_FIRESTORE_RULES_PROPOSAL.md` was synchronized into `firestore.rules`; every pre-existing rule was preserved. The dedicated test harness now validates the synchronized full ruleset directly and guards against duplicate matches.
- The creator reports manually publishing the revised rules on 2026-12-05. This is not an independently verified production permission result. No authenticated production accounts or Firebase Console were accessed, and no Firebase rules were published by this phase.
- `npm run typecheck` and `npm run build` passed. The complete automated suite passed 152 tests with six emulator-only tests skipped in that run. `npm run test:firestore-rules` separately passed all six emulator groups against the repository rules. Expected negative-permission cases produce emulator permission-denied logs.
- The added recipient lifecycle regression verifies offline retention, interrupted transaction recovery, retry idempotency, and evidence cleanup. End-to-end inbox processing now exercises incoming comments and replies, reaction and comment lifetime progress, and automatic threshold unlocks for achievements 32, 34, 35, and 36 without opening the affected post. Unique commenter counting and separation between posts remain covered.
- The 61-family catalog, artwork map, achievement progression, metadata and retroactive paths, privacy projections, account-owned transaction and reward ledger, legacy exclusions, pending celebrations, release gates, reduced motion behavior, and haptic scheduling remain covered by the automated suite. No user-facing application source changed, so V6.11.62 remains unchanged.
- Official achievement release remains disabled, the local and query development preview remains available, and legacy availability switches 63 and 64 remain enabled. V7 was not activated and V7.0.0 remains reserved for Phase 6.3.

Authenticated two-account production permission and cross-device testing and physical visual/haptic checks remain open. The detailed test results and creator checklist are in `docs/PHASE_6_2_6B_FINAL_VERIFICATION.md`.

## Phase 6.2.6A continuation: V6.11.62

This section supersedes earlier V6.11.61 statements below where sender delivery, per-post evaluation, archived content, or emulator validation differ.

- Starting production commit was `1cddb8b2718032b7b2245669412c2a129f650819` on `JacobHeiner/PlayPrint`, `main`, V6.11.61. `git fetch origin main` confirmed there was no newer commit. Active Firebase rules and production player data were not modified. No Lab repository was accessed.
- Reaction and comment intent is now saved to a per-actor localStorage outbox before the original source interaction write. The interaction remains an independent write. A failed source write removes its intent; a successful write requests immediate sender-only delivery. Account initialization and reconnect/focus retry the bounded queue. Before delivery, the sender verifies that the actual source interaction still exists and matches; obsolete intents are discarded. Comment edits update an already pending stable intent rather than creating a new event. The queue is capped at 50 records per account. If localStorage is unavailable, full, cleared, or evicted by the user's browser, there is no client-only recovery guarantee. Network errors remain queued; permission denial is held until explicit account initialization to avoid repeated denied writes.
- Inbox path changed from a child of `/users/{uid}` to `/apps/playprint/socialAchievementInboxes/{uid}/events/{eventId}`. Inspection of the complete active rules found `/users/{uid}/{privateDocument=**}` grants its owner broad access to all descendant documents. The prior nested proposal therefore overlapped and would have granted broader recipient write access. The separate root path removes that overlap. Active `firestore.rules` remains unchanged.
- Recipient synchronization still reads at most 200 inbox records per initialization/reconnect/focus event and stops if the signed-in account changes. Events are grouped by post; at most five posts are processed per pass. Lifetime signals use stable recipient-side activity IDs and the existing private transaction/reward ledger. Event cleanup occurs only after all relevant processing succeeds. Reprocessing after a crash does not award duplicate XP.
- For threshold achievements, each affected post is checked against a current snapshot only. Reaction events trigger up to 100 current reactions. Comment events trigger up to 50 current comments and 50 current replies, with unique author counting. No inbox history from different posts is combined. Threshold IDs remain post-specific. A pass is capped at 1,000 interaction documents across five posts, plus up to 200 inbox documents and up to 50 sender-side source verification reads. Most passes use far fewer. Very old records outside the per-collection newest-row limits can be missed until a later event; a threshold reached and lost while the owner was offline is not reconstructed.
- Achievements 32 (Standing Ovation), 34 (Comedy Gold), 35 (Made Someone's Day), and 36 (Look Who's Talking) now evaluate automatically when inbox evidence for their post is synchronized, without requiring the owner to manually open that post. Evaluation uses actual current per-post rows. Permanent ownership survives later loss of a threshold. This application flow is prepared but not operational for incoming cross-account events until rules are published.
- Archived interaction evidence is supported by the proposal when the existing visibility marker and archived post agree on recipient, section, and type, and `canViewInteractions` permits the actor under current privacy settings. Emulator tests cover a mutually visible friends-only archived post and deny a private archived post. The source interaction itself remains under the existing activity interaction path. Missing/invalid archive markers remain unsupported and do not block the existing interaction.
- Revised rules proposal is in `docs/PHASE_6_2_6_FIRESTORE_RULES_PROPOSAL.md`. It fixes the earlier length prose mismatch: `postId` and `commentId` are each limited to 500 characters; comment text to 5,000. The proposal was dynamically inserted into the full current ruleset and tested in a local Firestore Emulator using demo project `demo-playprint-social-inbox`. Six emulator test groups passed: reaction/comment/reply creation, impersonation and bad source data, recipient/account access, immutable evidence and stable ID retry, archived visibility, and original social writes despite denied evidence. No emulator data was connected to production. Authenticated production permission tests have not been performed.
- Emulator test command: `npm run test:firestore-rules`. The suite dynamically loads the code block in the proposal into the complete active rule source, so changes to the proposal are what the emulator validates. `tests/firebase.social-inbox.json` is isolated from the production Firebase configuration. Firebase Console publication remains a creator-only action.
- Inbox data is client-generated evidence, not a trusted event. Rules bind it to a real actor-owned source interaction and visible recipient-owned post. An actor cannot read, update, or delete recipient evidence or access the recipient's private achievement ledger. Stable recipient activity/reward markers prevent duplicate rewards if a recipient deletes an already processed event and it is recreated. Firebase's Spark plan remains sufficient; no Cloud Functions or paid backend is added.
- Ordinary achievement interfaces, public achievement interfaces, and genuine celebrations remain behind the disabled V7 gate. Development preview remains isolated. No V7 activation, production data repair, or security rule publication occurred.

### Phase 6.2.6A remaining creator actions and limitations

1. Review the exact revised rules in `docs/PHASE_6_2_6_FIRESTORE_RULES_PROPOSAL.md`; if approved, manually publish only that top-level match and confirm the published rules are active.
2. Use two authorized test accounts to verify offline interaction receipt, cross-device inbox processing, single XP payment, recipient-only read/delete, and denied actor/other-account access against published rules.
3. Test the V7 development preview and celebration/haptic behavior on authenticated physical devices. This phase did not perform browser sign-in or physical device verification.
4. Phase 6.2.6A stops here. Broader Phase 6.2.6B verification and the separately approved V7.0.0 release remain untouched.

## Repository state and work completed

- Repository: `JacobHeiner/PlayPrint`, branch `main` at recovery start.
- Starting head was `920f2216919070e256b66ee2912e6dccb657041d`, matching the creator's last confirmed commit. No newer commit was present at recovery.
- The production source remains authoritative. No Lab repository, production player account, or Firebase ruleset was changed.
- Implemented V6.11.61 recipient inbox draining for reaction/comment evidence, actor-side best-effort evidence writes after existing social writes, an idempotent transaction path, focused tests, this audit record, and a separate proposed-rules document.
- Existing user-facing reaction/comment behavior remains independent of the new permission. The recipient inbox permission is unpublished and therefore incoming offline evidence is not yet live in production.

## Incoming social evidence status

The recipient's inbox reader uses the signed-in UID path only, reads at most 200 oldest events per attempt, runs each through the existing recipient achievement transaction, then deletes successfully processed or malformed documents. Event IDs remain stable by post plus actor for reactions and post plus comment ID for comments. The existing activity marker and reward ledger prevent duplicate ownership or XP if the app closes between evaluation and cleanup. Account changes stop the drain. Online and focus events retry without continuous polling.

The evidence write follows the existing reaction/comment write and ignores permission failures. This preserves existing interactions under the currently deployed rules, but a close or network loss between the interaction and evidence write can lose that event. Public post events only are supported by the proposed rules. No actor can read the recipient inbox or write the recipient's private achievement ledger. `docs/PHASE_6_2_6_FIRESTORE_RULES_PROPOSAL.md` contains the exact unactivated rules, scope, abuse/storage notes, and manual publication steps.

With rules still inactive, reliable new automatic offline evidence is not operational in production. Fan Favorite (4) and Worth Talking About (6) have the inbox signal path prepared. Achievements 32, 34, and 35 remain based on currently simultaneous reactions on one post; achievements 36 remains based on distinct commenters on one post. Lifetime inbox records are deliberately not aggregated to invent a simultaneous reaction threshold. Opening/loading a relevant post can still be necessary for those thresholds. Achievements 7 and 8 use current mutual-follow/follower edges. Achievements 30 and 31 re-evaluate on mutual friendship initialization and qualifying review activity; no dedicated retained friend-review event was added.

## Achievement inventory

`F` means migration metadata says full historical reconstruction from available records; `P` means partial; `U` means unsupported. These flags do not promise missing records or metadata. New signals are deduplicated by the account-owned immutable activity marker; progress and reward are applied in the same Firestore transaction. `catalog` coverage means the existing test maps each catalog entry to the approved artwork index and valid PNG. `social` coverage means `tests/achievement-social.test.mjs`; `personal` means `tests/achievement-personal-activity.test.mjs`; `core` means `tests/achievements.test.mjs`; `metadata` means `tests/game-metadata.test.mjs` plus the achievement evaluator tests. These are automated source/evaluator/transaction tests, not authenticated production tests.

| ID | Achievement | Functional status and trigger | Retro | Duplicate prevention and validation | Remaining limitation |
|---:|---|---|:---:|---|---|
| 1 | The Critic | Wired to first review per unique game | F | Stable review identity; catalog, core | Missing old reviews remain unrecoverable |
| 2 | Words of Wisdom | Wired to first nonempty written review per game | F | Stable review identity; catalog, core | Old review text absent from synced records cannot count |
| 3 | Spread the Love | Wired to reaction on another player's unique post | U | Stable post identity; social | No reliable historical outgoing reaction ledger |
| 4 | Fan Favorite | Live owned-post reaction snapshots; inbox path prepared for offline events | P | Actor/post identity and recipient transaction; social, inbox mock | Inbox requires creator-published rules; current production rules deny actor writes |
| 5 | Conversation Starter | Wired to each new nonempty comment/reply on another player's content | U | Comment collection plus ID; social | Old outgoing comment ledger is unavailable |
| 6 | Worth Talking About | Live owned-post comments; inbox path prepared for offline events | P | Post/comment identity and recipient transaction; social, inbox mock | Inbox requires published rules; evidence write is best-effort after comment save |
| 7 | Build a Party | Wired to current mutual friendship edges | P | Friend UID identity; social, account sync inspection | Removed historical friendships cannot be restored |
| 8 | Familiar Face | Wired to current follower edges | P | Follower UID identity; social, account sync inspection | Removed followers predating observation cannot be reconstructed |
| 9 | Genre Tourist | Wired to unique reviewed-game genres | P | Transactionally merged normalized genres; metadata, core | Missing historical metadata remains partial |
| 10 | Platform Hopper | Wired to unique supported platforms of reviewed games | P | Transactionally merged platform identities; metadata, core | Missing historical metadata remains partial |
| 11 | Time Traveler | Wired to unique reviewed-game release decades | P | Transactionally merged decades; metadata, core | Missing release years remain unknown |
| 12 | Indie Spirit | Wired only to explicit IGDB Indie classification | P | Stable game identity; metadata | Missing Indie classification is not inferred |
| 13 | Old School | Wired to reliable release dates and review timestamps | P | Stable game identity; metadata | Date-only release boundary is conservative; missing dates remain unknown |
| 14 | Backlog Slayer | Wired to completion while a retained backlog period is active | P | Unique game completion ID; personal, core | Legacy add/remove intervals may be overwritten |
| 15 | The Collector | Wired to unique games added to GameShelf | P | Stable game ID; personal | Earlier list records may be incomplete |
| 16 | Game Over | Wired to first completion of each unique game | P | Unique completion ID and 25 base XP; personal, core | Missing historical status events remain unsupported |
| 17 | Backlog Beast | Wired to unique backlog additions | P | Stable game ID; personal | Old backlog membership is not a full event history |
| 18 | Dear Diary | Wired to nonempty published journal entries associated with a game | P | Journal entry ID and 10 base XP; personal | Historical journal details may be incomplete |
| 19 | Matter of Taste | Wired to saved custom tier-list identities | P | Stable list ID; personal | Unsaved drafts do not qualify |
| 20 | Early Worm Gets the Bird | Wired to review publication date matching full release calendar date | P | Stable game review event; metadata | Requires a reliable full release date and original publication date |
| 21 | Flawless | Wired to score 100 | F | Review event; core | Only retained review scores can be evaluated |
| 22 | Not My Cup of Tea | Wired to existing D/F grade classification | F | Review event; core | Same retained-review limitation |
| 23 | Against the Grain | Wired when own published review compares to loaded PlayPrint average | P | Review identity; social, community feed source inspection | Community data must be available at evaluation time |
| 24 | Hidden Gem | Wired to score 90+ with fewer than 10 unique community authors | P | Review identity; social | Requires current PlayPrint review set |
| 25 | Change of Heart | Wired to an edit changing score by at least 20 | F | One-time stable score-change reward; core | Only retained before/after scores can prove old changes |
| 26 | The Middle Ground | Wired to exact score 50 | F | Review event; core | Retained review scores only |
| 27 | Tough but Fair | Wired to 10 unique reviews averaging below 60 | F | Stable eligibility event; core | Deleted/missing review history affects historical recovery |
| 28 | Lightning Fast | Wired to playing, completion, and review within 24 hours | P | Stable playing event identity; personal, core | Requires retained timestamps for all three events |
| 29 | Emotional Rollercoaster | Wired to one review containing category scores 1 and 5 | F | Review event; core | Retained category details only |
| 30 | Great Minds Think Alike | Wired after mutual friendship and qualifying matching friend review | P | Friend/game/achievement identity; social, community feed | Current review visibility and matching game identity required |
| 31 | A Friendly Debate | Wired after mutual friendship and 30+ point score difference | P | Friend/game/achievement identity; social, community feed | Same current visibility and identity limits as 30 |
| 32 | Standing Ovation | Wired from live snapshot of 25 reactions on one review | P | One post threshold ID; social | Must observe simultaneous reactions; inbox history cannot replace this |
| 33 | You're on Fire | Wired to five unique reviews on one stored local day | P | Stored local date and day ID; personal | Older records without a stored local day do not qualify retroactively |
| 34 | Comedy Gold | Wired from live snapshot of 10 funny reactions on one post | P | One post threshold ID; social | Must observe simultaneous reaction types |
| 35 | Made Someone's Day | Wired from live snapshot of 10 heart reactions on one post | P | One post threshold ID; social | Must observe simultaneous reaction types |
| 36 | Look Who's Talking | Wired from 10 unique commenters on one post | P | One post threshold ID; social | Owned-post comment evaluation may require loading that post |
| 37 | Before My Time | Wired to private optional birth year and reliable release year | P | Stable game ID; metadata, core | Missing birth year/release year is not inferred; birth year remains private |
| 38 | Fresh Out of the Oven | Wired to review date on release day through following six calendar days | P | Stable game review event; metadata | Requires reliable full release date and original publication date |
| 39 | A Long Way Around | Wired to five distinct release decades | P | Transactionally merged decade set; metadata | Missing release metadata remains partial |
| 40 | A Little Bit of Everything | Wired to ten distinct genres | P | Transactionally merged genre set; metadata | Missing genres remain partial |
| 41 | Generational Divide | Wired to games at least 30 years apart | P | Transactionally merged release range; metadata | Requires reliable release years |
| 42 | Family Reunion | Wired to five games with explicit shared franchise | P | Stable franchise/game IDs; metadata | Missing franchise relationships are not guessed |
| 43 | Familiar Territory | Wired to ten games from same developer | P | Stable developer/game IDs; metadata | Missing developer relationships are not guessed |
| 44 | The Underdog | Wired to score 80+ when PlayPrint average is below 60 | P | Review identity; social | Requires current community average |
| 45 | Deep Cut | Wired when fewer than five other authors reviewed the game | P | Review identity; social | Requires current published reviewer set |
| 46 | A Second Chance | Wired to completion after a stopped status and resumed play | P | Completion event ID; personal | Old status transitions may not have been recorded |
| 47 | Welcome Back | Wired to playing after 30 days paused | P | Resume event ID; personal | Requires retained status timestamps |
| 49 | Better Late Than Never | Wired to completion after one uninterrupted backlog year | P | Game completion ID; personal | Re-add may replace old interval evidence |
| 50 | One More Round | Wired to a later completion after prior completion; no repeat base XP | P | Completion event ID; personal, core | Requires retained multiple completions |
| 51 | My Faves | Wired when all eight favorites slots are filled | F | Stable all-slots event; core | Existing saved favorites only |
| 52 | The Novelist | Wired to published review with at least 1,000 words | F | Review identity; core | Historical formatted text must remain available |
| 53 | Short and Sweet | Wired to published review with 1 to 5 words | F | Review identity; core | Historical formatted text must remain available |
| 54 | The Curator | Wired to custom collection with 25 unique games | F | Collection ID; core | Deleted collections cannot prove past eligibility |
| 55 | Making It Mine | Wired to customized avatar and nonempty bio | F | Stable profile eligibility ID; core | Earlier profile settings may be incomplete |
| 56 | Indecisive | Wired to five actual game status transitions | P | Status event timeline; personal | Missing historical status records are accepted limitation |
| 57 | Nice Try | Wired to existing invalid-review validation attempt | U | Draft/game attempt identity; personal | Intentionally unsupported retroactively |
| 59 | Just One More | Wired to 10 unique backlog additions on stored local date | P | Stored local date and day ID; personal | Older additions without local dates are not inferred |
| 60 | I'll Get to It | Wired when an active backlog period reaches six months | P | Current game-period key; personal | Re-evaluated on account activity, not a background timer |
| 61 | The Backlog Strikes Back | Wired to 100 simultaneous backlog games | F | Stable threshold event; core | Historical current backlog only |
| 63 | Before It Was Cool | Wired to independent enabled legacy config and Firebase Auth creation timestamp; zero XP | P | Per-account registration event; core | Creator must disable separately; no strict cutoff/first-N allocator |
| 64 | The Founding Few | Wired to independent enabled config and Auth creation timestamp; zero XP | P | Per-account registration event; core | Approximate 50 is manual; no strict cutoff/first-N allocator |

## Data integrity, privacy, and release gates

- XP base awards in source are 50 for a unique first review, 25 for first unique completion, and 10 for a qualifying journal. Replays do not duplicate completion base XP. Activity marker, reward ledger, state, and celebrations are written in the recipient transaction.
- The progression formula is centralized and automated tests cover all published boundary values, carryover, and high levels. Collection rewards use the ordinary family count and exclude legacy awards.
- Account initialization resets in-memory cached state on UID changes. The inbox path is UID-scoped. Existing account restoration waits for remote preference restoration before running migration. Tests cover account-scoped transaction writes, duplicate activity delivery, interrupted migration, migration upgrade, and celebration acknowledgement/claim behavior.
- Public achievement projection omits progress and filters to earned entries. A completed account migration now checks and repairs a stale nonprivate snapshot on normal account sync without rescanning activity or rewriting the account summary. Privacy tests cover section visibility and earned-only public rendering; a focused test verifies stale progress removal. Existing real production snapshots were not inspected or edited.
- The official release switch is false and independent of patch version. Tests verify ordinary profile/collection/celebration concealment and the development preview path. No activation or V7.0.0 change was made.
- Catalog tests verify 61 entries, the 19 tiered / 40 standalone / two legacy distribution, PNG signature and number/name/path mapping to `assets/achievements/index.csv`, and intentional missing IDs 48, 58, 62.
- Celebration tests exercise data and animation logic including representative 1, 2, 3, 4, 5, 6, 10, 15, 20, 30 and over-30 sizing, reduced motion and haptic schedules. Automated tests do not substitute for physical device haptics or authenticated visual checks.
- Firebase Emulator is not configured in the repository environment. The proposed rules have not been emulator-compiled or authenticated against production. No browser sign-in, cross-device account restoration, real Firestore permission behavior, deployment, or physical device verification was performed.

## Remaining creator checklist

1. Review and manually publish the inbox-only rules from `PHASE_6_2_6_FIRESTORE_RULES_PROPOSAL.md` when ready. Do not replace the current rules wholesale.
2. With two authorized test accounts, verify one recipient-only reaction and comment inbox event; deny other-account reads, actor updates/deletes, and all direct achievement-summary writes. Verify permission denial does not block the original reaction/comment.
3. While recipient is offline, create reaction/comment events, reopen on a second device, and confirm progress, one XP payment, one pending celebration, and safe retry after closing before cleanup.
4. Test account switch, storage clear, intermittent network, duplicate sync, and acknowledged celebration persistence using isolated accounts.
5. Test active 25-reaction, 10-funny, 10-heart, and 10-commenter thresholds on one post; verify reactions from separate posts never combine.
6. Review the achievement preview on Android and desktop, including grouped sizes and medal inspection; verify physical haptics with reduced motion both on and off.
7. Keep V7 activation and V7.0.0 separate. Activate only after the launch report and creator testing are approved.

## Release readiness

Not ready for V7 release yet. The primary blocker is creator review/publication of the proposed inbox rules followed by authenticated permission and offline-recipient testing. Threshold achievements requiring simultaneous live interaction sets remain dependent on observing the relevant post. Automated functional coverage is broad, but Firebase Emulator, authenticated cross-device, browser visual, and physical haptic verification remain open. No claim of production inbox operation or V7 activation is made.
