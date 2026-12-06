# Intelligent Game Search and Edition Discovery: V6.12.5

## Implementation

- Search terms for `original`, `remake`, and `remaster` are treated as edition intent when used as edition descriptors. They are removed from the title sent to the existing search endpoint and used to rank supported release labels.
- A four digit release year is compared with the game's catalog release date. Recognized platform names and common abbreviations are compared with the catalog platforms.
- Matching edition, year, and platform details raise a result's rank. Conflicting known metadata lowers its rank, but does not remove an otherwise relevant game.
- Alternate names are used for matching when returned in catalog metadata. When that metadata is missing, an exact result from the primary catalog search query remains eligible. This supports catalog searches that recognize alternate names without returning the alternate name field.
- Search result buttons continue passing the result's exact game ID. No edition is merged by title, and the V6.12.4 review identity correction is unchanged.

## Metadata evidence and limits

The production search response supplies `releaseLabel`, release date, and platform names. The release label is the only source for displaying or ranking Original, Remake, and Remaster classifications; no classification is inferred from similar titles or summaries. Some responses omit alternate-name metadata. In a live read-only check, the endpoint returned Resident Evil 4 for the query `Biohazard 4` while its alternate-name field was empty, so primary-query results are retained as matches.

Ranking remains dependent on the catalog response. A missing or incorrect edition label, date, platform list, or alternate title can reduce relevance or leave editions indistinguishable. Unsupported platform names are treated as ordinary title words. Other matching editions remain available below stronger matches.

## Performance and identity

Search reuses the existing cache, request deduplication, timeout, and maximum of three title queries. Edition terms, years, and recognized platform names are stripped before those requests, so they do not cause additional requests. No new Firebase reads, persistent identifiers, account preference keys, production user data changes, or rule changes were introduced.

## Validation

Automated ranking coverage includes Ocarina of Time, Resident Evil 4, Dead Space, Silent Hill 2, and Demon's Souls, with original and remake pairs. It also covers years, platform matching, alternate names, regular title searches, and a title containing the word `Original`. Live read-only catalog checks confirmed the search endpoint returns edition labels and metadata for the Ocarina of Time and Resident Evil 4 examples. No production records were modified.
