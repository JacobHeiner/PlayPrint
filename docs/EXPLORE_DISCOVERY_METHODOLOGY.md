# Explore discovery shelves

These are sampled discovery features, not exhaustive rankings. All entries and interactions use their stored exact game IDs; matching titles, remakes, remasters, and independently catalogued releases are not collapsed into one game.

## Popular on PlayPrint

- Rolling 30 days at request time, inclusive of both endpoints. Read at most 72 newest mixed posts. Check fresh public audience settings for up to 24 distinct author/section pairs; omit missing/unreadable results or posts no longer public, including visibility moves. A missing settings document itself still means public according to the existing convention.
- Keep published reviews and deletion-aware Playing and Completed updates. Old or ambiguous status posts and ineligible status transitions add no signal. Share to Feed controls Home posts, not this aggregate of otherwise-authorized Play Activity.
- Per exact game and author, the latest review contributes 4 points and the strongest play evidence contributes 3 for completion or 2 for play. Repeated posts do not inflate the score. The nine newest qualifying distinct author/game reviews may get reaction credit: count up to six reactions on each existing review within the same 30-day window, 0.65 points each capped at ten total per game. Not all games are sampled for reactions; comments and raw community reach are not inputs.
- Eligibility requires at least two independent public contributors, or one review with at least two recent reactions, to avoid labeling solitary activity as a community trend. Small samples can yield no qualified entries; no data is invented.

## Popular with Friends

- Each visit samples up to six followed profiles, prioritizing people appearing in recent verified public activity. If there is no such public evidence, the existing follow-graph order supplies candidates. At most eight posts from each of the two relevant sections, in the same rolling window, with the existing author/type/time index or a narrow archive stream.
- One-way follows contribute only when currently public; mutual follows may contribute friends-only content from the authorized archive. Audience and friendship are checked before and after the query; denied or moving sources are omitted rather than replaced with public copies. The underlying audience, not the Home-specific Share to Feed toggle, controls inclusion in these aggregates.
- Same per-author/game review and play weights without individual reaction reads. One current sampled friend is enough to show a game. Results expose no author names, raw posts, private counts, or friend-derived signals to the community shelf or suggestions. Positive play events count as *past-30-day participation*, not a claim that the friend is still playing today.

## Games You Might Like

- The existing bundled recommendation seed catalog and in-memory exact-ID catalog supply candidates and release metadata. The viewer's local account favorites and scored reviews supply evidence (genres/themes emphasized, with smaller game-mode, perspective, and franchise inputs). Review sentiment balances absolute score and the viewer's usual scoring level. Poorly rated preferences reduce related matches. No friend archive data or additional catalog scans.
- Exclude exact IDs already reviewed, favorited, or completed (excluding deleted local status events). Other separately catalogued editions can still qualify. At least two candidates need positive genre/theme overlap to identify the shelf as personalized, and personalized results carry a plain-language reason rather than filling gaps with unlabeled generic items.
- Otherwise show **Games to Discover** and explicitly say picks are not personalized. Prioritize public trend rank and then available catalog interest; do not present external rating counts as PlayPrint activity.

Each shelf renders at most 12 covers and retains existing artwork and attribution. An exact cover already in the local catalog or bundled seed is used immediately. A cold card still renders the shared artwork target; when that card nears the viewport, the existing queued resolver can recover a cover without extra feed reads or duplicate concurrent game-ID lookups. Unavailable artwork leaves a titled, navigable game card. No title match substitutes the cover of a different known IGDB edition. No rules, index, authentication, schema, write, polling, or paid service changes. Each mounted route spends one bounded read budget; explicit invalidation on account/social/visibility changes replaces results. New visits do not inherit protected results from an earlier route/account. If connectivity is slow, the shelf settles to an honest unavailable state while existing Browse and search remain usable.
