import { ico } from './icons.js';
import { session } from '../services/runtime.js';
import { exploreSearchResultKey, pp651SearchRun, profileConnection } from '../services/profiles.js';
import { setExploreReviewsVisible } from './explore-reviews.js';
import { navigateBrowserBack, pushNextBrowserRoute, syncExploreSearchBrowserRoute } from './shell.js';
const searchIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5" stroke-linecap="round"/></svg>';
let active = false;
let lastQuery = '';
let queryOwner = '';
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
    const remeasure = () => {
        const navHeight = nav?.getBoundingClientRect().height;
        if (navHeight)
            bar.style.setProperty('--pp-explore-search-dock', Math.ceil(navHeight) + 8 + 'px');
        const activeViewport = Math.abs((viewport?.scale ?? 1) - 1) < .02;
        const offsetTop = activeViewport ? viewport?.offsetTop ?? 0 : 0;
        const viewportBottom = viewport && activeViewport ? offsetTop + viewport.height : view.innerHeight;
        const topInset = Math.max(0, offsetTop) + 'px';
        bar.style.setProperty('--pp-explore-vv-top', topInset);
        hub.style.setProperty('--pp-explore-vv-top', topInset);
        hub.style.setProperty('--pp-explore-keyboard', Math.max(0, view.innerHeight - viewportBottom) + 'px');
    };
    viewport?.addEventListener('resize', remeasure);
    viewport?.addEventListener('scroll', remeasure);
    view.addEventListener('resize', remeasure);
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
        field.hidden = !open;
        openButton.hidden = open;
        discovery.hidden = open;
        results.hidden = !open;
        openButton.setAttribute('aria-expanded', String(open));
        if (changed)
            setExploreReviewsVisible(!open, hub);
        if (open) {
            updateTabPresentation();
            if (resultList.dataset.ppSearchRequest !== exploreSearchResultKey(profileConnection.activeTab, input.value))
                void pp651SearchRun();
        }
        if (options.scroll !== undefined)
            view.scrollTo({ top: options.scroll, behavior: 'instant' });
        remeasure();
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
    function onKey(event) {
        if (event.key === 'Escape' && active) {
            event.preventDefault();
            close();
        }
    }
    const account = JSON.stringify([session.uid, session.guest]);
    if (queryOwner !== account) {
        queryOwner = account;
        lastQuery = '';
    }
    const onInput = () => { if (queryOwner === account)
        lastQuery = input.value; };
    openButton.addEventListener('click', start);
    back.addEventListener('click', close);
    hub.addEventListener('keydown', onKey);
    bar.addEventListener('keydown', onKey);
    input.addEventListener('input', onInput);
    input.value = lastQuery;
    hubState = {
        hub, apply, close,
        dispose() {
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
            hubState = null;
        },
    };
    apply(active);
}
/** Release viewport listeners as soon as navigation leaves the Browse host. */
export function unmountExploreSearch() {
    hubState?.dispose();
}
