# PlayPrint development rules

Read PROJECT_INDEX.md and latest main commits before editing. Preserve approved behavior, game IDs, Firebase paths, authentication and storage keys. For every release, prepend a version and user-facing notes to src/ui/release-notes.ts, run npm run typecheck, npm run build and relevant tests, and commit generated app files and index.html together. Verify version badge, history, signed-in welcome popup and deployment. Never clear user storage to update. If tests cannot run, disclose that before release. Keep existing GitHub Pages hosting.

Every user-facing change, including small fixes and visual changes, must increment the release version before committing. Update source and generated release notes, stamp all asset URLs, and ensure the once-per-version welcome popup is eligible. Never ship an unnumbered user-facing change. Keep source and generated files synchronized.
