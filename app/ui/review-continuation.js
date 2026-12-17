import { navigation } from '../state/navigation.js';
import { scope } from '../services/auth.js';
import { db, fs, loadPublicProfile, socialState } from '../services/profiles.js';
import { readActivityAudience } from '../services/activity-visibility.js';
import { publicFeed } from '../services/community-feed.js';
import { continuationReview, loadProfileReviewPage } from '../services/profile-review-cursor.js';
import { openPublicReviewContinuation, continuedReviewDestination } from './public-profile.js';
import { shuffleIntent } from './card-shuffle.js';
function pulse(duration) {
    try {
        navigator.vibrate?.(duration);
    }
    catch { /* Not all devices expose haptics. */ }
}
const arrow = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
async function limitedWait(operation, ms) {
    const controller = new AbortController();
    let timer = 0;
    try {
        return await Promise.race([operation(controller.signal), new Promise((_, reject) => {
                timer = window.setTimeout(() => {
                    controller.abort();
                    reject(new Error('Review lookup timed out'));
                }, ms);
            })]);
    }
    finally {
        window.clearTimeout(timer);
    }
}
export async function revealReviewContinuation(stage, author, deck, nudgeSignal) {
    const viewer = scope;
    const isCurrent = () => !nudgeSignal?.aborted && stage.isConnected && scope === viewer && navigation.page === 'home' && stage.closest('#pp652feed')?.getAttribute('data-feed-tab') === 'Friends';
    const canView = (audience) => isCurrent() &&
        (audience === 'public' || (socialState.following.has(author) && socialState.followers.has(author)));
    if (!db || !publicFeed || !viewer || !isCurrent())
        return false;
    if (stage.querySelector('[data-review-continuation]'))
        return true;
    const firstPage = (signal, size = deck.length + 1) => loadProfileReviewPage(fs, db, publicFeed, author, canView, undefined, signal, size);
    let post;
    try {
        post = continuationReview(await limitedWait(signal => firstPage(nudgeSignal ? AbortSignal.any([signal, nudgeSignal]) : signal), 1400), deck);
    }
    catch {
        return false;
    }
    if (!post || !isCurrent())
        return false;
    const target = post.postId;
    const overlay = document.createElement('div');
    overlay.dataset.reviewContinuation = '';
    const preview = document.createElement('div');
    preview.className = 'ppContinueLibraryPreview';
    preview.inert = true;
    preview.setAttribute('aria-hidden', 'true');
    preview.innerHTML = continuedReviewDestination(author);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ppContinueHandle';
    button.setAttribute('aria-label', 'Open more reviews by ' + (post.displayName || 'this person'));
    button.innerHTML = '<strong>More reviews from this person</strong><small>' + arrow + ' Pull to continue</small>';
    const status = document.createElement('span');
    status.className = 'ppContinueStatus';
    status.setAttribute('role', 'status');
    overlay.append(button, status);
    if (nudgeSignal) {
        overlay.inert = true;
        overlay.dataset.continuationProvisional = '';
        nudgeSignal.addEventListener('abort', () => overlay.remove(), { once: true });
        stage.addEventListener('continuation-nudge-end', () => {
            if (!overlay.isConnected)
                return;
            delete overlay.dataset.continuationProvisional;
            overlay.inert = false;
            pulse(13);
            visibility.unobserve(button);
            visibility.observe(button);
        }, { once: true, signal: nudgeSignal });
    }
    stage.append(overlay);
    if (!nudgeSignal)
        pulse(13);
    let prepared;
    let preparation = new AbortController();
    const prepare = () => prepared ??= limitedWait(signal => Promise.all([
        firstPage(AbortSignal.any([signal, preparation.signal]), 12), loadPublicProfile(author, true),
    ]), 5500).then(result => {
        const [page, profile] = result;
        const audience = profile?.visibility?.reviews || 'public';
        if (!page || !profile || continuationReview(page, deck)?.postId !== target ||
            audience === 'private' || audience !== page.audience || !canView(audience))
            return [null, profile];
        if (isCurrent() && !preparation.signal.aborted) {
            preview.innerHTML = continuedReviewDestination(author, page);
            positionReviewPreview();
        }
        return result;
    }).catch(error => { prepared = undefined; throw error; });
    const positionReviewPreview = () => {
        const anchor = [...preview.querySelectorAll('[data-profile-review-id]')].find(el => el.dataset.profileReviewId === target);
        if (preview.isConnected && anchor) {
            anchor.setAttribute('data-continuation-anchor', '');
            preview.scrollTop += anchor.getBoundingClientRect().top - preview.getBoundingClientRect().top - 16;
        }
    };
    const visibility = new IntersectionObserver(([entry]) => {
        if (overlay.dataset.continuationProvisional !== undefined)
            return;
        if (entry?.isIntersecting) {
            if (preparation.signal.aborted)
                preparation = new AbortController();
            void prepare().catch(() => { });
        }
        else if (!drag?.claimed && !busy && !preview.isConnected && !preview.querySelector('[data-profile-review-id]')) {
            preparation.abort();
        }
    }, { threshold: .15 });
    visibility.observe(button);
    let paintTimer = 0;
    const observer = new MutationObserver(() => {
        if (!overlay.isConnected) {
            preparation.abort();
            visibility.disconnect();
            observer.disconnect();
            discardPreview();
        }
    });
    observer.observe(document.getElementById('app') || stage, { childList: true, subtree: true });
    function discardPreview() {
        window.clearTimeout(paintTimer);
        preview.remove();
    }
    function mountPreview() {
        if (preview.isConnected)
            return;
        const header = document.querySelector('.ppAppHeader')?.getBoundingClientRect();
        const nav = document.querySelector('.shellnav')?.getBoundingClientRect();
        const wide = !!nav && nav.height > window.innerHeight * .5;
        preview.style.setProperty('--continuation-top', `${Math.max(0, header?.bottom || 0)}px`);
        preview.style.setProperty('--continuation-bottom', `${wide ? 0 : Math.max(0, window.innerHeight - (nav?.top ?? window.innerHeight))}px`);
        preview.style.setProperty('--continuation-left', `${wide ? Math.max(0, nav.right) : 0}px`);
        document.body.append(preview);
        positionReviewPreview();
        if (preparation.signal.aborted)
            preparation = new AbortController();
        void prepare().catch(() => { });
    }
    let drag;
    let busy = false, ignoreClick = 0;
    const paint = (progress) => {
        overlay.style.setProperty('--pull', String(progress));
        preview.style.setProperty('--pull', String(progress));
    };
    const reset = () => {
        delete overlay.dataset.dragging;
        delete preview.dataset.dragging;
        paint(0);
        paintTimer = window.setTimeout(discardPreview, 230);
    };
    async function enter() {
        if (busy || !isCurrent())
            return;
        busy = true;
        button.setAttribute('aria-busy', 'true');
        status.textContent = '';
        if (preview.isConnected)
            paint(1);
        try {
            // Recheck the exact target on commit, not during drag. A changed library
            // or audience invalidates the handle without exposing retained rows.
            const animation = preview.isConnected && !matchMedia('(prefers-reduced-motion: reduce)').matches
                ? new Promise(resolve => window.setTimeout(resolve, 220)) : Promise.resolve();
            if (preparation.signal.aborted)
                preparation = new AbortController();
            const [[page, profile], currentAudience] = await Promise.all([
                prepare(), limitedWait(signal => readActivityAudience(fs, db, author, 'reviews').then(value => {
                    signal.throwIfAborted();
                    return value;
                }), 3500), animation,
            ]);
            if (!isCurrent())
                return;
            const audience = profile?.visibility?.reviews || 'public';
            if (!profile || !page || continuationReview(page, deck)?.postId !== target ||
                audience === 'private' || currentAudience.moving || currentAudience.audience !== audience ||
                audience !== page.audience || !canView(audience)) {
                overlay.remove();
                discardPreview();
                return;
            }
            openPublicReviewContinuation(author, profile, page);
            scrollToContinuationReview(target, discardPreview);
            pulse(22);
        }
        catch {
            if (isCurrent())
                status.textContent = 'Couldn’t open reviews. Try again.';
            reset();
        }
        finally {
            busy = false;
            button.removeAttribute('aria-busy');
        }
    }
    button.addEventListener('click', event => {
        if (event.detail && performance.now() < ignoreClick)
            return;
        void enter();
    });
    button.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0 || busy)
            return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, claimed: false };
    });
    button.addEventListener('pointermove', event => {
        if (!drag || drag.id !== event.pointerId)
            return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        if (!drag.claimed) {
            const intent = shuffleIntent(dx, dy);
            if (intent === 'vertical') {
                drag = undefined;
                return;
            }
            if (intent !== 'horizontal')
                return;
            drag.claimed = true;
            window.clearTimeout(paintTimer);
            mountPreview();
            overlay.dataset.dragging = '';
            preview.dataset.dragging = '';
            try {
                button.setPointerCapture(event.pointerId);
            }
            catch { /* Optional for synthetic streams. */ }
        }
        if (event.cancelable)
            event.preventDefault();
        paint(Math.min(1, Math.max(0, -dx / Math.max(1, stage.clientWidth))));
    });
    function finish(event) {
        if (drag?.id !== event.pointerId)
            return;
        const current = drag;
        drag = undefined;
        if (!current?.claimed) {
            // Browsers can suppress a synthetic click for a deliberate tap just
            // after a captured swipe. Recognize that fresh short touch directly;
            // mouse and keyboard still activate through the native button click.
            if (event.type === 'pointerup' && event.pointerType === 'touch' &&
                event.timeStamp - current.at <= 550 &&
                Math.hypot(event.clientX - current.x, event.clientY - current.y) < 8) {
                ignoreClick = performance.now() + 450;
                void enter();
            }
            return;
        }
        ignoreClick = performance.now() + 450;
        delete overlay.dataset.dragging;
        delete preview.dataset.dragging;
        if (event.type === 'pointerup' && current.x - event.clientX >= Math.min(108, stage.clientWidth * .28))
            void enter();
        else
            reset();
    }
    button.addEventListener('pointerup', finish);
    button.addEventListener('pointercancel', finish);
    button.addEventListener('lostpointercapture', event => {
        // Touch may first capture on the handle's label. Transferring capture to
        // the button must not cancel a drag in progress.
        if (event.target === button)
            finish(event);
    });
    stage.parentElement?.querySelector('[data-cover-dots]')?.addEventListener('pointerdown', () => overlay.remove(), { once: true });
    return true;
}
export async function loadAdditionalReviews(author, view, current, canView, paint) {
    if (view.pending || view.restricted || (view.page && !view.page.more))
        return;
    view.pending = true;
    view.error = false;
    try {
        if (!current() || !db || !publicFeed)
            return;
        const next = await loadProfileReviewPage(fs, db, publicFeed, author, audience => current() && canView(audience), view.page);
        if (!current())
            return;
        if (!next || (view.page && next.audience !== view.page.audience)) {
            view.page = undefined;
            view.restricted = true;
        }
        else
            view.page = next;
    }
    catch {
        if (current())
            view.error = true;
    }
    finally {
        view.pending = false;
        if (current())
            paint();
    }
}
function scrollToContinuationReview(target, complete) {
    requestAnimationFrame(() => {
        const row = [...document.querySelectorAll('[data-profile-review-id]')].find(el => el.dataset.profileReviewId === target);
        complete();
        if (!row || navigation.page !== 'publicprofile' || !navigation.routeKey.endsWith('/continued'))
            return;
        row.setAttribute('data-continuation-anchor', '');
        row.scrollIntoView({ block: 'start', behavior: 'instant' });
        row.querySelector('button')?.focus({ preventScroll: true });
    });
}
