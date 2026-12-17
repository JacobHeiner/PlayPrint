# December 17 Home polish: retained behavior and validation
Baseline: V7.4.8, `53a1ab08934984a72c6602b89b57653a22ebcf51`. No Firebase deployment, rules or production data work.

## Confirmed causes
- Deck continuation could throw or reject outside gesture cleanup, leaving the shuffle lock engaged. Pointer cancellation, lost capture and detached card roots are now handled independently from vertical scroll.
- The initial startup deadline could show “couldn't connect” while the Home pager was still working. It no longer outranks a live request. Reads retain bounded retry/backoff and terminal errors permit manual recovery.
- The Friends pager discarded the first past-window review, then queried the same heads again to choose the historical fallback. It now retains only that head. Failed reads drain their in-flight cohort before retry, retaining successful independent review heads.
- Mutual-friend historical award comparisons could start full author activity requests as soon as the follow snapshots arrived. They wait until startup handoff, run one at a time, and the public query excludes status records. Eligibility and scoring rules are unchanged.
- Review membership is staged before publication, not progressively appended to an already active deck. The optional older review destination is opened only on intentional continuation.
- Bulk historical completion cannot be classified from upload time alone. No heuristic suppresses legitimate posts.

## Controlled query measurements
Counting requests and returned documents in the deterministic mixed pager fixture (not Firestore billing):
- Two old-review accounts, including one mutual archive: six to three query requests, four to two returned documents, same two displayed review IDs.
- Active fixture: nine to eleven queries, seven to nine documents. The new page delivers both complete eligible stacks instead of leaving two admitted reviews to appear on later pagination; the audience-read count stayed four. Additional deck cards are limited to the already-admitted authors. This is an explicit first-paint tradeoff, not a claim of uniformly lower initial reads.
- Home shelf uses up to three initial packets of four status pages. Ranking reflects the authorized games discovered in that bounded window, not an exhaustive population count. The full page loads further groups progressively.

## Validation scope
Signed-in mobile Chromium with isolated Auth and Firestore exercised Home and both red pull destinations, cancellation, first unseen review and retained prior rows, rail restoration, swipe and dot navigation. Different fixture captures covered light and dark Cover Flow, dark live Guide, and light mobile/desktop Welcome. The Welcome's Game Shelf and developed profile were recaptured from actual app views using isolated demonstration data. Saved production posts and accounts were not used for fixtures.

Do not infer production Firebase costs, physical-device frame rate, PWA vibration behavior, or full signed-in light-mode tutorial progression from this evidence. Retest on Galaxy and iPhone, including offline recovery and touch/keyboard coexistence, when devices are available.
