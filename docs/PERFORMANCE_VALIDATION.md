# PlayPrint performance validation

Final maintenance pass for the December 11, 2026 initiative. The user-facing
release remains **V7.1.9**, from `a290dc1239ceb686965fef741c1ae8fdc9cd0066`.
This pass adds developer checks only; app source, generated assets, database
rules/indexes, release notes, and the update popup are unchanged.

## Run before shipping

From a clean checkout of `main` with the repo's Node version:

```sh
npm ci
npm run typecheck
npm run build
npm run check:startup
npm test
npm run test:firestore-rules
git status --short --untracked-files=all -- app index.html manifest.webmanifest
```

The last command should be empty after building an existing release. For a
pending app release, check that the generated changes are expected and staged
with their sources. Normal tests check both `*.test.mjs` and `*.test.js`,
including the QR scan fixtures. The rules cases skip without the emulator;
run the separate rules command for explicit coverage. Use the pinned local
emulator and a disposable `demo-` project; no production credentials, data,
or rules publication are required.

The startup command walks the built HTML's entry and stamped import map.
It checks local, statically imported JavaScript (including re-exports) against
**1,580,000 raw bytes**, and fails if the profile QR encoder becomes an early
dependency. V7.1.9 measures **137 modules, 1,529,116 raw bytes, 414,378 estimated
gzip bytes**, about 51 KB under the raw ceiling. It is not a network waterfall:
CSS, fonts, images, modules imported at runtime, SDK requests, caching, and
network overhead are outside that total. Gzip is reported for comparison but
is not a gate. Intentional budget increases should be reviewed alongside the
new bytes; do not raise it to clear an unexplained regression. No telemetry,
background service or timing-dependent assertions were added.

## Controlled comparisons

| Phase | Evidence |
| --- | --- |
| [1. Repeat background work](PERFORMANCE_PHASE_1.md) | 18 → 8 section-destination reads in a focus burst; 1 → 0 unchanged profile writes on reload. Home builds only the own review it shows. |
| [2. Home and caching](PERFORMANCE_PHASE_2.md) | 79 → 37 feed queries for the same first 20 reviews in a 30-follow fixture; 30 audience lookups unchanged. |
| [3. Startup and rendering](PERFORMANCE_PHASE_3.md) | 50,262 fewer raw startup JS bytes in this phase. Journal summary median 67.62 → 0.50 ms for 3,000 synthetic entries, with the same order and counts. |
| [4. Review loading architecture](PERFORMANCE_PHASE_4.md) | 4 → 2 overlapping game-review queries and 320 → 160 returned documents for two same-edition consumers. Each still sees the complete set. |
| 5. Regression and maintenance | Deterministic built-asset check, full test command in CI, complete local rules command, final deployment verification. |

Those are repeatable fixture/asset measurements, not live timings, production
billing counts or benchmarks on physical devices.

## Browser release smoke

Use separate local emulator accounts, with a mobile-sized and a desktop view.
Confirm cartridge/sign-in readiness, deep links, the once-per-version popup,
Home stacking/swipes, account visibility, Play Activity/Journal, profile QR
export, and a game fixture with more than 100 reviews. The game-page score and
achievement evidence must include every eligible page, without mixing
editions. Check unchanged production asset bytes after a developer-only
commit; after an application release compare the new stamped assets and keep
the preceding verified main commit as the revert point. Record separately
what was tested on a browser fixture, what was observed live in public, and
what was tested on actual signed-in production devices.

## Work not shipped

The larger game-page pagination and aggregate design remains a proposal.
The current complete reader still protects results that require full history.
Persistent private/offline caching, production migrations, rules/index
publication for new query shapes and new infrastructure are not part of this
release. Measure production billing or real-device timings separately if
needed; these checks do not collect either.
