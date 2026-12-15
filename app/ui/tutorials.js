import { session } from '../services/runtime.js';
import { esc, v61dialog } from './dom.js';
import { readPref, writePref } from '../services/preferences.js';
import { contextualStep, guidedTour } from './guide-steps.js';
import { showWalkthrough } from './walkthrough.js';
import { tutorialFor, tutorialTopics } from './tutorial-topics.js';
const seenKey = 'playprint.tutorialSeen.v1';
const contextKey = 'playprint.tutorialContextSeen.v1';
const welcomeKey = 'playprint.welcomeTourSeen.v1';
const contextID = (topic, step) => `${topic}:${step}`;
function seenContext() {
    const stored = readPref(contextKey, []);
    return new Set(Array.isArray(stored) ? stored.filter(x => typeof x === 'string').slice(-150) : []);
}
export function hasSeenContext(topic, step) {
    return seenTopics().has(topic) || seenContext().has(contextID(topic, step));
}
function seenTopics() {
    const seen = readPref(seenKey, []);
    return new Set(Array.isArray(seen) ? seen.filter((value) => typeof value === 'string' && Boolean(tutorialFor(value))) : []);
}
export function showHelpTutorials(opener, options) {
    if (document.querySelector('dialog[open]'))
        return;
    const dialog = v61dialog('');
    dialog.classList.add('pp-dialog', 'ppTutorialDialog');
    let topic = tutorialFor(options?.topicId || '');
    let step = Math.min(Math.max(options?.step || 0, 0), (topic?.steps.length || 1) - 1);
    let contextual = Boolean(options?.contextual && topic);
    const opened = contextual ? contextID(topic.id, step) : undefined;
    let reset = false;
    let focus;
    const control = (value, label, primary = false) => `<button type="button" class="pp-button pp-button--${primary ? 'primary' : 'secondary'}" data-help-action="${value}">${label}</button>`;
    const title = 'PlayPrint Guide';
    const heading = (value) => `<h3 class="pp-dialog__heading" id="ppTutorialHeading" tabindex="-1">${esc(value)}</h3>`;
    dialog.setAttribute('aria-labelledby', 'ppTutorialHeading');
    function render() {
        if (reset) {
            dialog.innerHTML = heading('Reset tutorial progress?') +
                '<p class="pp-dialog__message">This clears the progress shown in Help & Tutorials on this device. It won’t change your reviews, settings, or update announcements.</p>' +
                `<div class="pp-dialog__actions">${control('back', 'Cancel')}${control('confirm-reset', 'Reset progress', true)}</div>`;
        }
        else if (topic) {
            const [stepTitle, description] = topic.steps[step];
            const last = step + 1 === topic.steps.length;
            dialog.innerHTML = heading(topic.title) +
                `<div class="ppTutorialStep"><p class="muted">Step ${step + 1} of ${topic.steps.length}</p><h4>${esc(stepTitle)}</h4><p>${esc(description)}</p></div>` +
                `<div class="pp-dialog__actions">${contextual ? control('whole', 'Full guide') + control('close', 'Done', true) :
                    control(step ? 'previous' : 'menu', step ? 'Back' : 'All topics') + control(last ? 'done' : 'next', last ? 'Done' : 'Next', true)}</div>`;
        }
        else {
            const seen = seenTopics();
            const groups = [...new Set(tutorialTopics.map(t => t.group))];
            dialog.innerHTML = '<button type="button" class="ppWalkthroughClose pp-button pp-button--icon" data-help-action="close" aria-label="Close guide">×</button>' + heading(title) +
                '<div class="ppTutorialLibrary">' + groups.map(group => `<section class="ppTutorialGroup"><h4>${esc(group)}</h4><ul>${tutorialTopics.filter(t => t.group === group).map(t => `<li><button type="button" class="pp-button pp-button--secondary" data-help-topic="${esc(t.id)}">${esc(t.title)}${seen.has(t.id) ? ' <small>✓</small>' : ''}</button></li>`).join('')}</ul></section>`).join('') + '</div>' +
                `<div class="pp-dialog__actions">${control('reset', 'Reset progress')}${control('close', 'Close', true)}</div>`;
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
            const steps = selected.id === 'welcome' ? guidedTour :
                selected.steps.map(([title, copy]) => contextualStep(selected.id, title, copy));
            dialog.addEventListener('close', () => showWalkthrough(steps, {
                opener, enter: enterGuideStep,
                onComplete: () => writePref(seenKey, [...seenTopics().add(selected.id)]),
            }), { once: true });
            dialog.close();
            return;
        }
        switch (button.dataset.helpAction) {
            case 'whole':
                contextual = false;
                step = 0;
                break;
            case 'next':
                if (topic && step + 1 < topic.steps.length)
                    step++;
                break;
            case 'previous':
                if (step > 0)
                    step--;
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
            case 'reset':
                reset = true;
                break;
            case 'back':
                reset = false;
                break;
            case 'confirm-reset':
                writePref(seenKey, []);
                writePref(contextKey, []);
                reset = false;
                break;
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
    const nav = document.querySelector('.shellnav [data-shell="' + step.entry + '"]');
    if (nav && !nav.hasAttribute('aria-current'))
        nav.click();
    if (step.section) {
        // Only the fixed profile navigation destinations in GuideTarget are allowed.
        const target = document.querySelector('.profileview [data-section="' + step.section + '"]');
        if (target?.isConnected)
            target.click();
    }
}
let welcomeGuidePending = false;
export function startPendingWelcomeGuide() {
    if (!welcomeGuidePending)
        return;
    welcomeGuidePending = false;
    showWalkthrough(guidedTour, {
        enter: enterGuideStep, onComplete: () => writePref(seenKey, [...seenTopics().add('welcome')]),
    });
}
const welcomePreviews = [
    ['profile', 'A developed player profile'], ['playprint', 'Personal PlayPrint and levels'],
    ['rankings', 'Game rankings and tier lists'], ['shelf', 'Game Shelf'],
    ['journal', 'Gaming Journal and play activity'], ['achievements', 'Levels and achievements'],
    ['emblem', 'Profile emblem editor'], ['review', 'Game reviews'], ['home', 'Friends and community'],
];
export function showWelcomeTour(opener) {
    if (!opener.isConnected || document.querySelector('dialog[open]') || readPref(welcomeKey, false))
        return;
    const dialog = v61dialog('');
    dialog.classList.add('pp-dialog', 'ppTutorialDialog', 'ppWelcomeTour');
    dialog.setAttribute('aria-labelledby', 'ppWelcomeTourHeading');
    dialog.innerHTML = `<button type="button" class="ppWalkthroughClose pp-button pp-button--icon" data-welcome-choice="independent" aria-label="Close welcome">×</button>
    <h3 id="ppWelcomeTourHeading" class="pp-dialog__heading" tabindex="-1">Welcome to PlayPrint</h3>
    <p class="pp-dialog__message">See how a player’s reviews, rankings, Journal, and emblem come together. These are example screens, not posts or accounts in the live community.</p>
    <div class="ppGuidePreviewRail" aria-label="Example PlayPrint screens" tabindex="0">${welcomePreviews.map(([file, title]) => `<figure><img src="./assets/guide/${file}.webp" alt="${esc(title)}"${file === 'profile' ? '' : ' loading="lazy"'}><figcaption>${esc(title)}</figcaption></figure>`).join('')}</div>
    <div class="pp-dialog__actions"><button type="button" class="pp-button pp-button--secondary" data-welcome-choice="independent">Explore Independently</button>
    <button type="button" class="pp-button pp-button--primary" data-welcome-choice="guided">Guided Tour</button></div>`;
    dialog.querySelectorAll('img').forEach(img => img.addEventListener('error', () => img.closest('figure')?.remove(), { once: true }));
    dialog.querySelector('#ppWelcomeTourHeading')?.focus();
    dialog.addEventListener('click', event => {
        const choice = event.target.closest('[data-welcome-choice]')?.dataset.welcomeChoice;
        if (!choice)
            return;
        welcomeGuidePending = choice === 'guided';
        dialog.close();
    });
    dialog.addEventListener('close', () => {
        writePref(welcomeKey, true);
        if (opener.isConnected)
            opener.click();
    }, { once: true });
}
