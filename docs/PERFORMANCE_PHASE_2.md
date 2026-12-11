# Performance initiative, Phase 2 · V7.1.7

Recovery baseline: V7.1.6 on main at
`44529e66b9c589ffebe9ecadf2dcf35c323e4330`. Roll back by reverting this
release; no data, rule or index migration is needed.

- Mixed Friends Home merges public review cursors in batches of up to 12
  followed authors, reading four documents at a time and preserving descending
  publication time and document ID. It still advances across every group and
  every page. Existing individual status and archive streams keep their
  original permission checks, and the review-only head-first mode is unchanged.
- If Firestore reports the grouped index is unavailable, the pager falls back
  to individual public-review cursors. It does not silently swallow network
  or permission failures. The existing production index accepted a read-only
  query of this shape with synthetic, nonexistent author IDs.
- Simultaneous checks for the same activity feature support share one read in
  the same Firestore instance. A denied check or transport failure is not
  stored; actual audience reads and subscription invalidation are unchanged.
- Artwork retry hints expire and are capped at 1,024 per existing cache.
  Only disposable retry markers can be pruned; library records, cover assets,
  exact edition associations and account storage stay intact.
- The game-page path is deliberately unchanged: its complete score history,
  posted playtime and achievement evidence currently share the exhaustive
  input. Change how it paints the first cards separately from changing what
  data those aggregates use; do not substitute a sampled score or evidence.

## Measurements

One-page mixed Home fixture: 30 one-way follows, one public review each,
empty status streams. Both versions delivered the identical 20 review IDs
in identical order. V7.1.6 needed 79 collection queries and 30 audience
lookups; V7.1.7 needed 37 queries and the same 30 lookups. The two versions
would have used a minimum of 109 and 86 document reads respectively given the
fixture's returned documents and empty queries, before separate rules/index
billing, retries and other app activity. Firestore bills documents, not
requests; this fixture does not predict production costs. Five overlapping
capability checks are covered by one request in a request-count test.
Reference: [Firestore index ordering](https://firebase.google.com/docs/firestore/query-data/index-overview)
and [Firestore pricing](https://firebase.google.com/docs/firestore/pricing).

Tests cover sparse and dense data, multiple pages, equal publication times,
fallback, transport and permission errors, edition-preserving retry cache,
and authenticated public/mutual/one-way feeds against the local emulator.
The mobile-sized signed-in browser smoke checks account restore, version
badge and one welcome per version. No physical-device or signed-in live
latency is claimed.
