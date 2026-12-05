# Phase 6.2.6B final functional verification

## Scope and repository state

- Repository: `JacobHeiner/PlayPrint`, branch `main`.
- Starting production commit: `1f1e8e2dcbcda7b64b6232fc3db91bdbccd3bbc7`.
- Starting and final application version: V6.11.62. This phase changes rules, tests, and documentation only, so it does not increment the app version.
- The latest `main` head was checked before editing and matched the reported commit. No Lab repository was accessed.
- No production account data was read or changed, and no Firebase rules were published by this phase.

## Firestore rule synchronization and publication status

The exact `socialAchievementInboxes` match from `docs/PHASE_6_2_6_FIRESTORE_RULES_PROPOSAL.md` was inserted immediately before the existing games match in `firestore.rules`. The existing rules were preserved. A diff check confirmed the only rule-source change is the proposal block.

The creator reports manually publishing the revised rules on 2026-12-05. This is a creator-reported action. No authenticated production account or Firebase Console access was available to independently verify the live production rules or permissions.

The emulator test harness now uses the synchronized `firestore.rules` directly when it contains the exact proposal block. It injects the proposal only when testing an earlier baseline that lacks the inbox match. It also rejects duplicate inbox matches. This prevents the previous harness behavior from testing overlapping duplicate copies after repository synchronization.

## Verification results

`npm run typecheck`, `npm run build`, and `git diff --check` passed. `npm test` passed 152 tests, with six emulator-only cases skipped in the general run and no failures. `npm run test:firestore-rules` separately passed all six Firestore Emulator test groups against the synchronized full repository rules.

Emulator cases cover qualifying reaction, comment, and reply evidence; actor and recipient identity checks; source interaction verification; recipient-only reads and deletes; denied updates; account isolation; stable event IDs and retries; bounded fields; archived visibility; and ordinary social writes remaining available when evidence is denied. The expected denied requests emit Firestore permission-denied log lines during the negative tests.

The automated regression suite covers the 61-family catalog and artwork map, achievement paths, retroactive eligibility, metadata requirements, XP rewards, level progression, collection bonuses, legacy exclusions, permanent ownership, duplicate prevention, account restoration, privacy projections, celebration queuing and acknowledgment, reduced-motion logic, and release gating.

Incoming social verification covers achievements 4, 6, 32, 34, 35, and 36. Lifetime receipt is keyed by deterministic per-post interaction identity. Threshold evaluation uses a current snapshot from one post and does not combine separate posts or historical inbox rows. Tests verify that qualifying thresholds can be evaluated during inbox synchronization without manually opening the affected post, unique commenters remain distinct, and already committed rewards are not paid again after retries.

Sender retry intents persist in a per-actor localStorage queue capped at 50 records. Recipient processing is bounded to 200 inbox records and five affected posts per pass. Reaction snapshots are capped at 100 rows per post. Comment and reply snapshots are each capped at 50 rows per post. Retries run on account initialization, reconnect, and focus events; there is no polling loop. Firestore transaction markers and reward IDs provide idempotency across retries and devices.

## Release gates and environment limits

Source inspection and automated checks confirm the official achievement release switch remains disabled, the development celebration preview remains available, and the two legacy availability switches remain enabled. V7 was not activated, V7.0.0 was not assigned, and the development celebration tester remains present.

Authenticated production checks and physical visual or haptic checks were not performed. The emulator and test doubles do not prove live production permissions, account restoration across actual devices, or physical-device behavior. The creator should complete the checklist below using authorized test accounts before deciding on V7 readiness.

## Creator testing checklist

1. Sign in with two authorized nonanonymous test accounts. Use account A as the review owner and account B as the interacting user. Verify the recipient can read and delete its inbox event, while the actor and a third account cannot read, list, update, or delete it. Confirm direct client writes to A's achievement summary are denied.
2. With A offline, have B add a reaction, comment, and reply to A's visible post. Bring A online and restore the account. Expected: incoming achievements 4 and 6 progress without opening the post, qualifying event XP is applied once, and processed inbox evidence is removed.
3. On individual posts, verify the approved simultaneous thresholds: 25 reactions for achievement 32, 10 funny reactions for 34, 10 love reactions for 35, and 10 unique commenters across comments and replies for 36. Expected: each threshold is evaluated for its own post; activity on separate posts does not combine.
4. Repeat with an interrupted network, account switch, reload, and reconnect. Expected: queued sender intents retry when possible, evidence remains until recipient processing succeeds, duplicate delivery does not duplicate progress or XP, and account B cannot process A's inbox.
5. Test public, mutually visible friends-only, and private archived posts. Expected: evidence is accepted only when the existing visibility rules permit the actor to interact with the post.
6. Review unfinished progress and public profile output with the V7 gate disabled. Expected: ordinary users see no achievement interface, private unfinished progress stays private, and shared output contains only earned achievements under the existing visibility setting.
7. Open the development celebration preview on desktop and Android. Inspect individual and grouped medals, acknowledgment, decorative medal flight, reduced motion, and haptic behavior. Expected: preview actions do not change achievement ownership, XP, or persistent celebration records.

## Remaining launch blockers and recommendation

The repository synchronization, automated regression suite, and Firebase Emulator verification can establish code and rules behavior in the local test environment. They do not establish the creator-reported live rules publication or authenticated cross-device behavior. Two-account production permission checks and physical-device celebration checks remain before official release approval.

Recommendation: ready for final creator testing, not ready for V7 activation. Keep V7 disabled and reserve V7.0.0 for Phase 6.3 after creator review and testing are complete.
