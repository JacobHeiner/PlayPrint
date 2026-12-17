import { replaceBrowserOverlayOnNextRoute } from './shell.js';
import { navigateShell } from './review-events.js';
import { session } from '../services/runtime.js';
import { esc, v61dialog } from './dom.js';
import { readPref, writePref } from '../services/preferences.js';
import { guidedTour, walkthroughForTopic } from './guide-steps.js';
import { showWalkthrough } from './walkthrough.js';
import { tutorialFor, tutorialTopics } from './tutorial-topics.js';
const seenKey = 'playprint.tutorialSeen.v1';
const contextKey = 'playprint.tutorialContextSeen.v1';
const resumeKey = 'playprint.tutorialResume.v1';
const welcomeKey = 'playprint.welcomeTourSeen.v1';
const contextID = (topic, step) => `${topic}:${step}`;
function seenContext() {
    const stored = readPref(contextKey, []);
    return new Set(Array.isArray(stored) ? stored.filter(x => typeof x === 'string').slice(-150) : []);
}
export function hasSeenContext(topic, step) {
    return seenTopics().has(topic) || seenContext().has(contextID(topic, step));
}
function markGuideContext(step) {
    if (step.context)
        writePref(contextKey, [...seenContext().add(contextID(...step.context))].slice(-150));
}
function seenTopics() {
    const seen = readPref(seenKey, []);
    return new Set(Array.isArray(seen) ? seen.filter((value) => typeof value === 'string' && Boolean(tutorialFor(value))) : []);
}
export function showHelpTutorials(opener, options) {
    if (document.querySelector('dialog[open], .ppWalkthrough'))
        return;
    const dialog = v61dialog('');
    dialog.classList.add('pp-dialog', 'ppTutorialDialog');
    let topic = tutorialFor(options?.topicId || '');
    let step = Math.min(Math.max(options?.step || 0, 0), (topic?.steps.length || 1) - 1);
    let contextual = Boolean(options?.contextual && topic);
    const opened = contextual ? contextID(topic.id, step) : undefined;
    let reset = false;
    let direction = '';
    const topicAssets = {
        home: 'home', deck: 'home', notifications: 'notifications', friends: 'players', explore: 'search', editions: 'search',
        review: 'review', reviewedit: 'review', weights: 'review', status: 'journal', journal: 'journal',
        achievements: 'achievements', emblems: 'emblem', collections: 'shelf', rankings: 'rankings',
        stats: 'stats', fingerprint: 'playprint', sharing: 'profile',
    };
    const exit = '<button type="button" class="ppWalkthroughClose pp-button pp-button--icon" data-help-action="close" aria-label="Close guide">×</button>';
    const resume = () => readPref(resumeKey, {});
    function launch(id, restart = true) {
        const pending = resume();
        const initialStep = !restart && pending.topic === id && Number.isSafeInteger(pending.step) ? pending.step : 0;
        const steps = walkthroughForTopic(id);
        replaceBrowserOverlayOnNextRoute(dialog);
        dialog.close();
        showWalkthrough(steps, {
            opener, enter: enterGuideStep, initialStep,
            progress: step => writePref(resumeKey, { topic: id, step }),
            onStepDone: markGuideContext,
            backToVisual: () => showHelpTutorials(opener, { topicId: id }),
            onComplete: () => { writePref(resumeKey, {}); writePref(seenKey, [...seenTopics().add(id)]); },
        });
    }
    let focus;
    const control = (value, label, primary = false) => `<button type="button" class="pp-button pp-button--${primary ? 'primary' : 'secondary'}" data-help-action="${value}">${label}</button>`;
    const title = 'PlayPrint Guide';
    const heading = (value) => `<h3 class="pp-dialog__heading" id="ppTutorialHeading" tabindex="-1">${esc(value)}</h3>`;
    dialog.setAttribute('aria-labelledby', 'ppTutorialHeading');
    function render() {
        if (reset) {
            dialog.innerHTML = exit + heading('Restart guided tour?') +
                '<p class="pp-dialog__message">This restarts the tour and clears tutorial progress on this device. It won’t change your reviews, settings, achievements, or update announcements.</p>' +
                `<div class="pp-dialog__actions">${control('back', 'Cancel')}${control('confirm-reset', 'Restart guided tour', true)}</div>`;
        }
        else if (topic) {
            const [stepTitle, description] = topic.steps[step];
            const last = step + 1 === topic.steps.length;
            const asset = topic.id === 'explore' && step === 1 ? 'players' : topic.id === 'emblems' && step === 2 ? 'emblem-precision' : topicAssets[topic.id];
            dialog.innerHTML = exit + heading(topic.title) +
                (!contextual && !options?.previewOnly ? control('live', 'Walk me through it', true) : '') +
                `<div class="ppTutorialStep ${direction}"><p class="muted" aria-live="polite">Step ${step + 1} of ${topic.steps.length}</p><h4>${esc(stepTitle)}</h4>
        ${asset && !contextual ? `<figure><img src="./assets/guide/${asset}.webp" alt="Example PlayPrint screen"><figcaption>Example screen</figcaption></figure>` : ''}
        <p>${esc(description)}</p></div>` +
                `<div class="pp-dialog__actions">${contextual ? control('whole', 'Full guide') + control('close', 'Done', true) :
                    control(step ? 'previous' : 'menu', step ? 'Back' : 'All topics') + control(last ? 'done' : 'next', last ? 'Done' : 'Next', true)}</div>`;
            dialog.querySelector('img')?.addEventListener('error', event => event.target.closest('figure')?.remove(), { once: true });
            direction = '';
        }
        else {
            const seen = seenTopics();
            const groups = [...new Set(tutorialTopics.map(t => t.group))];
            dialog.innerHTML = exit + heading(title) +
                `<p class="ppGuideCompletion">${seen.size} of ${tutorialTopics.length} lessons completed</p>
        <progress class="ppGuideProgress" value="${seen.size}" max="${tutorialTopics.length}" aria-label="Lessons completed"></progress>` +
                (options?.previewOnly ? '' : control('resume', 'Resume guided tour', true)) +
                '<div class="ppTutorialLibrary">' + groups.map(group => `<section class="ppTutorialGroup"><h4>${esc(group)}</h4><ul>${tutorialTopics.filter(t => t.group === group).map(t => `<li><button type="button" class="pp-button pp-button--secondary" data-help-topic="${esc(t.id)}">${esc(t.title)}${seen.has(t.id) ? ' <small>✓</small>' : ''}</button></li>`).join('')}</ul></section>`).join('') + '</div>' +
                (options?.previewOnly ? '' : control('restart-tour', 'Restart guided tour'));
        }
        const target = focus ? Array.from(dialog.querySelectorAll('[data-help-topic]')).find(b => b.dataset.helpTopic === focus) : null;
        (target || dialog.querySelector('#ppTutorialHeading'))?.focus({ preventScroll: false });
        focus = undefined;
    }
    dialog.onclick = event => {
        const button = event.target.closest('button');
        if (!button)
            return;
        if (button.dataset.helpTopic) {
            const selected = tutorialFor(button.dataset.helpTopic);
            if (!selected)
                return;
            contextual = false;
            if (selected.id === 'welcome') {
                dialog.onclick = null;
                renderWelcomeTour(dialog, opener, false, options?.previewOnly);
                return;
            }
            topic = selected;
            step = 0;
            render();
            return;
        }
        switch (button.dataset.helpAction) {
            case 'live':
                if (topic)
                    launch(topic.id);
                return;
            case 'resume': {
                const id = resume().topic;
                launch(id && tutorialFor(id) ? id : 'welcome', false);
                return;
            }
            case 'restart-tour':
                reset = true;
                break;
            case 'whole':
                contextual = false;
                step = 0;
                break;
            case 'next':
                if (topic && step + 1 < topic.steps.length) {
                    step++;
                    direction = 'ppTutorialStep--forward';
                }
                break;
            case 'previous':
                if (step > 0) {
                    step--;
                    direction = 'ppTutorialStep--back';
                }
                break;
            case 'done':
                if (topic) {
                    writePref(seenKey, [...seenTopics().add(topic.id)]);
                    focus = topic.id;
                }
                topic = undefined;
                break;
            case 'menu':
                focus = topic?.id;
                topic = undefined;
                break;
            case 'back':
                reset = false;
                break;
            case 'confirm-reset':
                writePref(seenKey, []);
                writePref(contextKey, []);
                writePref(resumeKey, {});
                writePref(welcomeKey, false);
                welcomeGuidePending = false;
                launch('welcome');
                return;
            case 'close':
                dialog.close();
                return;
            default: return;
        }
        render();
    };
    const contextHost = opener?.parentElement?.parentElement;
    dialog.addEventListener('close', () => {
        if (opened)
            writePref(contextKey, [...seenContext().add(opened)].slice(-150));
        options?.onClose?.();
        if (opener?.isConnected)
            opener.focus();
        else if (opened && contextHost?.isConnected) {
            const anchor = contextHost.querySelector('h2, h3, input, button');
            if (anchor && !anchor.matches('button,input'))
                anchor.tabIndex = -1;
            anchor?.focus({ preventScroll: true });
        }
    }, { once: true });
    render();
}
// Route through real, non-publishing app navigation. Review navigation retains
// the app’s existing draft handling; no guide step clicks a submit/follow control.
function enterGuideStep(step) {
    if (!step.entry)
        return;
    // Guest readers can read guidance without programmatically opening account gates.
    if (session.guest && (step.entry === 'profile' || step.entry === 'review'))
        return;
    const currentSection = document.querySelector('.profileScreen .sectionhead h2')?.textContent;
    const correctSection = step.section && currentSection === (step.section === 'Playprint' ? 'My PlayPrint' : step.section);
    const nav = document.querySelector('[data-shell="' + step.entry + '"]');
    if (nav && (!nav.hasAttribute('aria-current') ||
        (step.entry === 'profile' && !correctSection && !document.querySelector('.profileview [data-section]'))))
        navigateShell(step.entry);
    if (step.friendsFeed) {
        const friends = document.querySelector('[data-64=feed][data-id=Friends]');
        if (friends && friends.getAttribute('aria-pressed') !== 'true')
            friends.click();
    }
    if (step.search) {
        const query = document.querySelector('#pp651query');
        if (query?.closest('[hidden]'))
            document.querySelector('[data-explore-search-open]')?.click();
        const tab = document.querySelector('[data-651tab="' + (step.search === 'users' ? 'Users' : 'Games') + '"]');
        if (tab && !tab.classList.contains('chosen'))
            tab.click();
    }
    if (step.section && !correctSection) {
        document.querySelector('.profileview [data-section="' + step.section + '"]')?.click();
    }
    if (step.section === 'Play Activity') {
        const journal = document.querySelector('[data-64=tab][data-id=Journal]');
        if (journal && !journal.classList.contains('chosen'))
            journal.click();
    }
}
let welcomeGuidePending = false;
export function startPendingWelcomeGuide() {
    if (!welcomeGuidePending)
        return;
    welcomeGuidePending = false;
    showWalkthrough(guidedTour, {
        enter: enterGuideStep, onStepDone: markGuideContext, progress: step => writePref(resumeKey, { topic: 'welcome', step }),
        backToVisual: () => showHelpTutorials(undefined, { topicId: 'welcome' }),
        onComplete: () => { writePref(resumeKey, {}); writePref(seenKey, [...seenTopics().add('welcome')]); },
    });
}
const welcomePreviews = [
    ['profile', 'Your player profile', 'Make your profile a home for the games and moments that matter to you.'],
    ['playprint', 'Personal PlayPrint', 'See what you value most in the games you review.'],
    ['rankings', 'Game rankings and tier lists', 'Rank the games you’ve played and make your own tier lists.'],
    ['shelf', 'Game Shelf', 'Keep favorite games together in collections you can revisit.'],
    ['journal', 'Gaming Journal', 'Save notes and look back on your play activity.'],
    ['achievements', 'Levels and achievements', 'See your milestones as your gaming history grows.'],
    ['emblem', 'Profile emblem editor', 'Design a profile icon that feels like yours.'],
    ['review', 'Game reviews', 'Rate your experience and share what stood out.'],
    ['home', 'Friends and community', 'See what friends are playing and discover more reviews.'],
];
export function showWelcomeTour(opener, onboarding = true) {
    if ((onboarding && !opener?.isConnected) || document.querySelector('dialog[open]') || readPref(welcomeKey, false))
        return;
    renderWelcomeTour(v61dialog(''), opener, onboarding);
}
function renderWelcomeTour(dialog, opener, onboarding, previewOnly = false) {
    dialog.classList.add('pp-dialog', 'ppTutorialDialog', 'ppWelcomeTour');
    dialog.setAttribute('aria-labelledby', 'ppWelcomeTourHeading');
    dialog.innerHTML = `<button type="button" class="ppWalkthroughClose pp-button pp-button--icon" data-welcome-choice="independent" aria-label="Close welcome">×</button>
    <h3 id="ppWelcomeTourHeading" class="pp-dialog__heading" tabindex="-1">Welcome to PlayPrint</h3>
    <p class="pp-dialog__message">Discover your gaming identity.</p>
    <div class="ppGuidePreviewRail" aria-label="PlayPrint features" tabindex="0">${welcomePreviews.map(([file, title, copy]) => `<figure><img src="./assets/guide/${file}.webp" alt="${esc(title)}"${file === 'profile' ? '' : ' loading="lazy"'}><figcaption><strong>${esc(title)}</strong><p>${esc(copy)}</p></figcaption></figure>`).join('')}</div>
    <div class="ppWelcomeDots" aria-label="Choose a feature">${welcomePreviews.map(([, title], i) => `<button type="button" data-welcome-slide="${i}" aria-label="${esc(title)}" aria-current="${i === 0}"></button>`).join('')}</div>
    <div class="pp-dialog__actions">
    ${previewOnly ? '' : '<button type="button" class="pp-button pp-button--primary" data-welcome-choice="guided">Walk me through it</button>'}
    <button type="button" class="pp-button pp-button--secondary" data-welcome-choice="later">Maybe later</button></div>`;
    const rail = dialog.querySelector('.ppGuidePreviewRail');
    const dots = [...dialog.querySelectorAll('[data-welcome-slide]')];
    rail.addEventListener('scroll', () => {
        const current = Math.round(rail.scrollLeft / Math.max(1, rail.clientWidth));
        dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === current)));
    }, { passive: true });
    dots.forEach((dot, i) => dot.addEventListener('click', () => rail.scrollTo({
        left: i * rail.clientWidth,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })));
    dialog.querySelector('#ppWelcomeTourHeading')?.focus();
    dialog.addEventListener('click', event => {
        const choice = event.target.closest('[data-welcome-choice]')?.dataset.welcomeChoice;
        if (!choice)
            return;
        if (onboarding)
            welcomeGuidePending = choice === 'guided';
        else if (choice === 'guided') {
            replaceBrowserOverlayOnNextRoute(dialog);
            dialog.close();
            showWalkthrough(guidedTour, {
                opener, enter: enterGuideStep, onStepDone: markGuideContext,
                backToVisual: () => showHelpTutorials(opener, { topicId: 'welcome' }),
                progress: step => writePref(resumeKey, { topic: 'welcome', step }),
                onComplete: () => { writePref(resumeKey, {}); writePref(seenKey, [...seenTopics().add('welcome')]); },
            });
            return;
        }
        dialog.close();
    });
    dialog.addEventListener('close', () => {
        if (!previewOnly)
            writePref(welcomeKey, true);
        if (onboarding && opener?.isConnected)
            opener.click();
        else if (opener?.isConnected)
            opener.focus();
    }, { once: true });
}
