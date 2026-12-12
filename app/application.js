import { attachReviewExport } from './ui/review-export.js';
import { attachSearchPersistence } from './ui/game-search.js';
import { score } from './domain/scoring.js';
import { loadReviewDraft, loadReviewLibrary } from './state/review-library.js';
import { reviewSession } from './state/review-session.js';
import { reviewView } from './ui/reviews.js';
import { loadGameCatalog, pp660Restore, recoverSavedGameMetadata } from './services/catalog.js';
import { observeGameDetails } from './ui/discovery.js';
import { observeExpandedGameTitles, observeGameArtwork } from './ui/game-artwork.js';
import { resetActivityView, attachActivityNavigation, attachActivityActions } from './ui/activity.js';
import { observeArtworkScreen } from './ui/artwork.js';
import { attachBacklogHandlers } from './ui/backlog.js';
import { attachFeedNotifications, attachFeedActions } from './ui/feed.js';
import { attachHomePullRefresh } from './ui/home-pull-refresh.js';
import { refreshHomeFeed, refreshHomeFriendsCarousel } from './services/community-feed.js';
import { navigation } from './state/navigation.js';
import { registerSocialIcons } from './ui/icons.js';
import { loadJournal } from './ui/journal.js';
import { observeProfileStatus, attachProfileHandlers, warmProfileQr } from './ui/profile.js';
import { attachReleaseNotes } from './ui/release-notes.js';
import { attachReviewEventHandlers } from './ui/review-events.js';
import { attachReviewEditor, attachExpandedReview, attachReviewHistory, attachQuickReviewActions, } from './ui/reviews.js';
import { loadAppearanceAndPreferences } from './ui/settings.js';
import { attachAchievementCelebrations } from './ui/achievement-celebration.js';
import { attachFavoritesEditor } from './ui/favorites.js';
import { attachShellHandlers } from './ui/shell.js';
import { loadTierListsAndAttachHandlers, loadTierDraftsAndAttachHandlers, attachFloatingTierActions, } from './ui/tier-lists.js';
// These handlers share delegated DOM events. The order preserves capture-phase
// precedence and keeps preference reads after the account storage adapter is installed.
export function startApplication() {
    loadJournal();
    registerSocialIcons();
    loadAppearanceAndPreferences();
    attachAchievementCelebrations();
    loadGameCatalog();
    pp660Restore();
    attachSearchPersistence();
    loadReviewLibrary();
    observeGameArtwork();
    observeExpandedGameTitles();
    observeGameDetails();
    attachBacklogHandlers();
    observeProfileStatus();
    resetActivityView();
    attachFeedNotifications();
    attachFavoritesEditor();
    attachFeedActions();
    attachReviewEventHandlers();
    restoreDraft();
    attachReviewEditor();
    loadTierListsAndAttachHandlers();
    attachExpandedReview();
    loadTierDraftsAndAttachHandlers();
    attachShellHandlers(true);
    const root = document.getElementById('app');
    if (root) {
        const rails = new MutationObserver(() => {
            if (!root.querySelector('[data-carousel-rail]'))
                return;
            rails.disconnect();
            void import('./ui/carousel-controls.js').then(x => x.attachCarouselControls(root)).catch(() => { });
        });
        rails.observe(root, { childList: true, subtree: true });
    }
    if (root)
        attachHomePullRefresh({
            root,
            isHome: () => navigation.page === 'home' && !!root.querySelector('.pp642home'),
            refresh: refreshHomeFeed,
            onSettled: refreshHomeFriendsCarousel,
        });
    observeArtworkScreen();
    attachFloatingTierActions();
    attachReviewHistory();
    attachReviewExport();
    attachReleaseNotes();
    attachQuickReviewActions();
    attachProfileHandlers();
    attachActivityNavigation();
    attachActivityActions();
    // Existing historical metadata recovery is useful, but does not compete with
    // the first visible cards. A timer fallback keeps it working on mobile Safari.
    const recover = () => {
        recoverSavedGameMetadata();
        warmProfileQr();
    };
    window.addEventListener('playprint:startup-ready', () => {
        if (typeof requestIdleCallback === 'function')
            requestIdleCallback(recover, { timeout: 2_500 });
        else
            requestAnimationFrame(() => setTimeout(recover, 250));
    }, { once: true });
}
function restoreDraft() {
    const draft = loadReviewDraft();
    if (!draft)
        return;
    reviewSession.d = draft.d;
    reviewSession.stage = draft.stage;
    reviewSession.g = draft.g || 0;
    reviewView.displayed = score(draft.d);
}
