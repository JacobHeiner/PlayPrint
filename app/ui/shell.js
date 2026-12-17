import { pp652FeedRender } from '../services/community-feed.js';
import { notificationBellMarkup } from './feed.js';
import { activityView, pp656Posts } from './activity.js';
import { attachFeedbackHandler, feedbackButton } from './feedback.js';
import { brand } from './brand.js';
import { activeKeys, groups, name, normalize, num, val as reviewRating } from '../domain/scoring.js';
import { pp654Cover } from './game-artwork.js';
import { readPref, writePref } from '../services/preferences.js';
import { community, session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { reviewLibrary } from '../state/review-library.js';
import { detailView, groupReady, key, reviewSession, set } from '../state/review-session.js';
import { mountExploreHub, mountGameAbout, selectionPage } from './discovery.js';
import { esc, root, v61dialog } from './dom.js';
import { attachExploreHandlers, explorePage, mountExplorePage } from './explore.js';
import { ico, ppMissingKeys } from './icons.js';
import { profilePage } from './profile.js';
import { pp635log, pp635welcome } from './release-notes.js';
import { bars, bonusPage, btn, dashboardState, enterBonus, expActive, expDefault, expEnable, expJump, expToggle, expView, finalCount, fmt, lib, pointLabels, rating, renderScoring, reviewBack, reviewView, reviewWeightsButton, saveDraft, savedReviewPage, stickyQuestions, summary, scoreAdjustment, scoreCalculation, scoreConfirmation, sync, weights, writing, writtenPage, } from './reviews.js';
import { mountAppearanceColorPicker, applyAccent, preferencesPanel, settingsState, themeAccent } from './settings.js';
import { browserTierHistoryKey, restoreBrowserTierHistoryKey, v624tips } from './tier-lists.js';
import { restoreExploreHistory } from './explore.js';
import { isExploreSearchActive, restoreMountedExploreSearch, setExploreSearchRoute, unmountExploreSearch } from './explore-search.js';
import { restorePublicProfileHistory } from './public-profile.js';
import { createBrowserHistoryCoordinator } from '../state/browser-history.js';
import { prepareLoadingExit } from './cartridge-loading.js';
function val(key, review = reviewSession.d) {
    return reviewRating(key, review);
}
// Screen identity and entrance policy are shared by the renderer.
let lastRenderScreen = null;
function screenIdentity() {
    return settingsState.onboarding
        ? 'onboarding'
        : JSON.stringify([
            navigation.page,
            navigation.page === 'section' ? navigation.section : '',
            navigation.page === 'feedreview' ? feedReviewKey() :
                navigation.page === 'browse' && isExploreSearchActive() ? 'explore-search' :
                    ['explore', 'publicprofile', 'gameprofile'].includes(navigation.page) ? navigation.routeKey : '',
            ['reviewdetail', 'writtenlist', 'writtenfull'].includes(navigation.page) ? navigation.selectedReview : '',
            navigation.page === 'gameprofile' ? navigation.pp654Game?.id || '' : '',
            navigation.page === 'review' ? reviewSession.stage : '',
            navigation.page === 'review' && reviewSession.stage === 'group' ? reviewSession.g : null,
            navigation.page === 'review' ? reviewSession.settings : false,
            navigation.page === 'section' && ['Rankings', 'Game Shelf'].includes(navigation.section)
                ? browserTierHistoryKey()
                : '',
        ]);
}
const browserHistory = createBrowserHistoryCoordinator({
    history: window.history,
    storage: window.sessionStorage,
    getUrl: () => window.location.href,
    getScroll: () => window.scrollY,
    onPop: restoreBrowserRoute,
});
function feedReviewKey() {
    const post = activityView.pp656Selected;
    if (!post)
        return '';
    const key = post.local ? post.id : 'public:' + post.authorId + ':' +
        (post.postId || post.gameId + ':' + post.time + ':' + post.type);
    if (key)
        pp656Posts.set(key, post);
    return key || '';
}
let pushRoute = false;
let replaceOverlayId;
// Treat committing a dialog choice as the next screen, not a stop on Back.
export function replaceBrowserOverlayOnNextRoute(dialog) {
    replaceOverlayId = dialog.dataset.ppHistoryId;
}
export function pushNextBrowserRoute() {
    browserHistory.updateScroll();
    pushRoute = true;
}
function browserRouteData() {
    return {
        page: navigation.page,
        section: navigation.section,
        routeKey: navigation.routeKey,
        exploreSearchOpen: navigation.page === 'browse' && isExploreSearchActive(),
        selectedReview: navigation.selectedReview,
        feedReview: navigation.page === 'feedreview' ? feedReviewKey() : '',
        feedReviewScroll: navigation.page === 'feedreview' ? activityView.pp656Scroll : 0,
        game: navigation.pp654Game ? { id: navigation.pp654Game.id, name: navigation.pp654Game.name, meta: navigation.pp654Game.meta, cover: navigation.pp654Game.cover } : null,
        gameOrigin: navigation.pp654Origin,
        gameScroll: navigation.pp654Scroll,
        gameTab: navigation.pp654Tab,
        gameReviewReturn: navigation.pp654ReviewReturn,
        reviewStage: reviewSession.stage,
        reviewGroup: reviewSession.g,
        reviewSettings: reviewSession.settings,
        onboarding: settingsState.onboarding,
        tierKey: navigation.page === 'section' && ['Rankings', 'Game Shelf'].includes(navigation.section)
            ? browserTierHistoryKey()
            : '',
    };
}
function openDialogIds() {
    return [...document.querySelectorAll('dialog[open]')].map(dialog => {
        if (!dialog.dataset.ppHistoryId)
            dialog.dataset.ppHistoryId = `overlay-${Math.random().toString(36).slice(2)}`;
        return dialog.dataset.ppHistoryId;
    });
}
function syncBrowserRoute(replace = false) {
    const overlays = openDialogIds();
    const route = screenIdentity();
    const identity = overlays.length ? `${route}|overlay:${overlays.join('/')}` : route;
    const entry = { identity, data: browserRouteData(), overlays, scroll: window.scrollY };
    if (replace && browserHistory.started)
        browserHistory.replaceCurrent(entry);
    else if (replaceOverlayId && browserHistory.currentEntry?.overlays.at(-1) === replaceOverlayId &&
        !overlays.includes(replaceOverlayId))
        browserHistory.replaceCurrent(entry);
    else if (browserHistory.started)
        browserHistory.sync(entry, pushRoute);
    else
        browserHistory.start(entry);
    replaceOverlayId = undefined;
    pushRoute = false;
}
export function syncExploreSearchBrowserRoute(replace = false) {
    syncBrowserRoute(replace);
}
function restoreBrowserRoute(entry) {
    browserRouteRestored = true;
    const wanted = new Set(entry.overlays);
    document.querySelectorAll('dialog[open]').forEach(dialog => {
        if (!wanted.has(dialog.dataset.ppHistoryId || '')) {
            if (typeof dialog.requestClose === 'function')
                dialog.requestClose();
            else {
                const cancel = new Event('cancel', { cancelable: true });
                dialog.dispatchEvent(cancel);
                if (!cancel.defaultPrevented)
                    dialog.close();
            }
        }
    });
    const routeIdentity = entry.identity.replace(/\|overlay:.*$/, '');
    if (screenIdentity() === routeIdentity) {
        const open = new Set(openDialogIds());
        if ([...wanted].some(id => !open.has(id)))
            browserHistory.replaceCurrent({ identity: routeIdentity, data: entry.data, overlays: [], scroll: entry.scroll });
        return;
    }
    const data = entry.data;
    const searchOpen = data.page === 'browse' && data.exploreSearchOpen === true;
    if (data.page === 'browse' && navigation.page === 'browse' &&
        isExploreSearchActive() !== searchOpen && restoreMountedExploreSearch(searchOpen, entry.scroll))
        return;
    setExploreSearchRoute(searchOpen);
    navigation.page = data.page;
    navigation.section = String(data.section || '');
    navigation.routeKey = String(data.routeKey || '');
    navigation.selectedReview = typeof data.selectedReview === 'string' ? data.selectedReview : null;
    if (navigation.page === 'feedreview') {
        activityView.pp656Selected = pp656Posts.get(String(data.feedReview || '')) ?? null;
        activityView.pp656Scroll = Number(data.feedReviewScroll || 0);
    }
    navigation.pp654Game = data.game && typeof data.game === 'object' ? data.game : null;
    navigation.pp654Origin = data.gameOrigin || 'browse';
    navigation.pp654Scroll = Number(data.gameScroll || 0);
    navigation.pp654Tab = String(data.gameTab || 'Global');
    navigation.pp654ReviewReturn = !!data.gameReviewReturn;
    settingsState.onboarding = !!data.onboarding;
    if (navigation.page === 'review') {
        reviewSession.stage = data.reviewStage;
        reviewSession.g = Number(data.reviewGroup || 0);
        reviewSession.settings = !!data.reviewSettings;
    }
    if (navigation.page === 'explore')
        restoreExploreHistory(navigation.routeKey);
    if (navigation.page === 'publicprofile')
        restorePublicProfileHistory(navigation.routeKey);
    if (navigation.page === 'section' && ['Rankings', 'Game Shelf'].includes(navigation.section))
        restoreBrowserTierHistoryKey(String(data.tierKey || ''));
    render();
    requestAnimationFrame(() => window.scrollTo({ top: entry.scroll, behavior: 'instant' }));
}
let browserRouteRestored = false;
export function hasRestoredBrowserRoute() {
    return browserRouteRestored;
}
export function navigateBrowserBack() {
    return browserHistory.back();
}
let browserHistoryInstalled = false;
function installBrowserHistory() {
    if (browserHistoryInstalled)
        return;
    browserHistoryInstalled = true;
    if ('scrollRestoration' in window.history)
        window.history.scrollRestoration = 'manual';
    syncBrowserRoute();
    window.addEventListener('popstate', event => browserHistory.pop(event.state));
    let scrollFrame = 0;
    window.addEventListener('scroll', () => {
        if (scrollFrame)
            return;
        scrollFrame = requestAnimationFrame(() => {
            scrollFrame = 0;
            browserHistory.updateScroll();
        });
    }, { passive: true });
    new MutationObserver(() => syncBrowserRoute()).observe(document.documentElement, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['open'],
    });
}
function entrancePolicy(anim) {
    let screen = screenIdentity(), same = screen === lastRenderScreen;
    lastRenderScreen = screen;
    return same && !anim;
}
export function render(anim = '') {
    let suppressEntrance = entrancePolicy(anim);
    const loadingExits = [...root.querySelectorAll('.pp6112loader')].map(element => ({
        element,
        label: element.getAttribute('aria-label') || '',
        rect: element.getBoundingClientRect(),
    }));
    let existing = new Set(root.querySelectorAll('.enter,.reveal,.profileScreen'));
    const priorHeading = root.querySelector('.ratingHeading[data-category]');
    const priorTitle = priorHeading?.querySelector('.categoryHeading');
    const priorRect = priorTitle?.getBoundingClientRect();
    const previousTab = root.querySelector('.shellnav button.active');
    const previousTabName = previousTab?.dataset.shell;
    const previousTabRect = previousTab?.getBoundingClientRect();
    renderPage(anim);
    mountAppearanceColorPicker();
    mountGameAbout(root);
    // Paint a valid in-memory Home page before the browser can display a new loader.
    const homeFeed = navigation.page === 'home' && root.querySelector('#pp652feed');
    if (homeFeed) {
        homeFeed.dataset.loaded = '1';
        pp652FeedRender();
    }
    if (navigation.page === 'browse')
        mountExploreHub(root);
    else {
        unmountExploreSearch();
        setExploreSearchRoute(false);
    }
    const reusable = new Map();
    loadingExits.forEach(({ element, label }) => reusable.set(label, [...(reusable.get(label) || []), element]));
    root.querySelectorAll('.pp6112loader').forEach(next => {
        const prior = reusable.get(next.getAttribute('aria-label') || '')?.shift();
        if (prior)
            next.replaceWith(prior);
    });
    loadingExits.forEach(({ element, rect }) => {
        if (!element.isConnected)
            prepareLoadingExit(element, rect)();
    });
    syncBrowserRoute();
    const nextTab = root.querySelector('.shellnav button.active');
    if (previousTabRect && nextTab && previousTabName !== nextTab.dataset.shell &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const nav = nextTab.closest('.shellnav');
        const nextRect = nextTab.getBoundingClientRect();
        const navRect = nav.getBoundingClientRect();
        const style = getComputedStyle(nextTab);
        const highlight = document.createElement('span');
        highlight.setAttribute('aria-hidden', 'true');
        Object.assign(highlight.style, {
            position: 'absolute', pointerEvents: 'none',
            left: (nextRect.left - navRect.left - nav.clientLeft) + 'px',
            top: (nextRect.top - navRect.top - nav.clientTop) + 'px',
            width: nextRect.width + 'px', height: nextRect.height + 'px',
            background: style.backgroundColor, borderRadius: style.borderRadius,
            zIndex: '0'
        });
        nextTab.style.background = 'transparent';
        nav.prepend(highlight);
        for (const button of nav.querySelectorAll('button')) {
            button.style.position = 'relative';
            button.style.zIndex = '1';
        }
        const slide = highlight.animate([
            { transform: `translate(${previousTabRect.left - nextRect.left}px,${previousTabRect.top - nextRect.top}px)` },
            { transform: 'translate(0,0)' }
        ], { duration: 240, easing: 'cubic-bezier(.2,.75,.25,1)' });
        slide.onfinish = () => {
            nextTab.style.removeProperty('background');
            highlight.remove();
        };
        const direction = nextRect.left > previousTabRect.left ? 1 : -1;
        for (let el = nav.nextElementSibling; el; el = el.nextElementSibling) {
            if (['fixed', 'sticky'].includes(getComputedStyle(el).position))
                continue;
            el.animate([
                { opacity: .45, translate: `${direction * 12}px 0` },
                { opacity: 1, translate: '0 0' }
            ], { duration: 220, easing: 'ease-out' });
        }
    }
    // Keep the activity action outside animated page ancestors.
    const activityAction = root.querySelector('.pp644activity > .pp643float');
    if (activityAction) {
        activityAction.classList.add('pp648action');
        root.append(activityAction);
    }
    if (navigation.page === 'review' &&
        ['overall', 'group', 'bonus', 'writing'].includes(reviewSession.stage) &&
        !settingsState.onboarding) {
        let exit = document.createElement('button');
        exit.type = 'button';
        exit.className = 'pp6310exit';
        exit.dataset.pp6310exit = '';
        exit.textContent = 'Exit Review';
        root.append(exit);
    }
    const nextHeading = root.querySelector('.ratingHeading[data-category]');
    if (priorRect &&
        nextHeading &&
        priorHeading.dataset.category === nextHeading.dataset.category &&
        priorHeading.className !== nextHeading.className &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        let title = nextHeading.querySelector('.categoryHeading'), r = title.getBoundingClientRect();
        title.animate([
            { transform: `translate(${priorRect.left - r.left}px,${priorRect.top - r.top}px)` },
            { transform: 'translate(0,0)' },
        ], { duration: 300, easing: 'ease-out' });
    }
    if (suppressEntrance)
        root.querySelectorAll('.enter,.reveal,.profileScreen').forEach((el) => {
            if (!existing.has(el))
                el.classList.add('steadyEntrance');
        });
}
function renderPage(anim = '') {
    root.classList.toggle('pp652review', navigation.page === 'review');
    applyAccent();
    saveDraft();
    root.style.setProperty('--accent', navigation.page === 'review' && reviewSession.stage === 'group'
        ? groups[reviewSession.g].color
        : themeAccent());
    root.classList.toggle('pp663onboarding', settingsState.onboarding);
    if (settingsState.onboarding) {
        root.innerHTML = settingsState.pp663Intro
            ? `<section class="pp663welcome"><img src="./icon.svg" alt="PlayPrint" width="88" height="88"><h1>Welcome to the PlayPrint community.</h1><p>Everyone values different things in games. Before we get started, let’s find out what matters most to you.</p><button class="primary" data-663start>Let’s get started →</button></section>`
            : '<section class="pp663preferences">' + preferencesPanel(true) + '</section>';
        if (settingsState.pp663Intro && session.tourEligible && !readPref('playprint.welcomeTourSeen.v1', false)) {
            const opener = root.querySelector('[data-663start]');
            if (opener)
                void import('./tutorials.js').then(guide => guide.showWelcomeTour(opener)).catch(() => { });
        }
        if (settingsState.pp663Intro && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            let h = root.querySelector('.pp663welcome h1'), p = root.querySelector('.pp663welcome p');
            for (const [el, delay] of [
                [h, 0],
                [p, 900],
            ]) {
                let str = el.textContent;
                el.setAttribute('aria-label', str);
                el.textContent = '';
                let i = 0;
                setTimeout(function type() {
                    if (!el.isConnected)
                        return;
                    el.textContent = str.slice(0, ++i);
                    if (i < str.length)
                        setTimeout(type, 22);
                }, delay);
            }
        }
        return;
    }
    let nav = shell();
    if (navigation.page === 'friendsplaying') {
        root.innerHTML = nav;
        void import('./friends-playing-page.js').then(module => {
            if (navigation.page === 'friendsplaying' && !root.querySelector('.ppFriendsPlayingPage'))
                module.mountFriendsPlayingRoute(root);
        });
        return;
    }
    if (navigation.page !== 'review' || reviewSession.stage !== 'group')
        reviewView.previousPrimaryIndex = null;
    if (navigation.page === 'review' && reviewSession.stage === 'select') {
        root.innerHTML = nav + selectionPage();
        return;
    }
    if (navigation.page === 'explore') {
        root.innerHTML = nav + explorePage();
        mountExplorePage();
        return;
    }
    if (navigation.page !== 'review') {
        root.innerHTML =
            nav +
                (navigation.page === 'library'
                    ? sectionPage('Reviews', lib())
                    : navigation.page === 'reviewdetail'
                        ? savedReviewPage()
                        : navigation.page === 'writtenlist' || navigation.page === 'writtenfull'
                            ? writtenPage()
                            : profilePage());
        return;
    }
    if (reviewSession.stage === 'calculating') {
        root.innerHTML = nav + scoreCalculation();
        return;
    }
    if (reviewSession.stage === 'confirm') {
        root.innerHTML = nav + scoreConfirmation();
        return;
    }
    if (reviewSession.stage === 'adjust') {
        root.innerHTML = nav + scoreAdjustment();
        return;
    }
    if (reviewSession.stage === 'overall' &&
        !reviewSession.d.ppNewFlow &&
        reviewSession.d.reviewLayout === null &&
        expDefault()) {
        expEnable();
        saveDraft();
    }
    let body = '', v = val(key());
    if (reviewSession.stage === 'overall')
        body = `<div class="panel enter"><div class="eyebrow">QUICK REVIEW</div><div class="ratingHeading">${reviewBack()}<h2>Overall Experience</h2>${reviewSession.d.ppNewFlow ? '' : expToggle(false)}</div><p class="muted">${esc(reviewSession.d.name)}</p>${rating('o')}${btn('expandOverall', 'Dive deeper ▾', 'blue')}${btn('finish', 'Submit Score and Continue', 'primary', !num(reviewSession.d.overall))}</div>`;
    if (reviewSession.stage === 'group') {
        let q = groups[reviewSession.g], j = reviewSession.d.cursor[reviewSession.g];
        body = `<div class="panel ${anim === 'sub' ? 'reveal' : ''}"><div class="ratingHeading ${detailView() ? 'detailedHeading' : 'simpleHeading'}" data-category="${reviewSession.g}">${reviewBack()}<div class="categoryHeading" style="color:${q.color}">${q.name}</div></div><div class="questionBody ${anim === 'enter' ? 'enter' : ''}"><div class="expQuestionHeading">${detailView() ? `<h2>${q.items[j]}</h2>` : `<span></span>`}${expToggle(false)}</div>${rating(key())}${detailView() ? (j === 5 ? btn('nextdetail', reviewSession.g === 2 ? 'Continue to Bonus Points' : 'Continue to ' + groups[reviewSession.g + 1].name, 'primary', v === null) : v !== null ? btn('nextdetail', 'Continue ›', 'primary') : '') + (reviewSession.d.ppNewFlow ? '' : btn('collapse', 'Collapse ' + q.name + ' ▴', 'red')) : btn('expand', 'Dive deeper ▾', 'blue') + btn('nextgroup', reviewSession.g === 2 ? 'Finish review' : 'Continue to ' + groups[reviewSession.g + 1].name, 'primary', !groupReady(reviewSession.g))}</div></div>`;
    }
    if (reviewSession.stage === 'overall' || reviewSession.stage === 'group') {
        if (expActive())
            body = expView();
        else
            body = body.replace('</div><div class="questionBody', '</div><div class="questionBody');
    }
    if (reviewSession.stage === 'bonus') {
        root.innerHTML = nav + bonusPage();
        return;
    }
    if (reviewSession.stage === 'writing') {
        root.innerHTML = nav + writing();
        return;
    }
    if (reviewSession.stage === 'summary' && !reviewSession.settings) {
        root.innerHTML = nav + summary();
        finalCount();
        return;
    }
    if (reviewSession.stage === 'summary')
        body = summary();
    renderScoring(nav +
        `<div class="stickyScore"><div class="eyebrow">GAME SCORE</div><div class="score"><span id="score">${fmt(reviewView.displayed)}</span></div><div id="bars">${bars(anim)}</div>${stickyQuestions()}${!reviewSession.settings && expActive() ? `<div class="expToggleDock">${expToggle(true)}</div>` : ''}</div><div class="panel scoreMeta"><div class="row">${reviewSession.settings ? reviewBack() : ''}${reviewSession.d.name ? `<span class="pp662reviewcover">${pp654Cover(reviewSession.d.gameId || reviewSession.d.name)}</span>` : ''}<span class="muted" id="currentname">${esc(reviewSession.d.name || 'New game review')}</span>${reviewWeightsButton()}</div></div>` +
        (reviewSession.settings ? weights() : body) +
        (reviewSession.warning
            ? `<div class="panel"><strong>Both bonus points have been used.</strong>${activeKeys(reviewSession.d)
                .filter((k) => reviewSession.d.awards[k])
                .map((k) => `<div class="row">★ ${name(k)}<button class="tag" data-remove="${k}">Remove one</button></div>`)
                .join('')}${btn('dismiss', 'Cancel')}</div>`
            : '') +
        `<p class="muted">${esc(reviewSession.notice)}</p>`);
    pointLabels();
    let outline = root.querySelector('.activeCategoryOutline');
    if (outline) {
        let target = reviewSession.g;
        reviewView.previousPrimaryIndex = reviewSession.g;
        outline.getBoundingClientRect();
        outline.style.setProperty('--active-index', String(target));
    }
    else
        reviewView.previousPrimaryIndex = null;
    dashboardState();
}
function shell() {
    const find = navigation.page === 'browse' ? '' :
        '<button type="button" class="tag ppWideSearch" data-browse data-wide-search><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>Search games or players</button>';
    return `<div class="row ppAppHeader">${brand}${find}${feedbackButton}${notificationBellMarkup()}<button class="tag pp635version" type="button" aria-expanded="false">V${esc(pp635log[0][0])} ${pp635log[0][0].startsWith('7.') ? 'Beta' : 'Dev'}</button></div><div class="pp635notes" hidden></div><nav class="shellnav" aria-label="Main navigation">${['Home', 'Browse', 'Review', 'Profile'].map(n => {
        const active = navigation.page === n.toLowerCase() || (navigation.page === 'explore' && n === 'Browse') ||
            (['library', 'section', 'reviewdetail'].includes(navigation.page) && n === 'Profile');
        return `<button type="button" data-shell="${n.toLowerCase()}"${active ? ' class="active" aria-current="page"' : ''}>${ico(n)}${n === 'Browse' ? 'Explore' : n}</button>`;
    }).join('')}</nav>`;
}
export function profileCounters() {
    return `<div class="profileCounters" aria-label="Profile statistics">${[
        [reviewLibrary.library.length, 'Reviews'],
        [community.followGraph?.following.size || 0, 'Following'],
        [community.followGraph?.followers.size || 0, 'Followers'],
    ]
        .map(([count, label]) => `<div class="profileCounter" ${label === 'Reviews' ? '' : `role="button" tabindex="0" data-651list="${label}"`}><strong>${count}</strong><span>${label}</span></div>`)
        .join('')}</div>`;
}
export function sectionPage(n, content) {
    return `<div class="profileview profileScreen"><div class="sectionhead"><button class="profileback" data-profileback aria-label="Back to profile">${ico('Back')}</button><h2>${esc(n === 'Playprint' ? 'My PlayPrint' : n)}</h2>${n === 'Playprint' ? '<button type="button" class="pp63infoButton" data-pp63info aria-label="What is my PlayPrint?">i</button>' : ''}</div>${content}</div>`;
}
export function ppMissing(save) {
    let keys = ppMissingKeys();
    let dlg = v61dialog(`<h3>Missing scores</h3><p>It looks like you have <strong>${keys.length} unanswered ${keys.length === 1 ? 'category' : 'categories'}.</strong> Would you like to finish rating them or mark the remaining scores as zero?</p><button data-fill="go">Take me to missing scores</button><button data-fill="zero">Mark remaining as zero</button>`);
    dlg.classList.add('ppPopup');
    dlg.onclick = (e) => {
        let a = e.target.closest('[data-fill]')?.dataset.fill;
        if (!a)
            return;
        dlg.close();
        if (a === 'zero') {
            ppMissingKeys().forEach((k) => set(k, 0));
            normalize(reviewSession.d);
            if (save) {
                root.querySelector('[data-a="submitreview"]')?.click();
            }
            else {
                enterBonus();
                sync('enter');
            }
            return;
        }
        let k = ppMissingKeys()[0];
        if (!k) {
            enterBonus();
            sync('enter');
            return;
        }
        if (k === 'o')
            reviewSession.stage = 'overall';
        else {
            reviewSession.stage = 'group';
            reviewSession.g = +k[1];
            if (k[0] === 'd')
                reviewSession.d.cursor[reviewSession.g] = +k.split(':')[1];
        }
        let targetG = reviewSession.g, targetJ = reviewSession.d.cursor[reviewSession.g];
        sync('enter');
        if (expActive())
            requestAnimationFrame(() => expJump(targetG, targetJ));
    };
}
function ppBrand() {
    let t = document.createElement('template');
    t.innerHTML = shell();
    return t.content.querySelector('.brand');
}
export async function ppDrawBrand(ctx, w, y, scale, load) {
    let brand = ppBrand();
    let holder = document.createElement('div');
    holder.style.cssText = 'position:fixed;visibility:hidden;left:0;top:0';
    holder.append(brand);
    document.body.append(holder);
    let r = brand.getBoundingClientRect();
    let specs = [...brand.children].map((el) => {
        let a = el.getBoundingClientRect(), css = getComputedStyle(el), src = el instanceof HTMLImageElement ? el.src : css.maskImage.replace(/^url\(["']?|["']?\)$/g, '');
        return { x: a.left - r.left, y: a.top - r.top, w: a.width, h: a.height, src, tint: el.tagName !== 'IMG' };
    });
    holder.remove();
    for (let a of specs) {
        let im = await load(a.src);
        if (!im)
            continue;
        let ratio = Math.min(a.w / im.width, a.h / im.height), iw = im.width * ratio, ih = im.height * ratio;
        let c = document.createElement('canvas');
        c.width = im.width;
        c.height = im.height;
        let q = c.getContext('2d');
        q.drawImage(im, 0, 0);
        q.globalCompositeOperation = 'source-in';
        q.fillStyle = a.tint ? themeAccent() : '#fff';
        q.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(c, (w - r.width * scale) / 2 + (a.x + (a.w - iw) / 2) * scale, y + (a.y + (a.h - ih) / 2) * scale, iw * scale, ih * scale);
    }
}
const scheduleVersionWelcome = () => setTimeout(showVersionWelcome, 0);
export function showVersionWelcome() {
    if (session.guest || settingsState.onboarding)
        return;
    let version = pp635log[0][0];
    let welcome = pp635welcome[version];
    if (readPref('playprint.lastWelcome', '') === version ||
        document.querySelector('dialog.ppWelcome'))
        return;
    const guideDialog = document.querySelector('dialog.ppTutorialDialog[open]');
    if (guideDialog) {
        guideDialog.addEventListener('close', scheduleVersionWelcome, { once: true });
        return;
    }
    if (document.querySelector('.ppWalkthrough')) {
        document.addEventListener('playprint:walkthrough-closed', scheduleVersionWelcome, { once: true });
        return;
    }
    let message = welcome
        ? '<h3>' + esc(welcome.title) + '</h3>' + welcome.message.map((text) => '<p>' + esc(text) + '</p>').join('')
        : '<h3>Welcome back!</h3><p>What’s new in V' + esc(version) + '</p><ul>' +
            pp635log[0][2].map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>';
    let dlg = v61dialog('<div class="ppWelcomeLogo"></div>' + message + '<button data-ok>Awesome!</button>');
    dlg.classList.add('ppWelcome', 'ppPopup', 'v624tip');
    dlg.querySelector('.ppWelcomeLogo').append(ppBrand());
    let seen = () => writePref('playprint.lastWelcome', version);
    dlg.querySelector('button').onclick = () => {
        seen();
        dlg.close();
        v624tips();
    };
    dlg.addEventListener('cancel', seen);
}
function ppKeyboard() {
    let v = window.visualViewport, a = document.activeElement;
    if (!v || !a?.matches('input:not([type=range]):not([type=checkbox]),textarea,[contenteditable=true]'))
        return;
    let r = a.getBoundingClientRect();
    if (innerHeight - v.height > 80 && (r.bottom > v.offsetTop + v.height - 24 || r.top < v.offsetTop))
        a.scrollIntoView({ block: 'center', behavior: 'instant' });
}
export function attachShellHandlers(deferWelcome = false) {
    installBrowserHistory();
    attachExploreHandlers();
    attachFeedbackHandler();
    window.visualViewport?.addEventListener('resize', ppKeyboard);
    document.addEventListener('focusin', () => setTimeout(ppKeyboard, 100));
    if (!deferWelcome)
        setTimeout(showVersionWelcome, 50);
}
