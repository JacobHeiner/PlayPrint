import { gameFor } from '../services/catalog.js';
import { ExploreCatalog, exploreResultsPerPage } from '../services/explore.js';
import { pp651SearchRun } from '../services/profiles.js';
import { navigation } from '../state/navigation.js';
import { pp643slide } from './activity.js';
import { pp654Open } from './discovery.js';
import { root } from './dom.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { ico } from './icons.js';
import { navigateBrowserBack, render } from './shell.js';
import { cartridgeLoading, replaceLoadingContent } from './cartridge-loading.js';
const categories = {
    awarded: {
        title: 'Most Awarded',
        description: 'Games that earned the most bonus points from PlayPrint reviewers.',
        icon: '<path d="M8 3h8v6a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4M12 13v5m-5 3h10m-8-3h6"/>',
    },
    trending: {
        title: 'Trending',
        description: 'Games receiving the most reviews in the past 30 days.',
        icon: '<path d="M12 2c2 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-6 4-8 0 4 2 4 2 4s3-4 1-9z"/>',
    },
    music: {
        title: 'Best Music',
        description: 'Games with the highest music ratings in detailed community reviews.',
        icon: '<path d="M9 18V5l11-2v13M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
    },
    story: {
        title: 'Best Story',
        description: 'Games with the highest story ratings in detailed community reviews.',
        icon: '<path d="M12 5v16"/><path class="explore-book-left" d="M12 5C9 3 7 3 3 3v16c4 0 6 0 9 2"/><path class="explore-book-right" d="M12 5c3-2 5-2 9-2v16c-4 0-6 0-9 2"/><path class="explore-book-text" d="m6 8 3 1m-3 3 3 1m6-4 3-1m-3 5 3-1"/>',
    },
    gems: {
        title: 'Hidden Gems',
        description: 'Games with a PlayPrint score of 80% or higher and relatively few ratings on IGDB.',
        icon: '<path d="M3 8l4-5h10l4 5-9 13zM3 8h18M7 3l5 18 5-18"/>',
    },
};
function svg(category) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        categories[category].icon + '</svg>';
}
export function exploreButtons() {
    return '<div id="find-explore" class="explore-buttons" role="group" aria-label="Discovery categories">' +
        Object.keys(categories).map(category => `<button type="button" data-explore="${category}">${svg(category)}<span>${categories[category].title}</span></button>`).join('') + '</div>';
}
let catalog = new ExploreCatalog();
let refreshed = 0;
let category = 'awarded';
let returnScroll = 0;
let entrance = false;
let entrancePendingLoad = false;
let shown = exploreResultsPerPage;
let failed = false;
let loading;
let observer;
let automaticScans = 0;
let lastScanScroll = 0;
let rowNames = new Map();
export function explorePage() {
    const { title, description } = categories[category];
    const animate = entrance;
    entrance = false;
    return `<section class="profileview explore-page${animate ? ' explore-enter' : ''}" data-category="${category}" aria-labelledby="explore-title">
    <button type="button" class="profileback" data-explore-back aria-label="Back to Explore">${ico('Back')}</button>
    <header class="explore-heading">
      <div class="explore-emblem" aria-hidden="true">${svg(category)}
        ${category === 'music' ? '<svg class="explore-wave" viewBox="0 0 80 48"><path d="M1 24h11l5-8 5 17 6-28 7 38 6-24 5 12 5-7h28" stroke="currentColor" stroke-width="2" fill="none"/></svg>' : ''}
        <i></i><i></i><i></i>
      </div>
      <h1 id="explore-title">${title}</h1><p class="muted">${description}</p>
    </header>
    <div class="explore-grid"></div>
    <div class="muted explore-status" role="status"></div>
    <button type="button" class="tag explore-more" data-explore-more hidden>Load more games</button>
  </section>`;
}
export function restoreExploreHistory(key) {
    const selected = key.startsWith('explore:') ? key.slice('explore:'.length) : '';
    if (Object.hasOwn(categories, selected))
        category = selected;
}
function stat({ value }) {
    if (category === 'awarded')
        return `${value} bonus ${value === 1 ? 'point' : 'points'}`;
    if (category === 'trending')
        return `${value} recent ${value === 1 ? 'review' : 'reviews'}`;
    if (category === 'gems')
        return `${Math.round(value)}%`;
    return `${Number((value * 2).toFixed(1))} / 10`;
}
function paint() {
    observer?.disconnect();
    const grid = root.querySelector('.explore-grid');
    if (!grid)
        return;
    const results = catalog.reviews.results(category, id => catalog.popularity(id));
    const visible = results.slice(0, shown);
    rowNames = new Map(visible.map(({ id, name }) => [id, name]));
    const existing = new Map([...grid.querySelectorAll('button')].map(button => [button.dataset.exploreGame, button]));
    visible.forEach((row, index) => {
        let button = existing.get(row.id);
        if (!button) {
            button = document.createElement('button');
            button.type = 'button';
            button.className = 'explore-game';
            button.dataset.exploreGame = row.id;
            button.innerHTML = pp654Cover(row.id, row.name, true) +
                `<strong>${gameTitle(row.id, row.name)}</strong><span class="explore-stat muted"></span>`;
        }
        existing.delete(row.id);
        button.querySelector('.explore-stat').textContent = stat(row);
        if (grid.children[index] !== button)
            grid.insertBefore(button, grid.children[index] ?? null);
    });
    for (const button of existing.values())
        button.remove();
    const status = root.querySelector('.explore-status');
    const more = root.querySelector('[data-explore-more]');
    const canScan = catalog.more || (category === 'gems' && catalog.moreGemMetadata);
    const canLoad = results.length > shown || canScan;
    const statusHtml = failed ? 'Unable to load more community reviews.' :
        loading && !visible.length ? cartridgeLoading('Loading community games') :
            !loading && !visible.length && !canLoad ? 'No games qualify yet.' : '';
    replaceLoadingContent(status, statusHtml);
    more.hidden = !canLoad && !failed;
    more.disabled = Boolean(loading);
    more.textContent = failed ? 'Try again' : 'Load more games';
    if (!loading && !failed && canLoad) {
        observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                if (results.length <= shown) {
                    if (automaticScans >= 2 && window.scrollY <= lastScanScroll + 1)
                        return;
                    lastScanScroll = window.scrollY;
                    automaticScans++;
                }
                observer?.disconnect();
                loadMore();
            }
        }, { rootMargin: '0px 0px 300px' });
        observer.observe(more);
    }
}
export function refreshPublicExplore() {
    catalog = new ExploreCatalog();
    refreshed = Date.now();
    loading = undefined;
    failed = false;
    shown = exploreResultsPerPage;
    automaticScans = 0;
    lastScanScroll = 0;
    if (navigation.page === 'explore')
        loadMore();
}
function loadMore() {
    if (loading || navigation.page !== 'explore')
        return;
    const results = catalog.reviews.results(category, id => catalog.popularity(id));
    if (results.length > shown && !failed) {
        shown += exploreResultsPerPage;
        paint();
        return;
    }
    failed = false;
    const requested = category;
    const activeCatalog = catalog;
    loading = (async () => {
        if (activeCatalog.more)
            await activeCatalog.scan();
        if (activeCatalog !== catalog)
            return;
        if (requested === 'gems' && navigation.page === 'explore' && category === requested) {
            await activeCatalog.loadGemMetadata();
            if (activeCatalog !== catalog)
                return;
        }
        if (navigation.page === 'explore' && category === requested && results.length >= shown) {
            shown += exploreResultsPerPage;
        }
    })().catch(error => {
        if (activeCatalog !== catalog)
            return;
        console.warn('Explore reviews unavailable', error);
        failed = true;
    }).finally(() => {
        if (activeCatalog !== catalog)
            return;
        loading = undefined;
        paint();
    });
    paint();
}
export function mountExplorePage() {
    paint();
    if (entrancePendingLoad) {
        entrancePendingLoad = false;
        if (!root.querySelector('.explore-grid')?.children.length)
            loadMore();
    }
}
export function returnToFind() {
    observer?.disconnect();
    navigation.page = 'browse';
    navigation.routeKey = '';
    render();
    const results = root.querySelector('#pp651results');
    if (results)
        results.dataset.loaded = '1';
    void pp651SearchRun();
    pp643slide(true);
    root.querySelector(`[data-explore="${category}"]`)?.focus({ preventScroll: true });
    window.scrollTo({ top: returnScroll, behavior: 'instant' });
}
export function attachExploreHandlers() {
    document.addEventListener('click', event => {
        const button = event.target.closest('[data-explore],[data-explore-back],[data-explore-more],[data-explore-game]');
        if (!button)
            return;
        const selected = button.dataset.explore;
        if (selected && Object.hasOwn(categories, selected) && navigation.page === 'browse') {
            if (!loading && Date.now() - refreshed > 15 * 60_000) {
                catalog = new ExploreCatalog();
                refreshed = Date.now();
            }
            category = selected;
            returnScroll = window.scrollY;
            shown = exploreResultsPerPage;
            automaticScans = 0;
            lastScanScroll = 0;
            failed = false;
            entrance = true;
            entrancePendingLoad = true;
            navigation.page = 'explore';
            navigation.routeKey = `explore:${category}`;
            render();
            window.scrollTo({ top: 0, behavior: 'instant' });
            pp643slide();
            root.querySelector('[data-explore-back]')?.focus({ preventScroll: true });
        }
        else if (button.hasAttribute('data-explore-back')) {
            if (navigateBrowserBack())
                return;
            returnToFind();
        }
        else if (button.hasAttribute('data-explore-more')) {
            automaticScans = 0;
            loadMore();
        }
        else if (button.dataset.exploreGame) {
            const id = button.dataset.exploreGame;
            observer?.disconnect();
            pp654Open(gameFor(id) || { id, name: rowNames.get(id) || id });
        }
    });
}
