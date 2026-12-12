import { esc, v61dialog } from './dom.js';
import { readPref, writePref } from '../services/preferences.js';
import { tutorialFor, tutorialTopics } from './tutorial-topics.js';
const seenKey = 'playprint.tutorialSeen.v1';
const enabledKey = 'playprint.helpTipsEnabled.v1';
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
    const title = 'Help & Tutorials';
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
            dialog.innerHTML = heading(title) + `<label class="ppTutorialToggle"><input type="checkbox" data-help-tips ${readPref(enabledKey, true) ? 'checked' : ''}> Show helpful tips</label>` +
                '<div class="ppTutorialLibrary">' + groups.map(group => `<section class="ppTutorialGroup"><h4>${esc(group)}</h4><ul>${tutorialTopics.filter(t => t.group === group).map(t => `<li><button type="button" class="pp-button pp-button--secondary" data-help-topic="${esc(t.id)}">${esc(t.title)}${seen.has(t.id) ? ' <small>✓</small>' : ''}</button></li>`).join('')}</ul></section>`).join('') + '</div>' +
                `<div class="pp-dialog__actions">${control('reset', 'Reset progress')}${control('close', 'Close', true)}</div>`;
        }
        const target = focus ? Array.from(dialog.querySelectorAll('[data-help-topic]')).find(b => b.dataset.helpTopic === focus) : null;
        (target || dialog.querySelector('#ppTutorialHeading'))?.focus({ preventScroll: false });
        focus = undefined;
    }
    dialog.addEventListener('change', event => {
        const input = event.target;
        if (input.hasAttribute('data-help-tips'))
            writePref(enabledKey, input.checked);
    });
    dialog.onclick = event => {
        const button = event.target.closest('button');
        if (!button)
            return;
        if (button.dataset.helpTopic) {
            topic = tutorialFor(button.dataset.helpTopic);
            step = 0;
            render();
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
export function showWelcomeTour(opener) {
    const welcome = tutorialFor('welcome');
    if (!welcome || document.querySelector('dialog[open]') || readPref(welcomeKey, false))
        return;
    const dialog = v61dialog('');
    dialog.classList.add('pp-dialog', 'ppTutorialDialog', 'ppWelcomeTour');
    dialog.setAttribute('aria-labelledby', 'ppWelcomeTourHeading');
    let step = 0;
    function paint() {
        const [title, copy] = welcome.steps[step];
        const finished = step === welcome.steps.length - 1;
        dialog.innerHTML = `<img src="./icon.svg" alt="" width="48" height="48" class="ppTourMark">
      <h3 id="ppWelcomeTourHeading" class="pp-dialog__heading" tabindex="-1">${esc(title)}</h3>
      <p class="pp-dialog__message">${esc(copy)}</p>
      <p class="muted" aria-label="Step ${step + 1} of ${welcome.steps.length}">${step + 1} of ${welcome.steps.length}</p>
      <div class="pp-dialog__actions"><button type="button" class="pp-button pp-button--secondary" data-skip-tour>Skip tour</button>
      ${step ? '<button type="button" class="pp-button pp-button--secondary" data-back-tour>Back</button>' : ''}
      <button type="button" class="pp-button pp-button--primary" data-next-tour>${finished ? 'Done' : 'Next'}</button></div>`;
        dialog.querySelector('#ppWelcomeTourHeading')?.focus();
    }
    dialog.onclick = event => {
        const button = event.target.closest('button');
        if (!button)
            return;
        if (button.hasAttribute('data-skip-tour'))
            dialog.close();
        else if (button.hasAttribute('data-back-tour') && step) {
            step--;
            paint();
        }
        else if (button.hasAttribute('data-next-tour')) {
            if (++step < welcome.steps.length)
                paint();
            else {
                writePref(seenKey, [...seenTopics().add('welcome')]);
                dialog.close();
            }
        }
    };
    dialog.addEventListener('close', () => {
        writePref(welcomeKey, true);
        const next = opener.parentElement?.querySelector('[data-663start]');
        opener.remove();
        next?.focus();
    }, { once: true });
    paint();
}
