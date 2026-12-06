# Game Identity Audit: V6.12.4

## Verified findings

The review picker stores the selected catalog ID on the draft. Review submission then discarded that ID and resolved the game again from the visible title. `gameFor(title)` returned the first title match, so a later catalog entry with the same normalized title could submit under a different game's ID. This explains how a remake can have the correct artwork and play status while its review is stored under the original release.

Title keyed metadata had a related collision: catalog registration stored metadata under both the permanent ID and a normalized title. Two catalog records with the same normalized title could overwrite the title entry, and UI fallbacks could display the other edition's artwork or details.

Downstream records use the review's `gameId` as the key for review grouping and personal rankings. Published review/status activity, favorite slots, collections, tier lists, and achievement evidence also carry game IDs. Once the wrong ID is submitted, those ID keyed views can consistently show the review under the wrong game. The audit found no title based cross-edition merge in the achievement reward ledger itself.

`reviewGameIds` already limits exact-title matching when multiple IGDB IDs exist, which protects many community lookups. That protection did not help when submission had already replaced the selected ID.

## Corrections

- A review keeps its selected ID while the edited title still matches that game's normalized title.
- Title lookup now refuses to choose between multiple independently cataloged IGDB games with the same normalized title.
- Review submission only resolves a replacement identity when the title changes and the new title has an unambiguous catalog match.
- Metadata lookup prefers the permanent game ID. A title fallback is suppressed for ambiguous titles, and the normalized metadata cache is kept only for unique catalog titles.
- No game specific exception, Firestore rule change, or production record edit was made.

## Scope and regression examples

Regression coverage uses separate IDs for Ocarina of Time, Resident Evil 4, Dead Space, Silent Hill 2, and Demon's Souls edition pairs. It verifies a selected edition retains its ID, an ambiguous title cannot choose an edition by itself, and review ID lookup stays edition specific.

The code audit also traced game information pages, personal/community score queries, review feeds, play activity, favorites, collections, tier lists, and achievement signals. Those systems use exact IDs after selection. The material identity risks found were the review title re-resolution and the title-keyed metadata fallback described above.

## Existing data and recovery

No production user records were read or changed during this implementation. A review affected before V6.12.4 may have a valid review ID and text but the wrong `gameId`; the saved name may help, but it cannot reliably distinguish editions when both catalog records share the same name. A matching play-status record, review timestamp, artwork, or score is supporting evidence, not proof of the intended edition.

Recommended recovery is a read-only, per-account inventory of review records and related activity, retaining document IDs, stored game IDs, names, timestamps, and available edition metadata. Classify only records whose intended edition is supported by unambiguous evidence. Present ambiguous candidates for creator review, then prepare a separately approved, auditable migration that updates every corresponding private, public, and archived review/activity projection consistently. Leave uncertain records unchanged. Do not infer or bulk-reassign based only on title similarity.

## Validation limits

Automated repository tests and builds are recorded in the release commit. Firebase production records and live multi-account community views were not queried, so the number of affected users or records is unknown. Browser end-to-end testing was not performed.
