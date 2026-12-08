const pullSlop = 9;
export const homeBottomRevealThreshold = 64;
const releaseThreshold = homeBottomRevealThreshold - 10;
const pullText = 'Pull for more reviews';
const releaseText = 'Release to reveal';
const buttonSelector = '[data-home-bottom-reveal]';
const skip = 'button, a, input, select, textarea, dialog, [contenteditable]:not([contenteditable="false"]), [draggable="true"], [data-v6drag], [data-pull-refresh-ignore]';
export function homeBottomRevealMarkup(ready, complete) {
    if (ready)
        return '<div class="ppHomeBottomReveal" data-home-bottom-slot><button type="button" class="ppHomeBottomRevealButton" aria-label="Reveal more reviews" ' +
            'data-home-bottom-reveal><span aria-hidden="true">' + pullText + '</span></button><span class="pp6112sr" data-home-bottom-announcement aria-live="polite"></span></div>';
    return complete ? '<p class="ppHomeBottomCaughtUp muted" data-home-bottom-caught-up role="status">You’re all caught up.</p>' : '';
}
/** Movement follows the finger initially, then resistance increases continuously. */
export function homeBottomRevealTravel(distance) {
    const wanted = Math.max(0, distance - pullSlop);
    return wanted <= 10 ? wanted : 10 - 10 * Math.expm1(-(wanted - 10) / 18);
}
/** Bind once per feed mount. State is not stored on DOM rerenders, and only
 * the injected reveal handles app state, rendering and scroll position. */
export function attachHomeBottomReveal({ root, isReady, reveal, scroller }) {
    const doc = root.ownerDocument;
    const view = doc.defaultView;
    const reduced = view.matchMedia('(prefers-reduced-motion: reduce)');
    let active;
    let busy = false;
    let dead = false;
    const scrollNode = () => scroller?.() ?? doc.scrollingElement ?? doc.documentElement;
    const readySlot = () => !dead && !busy && root.isConnected && isReady() && root.querySelector(buttonSelector)
        ? root.querySelector('[data-home-bottom-slot]') : null;
    function atBottom() {
        const scroll = scrollNode();
        return Math.max(0, scroll.scrollHeight - scroll.clientHeight) - Math.max(0, scroll.scrollTop) <= 2;
    }
    function nestedScroller(target) {
        const outer = scrollNode();
        for (let node = target; node && node !== root && node !== outer; node = node.parentElement) {
            const style = view.getComputedStyle(node);
            if (style.touchAction === 'none' ||
                (node.scrollHeight > node.clientHeight + 2 && /auto|scroll/.test(style.overflowY)) ||
                (node.scrollWidth > node.clientWidth + 2 && /auto|scroll/.test(style.overflowX)))
                return true;
        }
        return false;
    }
    function paint(slot, phase, distance = 0) {
        if (phase === 'idle') {
            delete slot.dataset.bottomPhase;
            delete slot.dataset.bottomSnap;
            slot.style.removeProperty('--pp-bottom-distance');
            slot.style.removeProperty('--pp-bottom-visibility');
        }
        else {
            slot.dataset.bottomPhase = phase;
            const travel = reduced.matches ? 0 : homeBottomRevealTravel(distance);
            slot.style.setProperty('--pp-bottom-distance', travel.toFixed(1) + 'px');
            slot.style.setProperty('--pp-bottom-visibility', Math.min(1, travel / 18).toFixed(2));
        }
        const label = slot.querySelector(buttonSelector + ' span');
        const announcement = slot.querySelector('[data-home-bottom-announcement]');
        const message = phase === 'armed' ? releaseText : pullText;
        if (label && label.textContent !== message)
            label.textContent = message;
        if (announcement) {
            const live = phase === 'armed' ? releaseText : '';
            if (announcement.textContent !== live)
                announcement.textContent = live;
        }
    }
    function cancel() {
        const pull = active;
        active = undefined;
        if (pull?.claimed)
            paint(pull.slot, 'idle');
    }
    function commit(slot) {
        if (slot !== readySlot() || !atBottom())
            return;
        busy = true;
        // A server/DOM rerender will normally replace the slot; the lease also
        // prevents a second click generated in the same pointer turn.
        try {
            reveal();
        }
        finally {
            queueMicrotask(() => { busy = false; });
        }
    }
    function start(event) {
        if (event.touches.length !== 1) {
            cancel();
            return;
        }
        const slot = readySlot();
        const target = event.target;
        if (!slot || event.defaultPrevented || (view.visualViewport?.scale ?? 1) > 1.01 ||
            !(target instanceof view.Element) || target.closest(skip) || nestedScroller(target))
            return;
        const touch = event.touches[0];
        active = { id: touch.identifier, x: touch.clientX, y: touch.clientY, slot, claimed: false, armed: false, pulse: false };
    }
    function move(event) {
        const pull = active;
        if (!pull)
            return;
        if (event.touches.length !== 1 || pull.slot !== readySlot() || event.defaultPrevented) {
            cancel();
            return;
        }
        const touch = event.touches[0];
        if (touch.identifier !== pull.id) {
            cancel();
            return;
        }
        if (!atBottom()) {
            if (pull.claimed)
                cancel();
            else {
                pull.x = touch.clientX;
                pull.y = touch.clientY;
            }
            return;
        }
        const upward = pull.y - touch.clientY;
        const lateral = Math.abs(pull.x - touch.clientX);
        if (!pull.claimed) {
            if (Math.max(Math.abs(upward), lateral) < pullSlop)
                return;
            // Native scrolling may already own this stream on some mobile browsers.
            // Never fight it; pulling again or tapping the same pill is always available.
            if (upward <= lateral * 1.25 || !event.cancelable) {
                cancel();
                return;
            }
            pull.claimed = true;
        }
        if (!event.cancelable) {
            cancel();
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (pull.armed && upward < releaseThreshold) {
            cancel();
            return;
        }
        pull.armed ||= upward >= homeBottomRevealThreshold;
        if (pull.armed && !pull.pulse) {
            pull.pulse = true;
            if (!reduced.matches) {
                pull.slot.dataset.bottomSnap = '';
                try {
                    view.navigator.vibrate?.(8);
                }
                catch { /* Optional device haptics. */ }
            }
        }
        paint(pull.slot, pull.armed ? 'armed' : 'pulling', upward);
    }
    function end(event) {
        const pull = active;
        if (!pull || !Array.from(event.changedTouches).some(touch => touch.identifier === pull.id))
            return;
        cancel();
        if (!pull.claimed)
            return;
        if (event.cancelable)
            event.preventDefault();
        if (pull.armed)
            commit(pull.slot);
    }
    function click(event) {
        const slot = readySlot();
        if (!slot || !(event.target instanceof view.Element) || !event.target.closest(buttonSelector))
            return;
        // An explicit tap/keyboard action may occur slightly before the exact
        // document boundary if a fixed nav or large viewport is present.
        event.preventDefault();
        if (active)
            cancel();
        busy = true;
        try {
            reveal();
        }
        finally {
            queueMicrotask(() => { busy = false; });
        }
    }
    const passive = { passive: true };
    const cancelable = { passive: false };
    root.addEventListener('touchstart', start, passive);
    root.addEventListener('touchmove', move, cancelable);
    root.addEventListener('touchend', end, cancelable);
    root.addEventListener('touchcancel', cancel, passive);
    root.addEventListener('click', click);
    view.addEventListener('blur', cancel);
    return () => {
        dead = true;
        cancel();
        root.removeEventListener('touchstart', start);
        root.removeEventListener('touchmove', move);
        root.removeEventListener('touchend', end);
        root.removeEventListener('touchcancel', cancel);
        root.removeEventListener('click', click);
        view.removeEventListener('blur', cancel);
    };
}
