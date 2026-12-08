# Creator refinements, stage 2: Friends Are Playing

Recovery checkpoint: V6.12.19 `dff2f97bb9342181727ef4f7877cb84eb9f841f2`. This is a frontend correction only.

## Findings
- Valid, current statuses can be spelled with different capitalization or spacing. Normalize known play verbs without letting a pause, completion, drop or same-time conflict expose a stale game.
- A slow profile or status read could prevent a mounted empty shelf from ever showing or settling. Retrieve each author's status with an eight-second deadline and give optional presentation details a shorter deadline. Read failures give an explicit retry of the failed authors with fresh cursors; permission denial remains an appropriate empty scope. Privacy refresh invalidates pending as well as complete results.
- The production composite query for public statuses exists (verified with a nonexistent author and an empty server response). In a read-only public sample, 31 of 48 recent activity records were statuses; 10 used playing actions, but none carried a deletion-aware ID. This does not identify what any specific account can see. Older status rows cannot reliably distinguish active history from previously deleted entries; no backfill, weaker reads, or recreated posts. When old authorized activity is all the shelf can find, show compact guidance rather than game records.
- Keep the separate compact rail, one tile per exact edition, avatar links, Primary Game ordering and swipe behavior. No large Friends or Show More controls.

Verification covers synthetic separate emulator accounts (public, mutual, one-way and private visibility), playing state changes and the production read-only query above. Real account eligibility depends on follow relationships, permission settings, and whether a friend has a current status saved under the deletion-aware flow. A legacy migration would be separate production data work, not part of this release.
