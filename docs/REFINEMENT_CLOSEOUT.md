# PlayPrint refinement closeout

Scope: JacobHeiner/PlayPrint main, V7.1.10–V7.1.24. This is the
independent work checkpoint, not a claim that the whole initiative is complete.
No production rules, indexes, account data, or paid services changed.

| Phase | Shipped | Still open or intentionally retained |
|---|---|---|
| Design system | Shared color picker, muted/bright palettes, custom wheel, four button roles, theme-aware hover and focus, common dialogs | Browser file/share and permission UI; native selects where replacing them would risk platform keyboard or accessibility behavior; external-link confirmation keeps user activation. Account recovery, storage and privacy transitions keep the existing safeguards. Specialized editor, gesture and achievement controls retain their designs. Broad visual restyling is not part of this checkpoint. |
| Journal | Unified chronological list, colors/title/date hierarchy, platform headings, pencil and private synced bookmarks | Individual public written entries are approval-gated. Existing shared status rules and interaction IDs stay unchanged. |
| Profile and emblems | Separate photo/emblem restore, 36 icon pairs, two layers and persistent preview, optional/editable ring, new-account ghost | Existing emblems are not overwritten; any one-time ring suggestion is applied only on explicit save. |
| Discovery | Bounded Discover Players, follow action, visible public review totals, Games history and Users search retained | Recently Joined and achievement totals below. No account-block feature exists; discovery must not claim to implement one. |
| Tutorials | Optional first-session tour, inline contextual help, Settings replay/reset/toggle, scoring explanations checked against code | Progress is local to the account on that device; no sync change. |
| Responsive | Wide sidebar and existing Search route, compact bottom navigation, adaptive reading widths, supported carousel controls and bounded game/Explore layouts | Chromium viewport testing is not physical foldable, installed PWA, mobile keyboard, Safari, or stylus certification. No claim of exhaustive device testing. |

## One Firebase approval package (proposal only)

**1. Public written Journal entries: explicit per-entry opt-in.**
Keep the owner’s existing Journal and bookmarks private. Use a separate, public
copy only after the author previews and explicitly publishes that entry.
Allowed public data: game identity, title if supplied, sanitized text, display
date, and any explicitly previewed color. Derive the author from the path.
Exclude drafts, bookmarks, private media payloads and unrelated metadata.
Server-enforced owner-only publishing and withdrawal; public reads apply only
to the published copies and the author’s applicable profile visibility.
Honor withdrawal and visibility changes across stale devices; never restore
a withdrawn copy from a stale local snapshot or generic preference merge.
Open a public Journal on demand with a page of at most 20 entries and stable
pagination; do not read it to populate profiles or Home by default. Publish,
edit and unpublish affect only that entry. No migration or backfill.

**2. Recently Joined: use a trustworthy public date or keep it off.**
The current public directory has no trustworthy signup date. Do not use a
client-editable timestamp, infer from activity, or export private Auth data.
First verify whether an existing trusted, no-extra-cost workflow can publish
an opt-in, coarse join date for newly eligible profiles. Keep existing users
out unless there is an authorized, verifiable source and consent. If that is
unavailable on Spark, keep the shelf off; “new public profiles” would be a
different label and needs a product decision. Keep one bounded, ordered
query on demand (e.g. 20 candidates, up to 10 shown) with short session
caching, current-account/follow exclusions, and withdrawal support. An index
is only proposed if the tested query needs one. No retroactive data changes.

**3. Discover Players achievement totals: public opt-in totals only.**
Reuse authorized, verified public achievement data where possible. Prefer a
single aggregate field in the existing discovery read; never query every
candidate’s achievement history or use a self-asserted count. Show only a
nonnegative aggregate consistent with public Achievements and Statistics
visibility. Remove the count on privacy change in the same synchronized
publication change; if authority or atomic revocation cannot be established
without additional infrastructure, keep counts off. No new per-person read,
history exposure, backfill, or XP/achievement changes.

**Release gates:** confirm all three data sources and permissions in the
emulator before requesting any production publication. Verify owner versus
visitor access, account switching, revocation in two sessions, stale-device
and offline behavior, list bounds, existing status/social interactions and
read/write counts. Keep controls disabled until rules and matching clients
are verified. Rollback must include disabling reads of any new public copies,
not just hiding their UI. Existing signed-out behavior stays unchanged until
approved. No production writes, rules, migrations, or costs are approved by
this proposal.
