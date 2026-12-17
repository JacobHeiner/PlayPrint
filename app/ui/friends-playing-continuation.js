import { navigation } from '../state/navigation.js';
import { mountFriendsPlayingDestination, openFriendsPlayingPage } from './friends-playing-page.js';
import { shuffleIntent } from './card-shuffle.js';
export function wireFriendsContinuation(rail) {
    const button = rail.querySelector('[data-friends-continuation] button');
    if (!button)
        return;
    const pulse = (length) => { try {
        navigator.vibrate?.(length);
    }
    catch { /* Optional. */ } };
    let observed = false, preview, destination;
    let pull;
    let suppressClickUntil = 0;
    let timer = 0;
    function drop() {
        window.clearTimeout(timer);
        preview?.remove();
        preview = destination = undefined;
    }
    const leave = new MutationObserver(() => {
        if (!button.isConnected) {
            visibility.disconnect();
            leave.disconnect();
            drop();
        }
    });
    leave.observe(document.querySelector('#app') || document.body, { childList: true, subtree: true });
    const visibility = new IntersectionObserver(([entry]) => {
        if (entry?.isIntersecting && !observed) {
            observed = true;
            pulse(13);
        }
        if (!entry?.isIntersecting && !pull?.active && !timer)
            drop();
    }, { threshold: .25 });
    visibility.observe(button);
    const paint = (progress) => {
        preview?.style.setProperty('--pull', String(progress));
        button.style.setProperty('--friends-pull', String(progress));
    };
    const mount = () => {
        drop();
        preview = document.createElement('div');
        preview.className = 'ppContinueLibraryPreview ppContinueFriendsPage';
        preview.setAttribute('aria-hidden', 'true');
        preview.inert = true;
        const header = document.querySelector('.ppAppHeader')?.getBoundingClientRect();
        const nav = document.querySelector('.shellnav')?.getBoundingClientRect();
        const wide = !!nav && nav.height > innerHeight / 2;
        preview.style.setProperty('--continuation-top', Math.max(0, header?.bottom ?? 0) + 'px');
        preview.style.setProperty('--continuation-bottom', (wide ? 0 : Math.max(0, innerHeight - (nav?.top ?? innerHeight))) + 'px');
        preview.style.setProperty('--continuation-left', (wide ? Math.max(0, nav.right) : 0) + 'px');
        document.body.append(preview);
        destination = mountFriendsPlayingDestination(preview);
    };
    button.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0 || timer)
            return;
        pull = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false };
    });
    button.addEventListener('pointermove', event => {
        if (!pull || pull.id !== event.pointerId)
            return;
        const dx = event.clientX - pull.x;
        if (!pull.active) {
            const intent = shuffleIntent(dx, event.clientY - pull.y);
            if (intent === 'vertical' || (intent === 'horizontal' && dx > 0)) {
                pull = undefined;
                return;
            }
            if (intent !== 'horizontal')
                return;
            pull.active = true;
            mount();
            if (preview)
                preview.dataset.dragging = '';
            try {
                button.setPointerCapture(event.pointerId);
            }
            catch { /* Pointer can already be gone. */ }
        }
        if (event.cancelable)
            event.preventDefault();
        paint(Math.max(0, Math.min(1, -dx / Math.max(1, rail.clientWidth))));
    });
    const finish = (event) => {
        if (pull?.id !== event.pointerId)
            return;
        const current = pull;
        pull = undefined;
        if (!current.active)
            return;
        if (preview)
            delete preview.dataset.dragging;
        suppressClickUntil = performance.now() + 500;
        const commit = event.type === 'pointerup' && current.x - event.clientX >= Math.min(108, rail.clientWidth * .28);
        paint(commit ? 1 : 0);
        const settle = () => {
            if (commit && button.isConnected && navigation.page === 'home') {
                openFriendsPlayingPage(destination);
                pulse(22);
            }
            drop();
            timer = 0;
        };
        if (matchMedia('(prefers-reduced-motion: reduce)').matches)
            settle();
        else
            timer = window.setTimeout(settle, 220);
    };
    button.addEventListener('pointerup', finish);
    button.addEventListener('pointercancel', finish);
    button.addEventListener('lostpointercapture', event => { if (event.target === button)
        finish(event); });
    button.addEventListener('click', event => {
        if (event.detail && performance.now() < suppressClickUntil) {
            event.preventDefault();
            event.stopPropagation();
        }
    });
}
