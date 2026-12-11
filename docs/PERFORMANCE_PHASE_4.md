# Performance initiative, Phase 4 · V7.1.9

Recovery baseline: V7.1.8 on main at
`9d8ca0024efbac0ee0ef126661d8bbb074cf48a9`. A normal revert returns
to independent reads. No data, rules, index, or deployment configuration
changes are needed.

## What shipped

The game page and review-achievement flow sometimes query the same exact
edition batch at the same time. They now share an overlapping public
activity page only when the collection, viewer, exact IDs and cursor
match. Status, scoring, corrected review display, and achievement evidence
are still calculated separately from the complete results. An alias or an
additional legacy edition ID cannot join a different read. Raw snapshots
are not kept after the request settles. The existing visibility and
publication invalidations start a new generation; no new authorization
cache, database query shape or browser storage is used.

A controlled comparison called the V7.1.8 and V7.1.9 display/evidence entry
points concurrently for one edition with 160 fixture reviews. Both
returned the identical 160 reviews to each projection. The number of
public query calls fell from four to two, and returned document snapshots
from 320 to 160. This does not halve reads on a single game view, when
edition batches differ, or on production traffic in general. Local
signed-in validation checks the rounded community score of 69 is based on
all 160 reviews (68.75), not the first 100 rows (50), and that a neighboring
edition is not included. Existing reaction ordering and product deferrals
are unchanged.

## Deeper first-paint / aggregate proposal (not implemented)

1. **Measure first.** Baseline per-edition review counts, repeat/overlapping
   loads, actual bills, and the share of openings where the user scrolls
   to the first card. Measure exact editions and aliases separately. Use a
   local emulator or explicit read-only production metrics; do not infer
   count or performance from UI pages alone.
2. **Decouple first cards from complete projections.** Prototype an exact
   edition review query ordered by publication time and document ID,
   limiting only the list that is painted. Preserve the current
   chronological product policy, current Friends eligibility, authorization
   checks on legacy display associations, and existing cursor rules. Keep
   two separate readers for the review list and current complete aggregate/
   evidence work; do not turn incomplete or denied data into a score, time
   statistic, count or new award. Keep existing behavior on missing indexes
   or query failure. Prove page gaps, duplicates, ties, visibility and
   refresh consistency against today's full-history reference before release.
   Index needs or production permissions are not assumed.
3. **Only if measurements justify a new summary.** Define a versioned read
   projection keyed by verified edition, with full eligible review sum/count
   and an independently versioned posted-playtime cohort based on the latest
   eligible public report per user and edition. Preserve the current
   eligibility/signals, rounding, raw score history for its view, and the
   full separate evidence used by achievements. Never publish private/friend
   raw hours, increase visibility, or derive awards from a list or aggregate.
   Establish how publication, deletion, visibility moves and repairs remove
   stale contributions. Defer the schema if there is no existing trusted
   writer that meets the budget and permissions.
4. **Roll out reversibly.** Request explicit approval for any production
   data backfill, rules, new infrastructure or cost. Prototype in a separate
   emulator. Show expected project load, read/write cap and rollback. If
   later authorized, use an idempotent small-batch backfill with shadow reads
   and equality checks; don't replace existing documents. Switch reads only
   after validating coverage, revocation and totals. Rollback points back to
   the unchanged complete reader; retain existing readers and documents
   throughout. No new schema, writer, index publication or migration shipped
   in this release.
