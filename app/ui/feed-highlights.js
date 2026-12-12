import { paintedBottomDock } from '../domain/dock-geometry.js';
import { reviewWeek } from '../domain/feed-order.js';
import { community, session } from '../services/runtime.js';
const minimumViewTime = 3_000;
const seen = new Map();
const viewTime = new Map();
let storageKey = '';
let frame = 0;
let previous = 0;
let visible = new Set();
let resize;
let activeTab = '';
let observedBar = null;
function loadSeen() {
    const key = 'playprint.seenFeed.v1.' + (session.uid || 'guest');
    if (storageKey === key)
        return;
    storageKey = key;
    seen.clear();
    viewTime.clear();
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
export function highlightReview(post, id, tab) {
    if (post.type !== 'review' || post.local || post.authorId === session.uid)
        return false;
    loadSeen();
    return post.time >= Date.now() - reviewWeek && !seen.has(id) && (!tab || !seen.has(tab + '|' + id));
}
export function isUnseenReview(post, id, tab) {
    if (post.type !== 'review' || post.local || post.authorId === session.uid ||
        post.time < Date.now() - reviewWeek)
        return false;
    loadSeen();
    return !seen.has(id) && !seen.has(tab + '|' + id);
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
function recordVisibility(now) {
    for (const id of visible) {
        const elapsed = (viewTime.get(id) ?? 0) + now - previous;
        viewTime.set(id, Math.min(minimumViewTime, elapsed));
    }
    previous = now;
}
function measure(now) {
    frame = 0;
    recordVisibility(now);
    visible.clear();
    if (document.hidden)
        return;
    const feed = document.getElementById('pp652feed');
    const bar = feed?.closest('.pp642home')?.querySelector('.pp642feedbar') ?? null;
    if (!feed || !bar)
        return;
    activeTab = feed.dataset.feedTab || '';
    if (observedBar !== bar) {
        resize?.disconnect();
        resize?.observe(bar);
        observedBar = bar;
    }
    const button = bar.querySelector('[data-feed-new]:not([hidden])');
    const top = Math.max(0, (button ?? bar).getBoundingClientRect().bottom);
    const bottom = paintedBottomDock(document.querySelector('.shellnav')?.getBoundingClientRect(), innerHeight)?.top ?? innerHeight;
    for (const card of feed.querySelectorAll('[data-686new]')) {
        const id = card.dataset['686new'];
        const bounds = card.getBoundingClientRect();
        const visibleHeight = Math.min(bounds.bottom, bottom) - Math.max(bounds.top, top);
        if (bounds.height > 0 && visibleHeight >= bounds.height / 2)
            visible.add(activeTab + '|' + id);
    }
}
function schedule() {
    if (!frame)
        frame = requestAnimationFrame(measure);
}
export function clearViewedFeedHighlights(tab = activeTab) {
    loadSeen();
    const now = Date.now();
    recordVisibility(performance.now());
    const cleared = new Set();
    for (const [id, elapsed] of viewTime) {
        if (!id.startsWith(tab + '|') || elapsed < minimumViewTime)
            continue;
        viewTime.delete(id);
        seen.set(id, now);
        cleared.add(id);
    }
    if (!cleared.size)
        return [];
    saveSeen();
    const fading = [];
    for (const card of document.querySelectorAll('#pp652feed [data-686new]')) {
        const id = card.dataset['686new'];
        const key = tab + '|' + id;
        if (card.closest('#pp652feed')?.dataset.feedTab !== tab || !cleared.has(key))
            continue;
        card.classList.remove('pp686new');
        card.removeAttribute('data-686new');
        if (visible.delete(key))
            fading.push(...card.getAnimations().filter(animation => animation instanceof CSSTransition && animation.transitionProperty === 'background-color'));
    }
    const feed = document.getElementById('pp652feed');
    if (feed?.dataset.feedTab === tab && community.refreshFeed) {
        const scroll = window.scrollY;
        community.refreshFeed();
        window.scrollTo({ top: scroll, behavior: 'instant' });
    }
    return fading;
}
export function observeFeedHighlights() {
    resize = new ResizeObserver(schedule);
    new MutationObserver(() => {
        if (!document.getElementById('pp652feed') && observedBar) {
            clearViewedFeedHighlights();
            visible.clear();
            resize?.disconnect();
            observedBar = null;
        }
        schedule();
    }).observe(document.getElementById('app') ?? document.body, { childList: true, subtree: true });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('pagehide', () => {
        clearViewedFeedHighlights();
        visible.clear();
    });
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
export function unseenForPulse(posts, tab) {
    loadSeen();
    return posts.filter(post => !seen.has(tab + '|public:' + post.authorId + ':' + post.postId));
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
