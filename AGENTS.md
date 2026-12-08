# PlayPrint development rules

Read PROJECT_INDEX.md and latest main commits before editing. Preserve approved behavior, game IDs, Firebase paths, authentication and storage keys. For every release, prepend a version and user-facing notes to src/ui/release-notes.ts, run npm run typecheck, npm run build and relevant tests, and commit generated app files and index.html together. Verify version badge, history, signed-in welcome popup and deployment. Never clear user storage to update. If tests cannot run, disclose that before release. Keep existing GitHub Pages hosting.

Every user-facing change, including small fixes and visual changes, must increment the release version before committing. Update source and generated release notes, stamp all asset URLs, and ensure the once-per-version welcome popup is eligible. Never ship an unnumbered user-facing change. Keep source and generated files synchronized.


## Mandatory release checklist
For every user-facing update, increment the version in index.html (title, stylesheet URLs, import map and main module URL), and prepend the matching version and accurate changes to pp635log in app/ui/release-notes.js. Verify both versions match on the committed branch. The badge and welcome popup depend on pp635log. Preserve once-per-release lastWelcome behavior. Do not report completion before these checks; disclose whether live testing was performed.

## Public release notes policy
All in-app release notes, version history entries and update/welcome popups are public-facing. Describe only user-visible features, fixes, visual improvements and experience changes in plain language. Never include Firebase, database or infrastructure details, technology stack or service names, deployment status or instructions, commands, internal implementation notes, testing notes, or reminders and instructions for the owner. Keep those details in developer documentation, commit messages or private handoff reports instead. Apply this policy to every release and keep source and generated notes synchronized. Documentation-only changes that do not affect the app do not require an app version increment.

## Permanent versioning
- Major (V8.0.0): substantial platform evolutions or major product milestones.
- Minor (V7.1.0, V7.2.0): significant features, substantial interface redesigns, or major functionality improvements.
- Patch (V7.1.1, V7.1.2): bug fixes, minor visual refinements, performance work, and adjustments to existing functionality.
- Every user-facing release increments its version, synchronizes source, generated assets and version references, supplies accurate public notes, and retains the existing once-per-version update popup.
