# PlayPrint Guide

Help & Tutorials lives in Profile → Settings, not in the main header. The directory opens visual lessons first and separates screenshots from app controls. Existing and new users can replay topics, resume an unfinished live walkthrough, restart the complete tour, replay the welcome and reset local progress. The sign-in screen also offers a read-only guide preview. Reset leaves account, scoring and release-notice preferences unchanged.

The separate Welcome opens for eligible new accounts. A release announcement does not preempt an active tutorial dialog or live walkthrough. Tutorials can navigate through the same shell routing as the tabs. They wait for a real target, scroll it into view, and leave it interactive. A compact card and SVG red marker adapt to the visible viewport, with an immediate alternative under reduced motion. When a target cannot be found, the person can reopen its visual topic or exit.

The review walkthrough follows game choice, category weights, scoring, writing, draft preview and PlayPrint. It uses existing draft state for the required steps; the ordinary editor still owns scoring, saves and publication. “Keep as is” and “Continue without text” provide explicit alternatives. The overview of the review uses the draft title and calculated score without submitting the review. The guide does not click any follow, publish or submit control.

Nine compact WebP previews in `assets/guide/` were captured at mobile width using the real interface with synthetic local Auth and Firestore fixtures. No production profile, review, activity or artwork fetch was created for these previews. Some topics use a closely related application screen; updating example assets for each newly redesigned feature is separate from this patch.

Tutorial progress is device/account scoped through the existing preference layer. It is not a replacement for account data or release-popup progress.

## Topic routes and contextual explanations

Each catalog topic defines the screen and the controls to highlight. Search lessons use the existing Games/Users search tabs and Journal opens its existing Profile → Play Activity tab. The manually opened “What is my PlayPrint?” explanation uses the Guide topic and records the same contextual completion as a matching guided step. Settings lists no permanent reminder badges. The old first-visit tier-list tip entry point is a no-op, and the old rail is not mounted; no automatic version announcement or operational confirmation dialog is treated as first-use tutorial content.

The visual library also includes four cropped, optimized WebP screenshots from the isolated mobile test (game edition search, Users search, Notifications, Statistics). The notification and discovery images use empty-state examples. No data was seeded into production. Other existing example screens are reused; a dedicated privacy screenshot and refreshed feature snapshots are still pending. The reduced-motion and keyboard-like viewport checks use emulated Chromium; they do not replace physical-device keyboard validation.

The live deck walkthrough uses a real Friends stack when present; otherwise it links back to the visual instructions. The status practice can be skipped explicitly, and an open practice editor must be dismissed before continuing.
