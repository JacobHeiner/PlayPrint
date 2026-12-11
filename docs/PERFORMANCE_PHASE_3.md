# Performance initiative, Phase 3 · V7.1.8

Recovery baseline: V7.1.7 on main at
`ac5c5602e582b4f2718140df5b4d00694200ee11`. Rollback is a regular revert;
no data, security rule, index, dependency or storage migration.

- Profile link parsing and creation use a small shared module at startup.
  Opening a profile link does not require the QR encoder. Its profile-card
  module loads only during signed-in idle warm-up after startup-ready or on
  first Share Profile use, whichever comes first. The card uses the same
  encoder and scan affordances. No delay is added to readiness or navigation.
- Journal list takes one snapshot of permitted account activity and computes
  per-game counts/newest timestamps in one pass. It uses existing status
  normalization, exact stored IDs for journal groups, and the same pin override
  rules. Equal times and anomalous older timestamps keep the previous stable
  ordering. Notes are not cached across renders or accounts. Journal detail
  uses one ordered snapshot for the header count and visible entries.
- Gameplay scoring, release history, profile visibility, card shuffle,
  Journal pagination, automatic pin status labels and public feed ordering
  are unchanged. The original cartridge and update-popup gate are unchanged.

## Measurements

Static module graph, including vendored JS and counting gzip per file:
V7.1.7 was 1,577,986 raw bytes / 424,539 estimated gzip; V7.1.8 is 1,527,724
raw bytes / 413,781 estimated gzip. That's 50,262 fewer raw bytes and
10,758 fewer estimated gzip bytes on the initial JS graph. The QR transfer
can still happen after signed-in readiness; this is not a claim about the
total download during a signed-in session or about time saved on real phones.

Using the prior filter-and-sort algorithm and current summary in Node on the
same fixture (3,000 mixed records, 300 games), median projection time across
nine warmed measurements was 67.62 ms versus 0.50 ms. All IDs, order and
counts matched. This measures just the list computation, not layout,
Firestore or network; it intentionally excludes the earlier repeated
parsing of stored activity, which is no longer needed for each sort compare.

Validation includes build/typecheck, app regressions, existing Firestore
emulator suite, structural startup module check, and a mobile-sized browser
fixture for profile sharing, Journal and release behavior. No authenticated
production or physical-device timing is claimed. The game-page score/history
and schema-level changes remain independent work.
