# V6.12.1 Domain Migration and Game Reliability

## Summary

PlayPrint's public application address is `https://playprint.app/`. The repository keeps the GitHub Pages `CNAME` file, points profile QR links and public metadata at the new root URL, and uses a root-scoped manifest. App resources remain relative to the app root. The app does not register a service worker.

The previous GitHub Pages address was opened in a live browser and redirected to `https://playprint.app/`. The new address loaded over HTTPS. This confirms observed browser routing only; repository source, not external DNS or Firebase configuration, is changed in this release.

## Game information investigation

The live browser reproduced the missing information on Lethal Company. The search screen showed a local seeded result, but its detail view had unknown information. The implementation's recovery routine accepted only `igdb:<number>` IDs, while seeded entries use stable legacy IDs such as `game-15`. Opening a legacy result therefore could not invoke the detailed game lookup. Its artwork fallback was a separate cover-only search and did not enrich the detail view. This was an application recovery-path gap, not evidence of a domain or account-data failure.

Boomerang Fu's live result returned artwork and several details in the same session, although its developer was unavailable. The interface also reported that some live search results might be unavailable. This session did not establish why that individual metadata field or intermittent upstream results were missing.

## Corrections

- When a known legacy catalog entry needs details, use the existing game search service and accept a result only when one eligible result has an exact canonical title match.
- Merge recovered fields into the existing record while retaining its existing ID and displayed title. Legacy enrichment stays in memory and is not written to account preferences or Firebase.
- Expire successful search responses from memory after 15 minutes and empty responses after one minute. This avoids a stale empty result blocking later search while keeping repeat requests bounded.
- A failed cover can trigger one fresh bounded metadata lookup. Failed URLs are remembered in a capped set, concurrent recoveries are deduplicated, and the existing two-request recovery queue and timeouts remain in place. Existing valid details are retained if refresh fails.
- Profile QR links and public metadata now use the official domain. The update popup remains the existing once-per-version popup.

## Verification

- Live browser: HTTPS site load, old-address redirect, search and game details checked without signing into or modifying a production account.
- Live game sample: Lethal Company reproduced the legacy recovery gap. Boomerang Fu loaded its cover and some details. Upstream completeness and availability are not guaranteed by this observation.
- Automated tests: verify domain metadata, exact legacy record recovery, stable IDs, no account preference write for legacy enrichment, failed-cover refresh, existing metadata recovery and short-lived empty search cache.
- `npm run typecheck`: passed.
- `npm run build`: passed; generated app modules, HTML asset version references, social metadata, and manifest icon reference are synchronized to V6.12.1.
- `npm test`: 155 passed, 0 failed, 6 Firestore Emulator-only cases skipped in this non-emulator run.
- `npm run test:firestore-rules`: all six Firestore Emulator groups passed against repository rules. Permission-denied messages in the log are expected assertions for denied access.
- Authenticated account, real installation, mobile device, and physical visual testing were not performed. No Firebase rules, authentication settings, Cloudflare settings, account records, or production data were changed.

## Existing-user transition

Web storage, authentication persistence and installed PWA identity are scoped to the original website origin. They are not copied automatically to `playprint.app`. Existing users should:

1. Open `https://playprint.app/` and sign in to the same PlayPrint account to load cloud-synchronized account data.
2. Reinstall or add PlayPrint to the home screen from the new domain if they want an installed app using the new origin.
3. Keep the old installation until confirming that anything stored only on that device has been saved or synchronized. Do not clear its browser storage as a migration step.

The legacy GitHub Pages URL currently redirects to the custom domain, but an already installed shortcut may continue to be associated with the old origin. Unsynchronized local-only information cannot be guaranteed to transfer automatically.
