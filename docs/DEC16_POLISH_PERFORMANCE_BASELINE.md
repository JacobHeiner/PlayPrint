# Dec 16 interaction polish: controlled performance check

Compare the creator's last manually tested release, V7.4.2 (`a378bd6`), with V7.4.6 (`14235b3`). This is a loopback test, not telemetry or billing data. Mobile Chromium at 390 × 844 used 3× CPU throttling, isolated Auth and Firestore emulators, one followed author with seven reviews and ten statuses, twelve outsider reviews, no real profile or history, and external artwork calls blocked. Three trials per version, in release order. There is no simulated network slowdown in this run.

| Measure | V7.4.2 | V7.4.6 |
| --- | ---: | ---: |
| Median sign-in submit to startup-ready | 2.43 s | 1.84 s |
| Range of sign-in trials | 1.45–3.00 s | 1.57–1.88 s |
| Median returning reload to startup-ready | 2.32 s | 1.68 s |
| Range of returning trials | 1.36–2.58 s | 1.67–1.89 s |
| Median app-resource entries before startup-ready, returning | 192 | 189 |
| Static startup JavaScript (raw) | 1,567,543 B | 1,561,014 B |
| Estimated startup gzip | 430,027 B | 428,004 B |

The two timing ranges overlap. Browser and emulator scheduling, account initialization, and trial ordering can influence these small samples. They do not establish a user-visible speedup or identify a dominant bottleneck. The transport started 16 vs 20 median Firestore channel/resource entries during returning loads; these can contain several operations, so do not treat this as document reads or billing. Approximate startup heap varied by run and the experiment did not measure memory growth. Dec 16's seeded per-author retrieval test came from a separate fixture, not production billing. Cover Flow opens and scrubs already-loaded cards; it adds no feed query while interacting. The Home return check found no duplicate pages at the preserved scroll position.

Next measurement: use an authenticated larger fixture and instrument returned document counts plus separate listener/transaction activity; alternate run order; add throttled/losing connections and a real Galaxy or iPhone profile. Measure paint and frame intervals during a sustained swipe/scrub sequence and after several minutes of scrolling. Do not infer 60 FPS or physical-phone haptics from desktop simulation.
