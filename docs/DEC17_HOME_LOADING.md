# Home loading and shuffle (V7.4.10)

Recovery checkpoint: V7.4.9 (`e1091d10858a70ff421ff7b4d4005c28db274c9a`). Guided Tour, Welcome, and Firebase rules/data are unchanged.

- The connection widget used a new outlet and paginated from inside the navigation dock. It now shares the original pull-to-refresh art fragments and confirms successful results in flow, with no sleep or animation wait in the network handoff. Reduced motion disables the decorative movement.
- Home Friends and Global replace the old Load more button with an invisible sentinel. The cached cursor retains its demand checkpoint; same-position observer churn can't trigger additional reads. Deliberate bottom-edge input can progress sparse filtered pages. Existing bounded retries and persistent-error Try again remain. New pages are staged and render around a visible card anchor without replacing an active gesture.
- The physical deck still owns the same card transforms and handoff. Slow gestures retain the nominal 520 ms; fast gestures can settle down to 225 ms. Subsequent same-deck gestures accelerate the active animation in place and are applied in order on real replacement stages, up to four pending swipes. A revealed continuation ribbon or obsolete deck drops queued input. Reduced motion has no shuffle animation.
- Reviewing an already-rendered stack still uses the same gestures, Cover Flow controls and ribbons; shuffle/cover code now loads only on applicable Home decks, not in the initial static startup graph.
- Native scrollbar chrome is hidden on the Friends Are Playing rail and comparable horizontal game shelves; this does not change overflow, partial cards, or keyboard behavior.

Validation uses isolated Firebase Auth and Firestore and controlled Chromium requests. Tests do not measure production Firebase billing or physical-device frame rate, touch feel, or haptics. V7.4.9's initial graph was 1,578,548 raw bytes; V7.4.10 is 1,566,475 raw bytes in the build footprint check.
