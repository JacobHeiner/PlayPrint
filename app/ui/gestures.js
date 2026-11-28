export function attachTouchOverscroll() {
    (() => {
        let g = null;
        const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
        function end() {
            if (!g)
                return;
            for (const el of g.items || []) {
                let from = el.style.translate;
                el.style.translate = '';
                if (from && el.animate)
                    el.animate([
                        { translate: from },
                        { translate: g.axis === 'x' ? -g.amount * 0.08 + 'px 0' : '0 ' + -g.amount * 0.08 + 'px' },
                        { translate: '0 0' },
                    ], { duration: 380, easing: 'cubic-bezier(.2,.7,.3,1)' });
            }
            g = null;
        }
        document.addEventListener('touchstart', (e) => {
            end();
            if (reduced() ||
                e.touches.length !== 1 ||
                e.target.closest('input,textarea,[contenteditable], [data-v6drag], [draggable=true]'))
                return;
            let t = e.touches[0];
            g = { x: t.clientX, y: t.clientY, target: e.target, items: [], amount: 0 };
        }, { passive: true });
        document.addEventListener('touchmove', (e) => {
            if (!g || e.touches.length !== 1)
                return;
            let t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
            if (!g.axis) {
                if (Math.max(Math.abs(dx), Math.abs(dy)) < 12)
                    return;
                g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
                let n = g.target;
                while (n && n !== document.body) {
                    let c = getComputedStyle(n), ok = g.axis === 'x'
                        ? n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(c.overflowX)
                        : n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(c.overflowY);
                    if (ok)
                        break;
                    n = n.parentElement;
                }
                g.sc = n && n !== document.body ? n : document.scrollingElement;
                if (g.axis === 'x' && g.sc === document.scrollingElement) {
                    g = null;
                    return;
                }
            }
            let sc = g.sc, d = g.axis === 'x' ? dx : dy, pos = g.axis === 'x' ? sc.scrollLeft : sc.scrollTop, max = g.axis === 'x' ? sc.scrollWidth - sc.clientWidth : sc.scrollHeight - sc.clientHeight;
            if (max < 2 || !((d > 0 && pos <= 1) || (d < 0 && pos >= max - 1))) {
                g.edge = null;
                for (const el of g.items)
                    el.style.translate = '';
                g.items = [];
                return;
            }
            if (g.edge == null)
                g.edge = d;
            let delta = d - g.edge;
            if (Math.sign(delta) !== Math.sign(d))
                delta = 0;
            g.amount = Math.sign(delta) * Math.min(55, Math.sqrt(Math.abs(delta)) * 4);
            if (!g.items.length) {
                let host = sc === document.scrollingElement ? document.querySelector('#app') : sc;
                g.items = [
                    ...host.querySelectorAll(sc === document.scrollingElement
                        ? '.pp656card,.pp661row,.pp64row,.v6tile,.pp654page,.panel'
                        : ':scope > *'),
                ]
                    .filter((el) => {
                    let r = el.getBoundingClientRect();
                    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
                })
                    .slice(0, 12);
            }
            const items = g.items;
            const amount = g.amount;
            const axis = g.axis;
            items.forEach((el, i) => {
                let a = amount * (0.65 + (0.35 * (i + 1)) / items.length);
                el.style.translate = axis === 'x' ? a + 'px 0' : '0 ' + a + 'px';
            });
        }, { passive: true });
        document.addEventListener('touchend', end, { passive: true });
        document.addEventListener('touchcancel', end, { passive: true });
    })();
}
