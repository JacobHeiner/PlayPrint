# Public-launch validation checklist

This is a test and operations checklist, not a release or evidence of live compliance. Use separate, documented test accounts; do not seed or mutate production community data for a demo. Record test device, client, version, local/emulated vs production, and result.

## Real beta walkthrough

- On a physical Android phone and iPhone Safari, verify first-run sign-in, guest Guide, new-account welcome, independent exploration, returning-account recovery and the installed experience where applicable.
- Use two consenting test accounts to verify follow visibility, Friends/Global defaults, chronological paging five at a time, reconnect/automatic recovery, privacy and preserved Friends Are Playing.
- In an expendable written review draft on a Galaxy, open the native keyboard, scroll toward the end of a multi-paragraph note, and apply Bold to selected text. Verify the toolbar, caret, prior text, keyboard close, and rotation. Repeat in iPhone Safari. A reduced mobile Chromium viewport fixture is not a physical keyboard test.
- Verify exact game editions in search, game details, and review association. Ocarina N64, Nintendo 3DS, and Switch 2 have distinct catalog IDs; checking public metadata alone does not verify authenticated review associations.
- Verify review score weights, manual adjustment, Journal/status privacy, XP, profile photo/emblem, shelves and rankings, then open public share links while signed out and confirm private content stays inaccessible.

## Operations and policy sign-off

- Exercise report, block, moderation access and removal in isolated fixtures, including nested replies and privacy transitions. Confirm protections do not change aggregate scores. Do not enable an unapproved rules proposal.
- Verify actual recovery delivery for the configured providers and domains, account deletion initiation from both app and website, completion/status, stale-client protection, and any documented retention. UI wording alone is not proof of provider-level protection or delete processing.
- Review public policies and actual provider/data inventory before posting; verify the Play Console disclosures and account-specific testing requirements. Obtain creator approval for Google Play submission, public web launch, advertising activation and any protected backend work.
- Verify existing/founding entitlements on two devices and account switches once a trusted source exists. No real ads or new provider calls are part of fictional preview testing.

## Baselines and quota review

Record cold and returning session timing, typical Home/Explore reads (document plus rule-dependent reads where applicable), writes, index reads, transfer and storage against the current production configuration. The existing startup guard measures bytes, not load time. The V7.3 controlled 30-follow fixture measured an initial-page reduction from 54 to 42 estimated billed collection reads (before separately counted audience lookups); do not treat that as live usage or the cost of a full session.

For planning, use daily active users × measured sessions per person × measured operations per session, plus background and operator activity; graph busy-day peaks as well as averages. Compare actual quota and headroom with [Firestore billing guidance](https://firebase.google.com/docs/firestore/pricing). The published free quota is 50,000 document reads and 20,000 writes per day on one free database; backup/restore features have separate billing. Verify actual project plan, quota, alerts, responsible owner and a tested backup/recovery procedure before relying on any numbers or policy claims. No paid service or production export is authorized by this checklist.
