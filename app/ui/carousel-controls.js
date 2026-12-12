import { carouselDragDirection, carouselEdgePx, wheelDestination } from '../domain/carousel-geometry.js';
const selector = '[data-carousel-rail]';
let carouselID = 0;
const chevron = (direction) => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${direction < 0 ? 'm10 3-5 5 5 5' : 'm6 3 5 5-5 5'}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export function attachCarouselControls(root) {
    const rails = new Map();
    const eventRail = (target) => target instanceof Element ? target.closest(selector) : null;
    const overflow = (rail) => rail.scrollWidth - rail.clientWidth > 2;
    let press;
    let trailingClick;
    // Capture before the app's own delegated navigation. Keyboard clicks have
    // detail 0 and must never be consumed by a previous pointer gesture.
    window.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0)
            return;
        trailingClick = undefined;
        const rail = eventRail(event.target);
        const mouse = event.pointerType === 'mouse';
        press = rail && rails.has(rail) && (!mouse || overflow(rail)) ?
            { rail, id: event.pointerId, x: event.clientX, y: event.clientY, left: rail.scrollLeft, mouse, moved: false } :
            undefined;
    }, true);
    window.addEventListener('pointermove', event => {
        if (event.pointerId !== press?.id)
            return;
        const { rail } = press;
        if (!rail.isConnected) {
            press = undefined;
            return;
        }
        const dx = event.clientX - press.x, dy = event.clientY - press.y;
        const direction = carouselDragDirection(dx, dy);
        if (!press.moved) {
            if (direction === 'horizontal') {
                press.moved = true;
                if (press.mouse) {
                    rail.dataset.carouselDirect = '';
                    rail.dataset.carouselDragging = '';
                    try {
                        rail.setPointerCapture(event.pointerId);
                    }
                    catch { /* still track through the window */ }
                    window.getSelection()?.removeAllRanges();
                }
            }
            else if (direction === 'vertical' && press.mouse) {
                press = undefined;
                return;
            }
        }
        if (press.moved && press.mouse)
            rail.scrollLeft = press.left - dx;
    }, { capture: true, passive: true });
    const finish = (event) => {
        if (event.pointerId !== press?.id)
            return;
        const { rail, left, moved, mouse } = press;
        press = undefined;
        delete rail.dataset.carouselDragging;
        if (mouse)
            delete rail.dataset.carouselDirect;
        if (moved || Math.abs(rail.scrollLeft - left) > 8 || event.type === 'pointercancel')
            trailingClick = { rail, until: performance.now() + 500 };
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
        window.addEventListener(type, finish, true);
    window.addEventListener('dragstart', event => {
        if (press?.mouse && eventRail(event.target) === press.rail)
            event.preventDefault();
    }, true);
    window.addEventListener('click', event => {
        if (!event.detail || !trailingClick || performance.now() > trailingClick.until || eventRail(event.target) !== trailingClick.rail)
            return;
        trailingClick = undefined;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, true);
    function mount(rail) {
        const abort = new AbortController(), signal = abort.signal;
        const name = rail.getAttribute('aria-label') || 'games';
        const tools = document.createElement('div');
        tools.className = 'ppCarouselTools';
        tools.setAttribute('role', 'group');
        tools.setAttribute('aria-label', `Controls for ${name}`);
        if (!rail.id)
            rail.id = 'ppCarousel-' + ++carouselID;
        const move = (target) => rail.scrollTo({ left: target, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        const buttons = [-1, 1].map(direction => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'pp-button pp-button--icon';
            button.innerHTML = chevron(direction);
            button.setAttribute('aria-controls', rail.id);
            button.setAttribute('aria-label', `Scroll ${name} ${direction < 0 ? 'left' : 'right'}`);
            button.addEventListener('click', () => { if (button.getAttribute('aria-disabled') !== 'true')
                move(rail.scrollLeft + direction * rail.clientWidth * .82); }, { signal });
            tools.append(button);
            return button;
        });
        (rail.closest('.pp64categoryPanel') || rail).before(tools);
        const authoredTab = rail.getAttribute('tabindex');
        let frame = 0, timer = 0;
        const paint = () => {
            frame = 0;
            const active = overflow(rail) && getComputedStyle(rail).overflowX !== 'visible';
            tools.hidden = !active;
            if (authoredTab === null) {
                if (active)
                    rail.tabIndex = 0;
                else
                    rail.removeAttribute('tabindex');
            }
            buttons[0].setAttribute('aria-disabled', String(!active || rail.scrollLeft <= carouselEdgePx));
            buttons[1].setAttribute('aria-disabled', String(!active || rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - carouselEdgePx));
        };
        const update = () => { if (!frame)
            frame = requestAnimationFrame(paint); };
        rail.addEventListener('scroll', update, { signal, passive: true });
        rail.addEventListener('wheel', event => {
            if (!event.cancelable || tools.hidden)
                return;
            const target = wheelDestination(rail.scrollLeft, rail.clientWidth, rail.scrollWidth, event);
            if (target === null)
                return;
            event.preventDefault();
            clearTimeout(timer);
            rail.dataset.carouselDirect = '';
            rail.scrollLeft = target;
            timer = window.setTimeout(() => { if (!rail.hasAttribute('data-carousel-dragging'))
                delete rail.dataset.carouselDirect; }, 140);
        }, { signal, passive: false });
        rail.addEventListener('keydown', event => {
            if (event.target !== rail || event.ctrlKey || event.metaKey || event.altKey || !overflow(rail))
                return;
            const key = event.key;
            const target = key === 'Home' ? 0 : key === 'End' ? rail.scrollWidth :
                key === 'ArrowLeft' ? rail.scrollLeft - rail.clientWidth * .75 : key === 'ArrowRight' ? rail.scrollLeft + rail.clientWidth * .75 : null;
            if (target === null)
                return;
            event.preventDefault();
            move(target);
        }, { signal });
        const resize = new ResizeObserver(update);
        resize.observe(rail);
        const content = new MutationObserver(update);
        content.observe(rail, { childList: true, subtree: true });
        paint();
        return () => { abort.abort(); resize.disconnect(); content.disconnect(); cancelAnimationFrame(frame); clearTimeout(timer); tools.remove(); };
    }
    let pending = 0;
    function rescan() {
        pending = 0;
        for (const [rail, dispose] of rails)
            if (!root.contains(rail)) {
                dispose();
                rails.delete(rail);
            }
        for (const rail of root.querySelectorAll(selector))
            if (!rails.has(rail))
                rails.set(rail, mount(rail));
    }
    new MutationObserver(records => {
        if (!pending && records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && (node.matches(selector) || node.querySelector(selector)))))
            pending = requestAnimationFrame(rescan);
    }).observe(root, { childList: true, subtree: true });
    rescan();
}
