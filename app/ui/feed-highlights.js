import { reviewWeek } from '../domain/feed-order.js';
import { session } from '../services/runtime.js';
const duration = 30_000;
const seen = new Map();
const active = new Map();
let storageKey = '';
let frame = 0;
let timer = 0;
let previous = 0;
let visible = new Set();
let resize;
let observedBar = null;
const aboveHalfway = new WeakMap();
function loadSeen() {
    const key = 'playprint.seenFeed.v1.' + (session.uid || 'guest');
    if (storageKey === key)
        return;
    storageKey = key;
    seen.clear();
    active.clear();
    visible.clear();
    try {
        const rows = JSON.parse(localStorage.getItem(key) || '[]');
        if (!Array.isArray(rows))
            return;
        for (const pair of rows) {
            if (Array.isArray(pair) && typeof pair[0] === 'string' && Number.isFinite(pair[1]) &&
                pair[1] >= Date.now() - reviewWeek)
                seen.set(pair[0], pair[1]);
        }
    }
    catch { }
}
export function highlightReview(post, id) {
    if (post.type !== 'review' || post.local || post.authorId === session.uid)
        return false;
    loadSeen();
    return active.has(id) || (post.time >= Date.now() - reviewWeek && !seen.has(id));
}
function saveSeen() {
    const now = Date.now();
    for (const [id, time] of seen)
        if (time < now - reviewWeek)
            seen.delete(id);
    try {
        localStorage.setItem(storageKey, JSON.stringify([...seen]));
    }
    catch { }
}
function measure(now) {
    frame = 0;
    clearTimeout(timer);
    for (const id of visible) {
        const state = active.get(id);
        if (state)
            state.elapsed += now - previous;
    }
    previous = now;
    visible = new Set();
    if (document.hidden)
        return;
    const feed = document.getElementById('pp652feed');
    const bar = feed?.closest('.pp642home')?.querySelector('.pp642feedbar') ?? null;
    if (!feed || !bar)
        return;
    if (observedBar !== bar) {
        resize?.disconnect();
        resize?.observe(bar);
        observedBar = bar;
    }
    const button = bar.querySelector('[data-feed-new]:not([hidden])');
    const top = Math.max(0, (button ?? bar).getBoundingClientRect().bottom);
    const bottom = document.querySelector('.shellnav')?.getBoundingClientRect().top ?? innerHeight;
    let next = Infinity;
    let changed = false;
    for (const card of feed.querySelectorAll('[data-686new]')) {
        const id = card.dataset['686new'];
        const bounds = card.getBoundingClientRect();
        const inView = bounds.height > 0 && bounds.bottom > top && bounds.top < bottom;
        const halfwayPassed = bounds.height > 0 && bounds.top + bounds.height / 2 <= top;
        const passedTop = aboveHalfway.get(card) === false && halfwayPassed;
        aboveHalfway.set(card, halfwayPassed);
        let state = active.get(id);
        if (!state && seen.has(id)) {
            card.classList.remove('pp686new');
            card.removeAttribute('data-686new');
            continue;
        }
        if (!state && inView) {
            state = { elapsed: 0, entered: false };
            active.set(id, state);
        }
        if (!state)
            continue;
        if (state.elapsed >= duration || (state.entered && passedTop)) {
            active.delete(id);
            card.classList.remove('pp686new');
            card.removeAttribute('data-686new');
            continue;
        }
        if (inView) {
            if (!state.entered) {
                state.entered = true;
                seen.set(id, Date.now());
                changed = true;
            }
            visible.add(id);
            next = Math.min(next, duration - state.elapsed);
        }
    }
    if (changed)
        saveSeen();
    if (Number.isFinite(next))
        timer = window.setTimeout(schedule, next);
}
function schedule() {
    if (!frame)
        frame = requestAnimationFrame(measure);
}
export function observeFeedHighlights() {
    resize = new ResizeObserver(schedule);
    new MutationObserver(schedule).observe(document.getElementById('app') ?? document.body, { childList: true, subtree: true });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            cancelAnimationFrame(frame);
            measure(performance.now());
        }
        else
            schedule();
    });
    schedule();
}
export function unseenForPulse(posts) {
    loadSeen();
    return posts.filter(post => !seen.has('public:' + post.authorId + ':' + post.postId));
}
export function pulseFeedReviews(feed, posts) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    const ids = new Set(posts.map(post => 'public:' + post.authorId + ':' + post.postId));
    for (const card of feed.querySelectorAll('[data-686new]')) {
        if (!ids.has(card.dataset['686new']))
            continue;
        card.animate([
            { backgroundColor: 'var(--feed-highlight)' },
            { backgroundColor: 'var(--feed-pulse)' },
            { backgroundColor: 'var(--feed-highlight)' },
        ], { duration: 500, iterations: 2, easing: 'ease-in-out' });
    }
}
