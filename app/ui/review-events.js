import { setExploreSearchRoute } from './explore-search.js';
import { returnToFind } from './explore.js';
import { activeKeys, bonus, calculatedScore, colors, importance, normalize, score, storeScoreValues, val as reviewRating, } from '../domain/scoring.js';
import { canonical, catalog, demoGames, gameFor, gameKey, resolveReviewGame } from '../services/catalog.js';
import { pp660Search, pp661Rows } from './game-search.js';
import { readPref, writePref } from '../services/preferences.js';
import { community } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { persist, reviewLibrary } from '../state/review-library.js';
import { isReviewPlayMetadataOnlyEdit } from '../domain/review-playtime.js';
import { rememberPlayPlatform } from '../services/play-platform-preferences.js';
import { blank, collapseDetail, detailView, key, openDetail, reviewSession, set, visitGroup, } from '../state/review-session.js';
import { gameResults } from './discovery.js';
import { cleanRich, root } from './dom.js';
import { designConfirm, designLinkPrompt, designNotice } from './design-dialog.js';
import { journalState } from './journal.js';
import { resetRankingsView } from './tier-lists.js';
import { pp635log } from './release-notes.js';
import { animate, arrival, autoTimer, bars, collapseMotion, commitOverall, complete, enterBonus, expActive, expDefault, expEnable, flyStar, journalView, move, next, pointLabels, beginSharedReview, queueAdvance, readReviewHoursForSubmission, rankPreview, refreshMini, refreshTools, reviewView, ringReveal, saveDraft, sync, update, } from './reviews.js';
import { prefPreview, priorityWheel, refreshAppearance, refreshPreferencePanel, settingsState, toggleThemeDisclosure, } from './settings.js';
import { navigateBrowserBack, ppMissing, render } from './shell.js';
import { refreshBonus, tierLists, v625back, v625stash } from './tier-lists.js';
import { revealSpoiler } from './spoilers.js';
import { invalidReviewAttemptSignal, localCalendarStamp } from '../domain/achievement-activity.js';
import { recordAchievementActivity } from '../services/achievement-store.js';
function val(key, review = reviewSession.d) {
    return reviewRating(key, review);
}
function persistConfirmedReview(metadataOnly = false) {
    if (!metadataOnly)
        storeScoreValues(reviewSession.d);
    const prior = reviewLibrary.library.find(review => review.id === reviewSession.d.id);
    const selected = reviewSession.d.platform;
    // A saved null explicitly clears the platform for older published copies.
    // A new review with no selection remains backward compatible and omits it.
    if (selected === null && !prior?.platform && prior?.platform !== null)
        delete reviewSession.d.platform;
    if (prior) {
        reviewSession.d.saved = prior.saved;
        reviewSession.d.publishedLocalDate = prior.publishedLocalDate;
        reviewSession.d.publishedTimeZone = prior.publishedTimeZone;
    }
    else {
        reviewSession.d.saved = Date.now();
        const stamp = localCalendarStamp(reviewSession.d.saved);
        if (stamp) {
            reviewSession.d.publishedLocalDate = stamp.date;
            reviewSession.d.publishedTimeZone = stamp.timeZone;
        }
    }
    const nextReview = JSON.parse(JSON.stringify(reviewSession.d));
    if (metadataOnly && prior) {
        // Editing private metadata must not move an older review to the end and
        // change which review is used for scoring or achievement evidence.
        reviewLibrary.library = reviewLibrary.library.map(review => review.id === prior.id ? nextReview : review);
    }
    else {
        reviewLibrary.library = reviewLibrary.library.filter((x) => x.id !== reviewSession.d.id);
        reviewLibrary.library.push(nextReview);
    }
    const saved = persist(metadataOnly);
    if (saved && (prior ? (selected ?? null) !== (prior.platform ?? null) : selected !== undefined)) {
        rememberPlayPlatform(gameKey(reviewSession.d), selected ?? undefined);
    }
    writePref('playprint.draft.v1', null);
    reviewSession.stage = 'summary';
    sync('enter');
    window.scrollTo(0, 0);
}
function tallyCalculatedScore() {
    const output = root.querySelector('.ppPersonalCalculated');
    if (!output || matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    const target = Math.round(calculatedScore(reviewSession.d) ?? 0), start = performance.now();
    const tick = (time) => {
        if (!output.isConnected)
            return;
        const progress = Math.min(1, (time - start) / 480);
        output.textContent = `${Math.round(target * (1 - (1 - progress) ** 3))}%`;
        if (progress < 1)
            requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}
const tabScroll = new Map();
function remembersScroll(page) {
    return page === 'home' || page === 'browse' || page === 'profile';
}
export function attachReviewEventHandlers() {
    root.addEventListener('click', (e) => {
        let b = e.target.closest('button');
        if (!b)
            return;
        if (b.hasAttribute('data-pp632-breakdown')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            const expanded = b.getAttribute('aria-expanded') !== 'true';
            b.setAttribute('aria-expanded', String(expanded));
            b.closest('.reviewdetails')?.classList.toggle('pp632expanded', expanded);
            const panel = b.parentElement?.querySelector('.pp632breakdownPanel');
            if (panel) {
                if (expanded)
                    panel.removeAttribute('inert');
                else
                    panel.setAttribute('inert', '');
            }
            return;
        }
        if (b.hasAttribute('data-spoiler-reveal')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            const id = b.dataset.spoilerReveal;
            const content = revealSpoiler(id);
            if (content === null)
                return;
            const panelHeight = b.getBoundingClientRect().height;
            const panelTop = b.getBoundingClientRect().top;
            const revealed = document.createElement('div');
            revealed.className = 'spoilerRevealedContent';
            revealed.innerHTML = content;
            b.replaceWith(revealed);
            const fullHeight = revealed.scrollHeight;
            const topShift = revealed.getBoundingClientRect().top - panelTop;
            if (topShift)
                window.scrollBy({ top: topShift, behavior: 'instant' });
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches && fullHeight > panelHeight) {
                revealed.style.height = panelHeight + 'px';
                revealed.style.overflow = 'clip';
                const animation = revealed.animate([{ height: panelHeight + 'px' }, { height: fullHeight + 'px' }], { duration: 250, easing: 'ease-out' });
                animation.onfinish = () => {
                    revealed.style.height = '';
                    revealed.style.overflow = '';
                };
            }
            return;
        }
        if (b.hasAttribute('data-review-spoiler')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            reviewSession.d.containsSpoilers = reviewSession.d.containsSpoilers !== true;
            saveDraft();
            sync();
            return;
        }
        if (reviewSession.busy)
            return;
        clearTimeout(autoTimer);
        if (b.hasAttribute('data-663start') && settingsState.onboarding) {
            e.stopImmediatePropagation();
            settingsState.pp663Intro = false;
            render();
            window.scrollTo(0, 0);
            return;
        }
        if (b.hasAttribute('data-prefsave') || b.hasAttribute('data-prefbalanced')) {
            e.stopImmediatePropagation();
            if (b.hasAttribute('data-prefbalanced')) {
                settingsState.prefDraft = [2, 2, 2];
                if (settingsState.onboarding)
                    render();
                else
                    refreshPreferencePanel();
                return;
            }
            reviewSession.profileWeights = [...settingsState.prefDraft];
            writePref('playprint.scorePreferences', reviewSession.profileWeights);
            if (settingsState.onboarding) {
                settingsState.onboarding = false;
                navigation.page = 'home';
                reviewSession.d.weights = [...reviewSession.profileWeights];
                writePref('playprint.lastWelcome', pp635log[0][0]);
            }
            else {
                settingsState.prefEditing = false;
                refreshPreferencePanel();
                return;
            }
            render();
            window.scrollTo(0, 0);
            return;
        }
        if (b.hasAttribute('data-help-welcome') && settingsState.onboarding) {
            e.stopImmediatePropagation();
            void import('./tutorials.js').then(guide => { if (b.isConnected)
                guide.showWelcomeTour(b); })
                .catch(() => designNotice('Tour unavailable', 'You can continue setup without it.'));
            return;
        }
        if (settingsState.onboarding) {
            e.stopImmediatePropagation();
            return;
        }
        if (b.dataset.pickgame !== undefined || b.hasAttribute('data-customgame')) {
            e.stopImmediatePropagation();
            let n = b.dataset.pickgame ?? root.querySelector('#gamesearch').value.trim();
            if (!n)
                return;
            const existing = gameFor(n);
            if (existing || !b.hasAttribute('data-customgame')) {
                beginSharedReview({ name: existing?.name || n, id: existing?.id });
            }
            else {
                beginSharedReview(async () => {
                    if (community.addGame) {
                        let added = false;
                        await community.addGame(n, () => { added = true; });
                        if (!added)
                            return undefined;
                        const saved = gameFor(n);
                        if (saved)
                            return saved;
                    }
                    const item = { id: 'custom:' + canonical(n), name: n };
                    catalog.push(item);
                    demoGames.push(n);
                    writePref('playprint.customGames', catalog.filter(x => x.id.startsWith('custom:')));
                    return item;
                });
            }
            return;
        }
        if (b.dataset.expandreview !== undefined) {
            e.stopImmediatePropagation();
            let id = b.dataset.expandreview;
            reviewView.reviewScroll = window.scrollY;
            navigation.selectedReview = id;
            navigation.page = 'reviewdetail';
            render();
            window.scrollTo(0, 0);
            ringReveal();
            return;
        }
        if (b.hasAttribute('data-reviewback')) {
            e.stopImmediatePropagation();
            if (navigateBrowserBack())
                return;
            navigation.page = 'library';
            render();
            window.scrollTo(0, reviewView.reviewScroll);
            return;
        }
        if (b.hasAttribute('data-themetoggle') || b.hasAttribute('data-prefedit')) {
            e.stopImmediatePropagation();
            if (b.hasAttribute('data-themetoggle')) {
                settingsState.themeExpanded = !settingsState.themeExpanded;
                toggleThemeDisclosure();
            }
            else {
                settingsState.prefEditing = true;
                settingsState.prefDraft = [...reviewSession.profileWeights];
                refreshPreferencePanel();
            }
            return;
        }
        if (b.dataset.accentchoice !== undefined) {
            e.stopImmediatePropagation();
            settingsState.themeCustom = undefined;
            settingsState.themeIndex = +b.dataset.accentchoice;
            writePref('playprint.accent', settingsState.themeIndex);
            refreshAppearance();
            return;
        }
        if (b.dataset.themechoice) {
            e.stopImmediatePropagation();
            settingsState.theme = b.dataset.themechoice;
            document.documentElement.dataset.theme = settingsState.theme;
            writePref('playprint.theme', settingsState.theme);
            refreshAppearance();
            return;
        }
        if (b.hasAttribute('data-profileback')) {
            e.stopImmediatePropagation();
            if (v625back())
                return;
            if (navigateBrowserBack())
                return;
            navigation.page = 'profile';
            navigation.section = '';
            render();
            root.querySelector('.profileview')?.classList.add('profileReturn');
            window.scrollTo(0, 0);
        }
        else if (b.dataset.shell || b.hasAttribute('data-wide-search')) {
            e.stopImmediatePropagation();
            const wideSearch = b.hasAttribute('data-wide-search');
            if (!wideSearch && navigation.page === 'explore' && b.dataset.shell === 'browse') {
                returnToFind();
                return;
            }
            if (navigation.page === 'section' &&
                navigation.section === 'Rankings' &&
                tierLists.v6tab === 'custom') {
                v625stash();
                tierLists.v6tab = 'auto';
                tierLists.v6pick = null;
            }
            const target = wideSearch ? 'browse' : b.dataset.shell;
            if (remembersScroll(navigation.page))
                tabScroll.set(navigation.page, window.scrollY);
            navigation.page = target;
            navigation.section = '';
            navigation.routeKey = '';
            if (wideSearch)
                setExploreSearchRoute(true);
            sync();
            window.scrollTo(0, wideSearch ? 0 : tabScroll.get(target) ?? 0);
            if (wideSearch)
                root.querySelector('#pp651query')?.focus({ preventScroll: true });
        }
        else if (b.dataset.section) {
            e.stopImmediatePropagation();
            if (b.dataset.section === 'Reviews') {
                navigation.page = 'library';
                reviewLibrary.sort = 'recent';
            }
            else {
                navigation.section = b.dataset.section;
                navigation.page = 'section';
                navigation.routeKey = '';
                if (navigation.section === 'Rankings')
                    resetRankingsView();
                if (navigation.section === 'Play Activity') {
                    writePref('playprint.activityTab', 'My Games');
                    writePref('playprint.journalGame', '');
                }
                if (navigation.section === 'Settings') {
                    settingsState.prefEditing = false;
                    settingsState.themeExpanded = false;
                    settingsState.prefDraft = [...reviewSession.profileWeights];
                }
            }
            render();
            window.scrollTo(0, 0);
        }
    }, true);
    root.addEventListener('input', (e) => {
        if (e.target.id === 'quickslider') {
            let n = +e.target.value;
            set('o', n / 20);
            normalize(reviewSession.d);
            e.target.style.background =
                `linear-gradient(to right,hsl(${n * 1.2},70%,45%) ${n}%,#8884 ${n}%)`;
            root.querySelector('#quickvalue').textContent = String(n);
            root.querySelector('[data-a=finish]').disabled = false;
            root.querySelector('#bars').innerHTML = bars();
            refreshMini();
            pointLabels();
            animate(score(reviewSession.d));
            saveDraft();
            return;
        }
        if (e.target.id === 'richEditor') {
            reviewSession.d.richNote = cleanRich(e.target.innerHTML);
            reviewSession.d.note = e.target.innerText;
            saveDraft();
            return;
        }
        if (e.target.id === 'gamesearch') {
            root.querySelector('#gameresults').innerHTML = gameResults(e.target.value);
            pp660Search(e.target, root.querySelector('#gameresults'), (rows) => {
                root.querySelector('#gameresults').innerHTML = pp661Rows(rows, 'data-pickgame');
            });
            return;
        }
        if (e.target.dataset.pref !== undefined) {
            settingsState.prefDraft[+e.target.dataset.pref] = +e.target
                .value;
            root.querySelector('#prefpreview').innerHTML = prefPreview();
            root.querySelector('#prefimp' + e.target.dataset.pref).textContent =
                importance[+e.target.value];
            return;
        }
        if (e.target.id === 'name') {
            reviewSession.d.name = e.target.value;
            reviewSession.d.gameId = resolveReviewGame(reviewSession.d.name, reviewSession.d.gameId)?.id;
            let b = root.querySelector('[data-a=save]');
            if (b)
                b.disabled = !reviewSession.d.name.trim() || score(reviewSession.d) === null;
            let n = root.querySelector('#currentname');
            if (n)
                n.textContent = reviewSession.d.name || 'New game review';
            if (root.querySelector('#rank'))
                root.querySelector('#rank').innerHTML = rankPreview();
        }
        if (e.target.id === 'note')
            reviewSession.d.note = e.target.value;
        if (e.target.dataset.w !== undefined) {
            let i = +e.target.dataset.w;
            reviewSession.d.weights[i] = +e.target.value;
            root.querySelector('#imp' + i).textContent = importance[reviewSession.d.weights[i]];
            root.querySelector('#reviewPriorityWheel').innerHTML = priorityWheel(reviewSession.d.weights);
            root.querySelector('#bars').innerHTML = bars();
            refreshMini();
            if (root.querySelector('#rank'))
                root.querySelector('#rank').innerHTML = rankPreview();
            animate(score(reviewSession.d));
            saveDraft();
        }
    });
    root.addEventListener('change', (e) => {
        if (e.target.id === 'sort') {
            reviewLibrary.sort = e.target.value;
            render();
        }
    });
    root.addEventListener('mousedown', (e) => {
        if (e.target.closest('[data-format]'))
            e.preventDefault();
    });
    root.addEventListener('click', async (e) => {
        let b = e.target.closest('button');
        if (!b || b.disabled || reviewSession.busy)
            return;
        let a = b.dataset.a, k = key(), rect = b.getBoundingClientRect();
        clearTimeout(autoTimer);
        reviewSession.notice = '';
        if (b.dataset.awardkey !== undefined) {
            let k = b.dataset.awardkey;
            if (val(k) !== 5 || !activeKeys(reviewSession.d).includes(k))
                return;
            if (reviewSession.d.awards[k])
                delete reviewSession.d.awards[k];
            else if (bonus(reviewSession.d) < 2)
                reviewSession.d.awards[k] = 1;
            else
                return;
            refreshBonus(k, b);
            return;
        }
        if (b.dataset.format) {
            let scroll = window.scrollY;
            root.querySelector('#richEditor')?.focus({ preventScroll: true });
            let cmd = b.dataset.format;
            if (cmd === 'createLink') {
                const editor = root.querySelector('#richEditor');
                const selection = getSelection();
                if (!editor || !selection?.rangeCount || selection.isCollapsed ||
                    !editor.contains(selection.getRangeAt(0).commonAncestorContainer)) {
                    designNotice('Insert link', 'Select the text you want to link first.');
                    return;
                }
                const range = selection.getRangeAt(0).cloneRange();
                const draft = reviewSession.d;
                const href = await designLinkPrompt();
                if (!href || !root.contains(editor) || !editor.contains(range.commonAncestorContainer) || draft !== reviewSession.d)
                    return;
                editor.focus({ preventScroll: true });
                selection.removeAllRanges();
                selection.addRange(range);
                document.execCommand(cmd, false, href);
            }
            else {
                let states = ['bold', 'italic', 'underline'].map((c) => [c, document.queryCommandState(c)]);
                document.execCommand(cmd, false, null);
                if (cmd === 'insertUnorderedList' && getSelection()?.isCollapsed)
                    for (let [c, on] of states)
                        if (document.queryCommandState(c) !== on)
                            document.execCommand(c, false, null);
            }
            window.scrollTo(0, scroll);
            b.classList.add('toolflash');
            setTimeout(() => b.classList.remove('toolflash'), 250);
            refreshTools();
            let ed = root.querySelector('#richEditor');
            reviewSession.d.richNote = cleanRich(ed.innerHTML);
            reviewSession.d.note = ed.innerText;
            saveDraft();
            return;
        }
        if (b.dataset.r !== undefined) {
            let n = +b.dataset.r;
            if (reviewSession.stage === 'group' && !detailView() && reviewSession.d.expanded[reviewSession.g]) {
                if (reviewSession.d.details[reviewSession.g].some((v) => v !== null) &&
                    (!await designConfirm('Use a single rating?', 'Your detailed ratings will be retained if you expand again.', 'Use single rating') ||
                        !b.isConnected))
                    return;
                reviewSession.d.expanded[reviewSession.g] = false;
            }
            set(k, n);
            normalize(reviewSession.d);
            reviewSession.warning = false;
            update(rect, n, colors[n], false);
            queueAdvance();
            return;
        }
        if (b.dataset.primaryjump !== undefined) {
            let i = +b.dataset.primaryjump;
            if (reviewSession.stage === 'group' && i !== reviewSession.g) {
                reviewSession.settings = false;
                move(() => visitGroup(i));
            }
            return;
        }
        if (b.dataset.j !== undefined) {
            move(() => (reviewSession.d.cursor[reviewSession.g] = +b.dataset.j));
            return;
        }
        if (b.dataset.remove !== undefined) {
            delete reviewSession.d.awards[b.dataset.remove];
            reviewSession.warning = false;
            sync();
            return;
        }
        if (b.dataset.edit !== undefined) {
            reviewSession.g = +b.dataset.edit;
            reviewSession.stage = 'group';
            sync('enter');
            return;
        }
        if (b.dataset.open !== undefined) {
            reviewSession.d = JSON.parse(JSON.stringify(reviewLibrary.library.find((x) => x.id === b.dataset.open)));
            navigation.page = 'review';
            reviewSession.stage = 'writing';
            reviewSession.settings = false;
            sync();
            return;
        }
        if (b.dataset.delete !== undefined) {
            const id = b.dataset.delete;
            if (!await designConfirm('Delete this review?', 'This review will be removed from your history.', 'Delete review', true) ||
                !b.isConnected || !reviewLibrary.library.some(x => x.id === id))
                return;
            writePref('playprint.deletedReviewIds', [
                ...new Set([...readPref('playprint.deletedReviewIds', []), id]),
            ]);
            reviewLibrary.library = reviewLibrary.library.filter((x) => x.id !== id);
            persist();
            community.scheduleFeedSync?.();
            if (navigation.page === 'reviewdetail')
                navigation.page = 'library';
            render();
            return;
        }
        switch (a) {
            case 'reviewback':
                if (reviewSession.stage === 'adjust') {
                    reviewSession.stage = 'confirm';
                    sync();
                    break;
                }
                if (expActive() && !reviewSession.settings) {
                    if (reviewSession.d.ppNewFlow) {
                        reviewSession.stage = 'overall';
                        reviewSession.d.deep = false;
                        reviewSession.d.reviewLayout = 'guided';
                    }
                    else {
                        reviewSession.d.reviewLayout = 'guided';
                        reviewSession.stage = 'overall';
                    }
                    sync();
                    break;
                }
                if (reviewSession.settings) {
                    reviewSession.settings = false;
                    sync();
                    break;
                }
                if (reviewSession.stage === 'writing') {
                    if ((reviewSession.d.ppNewFlow && !reviewSession.d.deep) ||
                        activeKeys(reviewSession.d).some((k) => val(k) === 5)) {
                        reviewSession.stage = 'bonus';
                        sync();
                        break;
                    }
                    reviewSession.stage = reviewSession.d.deep ? 'group' : 'overall';
                    reviewSession.g = 2;
                    sync();
                    break;
                }
                if (reviewSession.stage === 'bonus') {
                    reviewSession.stage = reviewSession.d.deep ? 'group' : 'overall';
                    reviewSession.g = reviewSession.d.deep ? 2 : 0;
                    sync();
                    break;
                }
                if (reviewSession.stage === 'overall') {
                    reviewSession.stage = 'select';
                    sync();
                    break;
                }
                if (reviewSession.stage === 'group' && !detailView() && reviewSession.g === 0) {
                    reviewSession.stage = 'overall';
                    sync();
                    break;
                }
                a = 'back';
            case 'back':
                if (detailView() && reviewSession.d.cursor[reviewSession.g] > 0)
                    move(() => reviewSession.d.cursor[reviewSession.g]--);
                else if (detailView() && reviewSession.d.ppNewFlow) {
                    if (reviewSession.g > 0)
                        move(() => {
                            reviewSession.g--;
                            reviewSession.d.cursor[reviewSession.g] = 5;
                        });
                    else {
                        reviewSession.stage = 'overall';
                        reviewSession.d.deep = false;
                        sync('enter');
                    }
                }
                else if (detailView())
                    collapseMotion(collapseDetail);
                else if (reviewSession.g > 0)
                    move(() => {
                        reviewSession.g--;
                        if (detailView())
                            reviewSession.d.cursor[reviewSession.g] = 5;
                    });
                break;
            case 'backbonus':
                enterBonus();
                if (reviewSession.stage === 'writing') {
                    reviewSession.stage = reviewSession.d.deep ? 'group' : 'overall';
                    reviewSession.g = 0;
                }
                sync('enter');
                break;
            case 'bonusnext':
                reviewSession.stage = 'writing';
                sync('enter');
                window.scrollTo(0, 0);
                break;
            case 'star':
                if (reviewSession.d.awards[k]) {
                    delete reviewSession.d.awards[k];
                    update();
                    return;
                }
                if (bonus(reviewSession.d) >= 2) {
                    reviewSession.warning = true;
                    render();
                    return;
                }
                reviewSession.d.awards[k] = 1;
                update(rect, 16, '#efbb29', true);
                flyStar(rect);
                queueAdvance();
                return;
            case 'na':
                if (reviewSession.stage === 'group' && !detailView() && reviewSession.d.expanded[reviewSession.g]) {
                    if (reviewSession.d.details[reviewSession.g].some((v) => v !== null) &&
                        (!await designConfirm('Exclude this category?', 'Your detailed ratings will be retained if you expand again.', 'Exclude category') ||
                            !b.isConnected))
                        return;
                    reviewSession.d.expanded[reviewSession.g] = false;
                }
                set(k, val(k) === 'NA' ? null : 'NA');
                normalize(reviewSession.d);
                update(rect, val(k) === 'NA' ? 5 : 0, '#888', false);
                if (val(k) === 'NA')
                    queueAdvance();
                return;
            case 'dismiss':
                reviewSession.warning = false;
                sync();
                break;
            case 'weights':
                reviewSession.settings = !reviewSession.settings;
                sync();
                break;
            case 'resetweights':
                reviewSession.d.weights = [...reviewSession.profileWeights];
                sync();
                break;
            case 'expandOverall':
                commitOverall(rect, () => {
                    reviewSession.d.deep = true;
                    reviewSession.stage = 'group';
                    reviewSession.g = 0;
                    if (reviewSession.d.ppNewFlow) {
                        reviewSession.d.expanded = [true, true, true];
                        reviewSession.d.collapsed = [false, false, false];
                        reviewSession.d.detailDefault = true;
                        reviewSession.d.reviewLayout = expDefault() ? 'expanded' : 'guided';
                        reviewSession.d.quickBonus = 0;
                    }
                    else if (expDefault())
                        expEnable();
                    normalize(reviewSession.d);
                    sync('main');
                });
                break;
            case 'expand':
                openDetail();
                normalize(reviewSession.d);
                sync('sub');
                break;
            case 'collapse':
                collapseMotion(collapseDetail);
                break;
            case 'nextdetail':
                if (reviewSession.d.cursor[reviewSession.g] < 5)
                    move(() => reviewSession.d.cursor[reviewSession.g]++);
                else if (reviewSession.d.details[reviewSession.g].includes(null)) {
                    reviewSession.d.cursor[reviewSession.g] = reviewSession.d.details[reviewSession.g].indexOf(null);
                    reviewSession.notice = 'Rate or exclude the remaining categories.';
                    sync();
                }
                else
                    next();
                break;
            case 'nextgroup':
                next();
                break;
            case 'finish':
                commitOverall(rect, () => {
                    reviewSession.d.deep = false;
                    enterBonus();
                    sync('enter');
                });
                break;
            case 'editreview':
                reviewSession.stage = reviewSession.d.deep ? 'group' : 'overall';
                reviewSession.g = 0;
                sync('enter');
                break;
            case 'submitreview': {
                if (!readReviewHoursForSubmission())
                    return;
                const previous = reviewLibrary.library.find(review => review.id === reviewSession.d.id);
                if (isReviewPlayMetadataOnlyEdit(reviewSession.d, previous)) {
                    persistConfirmedReview(true);
                    break;
                }
                if (!complete()) {
                    void recordAchievementActivity(invalidReviewAttemptSignal(reviewSession.d.id, reviewSession.d.gameId, reviewSession.d.name));
                    ppMissing(true);
                    return;
                }
                if (!reviewSession.d.name.trim() || score(reviewSession.d) === null)
                    return;
                if (previous?.gameId && previous.name === reviewSession.d.name) {
                    // A metadata edit does not re-resolve a historical edition by title.
                    reviewSession.d.gameId = previous.gameId;
                }
                else {
                    const match = resolveReviewGame(reviewSession.d.name, reviewSession.d.gameId);
                    reviewSession.d.name = match?.name || reviewSession.d.name.trim();
                    reviewSession.d.gameId = match?.id || 'custom:' + canonical(reviewSession.d.name);
                }
                reviewSession.d.id =
                    reviewSession.d.id || globalThis.crypto?.randomUUID?.() || String(Date.now()) + Math.random();
                reviewSession.stage = 'calculating';
                sync('enter');
                window.scrollTo(0, 0);
                {
                    const id = reviewSession.d.id;
                    setTimeout(() => {
                        if (reviewSession.stage !== 'calculating' || reviewSession.d.id !== id)
                            return;
                        reviewSession.stage = 'confirm';
                        sync('enter');
                        tallyCalculatedScore();
                    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 600);
                }
                break;
            }
            case 'acceptscore':
                reviewSession.d.personalAdjustment = 0;
                persistConfirmedReview();
                break;
            case 'adjustscore':
                if (typeof reviewSession.d.personalAdjustment !== 'number')
                    reviewSession.d.personalAdjustment = 0;
                reviewSession.stage = 'adjust';
                sync('enter');
                break;
            case 'resetadjust':
                reviewSession.d.personalAdjustment = 0;
                sync();
                break;
            case 'confirmadjust':
                persistConfirmedReview();
                break;
            case 'donefinal': {
                let id = reviewSession.d.id;
                navigation.page = 'library';
                reviewSession.stage = 'select';
                reviewSession.d = blank();
                reviewLibrary.sort = 'score';
                render();
                arrival(id);
                break;
            }
            case 'draft':
                saveDraft();
                navigation.page = 'profile';
                render();
                break;
            case 'discarddraft': {
                const draft = reviewSession.d;
                if (await designConfirm('Discard this draft?', 'Your unsaved review changes will be lost.', 'Discard draft', true) &&
                    draft === reviewSession.d && root.contains(b) && navigation.page === 'review') {
                    writePref('playprint.draft.v1', null);
                    reviewSession.d = blank();
                    reviewSession.stage = 'select';
                    sync();
                }
                break;
            }
            case 'journal':
                journalState.journalOpen = !journalState.journalOpen;
                b.setAttribute('aria-expanded', String(journalState.journalOpen));
                let host = root.querySelector('#journalHost');
                if (journalState.journalOpen) {
                    host.innerHTML = journalView();
                    host.classList.remove('collapseMotion');
                    host.classList.add('reveal');
                }
                else {
                    host.classList.add('collapseMotion');
                    setTimeout(() => {
                        if (!journalState.journalOpen)
                            host.innerHTML = '';
                        host.classList.remove('collapseMotion', 'reveal');
                    }, 300);
                }
                break;
            case 'journaladd': {
                let t = root.querySelector('#journalText').value.trim();
                if (t) {
                    journalState.journalEntries.push({ gameId: gameKey(reviewSession.d), time: Date.now(), text: t });
                    writePref('playprint.journal.v1', journalState.journalEntries);
                    root.querySelector('#journalHost').innerHTML = journalView();
                }
                break;
            }
            case 'library':
                navigation.page = 'library';
                render();
                break;
            case 'review':
                navigation.page = 'review';
                sync();
                break;
            case 'new':
                writePref('playprint.draft.v1', null);
                reviewSession.d = blank();
                navigation.page = 'review';
                reviewSession.stage = 'select';
                reviewSession.g = 0;
                reviewSession.settings = false;
                reviewSession.warning = false;
                sync();
                break;
        }
    });
    root.addEventListener('input', (e) => {
        const slider = e.target.closest('#personalSlider');
        if (!slider || reviewSession.stage !== 'adjust')
            return;
        const calculated = Math.round(calculatedScore(reviewSession.d) ?? 0);
        const final = Number(slider.value);
        const adjustment = final - calculated;
        reviewSession.d.personalAdjustment = adjustment;
        const output = root.querySelector('#personalFinal');
        const delta = root.querySelector('#personalDelta');
        if (output)
            output.firstChild.textContent = `${final}% `;
        if (delta) {
            delta.textContent = `${adjustment > 0 ? '+' : ''}${adjustment}`;
            delta.classList.toggle('positive', adjustment > 0);
            delta.classList.toggle('negative', adjustment < 0);
        }
        const neutral = root.querySelector('#personalNeutral');
        const segment = root.querySelector('#personalSegment');
        if (neutral)
            neutral.style.width = `${Math.min(final, calculated)}%`;
        if (segment) {
            segment.style.left = `${Math.min(final, calculated)}%`;
            segment.style.width = `${Math.abs(final - calculated)}%`;
            segment.classList.toggle('positive', final > calculated);
            segment.classList.toggle('negative', final < calculated);
        }
    });
}
