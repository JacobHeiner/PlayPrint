import { shuffleIntent } from './card-shuffle.js';
export function coverTransform(offset, expanded) {
    return `translate(-50%,-50%) translateX(${offset * (expanded ? 66 : 9)}px) translateY(${Math.abs(offset) * (expanded ? 4 : 2)}px) rotateY(${expanded ? -Math.sign(offset) * 28 : 0}deg) rotate(${offset * (expanded ? 3 : 2)}deg) scale(${offset === 0 ? (expanded ? .69 : 1) : expanded ? .56 : .95})`;
}
export function bindCoverFlow(root, select, beforeAdvance) {
    const view = root.ownerDocument.defaultView;
    const reduced = () => view.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let active;
    let settling = false;
    let suppressUntil = 0;
    let lastTick = -Infinity;
    let stopNavigation;
    function navigateDot(stage, from, to) {
        if (!Number.isInteger(to) || to < 0 || stage.hasAttribute('data-cover-expanded'))
            return;
        cancelNavigation();
        if (from === to)
            return;
        const front = stage.querySelector('[data-card-shuffle-front]');
        const template = stage.querySelector(`template[data-cover-card="${to}"]`);
        if (!front || !template || reduced() || typeof front.animate !== 'function') {
            select(stage, to);
            return;
        }
        const preview = root.ownerDocument.createElement('div');
        preview.className = 'ppCoverDotPreview';
        preview.inert = true;
        preview.setAttribute('aria-hidden', 'true');
        preview.append(template.content.cloneNode(true));
        preview.querySelectorAll('[data-home-post]').forEach(node => node.removeAttribute('data-home-post'));
        stage.dataset.coverNavigating = '';
        stage.append(preview);
        const direction = Math.sign(to - from);
        const duration = 175 + Math.min(4, Math.abs(to - from)) * 18;
        const options = { duration, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' };
        const animations = [
            front.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-direction * 100}%)` }], options),
            preview.animate([{ transform: `translateX(${direction * 100}%)` }, { transform: 'translateX(0)' }], options),
        ];
        const cleanup = () => {
            animations.forEach(animation => animation.cancel());
            preview.remove();
            delete stage.dataset.coverNavigating;
            view.removeEventListener('blur', cancelNavigation);
        };
        stopNavigation = cleanup;
        view.addEventListener('blur', cancelNavigation);
        void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
            if (stopNavigation !== cleanup)
                return;
            stopNavigation = undefined;
            cleanup();
            if (stage.isConnected)
                select(stage, to);
        });
    }
    const buttons = (dots) => Array.from(dots.querySelectorAll('[data-cover-dot]'));
    const stageFor = (dots) => dots.closest('[data-home-review-stack]')?.querySelector('[data-card-shuffle]');
    function paint(drag, open) {
        drag.items.forEach((item, i) => {
            const d = i - drag.index;
            item.style.transform = coverTransform(d, open);
            item.style.zIndex = String(20 - Math.abs(d));
            item.style.opacity = open || Math.abs(d) < 3 ? '1' : '.6';
        });
        buttons(drag.dots).forEach((button, i) => button.toggleAttribute('data-cover-hover', open && i === drag.index));
    }
    function expand(drag) {
        if (active !== drag || drag.overlay || !drag.stage.isConnected || drag.stage.hasAttribute('data-card-shuffle-active'))
            return;
        const doc = root.ownerDocument;
        const overlay = doc.createElement('div');
        overlay.className = 'ppCoverFlow';
        overlay.inert = true;
        overlay.setAttribute('aria-hidden', 'true');
        drag.items = Array.from(drag.stage.querySelectorAll('template[data-cover-card]')).map(template => {
            const item = doc.createElement('div');
            item.append(template.content.cloneNode(true));
            item.querySelectorAll('[data-home-post]').forEach(node => node.removeAttribute('data-home-post'));
            overlay.append(item);
            return item;
        });
        if (drag.items.length < 2)
            return;
        drag.overlay = overlay;
        drag.stage.append(overlay);
        paint(drag, false);
        drag.stage.dataset.coverExpanded = '';
        overlay.getBoundingClientRect();
        try {
            drag.dots.setPointerCapture(drag.id);
        }
        catch { /* Pointer may have already ended. */ }
        paint(drag, true);
    }
    function finish(commit) {
        const drag = active;
        if (!drag)
            return;
        active = undefined;
        view.removeEventListener('pointerup', cancelOutside, true);
        view.removeEventListener('pointercancel', cancelOutside, true);
        view.removeEventListener('blur', cancelGesture);
        view.clearTimeout(drag.timer);
        if (!drag.overlay) {
            if (!commit)
                suppressUntil = performance.now() + 350;
            return;
        }
        suppressUntil = performance.now() + 450;
        settling = true;
        if (!commit)
            drag.index = drag.original;
        paint(drag, false);
        view.setTimeout(() => {
            settling = false;
            drag.overlay?.remove();
            delete drag.stage.dataset.coverExpanded;
            if (commit && drag.stage.isConnected && drag.index !== drag.original)
                select(drag.stage, drag.index);
        }, reduced() ? 0 : 240);
    }
    root.addEventListener('pointerdown', event => {
        if (active && !active.stage.isConnected)
            finish(false);
        if (active || settling || !event.isPrimary || event.button !== 0)
            return;
        const dots = event.target.closest('[data-cover-dots]');
        const stage = dots && stageFor(dots);
        if (!dots || !stage || (stage.hasAttribute('data-card-shuffle-active') || stage.hasAttribute('data-cover-navigating')))
            return;
        const all = buttons(dots);
        const original = all.findIndex(button => button.hasAttribute('aria-current'));
        if (original < 0)
            return;
        suppressUntil = 0;
        const drag = { dots, stage, id: event.pointerId, x: event.clientX, y: event.clientY, original, index: original,
            timer: 0, items: [], centers: all.map(button => { const b = button.getBoundingClientRect(); return b.left + b.width / 2; }) };
        active = drag;
        view.addEventListener('pointerup', cancelOutside, true);
        view.addEventListener('pointercancel', cancelOutside, true);
        view.addEventListener('blur', cancelGesture);
        drag.timer = view.setTimeout(() => expand(drag), 150);
    });
    root.addEventListener('pointermove', event => {
        const drag = active;
        if (!drag || drag.id !== event.pointerId)
            return;
        const intent = shuffleIntent(event.clientX - drag.x, event.clientY - drag.y);
        if (intent === 'vertical') {
            finish(false);
            return;
        }
        if (intent !== 'horizontal')
            return;
        expand(drag);
        if (!drag.overlay)
            return;
        const index = drag.centers.reduce((best, center, i) => Math.abs(center - event.clientX) < Math.abs(drag.centers[best] - event.clientX) ? i : best, 0);
        if (index === drag.index)
            return;
        drag.index = index;
        paint(drag, true);
        const now = performance.now();
        if (now - lastTick > 75) {
            lastTick = now;
            try {
                view.navigator.vibrate?.(8);
            }
            catch { /* Optional feedback. */ }
        }
    });
    for (const eventName of ['pointerup', 'pointercancel'])
        root.addEventListener(eventName, event => {
            if (event.pointerId === active?.id)
                finish(eventName === 'pointerup');
        });
    function cancelOutside(event) {
        if (event.pointerId === active?.id && event.target instanceof Node && !root.contains(event.target))
            finish(false);
    }
    function cancelGesture() { finish(false); }
    function cancelNavigation() {
        const stop = stopNavigation;
        stopNavigation = undefined;
        stop?.();
    }
    root.addEventListener('pointerleave', () => { if (active && !active.overlay)
        finish(false); });
    root.addEventListener('lostpointercapture', event => {
        if (event.pointerId === active?.id && event.target === active?.dots)
            finish(false);
    });
    root.addEventListener('keydown', event => {
        if (settling || active || event.key !== 'ArrowRight' || event.altKey || event.ctrlKey || event.metaKey)
            return;
        const dot = event.target.closest('[data-cover-dot][aria-current][aria-keyshortcuts]');
        const stage = dot && stageFor(dot);
        if (!stage || stage.hasAttribute('data-card-shuffle-active') || stage.hasAttribute('data-cover-expanded'))
            return;
        if (event.repeat) {
            event.preventDefault();
            return;
        }
        const open = beforeAdvance?.(stage);
        if (!open)
            return;
        event.preventDefault();
        void open.then(shown => {
            if (!stage.isConnected)
                return;
            if (shown)
                stage.querySelector('.ppContinueHandle')?.focus({ preventScroll: true });
            else
                select(stage, 0);
        });
    });
    root.addEventListener('click', event => {
        const button = event.target.closest('[data-cover-dot]');
        if (!button)
            return;
        if (settling || (event.detail && performance.now() < suppressUntil)) {
            event.preventDefault();
            return;
        }
        const dots = button.closest('[data-cover-dots]');
        const stage = dots && stageFor(dots);
        if (stage && dots && !stage.hasAttribute('data-card-shuffle-active')) {
            navigateDot(stage, buttons(dots).findIndex(item => item.hasAttribute('aria-current')), Number(button.dataset.coverDot));
        }
    });
}
