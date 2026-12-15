# PlayPrint public-launch roadmap

V8.0.0 is reserved for the creator-approved public launch. Web and app-store launch may happen separately. The baseline for this roadmap is V7.2.0 (3e813350a051463bc1f2b8b4afcf24b6239c2dfb).

## Release sequence

| Version | Milestone | What must work before it is counted as complete |
| --- | --- | --- |
| V7.3 | Home and community discovery | Friends and Global, five-item pagination with bounded recovery, clear status cards, intact catch-up and playing carousel. |
| V7.4 | Onboarding and feature discovery | Isolated demo with real PlayPrint visuals, optional contextual walkthrough, replayable Guide and a recognizable weighting icon. Guidance must not publish content or contact people automatically. |
| V7.5 | Community safety | Contextual report and block actions with touch, mouse and keyboard equivalents; private, permission-checked moderation; report reasons, handling history and abuse controls. Blocking must not adjust aggregate scores. Evaluate rendered avatar screening, false positives, privacy and cost before selecting an external service. |
| V7.6 | Privacy and account management | Published policies and guidelines, accessible in-app and web deletion paths, verified account recovery, and documented data deletion/retention behavior and store disclosures. |
| V7.7 | Sustainable monetization foundation | Permanent, server-controlled exemption for existing/founding users; creator approves the enrollment cutoff. Default-off, optional fictional ads test reusable layouts without empty space or real ad networks. No pricing decision in this phase. |
| V7.8 | Reliability and infrastructure | Verify data access, backups/recovery, quota and cost, slow network behavior, mobile performance, logging, abuse prevention and update reliability. |
| V7.9 | Launch candidate | Combine invited beta results and regression checks; verify privacy, safety, accessibility, cross-device behavior, ranking and sharing. Verify old Galaxy keyboard and Ocarina remake reports before classifying either as current. |
| V8.0.0 | Public launch | Obtain explicit creator approval. Play Store submission and real ads are separate approvals. |

Invited beta testing can inform every milestone. Record actual findings, not just feature requests, and distinguish emulator/browser results from physical-device tests.

## Working rules

Work only in JacobHeiner/PlayPrint on main. Never use PlayPrint-Lab for this initiative. Follow AGENTS.md and PROJECT_INDEX.md, review current main before every release, preserve existing data and scoring, version every user-facing update, and synchronize generated output, release notes and the once-per-version popup. Validate and report individual releases. Continue independent work when a restricted operation or approval blocks one part.

Do not apply production rules, indexes, data changes, authentication changes, billing changes, migrations or paid dependencies without separate approval. An unfinished or approval-gated feature must not be shipped as if it were complete. Do not create demo accounts or content in production.

Reuse existing buttons, icons, navigation, dialogs, spacing and animations. New features should use the established PlayPrint typography, proportions, familiar keyboard and touch behavior, and light/dark theme variables. Only introduce a new pattern when the existing components cannot meet the requirement.

## Scope freeze

Do not expand scoring or review criteria, add major achievement features, introduce external library imports, restore advanced review sorting, or take up previously deferred Firebase refinements as launch requirements. Fix demonstrated usability, safety, and reliability issues before broadening the app.
