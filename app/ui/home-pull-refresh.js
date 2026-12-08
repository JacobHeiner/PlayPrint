const pullSlop = 7;
export const homePullRefreshThreshold = 82;
const releaseThreshold = homePullRefreshThreshold - 12;
const refreshFeedbackDeadline = 12_000;
const jackX = 120, jackY = 51;
const selectorsToSkip = 'dialog, input, select, textarea, [contenteditable]:not([contenteditable="false"]), [draggable="true"], [data-v6drag], [data-pull-refresh-ignore]';
const art = `
<svg class="ppPullRefreshArt" viewBox="0 0 240 185" aria-hidden="true" focusable="false">
  <g class="ppPullRefreshConsole">
    <rect x="83" y="5" width="74" height="49" rx="8" fill="#a9b9cd" stroke="#506780" stroke-width="2"/>
    <path d="M91 12h58v5H91z" fill="#5c718a"/>
    <rect x="106" y="0" width="27" height="21" rx="3" fill="#426fae" stroke="#26364e" stroke-width="2"/>
    <image href="./assets/playprint-symbol.png" x="114" y="2" width="11" height="15" preserveAspectRatio="xMidYMid meet"/>
    <path d="M84 41h72v7a6 6 0 0 1-6 6H90a6 6 0 0 1-6-6z" fill="#596f88"/>
    <rect x="112" y="45" width="16" height="8" rx="2.5" fill="#253649"/>
    <circle cx="93" cy="46" r="2" fill="#7be2d5"/>
    <rect x="91" y="25" width="37" height="3" rx="1.5" fill="#7b90a9"/>
    <rect x="91" y="32" width="29" height="3" rx="1.5" fill="#7b90a9"/>
    <rect x="137" y="24" width="13" height="12" rx="2" fill="#637b96"/>
  </g>
  <path class="ppPullRefreshCableOutline" fill="none" stroke-linecap="round" stroke-width="5"/>
  <path class="ppPullRefreshCable" fill="none" stroke-linecap="round" stroke-width="2.5"/>
  <rect class="ppPullRefreshPlug" x="-4" y="-3" width="8" height="7" rx="2" fill="#607c9d" stroke="#283c55" stroke-width="1.5"/>
  <g class="ppPullRefreshController">
    <g class="ppPullRefreshControllerBody"><g transform="scale(.8 1.1)">
      <path d="M-26-10Q-32-10-34-4l-5 15q-1 9 7 10 4 0 7-4l7-7h36l7 7q3 4 7 4 8-1 7-10L34-4q-2-6-8-6z" fill="#c6d1e0" stroke="#445c77" stroke-width="2"/>
      <path d="M-22-2h4v-4h5v4h4v5h-4v4h-5V3h-4z" fill="#3c506c"/>
      <circle cx="17" cy="2" r="3.2" fill="#2e8f81"/>
      <circle cx="25" cy="-3" r="3.2" fill="#337cc0"/>
      <path d="M-4 4h3m3 0h3" stroke="#677f9a" stroke-width="2" stroke-linecap="round"/>
      <path d="M-5-10h10" stroke="#2d4562" stroke-width="2.5" stroke-linecap="round"/>
    </g></g>
  </g>
  <path class="ppPullRefreshPop" d="M-9 0h-4m22 0h4M-6-5l-3-4m15 4 3-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  <g class="ppPullRefreshCheck" transform="translate(171 28)">
    <circle r="9" fill="#24834f"/>
    <path d="m-4 0 3 3 5-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg><div class="ppPullRefreshMessage" aria-hidden="true"></div>`;
function bounded(value, low, high) {
    return Math.max(low, Math.min(high, value));
}
function containsIndependentScroller(target, scroller, root) {
    for (let node = target; node && node !== scroller && node !== root; node = node.parentElement) {
        const style = root.ownerDocument.defaultView.getComputedStyle(node);
        if (style.touchAction === 'none' ||
            (node.scrollHeight > node.clientHeight + 2 && /auto|scroll/.test(style.overflowY)) ||
            (node.scrollWidth > node.clientWidth + 2 && /auto|scroll/.test(style.overflowX)))
            return true;
    }
    return false;
}
/** Capture only deliberate single-finger downward pulls at the very top of Home.
 * Mount once per app host; fills the flow slot after the Home carousel.
 * Never replaces feed items; the injected refresh handles real feed changes.
 */
export function attachHomePullRefresh({ root, isHome, refresh, onSettled, scroller }) {
    const doc = root.ownerDocument;
    const view = doc.defaultView;
    const motion = view.matchMedia('(prefers-reduced-motion: reduce)');
    const overlay = doc.createElement('div');
    overlay.className = 'ppPullRefresh';
    overlay.dataset.phase = 'idle';
    overlay.hidden = true;
    overlay.innerHTML = art;
    const announce = doc.createElement('div');
    announce.className = 'ppPullRefreshAnnounce';
    announce.setAttribute('role', 'status');
    announce.setAttribute('aria-live', 'polite');
    announce.setAttribute('aria-atomic', 'true');
    doc.body.append(announce);
    const live = overlay.querySelector('.ppPullRefreshMessage');
    const message = (text) => {
        if (live.textContent !== text)
            live.textContent = text;
    };
    const controller = overlay.querySelector('.ppPullRefreshController');
    const wire = overlay.querySelector('.ppPullRefreshCable');
    const wireOutline = overlay.querySelector('.ppPullRefreshCableOutline');
    const plug = overlay.querySelector('.ppPullRefreshPlug');
    const pop = overlay.querySelector('.ppPullRefreshPop');
    let phase = 'idle';
    let origin = null;
    let pending = false;
    let dead = false;
    let feedbackExpired = false;
    let feedbackTimer = 0;
    let outcomeTimer = 0;
    let frame = 0;
    let x = 120, y = 78, plugX = jackX, plugY = jackY, gap = 0;
    let slot = null;
    function displace(height) {
        gap = Math.max(0, height);
        overlay.style.height = `${gap}px`;
    }
    function pose(controllerX, controllerY, plugTipX, plugTipY, wave = 0) {
        x = controllerX;
        y = controllerY;
        plugX = plugTipX ?? jackX;
        plugY = plugTipY ?? jackY;
        // Cable is permanently wired into the controller. Only the far plug
        // moves away from the console jack when the gesture crosses threshold.
        const anchorY = y - 11;
        overlay.dataset.cordVisible = String(y >= 73);
        overlay.style.setProperty('--pp-pull-label', `${y + 29}px`);
        const slackY = bounded((anchorY - plugY) * .63, 7, 45);
        const curve = `M${x} ${anchorY} C${x + wave * .55} ${anchorY - slackY * .7}, ${plugX - wave} ${plugY + slackY}, ${plugX} ${plugY}`;
        wire.setAttribute('d', curve);
        wireOutline.setAttribute('d', curve);
        controller.setAttribute('transform', `translate(${x} ${y})`);
        plug.setAttribute('transform', `translate(${plugX} ${plugY})`);
        pop.setAttribute('transform', `translate(${jackX} ${jackY})`);
    }
    function display(next, text = '') {
        phase = next;
        overlay.dataset.phase = next;
        overlay.hidden = next === 'idle';
        message(text);
        if (next === 'refreshing' || next === 'success' || next === 'failure' || next === 'idle')
            announce.textContent = text;
    }
    function cancelFrame() {
        if (frame)
            view.cancelAnimationFrame(frame);
        frame = 0;
    }
    function reset() {
        view.clearTimeout(outcomeTimer);
        cancelFrame();
        display('idle');
        displace(0);
        pose(120, 78);
    }
    function tuck() {
        const successful = phase === 'success';
        const collapse = () => {
            reset();
            if (successful && !dead && slot && isHome())
                onSettled?.();
        };
        if (dead || !isHome() || motion.matches) {
            collapse();
            return;
        }
        cancelFrame();
        const before = { gap, x, y, plugX, plugY };
        display('returning');
        let start;
        const retract = (now) => {
            if (dead || !isHome() || phase !== 'returning') {
                reset();
                return;
            }
            if (motion.matches) {
                collapse();
                return;
            }
            start ??= now;
            const progress = bounded((now - start) / 215, 0, 1);
            const keep = (1 - progress) ** 2;
            pose(before.x, before.y - before.gap * (1 - keep), before.plugX, before.plugY - before.gap * (1 - keep) * .45);
            displace(before.gap * keep);
            if (progress === 1)
                collapse();
            else
                frame = view.requestAnimationFrame(retract);
        };
        frame = view.requestAnimationFrame(retract);
    }
    function settle(success) {
        cancelFrame();
        if (dead || !isHome() || phase !== 'refreshing') {
            reset();
            return;
        }
        if (!success) {
            display('failure', 'Couldn’t refresh. Pull to try again.');
            pose(120, y, 122, Math.min(103, y - 26));
            displace(y + 59);
            outcomeTimer = view.setTimeout(tuck, 1900);
            return;
        }
        const connected = () => {
            display('success', 'Feed refreshed');
            pose(120, 83);
            displace(83 + 59);
            outcomeTimer = view.setTimeout(tuck, 705);
        };
        if (motion.matches) {
            connected();
            return;
        }
        display('reconnecting', 'Refreshing feed…');
        let start;
        const initialX = x, initialY = y, initialGap = gap, initialPlugX = plugX, initialPlugY = plugY;
        const connect = (now) => {
            if (dead || !isHome() || phase !== 'reconnecting') {
                reset();
                return;
            }
            if (motion.matches) {
                frame = 0;
                connected();
                return;
            }
            start ??= now;
            const progress = bounded((now - start) / 160, 0, 1);
            const ease = 1 - (1 - progress) ** 3;
            pose(initialX + (120 - initialX) * ease, initialY + (83 - initialY) * ease, initialPlugX + (jackX - initialPlugX) * ease, initialPlugY + (jackY - initialPlugY) * ease);
            displace(initialGap + (142 - initialGap) * ease);
            if (progress === 1) {
                frame = 0;
                connected();
            }
            else
                frame = view.requestAnimationFrame(connect);
        };
        frame = view.requestAnimationFrame(connect);
    }
    function disconnectedWave(timestamp) {
        if (phase !== 'refreshing' || dead || motion.matches || !isHome()) {
            frame = 0;
            return;
        }
        const beat = timestamp / 420;
        pose(x, y, 122 + Math.sin(beat) * 6, Math.min(99, y - 30) + Math.cos(beat) * 3, Math.sin(beat) * 15);
        frame = view.requestAnimationFrame(disconnectedWave);
    }
    function begin() {
        if (pending || !isHome()) {
            tuck();
            return;
        }
        pending = true;
        feedbackExpired = false;
        display('refreshing', 'Refreshing feed…');
        // Hold the exact release position while the real refresh is pending.
        displace(y + 59);
        if (!motion.matches)
            frame = view.requestAnimationFrame(disconnectedWave);
        feedbackTimer = view.setTimeout(() => {
            feedbackExpired = true;
            settle(false);
        }, refreshFeedbackDeadline);
        void Promise.resolve().then(() => refresh()).then(success => { if (!feedbackExpired)
            settle(success === true); }, () => { if (!feedbackExpired)
            settle(false); }).finally(() => {
            view.clearTimeout(feedbackTimer);
            pending = false;
        });
    }
    const atTop = () => (scroller?.() ?? doc.scrollingElement ?? doc.documentElement).scrollTop <= 1;
    function touchStart(e) {
        if (origin) {
            if (e.touches.length !== 1) {
                if (origin.claimed)
                    tuck();
                origin = null;
            }
            return;
        }
        const target = e.target;
        if (dead || pending || phase !== 'idle' || !slot || !isHome() || !atTop() ||
            e.touches.length !== 1 || (view.visualViewport?.scale ?? 1) > 1.01 || e.defaultPrevented || !(target instanceof view.Element) ||
            target.closest(selectorsToSkip) ||
            containsIndependentScroller(target, scroller?.() ?? doc.scrollingElement, root))
            return;
        const touch = e.touches[0];
        origin = { id: touch.identifier, x: touch.clientX, y: touch.clientY, claimed: false, armed: false };
    }
    function touchMove(e) {
        const active = origin;
        if (!active)
            return;
        const touch = e.touches[0];
        if (!isHome() || !atTop() || e.touches.length !== 1 || touch.identifier !== active.id) {
            origin = null;
            if (active.claimed)
                tuck();
            return;
        }
        const dx = touch.clientX - active.x;
        const dy = touch.clientY - active.y;
        if (!active.claimed) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) < pullSlop)
                return;
            if (dy <= 0 || dy <= Math.abs(dx) * 1.2 || !e.cancelable || e.defaultPrevented) {
                origin = null;
                return;
            }
            view.clearTimeout(outcomeTimer);
            active.claimed = true;
            display('pulling', 'Pull to refresh');
        }
        // A competing native/custom scroll must not also run for this one motion.
        if (!e.cancelable) {
            origin = null;
            tuck();
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        const wasArmed = active.armed;
        active.armed = dy >= (wasArmed ? releaseThreshold : homePullRefreshThreshold);
        if (active.armed !== wasArmed)
            display(active.armed ? 'armed' : 'pulling', active.armed ? 'Release to refresh' : 'Pull to refresh');
        const nextX = 120 + bounded(dx * .82, -55, 55);
        const track = bounded(dy, 0, 116);
        // A small shared step at disconnect gives the cards and controller the
        // same downward pop in the frame in which the cable snaps free.
        const disconnectPop = active.armed && !motion.matches ? 6 : 0;
        const height = track + 137 * bounded(dy / 42, 0, 1) + disconnectPop;
        // The controller and feed use the same layout track, including as the
        // initial reveal opens. Only the stationary console is independent.
        const nextY = height - 59;
        displace(height);
        if (active.armed)
            pose(nextX, nextY, 120 + (nextX - 120) * .36, bounded(nextY - 36, 86, 102));
        else
            pose(nextX, nextY);
    }
    function touchEnd(e) {
        const active = origin;
        if (!active || !Array.from(e.changedTouches).some(touch => touch.identifier === active.id))
            return;
        origin = null;
        if (!active.claimed)
            return;
        if (e.cancelable)
            e.preventDefault();
        if (active.armed && isHome() && atTop())
            begin();
        else
            tuck();
    }
    function touchCancel() {
        if (origin?.claimed)
            tuck();
        origin = null;
    }
    function syncHome() {
        const next = isHome() ? root.querySelector('[data-home-pull-space]') : null;
        doc.documentElement.classList.toggle('ppPullRefreshHome', !!next);
        if (next === slot)
            return;
        slot = next;
        if (slot) {
            slot.append(overlay);
        }
        else {
            origin = null;
            if (phase !== 'idle')
                reset();
            overlay.remove();
        }
    }
    const routeObserver = new view.MutationObserver(syncHome);
    routeObserver.observe(root, { childList: true });
    syncHome();
    const capture = { capture: true, passive: true };
    const captureActive = { capture: true, passive: false };
    root.addEventListener('touchstart', touchStart, capture);
    root.addEventListener('touchmove', touchMove, captureActive);
    root.addEventListener('touchend', touchEnd, captureActive);
    root.addEventListener('touchcancel', touchCancel, capture);
    view.addEventListener('blur', touchCancel);
    return () => {
        dead = true;
        routeObserver.disconnect();
        root.removeEventListener('touchstart', touchStart, capture);
        root.removeEventListener('touchmove', touchMove, captureActive);
        root.removeEventListener('touchend', touchEnd, captureActive);
        root.removeEventListener('touchcancel', touchCancel, capture);
        view.removeEventListener('blur', touchCancel);
        view.clearTimeout(feedbackTimer);
        reset();
        doc.documentElement.classList.remove('ppPullRefreshHome');
        overlay.remove();
        announce.remove();
    };
}
