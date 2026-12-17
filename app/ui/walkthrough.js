import { esc } from './dom.js';
let stopActive;
export function showWalkthrough(steps, options = {}) {
    if (!steps.length)
        return;
    stopActive?.();
    let index = Math.min(steps.length - 1, Math.max(0, options.initialStep || 0)), frame = 0, ended = false;
    let waitTimer = 0, scrollTarget, arrived = false;
    let anchor;
    const stage = document.createElement('section');
    stage.className = 'ppWalkthrough pp-dialog';
    stage.setAttribute('aria-label', 'PlayPrint guided walkthrough');
    const spotlight = document.createElement('div');
    spotlight.className = 'ppWalkthroughSpotlight';
    spotlight.setAttribute('aria-hidden', 'true');
    spotlight.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path pathLength="1" d="M15 17 C26 4 47 1 68 5 C87 9 98 27 97 48 C97 74 83 94 59 96 C30 100 5 83 3 56 C0 37 9 22 22 12"/></svg>';
    const marker = document.createElement('div');
    marker.className = 'ppWalkthroughMarker';
    marker.setAttribute('aria-hidden', 'true');
    marker.innerHTML = '<svg><path pathLength="1" /></svg>';
    const arrow = marker.querySelector('path');
    document.body.append(spotlight, marker, stage);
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
        if (marker.parentElement !== host)
            host.append(marker);
        const target = steps[index].targets.flatMap(selector => Array.from(host.querySelectorAll(selector))).find(node => {
            const r = node.getBoundingClientRect();
            return node.getClientRects().length > 0 && r.width > 0 && r.height > 0;
        });
        if (target && scrollTarget !== target) {
            scrollTarget = target;
            const rect = target.getBoundingClientRect();
            const top = viewport?.offsetTop || 0;
            if (rect.bottom > top + (viewport?.height || innerHeight) - 55 || rect.top < top + 12) {
                target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
            }
        }
        if (anchor !== target) {
            anchor?.removeAttribute('data-guide-highlight');
            anchor = target;
            anchor?.setAttribute('data-guide-highlight', '');
        }
        const rect = target?.getBoundingClientRect();
        spotlight.hidden = !rect;
        if (rect) {
            const top = viewport?.offsetTop || 0;
            stage.hidden = false;
            const viewBottom = top + (viewport?.height || innerHeight);
            const nav = document.querySelector('.shellnav')?.getBoundingClientRect();
            const safeBottom = nav && nav.top > top && nav.width > innerWidth * .55 ? Math.min(nav.top, viewBottom) : viewBottom;
            stage.classList.remove('ppWalkthrough--compressed');
            stage.style.setProperty('--guide-visible-height', Math.max(90, safeBottom - top - 24) + 'px');
            const height = stage.offsetHeight;
            const availableAbove = rect.top - top - 32, availableBelow = safeBottom - rect.bottom - 32;
            const above = availableBelow < height && availableAbove > availableBelow;
            const space = Math.max(74, above ? availableAbove : availableBelow);
            const shownHeight = Math.min(height, space);
            if (shownHeight < height)
                stage.classList.add('ppWalkthrough--compressed');
            stage.classList.add('ppWalkthrough--positioned');
            stage.style.setProperty('--guide-position', Math.max(top + 8, above ? rect.top - shownHeight - 20 : rect.bottom + 20) + 'px');
            stage.style.setProperty('--guide-visible-height', shownHeight + 'px');
            Object.assign(spotlight.style, { left: rect.left - 6 + 'px', top: rect.top - 6 + 'px',
                width: rect.width + 12 + 'px', height: rect.height + 12 + 'px' });
            const guideRect = stage.getBoundingClientRect();
            const startX = Math.max(guideRect.left + 10, Math.min(guideRect.right - 10, rect.left + rect.width / 2 + 45));
            const startY = above ? guideRect.bottom : guideRect.top;
            const endX = rect.left + rect.width / 2, endY = above ? rect.top - 6 : rect.bottom + 6;
            const tailY = endY + (above ? -8 : 8);
            arrow.setAttribute('d', `M${startX},${startY} Q${startX - 6},${endY + (above ? -28 : 28)} ${endX},${endY} m-9,${tailY - endY} l9,${endY - tailY} l7,${tailY - endY}`);
            marker.hidden = false;
            const availability = stage.querySelector('[data-walk-availability]');
            if (availability)
                availability.hidden = true;
            const next = stage.querySelector('[data-walk-action="next"]');
            if (next)
                next.hidden = false;
            const fallback = stage.querySelector('[data-walk-action="visual"]');
            if (fallback)
                fallback.hidden = true;
            if (!arrived) {
                arrived = true;
                stage.querySelector('h3')?.focus({ preventScroll: true });
            }
        }
        else {
            marker.hidden = true;
            if (dialog)
                stage.hidden = true;
        }
        stage.style.setProperty('--guide-viewport-bottom', Math.max(0, innerHeight - (viewport?.height || innerHeight) - (viewport?.offsetTop || 0)) + 'px');
    }
    function schedule() { if (!frame && !ended)
        frame = requestAnimationFrame(position); }
    function paint() {
        const step = steps[index], last = index + 1 === steps.length;
        if (waitTimer)
            clearTimeout(waitTimer);
        options.progress?.(index);
        arrived = false;
        scrollTarget = undefined;
        step.prepare?.();
        stage.hidden = true;
        const detail = step.detail?.();
        stage.innerHTML = `<button type="button" class="ppWalkthroughClose pp-button pp-button--icon" data-walk-action="exit" aria-label="Exit walkthrough">×</button>
      <p class="muted ppWalkthroughProgress" aria-live="polite">Step ${index + 1} of ${steps.length}</p>
      <h3 class="pp-dialog__heading" tabindex="-1">${esc(step.title)}</h3><p class="pp-dialog__message">${esc(step.copy)}</p>
      ${detail ? `<div class="ppWalkthroughDetail"><strong>${esc(detail.game)}</strong><small>Calculated score: ${esc(detail.score)}</small>${detail.note ? `<p>${esc(detail.note)}</p>` : ''}</div>` : ''}
      <p class="muted" data-walk-reminder hidden aria-live="polite">Try the highlighted action before continuing.</p>
      <p class="muted ppWalkthroughAvailability" data-walk-availability hidden>${esc(step.unavailable || 'This part isn’t available here right now. Return to the visual guide or close this walkthrough.')}</p>
      <div class="pp-dialog__actions">${index ? '<button type="button" class="pp-button pp-button--secondary" data-walk-action="back">Back</button>' : ''}
      ${options.backToVisual ? '<button type="button" class="pp-button pp-button--secondary" data-walk-action="visual" hidden>Visual guide</button>' : ''}
      ${step.alternative ? `<button type="button" class="pp-button pp-button--secondary" data-walk-action="alternative">${esc(step.alternative)}</button>` : ''}
      <button type="button" class="pp-button pp-button--primary" data-walk-action="next">${last ? 'Done' : 'Next'}</button></div>`;
        options.enter?.(step);
        position();
        waitTimer = window.setTimeout(() => {
            if (arrived || ended)
                return;
            stage.hidden = false;
            stage.classList.remove('ppWalkthrough--positioned');
            stage.querySelector('[data-walk-availability]').hidden = false;
            stage.querySelector('[data-walk-action="next"]').hidden = true;
            const fallback = stage.querySelector('[data-walk-action="visual"]');
            if (fallback)
                fallback.hidden = false;
            stage.querySelector('h3')?.focus({ preventScroll: true });
        }, 2200);
    }
    function close() {
        if (ended)
            return;
        ended = true;
        stopActive = undefined;
        observer.disconnect();
        if (frame)
            cancelAnimationFrame(frame);
        clearTimeout(waitTimer);
        window.removeEventListener('resize', schedule);
        window.removeEventListener('scroll', schedule, true);
        viewport?.removeEventListener('resize', schedule);
        viewport?.removeEventListener('scroll', schedule);
        document.removeEventListener('keydown', key);
        anchor?.removeAttribute('data-guide-highlight');
        stage.remove();
        spotlight.remove();
        marker.remove();
        document.dispatchEvent(new Event('playprint:walkthrough-closed'));
        (options.opener?.isConnected ? options.opener : document.querySelector('[data-help-tutorials]'))?.focus();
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
        if (action === 'visual') {
            close();
            options.backToVisual?.();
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
        if (action === 'next' && steps[index].ready && !steps[index].ready()) {
            stage.querySelector('[data-walk-reminder]').hidden = false;
            return;
        }
        options.onStepDone?.(steps[index]);
        if (index + 1 < steps.length) {
            index++;
            paint();
            return;
        }
        if (action === 'next' || action === 'alternative')
            options.onComplete?.();
        close();
    });
    const observer = new MutationObserver(records => {
        if (records.some(record => record.target !== stage && record.target !== spotlight && record.target !== marker &&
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
    paint();
}
