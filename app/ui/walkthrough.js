import { esc } from './dom.js';
let stopActive;
export function showWalkthrough(steps, options = {}) {
    if (!steps.length)
        return;
    stopActive?.();
    let index = 0, frame = 0, ended = false;
    let anchor;
    const stage = document.createElement('section');
    stage.className = 'ppWalkthrough pp-dialog';
    stage.setAttribute('aria-label', 'PlayPrint guided walkthrough');
    const spotlight = document.createElement('div');
    spotlight.className = 'ppWalkthroughSpotlight';
    spotlight.setAttribute('aria-hidden', 'true');
    document.body.append(spotlight, stage);
    const viewport = window.visualViewport;
    function position() {
        frame = 0;
        if (ended)
            return;
        const dialog = document.querySelector('dialog[open]:not(.ppTutorialDialog)');
        const host = dialog || document.body;
        if (stage.parentElement !== host)
            host.append(stage);
        if (spotlight.parentElement !== host)
            host.append(spotlight);
        const target = steps[index].targets.flatMap(selector => Array.from(host.querySelectorAll(selector))).find(node => {
            const r = node.getBoundingClientRect();
            return node.getClientRects().length > 0 && r.width > 0 && r.height > 0 &&
                r.bottom > (viewport?.offsetTop || 0) && r.top < (viewport?.offsetTop || 0) + (viewport?.height || innerHeight);
        });
        if (anchor !== target) {
            anchor?.removeAttribute('data-guide-highlight');
            anchor = target;
            anchor?.setAttribute('data-guide-highlight', '');
        }
        const rect = target?.getBoundingClientRect();
        spotlight.hidden = !rect;
        if (rect) {
            Object.assign(spotlight.style, { left: rect.left - 4 + 'px', top: rect.top - 4 + 'px',
                width: rect.width + 8 + 'px', height: rect.height + 8 + 'px' });
        }
        const availability = stage.querySelector('[data-walk-availability]');
        if (availability)
            availability.hidden = !!rect;
        const route = stage.querySelector('[data-walk-action="route"]');
        if (route)
            route.hidden = !!rect || !options.enter || !steps[index].entry || !!dialog;
        const focusTarget = stage.querySelector('[data-walk-action="focus"]');
        if (focusTarget)
            focusTarget.hidden = !target?.matches('button, input, select, textarea, a[href], [tabindex]');
        stage.classList.toggle('ppWalkthrough--top', Boolean(rect && rect.top > innerHeight * .56));
        stage.style.setProperty('--guide-viewport-bottom', Math.max(0, innerHeight - (viewport?.height || innerHeight) - (viewport?.offsetTop || 0)) + 'px');
    }
    function schedule() { if (!frame && !ended)
        frame = requestAnimationFrame(position); }
    function paint() {
        const step = steps[index], last = index + 1 === steps.length;
        stage.innerHTML = `<button type="button" class="ppWalkthroughClose pp-button pp-button--icon" data-walk-action="exit" aria-label="Exit walkthrough">×</button>
      <p class="muted ppWalkthroughProgress" aria-live="polite">Step ${index + 1} of ${steps.length}</p>
      <h3 class="pp-dialog__heading" tabindex="-1">${esc(step.title)}</h3><p class="pp-dialog__message">${esc(step.copy)}</p>
      <p class="muted ppWalkthroughAvailability" data-walk-availability hidden>The suggested control is not on this screen. Open the relevant page, or skip this step.</p>
      <div class="pp-dialog__actions"><button type="button" class="pp-button pp-button--secondary" data-walk-action="focus" hidden>Focus control</button><button type="button" class="pp-button pp-button--secondary" data-walk-action="route" hidden>Go to screen</button>${index ? '<button type="button" class="pp-button pp-button--secondary" data-walk-action="back">Back</button>' : ''}
      <button type="button" class="pp-button pp-button--secondary" data-walk-action="skip">Skip step</button>
      <button type="button" class="pp-button pp-button--primary" data-walk-action="next">${last ? 'Done' : 'Next'}</button></div>`;
        position();
        stage.querySelector('h3')?.focus({ preventScroll: true });
    }
    function close() {
        if (ended)
            return;
        ended = true;
        stopActive = undefined;
        observer.disconnect();
        if (frame)
            cancelAnimationFrame(frame);
        window.removeEventListener('resize', schedule);
        window.removeEventListener('scroll', schedule, true);
        viewport?.removeEventListener('resize', schedule);
        viewport?.removeEventListener('scroll', schedule);
        document.removeEventListener('keydown', key);
        anchor?.removeAttribute('data-guide-highlight');
        stage.remove();
        spotlight.remove();
        (options.opener?.isConnected ? options.opener : document.querySelector('[data-help-guide]'))?.focus();
    }
    function key(event) {
        if (event.key === 'Escape' && !event.defaultPrevented &&
            (stage.contains(document.activeElement) || !document.querySelector('dialog[open]'))) {
            event.preventDefault();
            close();
        }
    }
    stage.addEventListener('click', event => {
        const action = event.target.closest('[data-walk-action]')?.dataset.walkAction;
        if (!action)
            return;
        event.stopPropagation();
        if (action === 'route') {
            options.enter?.(steps[index]);
            position();
            stage.querySelector('h3')?.focus();
            return;
        }
        if (action === 'focus') {
            anchor?.focus();
            return;
        }
        if (action === 'exit') {
            close();
            return;
        }
        if (action === 'back') {
            index--;
            paint();
            return;
        }
        if (index + 1 < steps.length) {
            index++;
            paint();
            return;
        }
        if (action === 'next')
            options.onComplete?.();
        close();
    });
    const observer = new MutationObserver(records => {
        if (records.some(record => record.target !== stage && record.target !== spotlight &&
            !stage.contains(record.target)))
            schedule();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'open'] });
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    viewport?.addEventListener('resize', schedule);
    viewport?.addEventListener('scroll', schedule);
    document.addEventListener('keydown', key);
    stopActive = close;
    options.enter?.(steps[0]);
    paint();
}
