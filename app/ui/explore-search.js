import { paintedBottomDock } from '../domain/dock-geometry.js';
import { ico } from './icons.js';
import { esc } from './dom.js';
import { cancelGameSearch } from './game-search.js';
import { createSearchHistory } from '../state/search-history.js';
import { session } from '../services/runtime.js';
import { exploreSearchResultKey, pp651SearchRun, profileConnection } from '../services/profiles.js';
import { setExploreReviewsVisible } from './explore-reviews.js';
import { navigateBrowserBack, pushNextBrowserRoute, syncExploreSearchBrowserRoute } from './shell.js';
const searchIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5" stroke-linecap="round"/></svg>';
let active = false;
let lastQuery = '';
let queryOwner = '';
const currentOwner = () => JSON.stringify([session.uid, session.guest]);
const history = createSearchHistory(() => globalThis.localStorage);
const category = () => profileConnection.activeTab === 'Users' ? 'Users' : 'Games';
const historyOwner = () => session.guest ? null : session.uid;
export function searchEmptyTop(visibleHeight, searchHeight, bodyHeight, minimum = 12) {
    return Math.max(minimum, Math.floor((visibleHeight - searchHeight - bodyHeight) / 2));
}
let hubState = null;
export function exploreSearchBarMarkup() {
    return `<div class="ppExploreSearchBar" data-explore-search-bar>
    <button type="button" class="ppExploreSearchActivate" data-explore-search-open aria-controls="ppExploreSearchResults">${searchIcon}<span>Search games or players</span></button>
    <div class="ppExploreSearchField" data-explore-search-field hidden>
      <button type="button" class="ppExploreSearchBack" data-explore-search-back aria-label="Back to Explore">${ico('Back')}</button>
      <input id="pp651query" class="pp669search" type="search" placeholder="Search games" aria-label="Search games" autocomplete="off" enterkeyhint="search">
    </div>
  </div>`;
}
export function isExploreSearchActive() { return active; }
export function setExploreSearchRoute(activeRoute) {
    active = activeRoute;
}
/** History Back/Forward within the same Browse view must not remount any rails. */
export function restoreMountedExploreSearch(open, scroll) {
    if (!hubState?.hub.isConnected)
        return false;
    hubState.apply(open, { scroll, animate: true });
    return true;
}
export function mountExploreSearch(hub) {
    if (hubState?.hub === hub)
        return;
    hubState?.dispose();
    const doc = hub.ownerDocument, view = doc.defaultView;
    const bar = hub.querySelector('[data-explore-search-bar]');
    const input = hub.querySelector('#pp651query');
    const field = hub.querySelector('[data-explore-search-field]');
    const openButton = hub.querySelector('[data-explore-search-open]');
    const back = hub.querySelector('[data-explore-search-back]');
    const results = hub.querySelector('[data-explore-search-results]');
    const historyPanel = results.querySelector('[data-explore-search-history]');
    const body = results.querySelector('.ppExploreSearchBody');
    const resultList = results.querySelector('#pp651results');
    // The hub itself slides during shell navigation. A sibling keeps fixed
    // search geometry tied to the viewport, not that temporarily animated box.
    hub.after(bar);
    const discovery = hub.querySelector('[data-explore-discovery-content]');
    const viewport = view.visualViewport;
    const nav = hub.parentElement?.querySelector('.shellnav');
    results.id = 'ppExploreSearchResults';
    let motion = null;
    let opening = false;
    let closing = false;
    let returnScroll = 0;
    let applied = null;
    let restoreFocus = false;
    let discoveryRun = 0;
    const remeasure = () => {
        const navHeight = paintedBottomDock(nav?.getBoundingClientRect(), view.innerHeight)?.height;
        if (navHeight)
            bar.style.setProperty('--pp-explore-search-dock', Math.ceil(navHeight) + 8 + 'px');
        const activeViewport = Math.abs((viewport?.scale ?? 1) - 1) < .02;
        const offsetTop = activeViewport ? viewport?.offsetTop ?? 0 : 0;
        const visibleHeight = viewport && activeViewport ? viewport.height : view.innerHeight;
        const viewportBottom = offsetTop + visibleHeight;
        const topInset = Math.max(0, offsetTop) + 'px';
        bar.style.setProperty('--pp-explore-vv-top', topInset);
        hub.style.setProperty('--pp-explore-vv-top', topInset);
        hub.style.setProperty('--pp-explore-keyboard', Math.max(0, view.innerHeight - viewportBottom) + 'px');
        hub.style.setProperty('--pp-explore-history-cap', Math.max(52, Math.min(270, Math.floor(visibleHeight * .42))) + 'px');
        const screenTop = openSearchIsEmpty() ? searchEmptyTop(visibleHeight, field.offsetHeight || 48, body.offsetHeight, Math.max(12, navHeight && viewportBottom >= view.innerHeight - 10 ? Math.floor(navHeight / 4) : 12)) : null;
        for (const surface of [hub, bar]) {
            if (screenTop === null)
                surface.style.removeProperty('--pp-explore-empty-top');
            else
                surface.style.setProperty('--pp-explore-empty-top', screenTop + 'px');
        }
    };
    viewport?.addEventListener('resize', remeasure);
    viewport?.addEventListener('scroll', remeasure);
    view.addEventListener('resize', remeasure);
    function openSearchIsEmpty() { return active && !input.value.trim(); }
    async function renderPlayers() {
        if (!openSearchIsEmpty() || !hub.isConnected || category() !== 'Users' || queryOwner !== currentOwner())
            return;
        const run = ++discoveryRun;
        const heading = '<div class="ppExploreHistoryHeading"><h3 tabindex="-1">Discover Players</h3></div>';
        if (!historyPanel.hasAttribute('data-player-discovery')) {
            historyPanel.setAttribute('data-player-discovery', '');
            historyPanel.innerHTML = heading + '<p class="muted" role="status">Finding players…</p>';
        }
        const resultMarkup = await import('./player-discovery.js').then(module => module.playerDiscoveryMarkup()).catch(() => '<p class="muted" role="status">Couldn’t load player suggestions. You can still search by username.</p>');
        if (run !== discoveryRun || !hub.isConnected || !openSearchIsEmpty() || category() !== 'Users' || queryOwner !== currentOwner())
            return;
        const focused = historyPanel.contains(doc.activeElement);
        const focusId = focused ? doc.activeElement?.closest('[data-discover-player]')?.dataset.discoverPlayer : undefined;
        historyPanel.innerHTML = heading + resultMarkup;
        if (focused) {
            const refocus = Array.from(historyPanel.querySelectorAll('[data-651follow]'))
                .find(button => button.dataset['651follow'] === focusId);
            (refocus || historyPanel.querySelector('h3'))?.focus({ preventScroll: true });
        }
        remeasure();
    }
    const refreshPlayerDiscovery = () => { void renderPlayers(); };
    profileConnection.refreshDiscovery = refreshPlayerDiscovery;
    const refreshSearchPresentation = () => {
        if (active && hub.isConnected && queryOwner === currentOwner())
            syncQuery();
    };
    profileConnection.refreshSearchPresentation = refreshSearchPresentation;
    function renderHistory() {
        const tab = category();
        if (tab === 'Users') {
            refreshPlayerDiscovery();
            return;
        }
        discoveryRun++;
        historyPanel.removeAttribute('data-player-discovery');
        const terms = history.list(historyOwner(), tab);
        historyPanel.innerHTML = '<div class="ppExploreHistoryHeading"><h3 tabindex="-1">Recent searches</h3>' +
            (terms.length ? '<button type="button" class="tag" data-search-history-clear>Clear all</button>' : '') +
            '</div>' + (terms.length ? '<ul class="ppExploreHistoryList">' + terms.map(term => '<li><button type="button" class="tag ppExploreHistoryTerm" data-search-history-use="' + esc(term) + '">' +
            searchIcon + '<span>' + esc(term) + '</span></button><button type="button" class="tag ppExploreHistoryRemove" ' +
            'data-search-history-remove="' + esc(term) + '" aria-label="Remove ' + esc(term) + ' from recent searches">×</button></li>').join('') + '</ul>' : '<p class="muted">No recent ' + (tab === 'Games' ? 'game' : 'user') + ' searches.</p>');
    }
    function syncQuery(animate = false) {
        const empty = openSearchIsEmpty();
        for (const surface of [hub, bar]) {
            surface.classList.toggle('ppExploreSearchMove', animate);
        }
        historyPanel.hidden = !empty;
        resultList.hidden = empty;
        if (empty)
            renderHistory();
        else
            discoveryRun++;
        remeasure();
    }
    function updateTabPresentation() {
        const users = profileConnection.activeTab === 'Users';
        const placeholder = users ? 'Search usernames' : 'Search games';
        input.placeholder = placeholder;
        input.setAttribute('aria-label', placeholder);
        results.querySelectorAll('[data-651tab]').forEach(button => {
            const chosen = button.dataset['651tab'] === (users ? 'Users' : 'Games');
            button.classList.toggle('chosen', chosen);
            button.setAttribute('aria-pressed', String(chosen));
            button.parentElement.style.setProperty('--feed-index', users ? '1' : '0');
        });
    }
    function apply(open, options = {}) {
        const changed = applied !== open;
        const refocusOpener = !open && (restoreFocus || applied === true && doc.activeElement === input);
        const previous = changed && options.animate ? bar.getBoundingClientRect() : null;
        if (changed) {
            motion?.cancel();
            motion = null;
        }
        active = open;
        applied = open;
        hub.classList.toggle('ppExploreSearching', open);
        bar.classList.toggle('ppExploreSearchExpanded', open);
        if (!open) {
            input.blur();
            closing = false;
        }
        for (const surface of [hub, bar])
            surface.classList.remove('ppExploreSearchMove');
        field.hidden = !open;
        openButton.hidden = open;
        discovery.hidden = open;
        results.hidden = !open;
        openButton.setAttribute('aria-expanded', String(open));
        if (changed)
            setExploreReviewsVisible(!open, hub);
        if (open) {
            updateTabPresentation();
            syncQuery();
            if (input.value.trim() && resultList.dataset.ppSearchRequest !== exploreSearchResultKey(category(), input.value))
                void pp651SearchRun();
        }
        else {
            if (changed) {
                cancelGameSearch(resultList);
                delete resultList.dataset.ppSearchRequest;
            }
            discoveryRun++;
            historyPanel.removeAttribute('data-player-discovery');
            historyPanel.replaceChildren();
            remeasure();
        }
        if (options.scroll !== undefined)
            view.scrollTo({ top: options.scroll, behavior: 'instant' });
        if (open && options.focus)
            input.focus({ preventScroll: true });
        if (previous && typeof bar.animate === 'function' && !view.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const next = bar.getBoundingClientRect();
            if (previous.height && next.height) {
                motion = bar.animate([{ transform: `translateY(${previous.top - next.top}px)` }, { transform: 'translateY(0)' }], {
                    duration: 240, easing: 'cubic-bezier(.2,.85,.35,1)',
                });
            }
        }
        if (refocusOpener) {
            restoreFocus = false;
            openButton.focus({ preventScroll: true });
        }
    }
    const start = () => {
        if (active || opening)
            return;
        opening = true;
        returnScroll = view.scrollY;
        pushNextBrowserRoute();
        input.value = lastQuery = '';
        resultList.replaceChildren();
        delete resultList.dataset.ppSearchRequest;
        delete resultList.dataset.ppSearchRendered;
        // Explicit focus must stay in the trusted tap stack for the mobile keyboard.
        apply(true, { focus: true, scroll: 0, animate: true });
        syncExploreSearchBrowserRoute();
        opening = false;
    };
    const close = () => {
        if (!active || closing)
            return;
        restoreFocus = true;
        closing = true;
        input.blur();
        if (!navigateBrowserBack()) {
            apply(false, { scroll: returnScroll, animate: true });
            syncExploreSearchBrowserRoute(true);
        }
    };
    function remember() {
        if (active && queryOwner === currentOwner() && category() === 'Games')
            history.remember(historyOwner(), category(), input.value);
    }
    function onKey(event) {
        if (event.key === 'Escape' && active && !event.isComposing) {
            event.preventDefault();
            close();
        }
        else if (event.key === 'Enter' && event.target === input && !event.isComposing && event.keyCode !== 229) {
            event.preventDefault();
            remember();
            if (input.value.trim() && resultList.dataset.ppSearchRequest !== exploreSearchResultKey(category(), input.value))
                void pp651SearchRun();
        }
    }
    const account = currentOwner();
    if (queryOwner !== account) {
        queryOwner = account;
        lastQuery = '';
        history.resetGuest();
    }
    const onInput = () => {
        if (queryOwner !== currentOwner())
            return;
        const wasEmpty = !lastQuery.trim();
        lastQuery = input.value;
        const nowEmpty = !lastQuery.trim();
        if (resultList.dataset.ppSearchRendered !== exploreSearchResultKey(category(), input.value)) {
            cancelGameSearch(resultList);
            resultList.replaceChildren();
            delete resultList.dataset.ppSearchRendered;
            delete resultList.dataset.ppSearchRequest;
        }
        if (wasEmpty !== nowEmpty) {
            syncQuery(true);
            view.scrollTo({ top: 0, behavior: 'instant' });
        }
    };
    const onHistory = (event) => {
        const button = event.target.closest('button');
        if (!button || !openSearchIsEmpty() || queryOwner !== currentOwner())
            return;
        const use = button.dataset.searchHistoryUse;
        const remove = button.dataset.searchHistoryRemove;
        if (use) {
            input.value = use;
            onInput();
            remember();
            void pp651SearchRun();
            input.focus({ preventScroll: true });
        }
        else if (remove || button.hasAttribute('data-search-history-clear')) {
            if (remove)
                history.remove(historyOwner(), category(), remove);
            else
                history.clear(historyOwner(), category());
            syncQuery();
            const first = historyPanel.querySelector('[data-search-history-remove]');
            // Avoid summoning a keyboard after an explicit history-management action.
            if (first)
                first.focus({ preventScroll: true });
            else
                historyPanel.querySelector('h3')?.focus({ preventScroll: true });
        }
    };
    // Run before the existing document-level navigation handlers.
    const onSearchClick = (event) => {
        if (!active || queryOwner !== currentOwner() || !(event.target instanceof Element))
            return;
        const button = event.target.closest('button');
        if (!button)
            return;
        if (results.contains(button) && button.hasAttribute('data-651tab')) {
            if (button.dataset['651tab'] !== category()) {
                resultList.replaceChildren();
                delete resultList.dataset.ppSearchRendered;
                delete resultList.dataset.ppSearchRequest;
            }
        }
        else if (resultList.contains(button) && (button.hasAttribute('data-652gameview') || button.hasAttribute('data-651open')) &&
            resultList.dataset.ppSearchRendered === exploreSearchResultKey(category(), input.value)) {
            remember();
        }
    };
    openButton.addEventListener('click', start);
    back.addEventListener('click', close);
    hub.addEventListener('keydown', onKey);
    bar.addEventListener('keydown', onKey);
    view.addEventListener('click', onSearchClick, true);
    historyPanel.addEventListener('click', onHistory);
    input.addEventListener('input', onInput);
    input.value = lastQuery;
    hubState = {
        hub, apply, close,
        dispose() {
            discoveryRun++;
            if (profileConnection.refreshDiscovery === refreshPlayerDiscovery)
                delete profileConnection.refreshDiscovery;
            if (profileConnection.refreshSearchPresentation === refreshSearchPresentation)
                delete profileConnection.refreshSearchPresentation;
            motion?.cancel();
            viewport?.removeEventListener('resize', remeasure);
            viewport?.removeEventListener('scroll', remeasure);
            view.removeEventListener('resize', remeasure);
            hub.removeEventListener('keydown', onKey);
            bar.removeEventListener('keydown', onKey);
            bar.remove();
            openButton.removeEventListener('click', start);
            back.removeEventListener('click', close);
            input.removeEventListener('input', onInput);
            historyPanel.removeEventListener('click', onHistory);
            view.removeEventListener('click', onSearchClick, true);
            hubState = null;
        },
    };
    apply(active);
}
/** Release viewport listeners as soon as navigation leaves the Browse host. */
export function unmountExploreSearch() {
    hubState?.dispose();
}
