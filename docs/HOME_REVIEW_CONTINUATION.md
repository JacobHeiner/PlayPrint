# Home review continuation

A committed forward swipe after the fifth review can reveal a red pull handle.
The displayed card and dot stay on review five. Pull left or activate the handle
as a button. The fifth dot also accepts Right Arrow to request continuation,
then focuses the resulting handle if available.

The first request happens only for that intentional gesture or key action, not
during normal deck browsing or Cover Flow. It reads up to six reviews from the
same author in the same order, using an existing query. The first five results
must match the deck IDs exactly; the sixth must exist. If the feed and library
are out of sync, the view is no longer permitted, the response times out, or
there are no more reviews, the deck safely wraps to review one. Do not infer
additional activity merely because a stack holds five cards.

Dragging the handle translates an inert preview of the destination, built
from the same review-row component. Cancellation resets without navigating or
requesting another page. Haptic feedback is optional: one short pulse upon
a successful reveal and one upon entering. Reduced-motion users can activate
without a screen transition.

On intentional entry the app checks up to twelve of the most recent reviews and the current
profile and requires the same next ID. Audience settings are checked on
the server before and after each query. No result is carried between accounts.
The existing Reviews screen enters its chronological bounded mode, shows the
five preceding reviews above the focused sixth row, and fetches older results
only on request (up to 20 at a time). Ordinary profile-library sorting remains
unchanged. Browser back restores Home. No data model, rules, indexes or
production fixtures change.

The feature currently applies to same-author Friends review decks. Global
continues to render its existing individual chronological cards. This path
does not paginate across a gap or search an entire library to resolve stale
deck IDs.
