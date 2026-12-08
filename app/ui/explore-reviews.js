import { newest } from '../domain/feed-order.js';
import { categoryOrder, reactionOrder } from '../domain/popular-sort.js';
import { publicFeed } from '../services/community-feed.js';
import { ExplorePublicReviews, exploreReviewPageSize } from '../services/explore-reviews.js';
import { fs } from '../services/profiles.js';
import { rankableReactions } from '../services/review-popularity.js';
import { session } from '../services/runtime.js';
import { cartridgeLoading, replaceLoadingContent } from './cartridge-loading.js';
import { pp656Card } from './feed.js';
import { v61dialog } from './dom.js';
import { pp633Icon } from './icons.js';
// Temporarily off in Explore. Keep the panel and paging code for a later decision.
export const exploreReviewSectionsEnabled = false;
const sortNames = { reactions: 'Most reactions', score: 'Highest overall score' };
function sortButton(sort, id) {
    return '<button type="button" class="tag ppExploreReviewsSort" data-explore-reviews-sort aria-haspopup="dialog" ' +
        'aria-expanded="false" aria-controls="' + id + '-sort"><span>Sort:</span> <strong data-explore-reviews-sort-label>' +
        sortNames[sort] + '</strong><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>';
}
export function exploreSortChoicesMarkup(sort) {
    return Object.keys(sortNames).map(key => '<button type="button" data-explore-reviews-choice="' + key +
        '" aria-pressed="' + (key === sort) + '"><span>' + sortNames[key] + '</span>' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg></button>').join('');
}
export function exploreSortPosition(anchor, viewport, size) {
    const gutter = 8, gap = 6;
    const x = viewport.left + gutter, right = viewport.left + viewport.width - gutter;
    const y = viewport.top + gutter, bottom = viewport.top + viewport.height - gutter;
    const preferredBelow = anchor.bottom + gap;
    const preferredAbove = anchor.top - gap;
    const belowRoom = bottom - preferredBelow;
    const aboveRoom = preferredAbove - y;
    const placement = belowRoom >= size.height || belowRoom >= aboveRoom ? preferredBelow : preferredAbove - size.height;
    return { left: Math.round(Math.max(x, Math.min(anchor.left, right - size.width))),
        top: Math.round(Math.max(y, Math.min(placement, bottom - size.height))) };
}
let instance = 0;
const panels = new WeakMap();
let data;
let presentation;
const currentPresentation = () => presentation?.owner === accountKey() ? presentation : undefined;
class ReviewData {
    owner = accountKey();
    pager = new ExplorePublicReviews(fs, publicFeed);
    rows = [];
    loaded = false;
    ranking;
    pageRequest;
    rankRequest;
    page() {
        if (!this.pageRequest) {
            this.pageRequest = this.pager.page(this.loaded ? exploreReviewPageSize : 2 * exploreReviewPageSize).then(rows => {
                const newRows = new Map(this.rows.map(row => [row.postId, row]));
                rows.forEach(row => newRows.set(row.postId, row));
                this.rows = [...newRows.values()];
                this.loaded = true;
            }).finally(() => { this.pageRequest = undefined; });
        }
        return this.pageRequest;
    }
    rank() {
        if (!this.rankRequest) {
            this.rankRequest = rankableReactions(this.sample()).then(rows => { this.ranking = rows; })
                .finally(() => { this.rankRequest = undefined; });
        }
        return this.rankRequest;
    }
    sample() { return this.rows.slice(0, 2 * exploreReviewPageSize); }
}
function accountKey() { return JSON.stringify([session.uid, session.guest]); }
export function exploreReviewsMarkup() {
    const id = 'ppExploreReviews' + ++instance;
    const { mode: current, sort } = currentPresentation() ?? { mode: 'popular', sort: 'reactions' };
    const tab = (mode, label, icon) => '<button type="button" role="tab" data-explore-reviews-tab="' + mode + '" id="' + id + '-' + mode +
        '" aria-controls="' + id + '-' + mode + '-pane" aria-selected="' + (mode === current) + '"' +
        (mode === current ? ' class="chosen"' : ' tabindex="-1"') + '>' + pp633Icon(icon) + '<span>' + label + '</span></button>';
    const pane = (mode) => '<div role="tabpanel" id="' + id + '-' + mode + '-pane" aria-labelledby="' + id + '-' + mode +
        '" data-explore-reviews-pane="' + mode + '"' + (mode !== current ? ' hidden' : '') + '>' +
        (mode === 'popular' ? sortButton(sort, id) : '') +
        '<div data-explore-reviews-status></div><div data-explore-reviews-list></div>' +
        '<button type="button" class="tag ppExploreReviewsMore" data-explore-reviews-more hidden>Load more reviews</button></div>';
    return '<section class="ppExploreReviews" data-explore-reviews aria-label="Community reviews">' +
        '<div class="pp64tabs pp642feedtabs find-tabs" role="tablist" aria-label="Community review feeds" style="--feed-index:' +
        (current === 'global' ? '1' : '0') + '">' +
        tab('popular', 'Popular Reviews', 'trend') + tab('global', 'Global Reviews', 'globe') + '</div>' +
        pane('popular') + pane('global') + '</section>';
}
function find(root) {
    return root.querySelector('[data-explore-reviews]');
}
export function mountExploreReviews(root = document) {
    if (!exploreReviewSectionsEnabled)
        return;
    const host = find(root);
    if (!host)
        return;
    let panel = panels.get(host);
    if (!panel) {
        panel = new Panel(host);
        panels.set(host, panel);
    }
    panel.mount();
}
export function setExploreReviewsVisible(visible, root = document) {
    if (!exploreReviewSectionsEnabled)
        return;
    const host = find(root);
    if (!host)
        return;
    host.hidden = !visible;
    if (visible)
        mountExploreReviews(root);
    else
        panels.get(host)?.closeSort();
}
export function refreshExploreReviews() {
    if (!exploreReviewSectionsEnabled)
        return;
    data = undefined;
    for (const host of document.querySelectorAll('[data-explore-reviews]')) {
        const panel = panels.get(host);
        panel?.reset();
        panel?.mount();
    }
}
class Panel {
    host;
    mode = currentPresentation()?.mode ?? 'popular';
    sort = currentPresentation()?.sort ?? 'reactions';
    source;
    work = false;
    fail = false;
    generation = 0;
    globalCount = currentPresentation()?.globalCount ?? exploreReviewPageSize;
    animation;
    sortDialog;
    lists = new Map();
    constructor(host) {
        this.host = host;
        host.addEventListener('click', event => {
            const button = event.target.closest('button');
            if (!button)
                return;
            if (button.hasAttribute('data-explore-reviews-sort')) {
                this.openSort(button);
                return;
            }
            const mode = button.dataset.exploreReviewsTab;
            if (mode === 'popular' || mode === 'global')
                this.select(mode);
            if (button.hasAttribute('data-explore-reviews-more')) {
                if (this.fail)
                    this.load(this.mode === 'global');
                else if (this.mode === 'global') {
                    const shown = this.lists.get('global')?.length ?? 0;
                    this.globalCount = Math.max(this.globalCount, shown + exploreReviewPageSize);
                    this.remember();
                    this.load(true);
                }
            }
        });
        host.querySelector('[role="tablist"]').addEventListener('keydown', event => {
            const key = event.key;
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key))
                return;
            event.preventDefault();
            const mode = key === 'Home' ? 'popular' : key === 'End' ? 'global' :
                this.mode === 'popular' ? 'global' : 'popular';
            this.select(mode);
            host.querySelector('[data-explore-reviews-tab="' + mode + '"]')?.focus({ preventScroll: true });
        });
    }
    closeSort() {
        if (this.sortDialog?.open)
            this.sortDialog.close();
    }
    openSort(trigger) {
        if (this.sortDialog?.open || this.mode !== 'popular' || !this.visible())
            return;
        const dialog = v61dialog(exploreSortChoicesMarkup(this.sort));
        this.sortDialog = dialog;
        dialog.id = trigger.getAttribute('aria-controls');
        dialog.classList.add('ppExploreReviewsSortDialog');
        dialog.setAttribute('aria-label', 'Sort popular reviews');
        trigger.setAttribute('aria-expanded', 'true');
        const viewport = window.visualViewport;
        const place = () => {
            if (!trigger.isConnected || !this.visible()) {
                this.closeSort();
                return;
            }
            const bounds = { left: viewport?.offsetLeft ?? 0, top: viewport?.offsetTop ?? 0,
                width: viewport?.width ?? window.innerWidth, height: viewport?.height ?? window.innerHeight };
            dialog.style.maxWidth = Math.max(0, bounds.width - 16) + 'px';
            dialog.style.maxHeight = Math.max(0, bounds.height - 16) + 'px';
            const position = exploreSortPosition(trigger.getBoundingClientRect(), bounds, dialog.getBoundingClientRect());
            dialog.style.left = position.left + 'px';
            dialog.style.top = position.top + 'px';
        };
        const removed = new MutationObserver(() => { if (!trigger.isConnected)
            this.closeSort(); });
        removed.observe(document.body, { subtree: true, childList: true });
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, { passive: true });
        viewport?.addEventListener('resize', place);
        viewport?.addEventListener('scroll', place);
        dialog.addEventListener('click', event => {
            const choice = event.target.closest('[data-explore-reviews-choice]')?.dataset.exploreReviewsChoice;
            if (choice === 'score' || choice === 'reactions') {
                if (this.sort !== choice) {
                    this.sort = choice;
                    trigger.querySelector('[data-explore-reviews-sort-label]').textContent = sortNames[choice];
                    this.remember();
                    this.load();
                }
                dialog.close();
            }
            else if (event.target === dialog) {
                const rect = dialog.getBoundingClientRect();
                if (event.clientX < rect.left || event.clientX > rect.right ||
                    event.clientY < rect.top || event.clientY > rect.bottom)
                    dialog.close();
            }
        });
        dialog.addEventListener('close', () => {
            removed.disconnect();
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place);
            viewport?.removeEventListener('resize', place);
            viewport?.removeEventListener('scroll', place);
            if (this.sortDialog === dialog)
                this.sortDialog = undefined;
            trigger.setAttribute('aria-expanded', 'false');
            if (trigger.isConnected && this.visible())
                trigger.focus({ preventScroll: true });
        }, { once: true });
        place();
        dialog.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    }
    remember() {
        presentation = { owner: accountKey(), mode: this.mode, sort: this.sort, globalCount: this.globalCount };
    }
    pane(mode = this.mode) {
        return this.host.querySelector('[data-explore-reviews-pane="' + mode + '"]');
    }
    visible() {
        return this.host.isConnected && !this.host.closest('[hidden]');
    }
    reset() {
        this.generation++;
        this.source = undefined;
        this.work = this.fail = false;
        this.globalCount = exploreReviewPageSize;
        for (const mode of ['popular', 'global']) {
            this.pane(mode).querySelector('[data-explore-reviews-list]').replaceChildren();
            this.pane(mode).querySelector('[data-explore-reviews-status]').replaceChildren();
        }
        this.lists.clear();
    }
    mount() {
        if (this.source && this.source.owner !== accountKey())
            this.reset();
        if (!this.visible() || (this.source && (this.work || this.fail)))
            return;
        this.load();
    }
    select(mode) {
        if (mode === this.mode)
            return;
        this.closeSort();
        const direction = mode === 'global' ? 1 : -1;
        this.mode = mode;
        this.remember();
        for (const tab of this.host.querySelectorAll('[data-explore-reviews-tab]')) {
            const active = tab.dataset.exploreReviewsTab === mode;
            tab.setAttribute('aria-selected', String(active));
            tab.tabIndex = active ? 0 : -1;
            tab.classList.toggle('chosen', active);
        }
        this.host.querySelector('[role="tablist"]').style.setProperty('--feed-index', mode === 'global' ? '1' : '0');
        this.pane('global').hidden = mode !== 'global';
        this.pane('popular').hidden = mode !== 'popular';
        this.animation?.cancel();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            this.animation = this.pane().animate([{ transform: 'translateX(' + direction * 32 + 'px)' }, { transform: 'translateX(0)' }], { duration: 270, easing: 'cubic-bezier(.42,0,.22,1)' });
        }
        this.load();
    }
    nextAction(data, loadMore) {
        if (!data.loaded || (this.mode === 'global' && loadMore && data.rows.length < this.globalCount && data.pager.more)) {
            return data.page();
        }
        if (this.mode === 'popular' && this.sort === 'reactions' && !data.ranking)
            return data.rank();
    }
    load(loadMore = false) {
        if (!this.visible())
            return;
        if (!fs || !publicFeed || !navigator.onLine) {
            this.work = false;
            this.fail = true;
            this.paint();
            return;
        }
        if (!data || data.owner !== accountKey())
            data = new ReviewData();
        const source = this.source = data;
        const generation = ++this.generation;
        const requestedMode = this.mode;
        const requestedSort = this.sort;
        this.work = false;
        this.fail = false;
        const advance = (more) => this.nextAction(source, more);
        const current = () => generation === this.generation && this.source === source && source.owner === accountKey();
        const operation = advance(loadMore);
        if (!operation) {
            this.paint();
            return;
        }
        this.work = true;
        this.paint();
        void operation.then(async () => {
            if (current() && requestedMode === 'popular' && requestedSort === 'reactions' && !source.ranking) {
                await source.rank();
            }
        }).catch(() => {
            if (current())
                this.fail = true;
        }).finally(() => {
            if (!current())
                return;
            this.work = false;
            if (this.visible())
                this.paint();
        });
    }
    paint() {
        const pane = this.pane();
        const data = this.source;
        const list = pane.querySelector('[data-explore-reviews-list]');
        const status = pane.querySelector('[data-explore-reviews-status]');
        const more = pane.querySelector('[data-explore-reviews-more]');
        const rows = !data ? [] : this.mode === 'global' ? [...data.rows].sort(newest).slice(0, this.globalCount) :
            this.sort === 'score' ? categoryOrder(data.sample(), 'score') : [...(data.ranking ?? [])].sort(reactionOrder);
        const previous = this.lists.get(this.mode) ?? [];
        if (previous.length !== rows.length || previous.some((row, index) => row !== rows[index])) {
            this.lists.set(this.mode, rows);
            // Keep existing cards and their focus on an append; replace only when reordering.
            const append = previous.every((row, index) => row === rows[index]);
            const content = (append ? rows.slice(previous.length) : rows).map(row => pp656Card(row)).join('');
            if (append)
                list.insertAdjacentHTML('beforeend', content);
            else
                list.innerHTML = content;
        }
        const hasMore = this.mode === 'global' && Boolean(data && (data.rows.length > this.globalCount || data.pager.more));
        const message = this.fail ? '<p class="muted" role="status">Couldn’t load reviews right now.</p>' :
            this.work && !rows.length ? cartridgeLoading('Loading community reviews') :
                this.work ? '<p class="muted" role="status">Loading more reviews…</p>' :
                    !rows.length ? '<p class="muted">No public reviews found.</p>' : '';
        if (!message || !status.querySelector('.pp6112loader') || !message.includes('pp6112loader')) {
            if (status.innerHTML !== message)
                replaceLoadingContent(status, message);
        }
        more.hidden = !hasMore && !this.fail;
        more.disabled = this.work;
        more.textContent = this.fail ? 'Try again' : 'Load more reviews';
    }
}
