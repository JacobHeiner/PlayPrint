# Phase 6.2.7 public prelaunch achievement testing

## Release scope

- Repository: `JacobHeiner/PlayPrint`, branch `main`.
- Release: V6.12.0, Achievement System Preview. V7.0.0 remains reserved for the separately approved official release.
- The existing production achievement gate is enabled. The existing catalog, account-owned progress and reward ledger, XP and level calculation, collection bonuses, medal gallery, privacy projection, celebrations, synchronization, and retroactive migration remain in place. No achievement definitions, thresholds, rewards, artwork, or account data were changed.
- Both legacy availability settings remain enabled with no cutoff. The development celebration tester remains available through `?devPreview=achievement-celebration`; simulated celebrations continue to bypass activity, XP, ownership, and acknowledgment writes.
- The tester query remains enabled alongside public access so the existing creator preview controls are still available during prelaunch testing. It does not grant preview actions access to real progression writes.
- The V6.12.0 welcome popup uses the requested title and three message paragraphs. Its existing `playprint.lastWelcome` preference still acknowledges the popup once per version.
- The repository's synchronized `firestore.rules` were not changed or published. Phase 6.2.6B records the creator-reported publication separately from independently verified production permissions.
- No production accounts, player data, Firebase settings, or PlayPrint-Lab files were accessed or changed.

## Validation

- `npm run typecheck`: passed.
- `npm run build`: passed; generated application modules, release URLs in `index.html`, and manifest version references are synchronized to V6.12.0.
- Focused achievement tests: 54 passed, 0 failed.
- Complete `npm test`: 152 passed, 0 failed, 6 Firestore Emulator-only cases skipped in the general run.
- `npm run test:firestore-rules`: all 6 Firestore Emulator groups passed against the synchronized repository rules. Expected permission-denied logs are produced by negative security cases.
- Activation regression checks cover public gate access, public profile/achievement section source gating, the two enabled legacy switches, tester query availability, isolated simulation actions, and the exact release popup copy and once-per-version key.
- Existing achievement tests cover the 61-family catalog and artwork mapping, personal and social activity, per-post incoming thresholds for achievements 4, 6, 32, 34, 35, and 36, unique commenters, retries, offline/interrupted evidence processing, deduplication, retroactive migration, XP and levels, collection bonuses, ownership, account restoration, privacy projections, pending celebrations, reduced motion, and haptics.

## Verification limits

- Authenticated production account tests were not performed. The test environment did not provide authorized accounts and authenticated browser capabilities. The creator should perform two-account verification with authorized test accounts.
- Physical device visuals and haptics were not verified here. Test on a device with and without reduced motion enabled.
- Emulator success establishes behavior for the repository rules, not the current live Firebase permissions. The creator's reported rules publication remains reported rather than independently verified.
- Historical eligibility remains limited to retained evidence and available game metadata. Unsupported or missing history is not invented. Phase 6.2.6B documents the bounded social retry and query limitations.

## Creator live test checklist

1. Open `https://jacobheiner.github.io/PlayPrint/` and confirm the app shows V6.12.0. Sign in using an authorized test account. Expected: the achievement welcome dialog says “Achievement System Preview” and appears only once for that account and version.
2. Open Profile → Achievements. Expected: the achievement catalog, levels, XP, collections, medals, and earned progress are available. Check a public profile with each existing visibility setting. Expected: only earned achievements appear, subject to the selected profile visibility.
3. Use a second authorized test account to create a reaction, comment, and reply on the first account's eligible post while the recipient is offline. Restore the recipient account without opening the post. Expected: achievements 4 and 6 can progress from incoming activity; pending evidence is processed and cleaned up after success.
4. On a single eligible post, test the approved thresholds independently: 25 reactions for 32, 10 funny reactions for 34, 10 love reactions for 35, and 10 unique commenters across comments and replies for 36. Expected: each threshold is scoped to that post; reactions or commenters across unrelated posts do not combine.
5. Repeat with reconnects, reloads, and account switching. Expected: sender retries resume, interrupted recipient processing recovers, duplicate delivery does not duplicate rewards, and one account cannot process another account's private inbox or progress.
6. Earn a low-risk achievement using a retained activity, then reload and sign in on a second device with the same test account. Expected: ownership and lifetime XP persist and remain consistent. Check that retries, edits, and synchronization do not pay the same reward again.
7. In account settings, open the app with `?devPreview=achievement-celebration`, go to Settings, and use Development Preview: Achievement Celebrations. Expected: individual and grouped medals can be inspected; preview actions do not change ownership, XP, progress, or stored celebration acknowledgments.
8. On a physical device, inspect celebration acknowledgment, medal viewing and decorative flight, then enable the operating system's reduced-motion preference and repeat. Expected: acknowledgment persists across devices and reduced motion suppresses motion effects while preserving usable controls.
9. Use the feedback feature to report any unexpected progression, privacy, sync, visual, or haptic behavior.

## Release boundary

V7.0.0 is not released or enabled by version number in this phase. Progress earned during the prelaunch period remains under the existing permanent account ledger for the later V7 release. Do not reset progression or close either legacy award during the official release. Remaining official-launch approval and creator production/device testing belong to the later release phase.
