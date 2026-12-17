import { designNotice } from './design-dialog.js';
import { isPostedHoursTenths } from '../domain/playtime.js';
import { platformContextLabel } from '../domain/play-platform.js';
import { correctedReviewDisplayGameId } from '../domain/game-reviews.js';
import { db, fs, publicDisplayName } from '../services/profiles.js';
import { readOwnedSharedStatus } from '../services/status-interactions.js';
import { highlightReview, observeFeedHighlights } from './feed-highlights.js';
import { openLocalComments } from '../services/comments.js';
import { activeKeys, balanced, bonus, calc, calculatedScore, displayEarned, displayMax, groups, name, num, personalAdjustment, score, val as reviewRating, } from '../domain/scoring.js';
import { catalog, gameKey } from '../services/catalog.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { readPref, writePref } from '../services/preferences.js';
import { community, session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { reviewSession } from '../state/review-session.js';
import { activityView, homeFeedTabMarkup, pp643slide, pp656Posts, pp657Burst } from './activity.js';
import { pp654Open } from './discovery.js';
import { esc, pp64ago, v61dialog } from './dom.js';
import { commentIcon, ico, pp633Icon, pp64svg } from './icons.js';
import { pp645id } from './journal.js';
import { pp64avatar, pp64mark, pp64meta, pp64profile, pp64word } from './profile.js';
import { friendGameStatus } from '../domain/friend-game-activity.js';
import { homeStatusCardKind } from '../domain/status-update.js';
import { expandedReviews, fmt, lib, reviewDetails, registerReviewForSharing, ringReveal, scoreStyle, track, publishedWritten, } from './reviews.js';
import { navigateBrowserBack, render } from './shell.js';
import { collectNotifications, isNotificationSwipe, isUnreadNotification, notificationPreviewCounts, notificationPreviewPosition, reviewIdForNotification } from '../domain/notifications.js';
import { claimNotificationPreview, dismissNotifications, localNotifications, notificationLegacyCutoff, notificationPreviewCutoff, subscribeNotifications } from '../services/notifications.js';
import { reviewLibrary } from '../state/review-library.js';
import { pp651Open } from './public-profile.js';
import { homeFeedPending } from './cartridge-loading.js';
import { friendsArePlayingMount } from './friends-are-playing.js';
function val(key, review = reviewSession.d) {
    return reviewRating(key, review);
}
export function pp679History(x, expanded = expandedReviews.has(x.id)) {
    pp656Posts.set(x.id, {
        ...x,
        local: true,
        type: 'review',
        time: x.saved,
        score: score(x),
        gameId: gameKey(x),
        displayName: pp64profile().name,
    });
    if (!expanded) {
        const id = esc(x.id);
        const local = social(x);
        const reactions = local.likers?.length ?? 0;
        const comments = local.comments.filter((comment) => !comment.deleted).length;
        return `<div class="engagement reviewEngagementCounts">
      <span data-review-reaction-count="${id}" aria-label="${reactions} reactions">${ico('Like')} <span>${reactions}</span></span>
      <span data-review-comment-count="${id}" aria-label="${comments} comments">${commentIcon()} <span>${comments}</span></span>
    </div>`;
    }
    return pp679Extras(x.id, true);
}
let followSnapshot;
let notificationPanel;
const notificationPageOpened = Date.now();
function notificationSeen() {
    const seen = readPref('playprint.notificationSeen', []);
    return new Set(Array.isArray(seen) ? seen.filter(id => typeof id === 'string') : []);
}
function pendingNotifications(uid = session.uid || '') {
    if (!uid)
        return [];
    const state = localNotifications(uid);
    return collectNotifications(followSnapshot?.uid === uid ? followSnapshot.rows : [], state.received, new Set(state.dismissed));
}
function unreadCount() {
    const seen = notificationSeen();
    return pendingNotifications().filter(row => isUnreadNotification(row, seen)).length;
}
function notificationBellLabel(count) {
    return count ? `Notifications, ${count} unread` : 'Notifications';
}
let notificationRefreshFrame = 0;
function refreshWhenBellIsMounted() {
    if (!session.uid || notificationRefreshFrame)
        return;
    notificationRefreshFrame = window.requestAnimationFrame(() => {
        notificationRefreshFrame = 0;
        refreshNotifications();
    });
}
export function notificationBellMarkup() {
    const count = unreadCount();
    refreshWhenBellIsMounted();
    return `<button type="button" class="pp657bell" data-657bell aria-label="${notificationBellLabel(count)}" aria-haspopup="dialog"><svg viewBox="0 0 48 48" width="42" height="42" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M10 32Q15 27 15 17a9 9 0 0 1 18 0q0 10 5 15Z"/><path d="M20 36q4 7 8 0"/></svg><span class="pp657badge" data-657count aria-hidden="true"${count ? '' : ' hidden'}>${count > 99 ? '99+' : count || ''}</span></button>`;
}
const previewDuration = 3000;
let notificationPreview;
function hideNotificationPreview() {
    notificationPreview?.cleanup();
    notificationPreview = undefined;
}
function visibleNotificationBell() {
    return [...document.querySelectorAll('[data-657bell]')]
        .find(bell => Boolean(bell.offsetWidth && bell.offsetHeight));
}
function createNotificationPreview(uid) {
    const element = document.createElement('div');
    element.className = 'pp657arrival';
    element.setAttribute('role', 'status');
    element.setAttribute('aria-atomic', 'true');
    element.style.visibility = 'hidden';
    document.body.append(element);
    const viewport = window.visualViewport;
    let frame = 0;
    const place = () => {
        frame = 0;
        const bell = visibleNotificationBell();
        const bounds = bell?.getBoundingClientRect();
        const view = {
            left: viewport?.offsetLeft ?? 0, top: viewport?.offsetTop ?? 0,
            width: viewport?.width ?? document.documentElement.clientWidth,
            height: viewport?.height ?? document.documentElement.clientHeight,
        };
        if (!bounds || bounds.bottom <= view.top || bounds.top >= view.top + view.height ||
            bounds.right <= view.left || bounds.left >= view.left + view.width) {
            element.style.visibility = 'hidden';
            return;
        }
        element.style.maxWidth = `${Math.max(0, view.width - 16)}px`;
        const { offsetWidth: width, offsetHeight: height } = element;
        const { left, top, notch, above } = notificationPreviewPosition(bounds, { width, height }, view);
        element.style.left = `${left}px`;
        element.style.top = `${top}px`;
        element.style.setProperty('--pp657notch', `${notch}px`);
        element.classList.toggle('pp657arrivalAbove', above);
        element.style.visibility = 'visible';
    };
    const schedule = () => {
        if (!frame)
            frame = window.requestAnimationFrame(place);
    };
    const observer = new MutationObserver(schedule);
    const app = document.getElementById('app');
    if (app)
        observer.observe(app, { childList: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    viewport?.addEventListener('resize', schedule);
    viewport?.addEventListener('scroll', schedule);
    const state = {
        uid, rows: new Map(), element, reposition: schedule,
        cleanup: () => {
            window.clearTimeout(state.timer);
            if (frame)
                window.cancelAnimationFrame(frame);
            observer.disconnect();
            window.removeEventListener('resize', schedule);
            window.removeEventListener('scroll', schedule, true);
            viewport?.removeEventListener('resize', schedule);
            viewport?.removeEventListener('scroll', schedule);
            element.remove();
        },
    };
    schedule();
    return state;
}
function showNotificationPreview(uid, arrivals) {
    const bell = visibleNotificationBell();
    if (!bell)
        return;
    if (notificationPreview?.uid !== uid)
        hideNotificationPreview();
    const preview = notificationPreview ??= createNotificationPreview(uid);
    for (const row of arrivals)
        preview.rows.set(row.id, row);
    const counts = notificationPreviewCounts([...preview.rows.values()]);
    const entries = [
        [counts.reaction, 'reaction', pp64svg('M12 20 4.8 13A4.7 4.7 0 1 1 12 7a4.7 4.7 0 1 1 7.2 6Z')],
        [counts.comment, 'comment', commentIcon()],
        [counts.follow, 'new follower', pp64svg('M13 7a3.5 3.5 0 1 1 -7 0 3.5 3.5 0 0 1 7 0ZM3 20v-2a6.5 6.5 0 0 1 13 0v2M19 6v8m-4-4h8')],
    ];
    preview.element.innerHTML = entries.filter(([count]) => count > 0).map(([count, label, icon]) => `<span class="pp657arrivalPart"><span class="pp657arrivalIcon" aria-hidden="true">${icon}</span><span aria-hidden="true">${count}</span><span class="pp657arrivalLabel">${count} ${label}${count === 1 ? '' : 's'}</span></span>`).join(' ');
    // Force a position update if the merged summary grows wider.
    preview.reposition();
    window.clearTimeout(preview.timer);
    preview.timer = window.setTimeout(hideNotificationPreview, previewDuration);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const icon = bell.querySelector('svg');
        icon?.getAnimations?.().forEach(animation => animation.cancel());
        icon?.animate?.([
            { transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-4px) rotate(12deg)' },
            { transform: 'translateY(0) rotate(-9deg)' }, { transform: 'translateY(-2px) rotate(5deg)' },
            { transform: 'translateY(0) rotate(0)' },
        ], { duration: 460, easing: 'ease-out' });
    }
}
export function refreshNotifications() {
    const uid = session.uid;
    const seen = notificationSeen();
    const eligible = pendingNotifications().filter(row => isUnreadNotification(row, seen));
    const n = eligible.length;
    const since = uid && !session.guest ? notificationPreviewCutoff(uid, notificationPageOpened) : Number.POSITIVE_INFINITY;
    document.querySelectorAll('[data-657bell]').forEach(bell => {
        const badge = bell.querySelector('[data-657count]');
        bell.setAttribute('aria-label', notificationBellLabel(n));
        badge.textContent = n > 99 ? '99+' : n ? String(n) : '';
        badge.hidden = !n;
    });
    const isPanelOpen = Boolean(notificationPanel?.dialog.open && notificationPanel.uid === uid);
    if (notificationPreview && (notificationPreview.uid !== uid || !n || isPanelOpen))
        hideNotificationPreview();
    if (notificationPanel?.dialog.open) {
        if (notificationPanel.uid === uid)
            notificationPanel.draw();
        else
            notificationPanel.dialog.close();
    }
    // A hidden tab or a screen without a bell must not consume arrivals before they can be presented.
    if (!uid || session.guest || document.hidden || !n || (!isPanelOpen && !visibleNotificationBell()))
        return;
    const candidates = eligible.filter(row => row.time >= since);
    const claimed = claimNotificationPreview(uid, candidates);
    const novel = candidates.filter(row => claimed.has(row.id));
    // An open panel already presents the incoming rows; don't show them again on close.
    if (!isPanelOpen && novel.length)
        showNotificationPreview(uid, novel);
}
export function replaceFollowNotifications(uid, rows) {
    if (!uid || session.uid !== uid)
        return;
    const before = notificationLegacyCutoff(uid, notificationPageOpened);
    rows = rows.filter(row => row.from && row.from !== uid).map(row => row.time < before ? row : { ...row, legacySeenId: undefined });
    followSnapshot = { uid, rows };
    refreshNotifications();
}
let pp665Return = 'home';
export function pp667Breakdown(x) {
    const values = { calculatedScore: calculatedScore(x), personalAdjustment: personalAdjustment(x), finalScore: score(x) };
    if (!x.deep)
        return { overall: num(x.overall) ? x.overall : null, groups: [], bonus: bonus(x), awards: [], ...values };
    let z = calc(x);
    return {
        overall: null,
        groups: groups.map((g, i) => ({
            rate: z.groups[i].rate,
            earned: z.groups[i].earned,
            weight: z.groups[i].max,
            direct: num(x.direct[i]) ? x.direct[i] : null,
            items: x.expanded[i] ? x.details[i].map((v) => (num(v) ? v : v === 'NA' ? 'NA' : null)) : [],
        })),
        bonus: bonus(x),
        ...values,
        awards: activeKeys(x)
            .filter((k) => val(k, x) === 5 && x.awards[k])
            .map((k) => name(k)),
    };
}
function pp667Bar(label, value, color) {
    return ('<div class="pp667bar"><div class="row"><span>' +
        esc(label) +
        '</span><strong>' +
        (num(value) ? fmt(value * 20) : value === 'NA' ? 'N/A' : 'Not rated') +
        '</strong></div>' +
        (num(value) ? track(value * 20, color, 7) : '') +
        '</div>');
}
function pp667Details(x) {
    let b = x.local ? pp667Breakdown(x) : x.breakdown;
    if (!b)
        return '<p class="muted">Detailed scores were not shared with this review.</p>';
    return ('<h3>Score breakdown</h3>' +
        (num(b.overall) ? pp667Bar('Overall Experience', b.overall, '#7662bd') : '') +
        (Array.isArray(b.groups)
            ? b.groups
                .slice(0, 3)
                .map((v, i) => {
                let g = groups[i];
                return ('<details class="pp667category" open><summary>' +
                    pp667Bar(g.name, v.rate, g.color) +
                    '</summary>' +
                    (Array.isArray(v.items) && v.items.length
                        ? v.items
                            .slice(0, g.items.length)
                            .map((n, j) => pp667Bar(g.items[j], n, g.color))
                            .join('')
                        : '<p class="muted">No individual subcategory ratings.</p>') +
                    '</details>');
            })
                .join('')
            : '') +
        '<p>Bonus points: ' +
        esc(String(b.bonus ?? 0)) +
        '</p>' +
        (Array.isArray(b.awards) ? b.awards.map((n) => '<p>★ ' + esc(String(n)) + '</p>').join('') : ''));
}
export function pp672PostKey(x) {
    return (x.postId ||
        (x.local && session.uid
            ? encodeURIComponent(session.uid + ':' + (x.type === 'review' ? 'review:' + x.id : pp645id(x)))
            : null));
}
function pp679Extras(id, comments = false) {
    return ('<button type="button" class="pp679reactions" aria-label="See who reacted" aria-haspopup="dialog" data-679reactions="' +
        esc(id) +
        '" hidden></button>' +
        (comments
            ? '<button class="pp679comments" data-656comment="' +
                esc(id) +
                '" data-679carousel="' +
                esc(id) +
                '"><span class="commentPreviewHeading">Comments <span class="commentPreviewCount">' + commentIcon() + '</span></span><span class="pp679preview"><span class="commentPreviewAvatar" hidden></span><span class="commentPreviewText">Share your thoughts</span></span></button>'
            : ''));
}
function postedHoursLabel(value) {
    return isPostedHoursTenths(value) ? ' · ' + esc(new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value / 10)) + ' h played' : '';
}
export function pp656Card(x, expanded = false, history = false, footer = '', feedTab, homeStatus = false, homeAnchor = false) {
    let id = x.local
        ? x.type === 'review'
            ? x.id
            : pp645id(x)
        : 'public:' + x.authorId + ':' + (x.postId || x.gameId + ':' + x.time + ':' + x.type);
    pp656Posts.set(id, x);
    let v = social({ id }), remote = community.reactionState?.(pp672PostKey(x)), likes = remote?.count ?? (v.likers || []).length, author = x.local ? pp64avatar(pp64profile()) : community.avatar?.(x) || '', name = x.type === 'review' && (x.local || x.authorId === session.uid) ? 'You' : esc(publicDisplayName(x)), note = x.type === 'review' ? publishedWritten({ ...x, id: id }) : esc(x.note || ''), gameId = correctedReviewDisplayGameId(x) ?? gameKey({ gameId: x.gameId, name: x.name || '' }), game = esc(gameId);
    const status = homeStatus && x.type === 'status' ? friendGameStatus(x) : null;
    const platformLabel = platformContextLabel(x.platform, x.type === 'status' ? status || x.status || x.action : undefined);
    const playtimeLabel = postedHoursLabel(x.type === 'review' ? x.reviewHoursTenths : x.statusHoursTenths);
    const statusKind = homeStatusCardKind(status, x.action);
    const paletteStatus = status === 'Stopped' ? 'Dropped' : status;
    const statusColor = paletteStatus ? pp64meta(paletteStatus)[0] : '';
    const statusIcon = statusKind === 'started'
        ? '<span class="pp64mark" style="--status:' + statusColor + '">' + pp64svg('M4 5v14M8 4l13 8-13 8z') + '</span>'
        : paletteStatus ? pp64mark(paletteStatus) : '';
    const allowSocial = x.type !== 'status' || x.local || x.feedShared !== false;
    return ('<article ' + (statusKind ? 'data-home-status="' + statusKind + '" style="--pp-home-status:' + statusColor + '" ' : '') +
        (homeAnchor && x.postId ? 'data-home-post="' + esc(x.postId) + '" ' : '') + 'class="pp64post pp656card ' +
        (expanded ? 'pp665expanded' : 'pp665compact') +
        (!expanded && !history && highlightReview(x, id, feedTab) ? ' pp686new" data-686new="' + esc(id) : '') +
        '"><div class="pp656head"><button class="pp656author" ' +
        (x.local ? 'data-656self' : 'data-651open="' + esc(x.authorId) + '"') +
        '>' +
        author +
        (name === 'You' ? '<span><strong>' : '<span><strong data-feed-author-name>') +
        name +
        '</strong> <span class="muted">' +
        esc(x.type === 'review' ? 'posted a review' : x.action || pp64word(x)) +
        (platformLabel ? ' · <span class="ppPlatformContext">' + esc(platformLabel) + '</span>' : '') +
        playtimeLabel +
        '</span></span></button><small>' +
        esc(pp64ago(x.time)) +
        '</small>' +
        (x.type === 'review'
            ? '<button class="pp64score" data-656detail="' +
                esc(id) +
                '" style="' +
                scoreStyle(x.score) +
                '">' +
                fmt(x.score) +
                '</button>'
            : '') +
        '</div><div class="pp665cardrow"><button class="pp656game" data-656game="' +
        game +
        '" data-name="' +
        esc(x.name) +
        '">' +
        pp654Cover(gameId, x.name) +
        '</button><div class="pp665cardtext" ' +
        (x.type === 'review' && !expanded ? 'data-656expand="' + esc(id) + '" role="button" tabindex="0"' : '') +
        '>' + (statusIcon ? '<span class="pp641tag" aria-hidden="true">' + statusIcon + '</span>' : '') + '<strong>' +
        gameTitle(gameId, x.name) +
        '</strong>' +
        (note ? '<div class="pp656note ' + (expanded ? 'full' : '') + '">' + note + '</div>' : '') +
        '</div>' +
        '</div>' +
        '<div class="socialTabs pp656social">' + (allowSocial ? '<button data-656like="' +
        esc(id) +
        '" aria-label="Like" aria-pressed="' +
        (remote ? !!remote.mine : !!v.liked) +
        '">' +
        ico('Like') +
        ' ' +
        likes +
        '</button>' +
        (expanded && x.type === 'review' ? '' : '<button data-656comment="' +
            esc(id) +
            '" aria-label="Comments">' +
            commentIcon() +
            ' ' +
            v.comments.filter((comment) => !comment.deleted).length +
            '</button>') : '') +
        (x.type === 'review' && x.authorId === session.uid && x.postId
            ? '<button data-664delete="' + esc(x.postId) + '" aria-label="Delete review">Delete</button>'
            : '') +
        (x.local && x.type === 'status'
            ? '<button data-64="event" data-id="' +
                game +
                '" data-time="' +
                x.time +
                '" aria-label="Edit status">' +
                pp64svg('M4 20l4-1L20 7l-3-3L5 16z') +
                '</button>'
            : '') +
        '</div>' +
        ((expanded || history) && x.type === 'review' ? pp679Extras(id, expanded) : '') +
        footer + '</article>');
}
function pp682Breakdown(x) {
    if (x.local) {
        const review = x;
        return reviewDetails(review, { points: displayEarned(review), weights: displayMax(review), bonus: bonus(review), calculatedScore: calculatedScore(review) ?? undefined, personalAdjustment: personalAdjustment(review), finalScore: score(review) ?? undefined });
    }
    const b = x.breakdown;
    if (!b)
        return '<p class="muted">Detailed scores were not shared with this review.</p>';
    const rows = Array.isArray(b.groups) ? b.groups : [], valid = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 5, deep = rows.length === 3, points = groups.map((g, i) => {
        const n = rows[i]?.earned;
        return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
    }), hasPoints = deep && points.every((n) => n !== null) && points.reduce((a, b) => a + b, 0) <= 100.001;
    const model = {
        name: x.name || '',
        note: x.note || '',
        cursor: [0, 0, 0],
        id: x.postId || `shared:${x.authorId || 'viewer'}:${x.gameId}:${x.time}`,
        deep,
        overall: valid(b.overall) ? b.overall : null,
        weights: [1, 1, 1],
        expanded: groups.map((g, i) => Array.isArray(rows[i]?.items) && rows[i].items.length > 0),
        direct: groups.map((g, i) => (valid(rows[i]?.direct) ? rows[i].direct : null)),
        details: groups.map((g, i) => g.items.map((n, j) => valid(rows[i]?.items?.[j]) ? rows[i].items[j] : rows[i]?.items?.[j] === 'NA' ? 'NA' : null)),
        awards: {},
        calculatedScore: typeof b.calculatedScore === 'number' ? b.calculatedScore : typeof x.calculatedScore === 'number' ? x.calculatedScore : undefined,
        personalAdjustment: typeof b.personalAdjustment === 'number' ? b.personalAdjustment : typeof x.personalAdjustment === 'number' ? x.personalAdjustment : undefined,
        finalScore: typeof b.finalScore === 'number' ? b.finalScore : typeof x.finalScore === 'number' ? x.finalScore : undefined,
    };
    for (let i = 0; i < groups.length; i++) {
        if (Array.isArray(b.awards) && b.awards.includes(groups[i].name))
            model.awards['g' + i] = true;
        groups[i].items.forEach((n, j) => {
            if (Array.isArray(b.awards) && b.awards.includes(n))
                model.awards['d' + i + ':' + j] = true;
        });
    }
    const weights = groups.map((_, i) => rows[i]?.weight);
    return reviewDetails(model, {
        points: hasPoints ? balanced(points) : points,
        weights: deep && weights.every((weight) => typeof weight === 'number' && Number.isFinite(weight) && weight >= 0 && weight <= 100)
            ? balanced(weights) : undefined,
        bonus: b.bonus === 1 || b.bonus === 2 ? b.bonus : undefined,
        calculatedScore: typeof b.calculatedScore === 'number' ? b.calculatedScore : typeof x.calculatedScore === 'number' ? x.calculatedScore : undefined,
        personalAdjustment: typeof b.personalAdjustment === 'number' ? b.personalAdjustment : typeof x.personalAdjustment === 'number' ? x.personalAdjustment : 0,
        finalScore: typeof b.finalScore === 'number' ? b.finalScore : typeof x.finalScore === 'number' ? x.finalScore : typeof x.score === 'number' ? x.score : undefined,
    }).replace(/(<div class="pp632overall">Overall Score <strong class="pp632score" style=")[^"]*">[^<]*/, '$1' + scoreStyle(x.score) + '">' + fmt(x.score));
}
export function pp656Expanded() {
    const x = activityView.pp656Selected;
    if (!x)
        return ('<div class="profileview"><button class="profileback" data-656back>' + ico('Back') + '</button></div>');
    const id = x.local
        ? x.id
        : 'public:' + x.authorId + ':' + (x.postId || x.gameId + ':' + x.time + ':' + x.type);
    pp656Posts.set(id, x);
    const gameId = correctedReviewDisplayGameId(x) ?? gameKey({ gameId: x.gameId, name: x.name || '' });
    const game = esc(gameId);
    const author = x.local ? pp64avatar(pp64profile()) : community.avatar?.(x) || '', note = publishedWritten({ ...x, id: id });
    const platformLabel = platformContextLabel(x.platform);
    const shareOnly = x.type === 'review' && !x.local && !x.breakdown;
    if (shareOnly)
        registerReviewForSharing(id, {
            id: id, name: x.name || x.gameName || 'Game review', gameId: x.gameId,
            note: x.note || '', overall: typeof x.rating === 'number' ? x.rating : typeof x.score === 'number' ? x.score / 20 : null,
            deep: false, weights: [1, 1, 1], direct: [null, null, null], details: groups.map(() => groups[0].items.map(() => null)),
            cursor: [0, 0, 0], expanded: [false, false, false], awards: {}, calculatedScore: x.calculatedScore ?? undefined,
            personalAdjustment: x.personalAdjustment, finalScore: x.finalScore ?? x.score ?? undefined,
        });
    return ('<div class="profileview profileScreen pp632review pp682public"><div class="sectionhead"><button class="profileback" data-656back aria-label="Back">' +
        ico('Back') +
        '</button><h2>Review Details</h2></div><div class="pp656head"><button class="pp656author" ' +
        (x.local ? 'data-656self' : 'data-651open="' + esc(x.authorId) + '"') +
        '>' +
        author +
        '<strong data-feed-author-name>' +
        esc(publicDisplayName(x)) +
        '</strong></button><small>' +
        esc(pp64ago(x.time)) + (platformLabel ? ' · ' + esc(platformLabel) : '') + postedHoursLabel(x.reviewHoursTenths) +
        '</small></div><div class="pp632hero"><div><h2><button type="button" class="review-game-title" data-656game="' +
        game + '" data-name="' + esc(x.name) + '">' +
        gameTitle(gameId, x.name, true) +
        '</button></h2></div><strong class="pp632score" style="' +
        scoreStyle(x.score) +
        '">' +
        fmt(x.score) +
        '</strong><button class="detailCover pp682cover" data-656game="' +
        game +
        '" data-name="' +
        esc(x.name) + '" aria-label="View game details for ' + esc(x.name) +
        '">' +
        pp654Cover(gameId, x.name) +
        '</button></div>' +
        (shareOnly ? `<div class="pp633shareRow"><button class="pp631share pp633share" data-pp633share-review="${esc(id)}">Share</button></div>` : '') +
        (note
            ? '<div class="written pp682written">' + note + '</div>'
            : '<p class="muted">No written review.</p>') +
        '<div class="socialTabs pp656social"><button data-656like="' +
        esc(id) +
        '" aria-label="Like">' +
        ico('Like') +
        ' 0</button></div>' +
        pp679Extras(id, true) +
        pp682Breakdown(x) +
        '</div>');
}
function pp656Refresh() {
    let y = window.scrollY;
    render();
    window.scrollTo(0, y);
}
export function pp64home() {
    return `<div class="profileview pp642home">${homeFeedTabMarkup()}${friendsArePlayingMount()}<div data-home-pull-space></div><div class="pp655body"><div class="feed-new-wrap"><button data-feed-new type="button" hidden></button></div><div data-home-connection-success hidden></div><div id="pp652feed">${homeFeedPending}</div><div data-home-page-loading hidden></div></div><button class="v624maker pp643float" data-64="status">${pp633Icon('play')} Update Status</button></div>`;
}
// Local social data boundary; future account integration belongs here.
export function social(x) {
    return (readPref('playprint.social.v1', {})[x.id] || {
        liked: false,
        comments: [],
    });
}
export function saveSocial(x, v) {
    let all = readPref('playprint.social.v1', {});
    all[x.id] = v;
    writePref('playprint.social.v1', all);
}
export function pp645social(x) {
    let id = pp645id(x), v = social({ id });
    return `<div class="socialTabs pp645social"><button data-645like="${esc(id)}" aria-pressed="${!!v.liked}">${ico('Like')} ${(v.likers || []).length}</button><button data-645comment="${esc(id)}">${commentIcon()} <span data-local-comment-count="${esc(id)}">${v.comments.filter((comment) => !comment.deleted).length}</span></button></div>`;
}
export function pp645comments(id) {
    const key = { id };
    openLocalComments(id, () => social(key).comments, (comments) => {
        saveSocial(key, { ...social(key), comments });
        const count = comments.filter((comment) => !comment.deleted).length;
        for (const trigger of document.querySelectorAll('[data-local-comment-count]')) {
            if (trigger.dataset.localCommentCount === id)
                trigger.textContent = String(count);
        }
    });
}
function notificationName(row) {
    // The old event alone cannot prove this update is still shared.
    if (row.postType === 'status')
        return 'Play activity';
    return row.name || publicDisplayName({ authorId: row.from, displayName: 'Someone' });
}
function notificationMessage(row) {
    if (row.postType === 'status')
        return row.kind === 'comment' ? 'received a comment' : 'received a reaction';
    return row.kind === 'follow' ? 'followed you' :
        row.kind === 'comment' ? 'commented on your review' : row.like ? 'liked your review' : 'reacted to your review';
}
function resolveNotificationReview(uid, row) {
    const id = reviewIdForNotification(uid, row.postId || '');
    const review = id && reviewLibrary.library.find(entry => entry.id === id);
    return review ? {
        ...review, type: 'review', authorId: uid, local: true, gameId: gameKey(review),
        postId: row.postId, time: review.saved, displayName: pp64profile().name, score: score(review),
    } : null;
}
function openNotificationReview(post) {
    pp665Return = navigation.page;
    activityView.pp656Scroll = window.scrollY;
    activityView.pp656Selected = post;
    navigation.page = 'feedreview';
    render();
    window.scrollTo(0, 0);
    pp643slide();
    ringReveal();
}
export function attachFeedNotifications() {
    subscribeNotifications(uid => {
        if (uid === session.uid)
            refreshNotifications();
    });
    window.addEventListener('focus', refreshNotifications);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden)
            hideNotificationPreview();
        else
            refreshNotifications();
    });
    document.addEventListener('click', e => {
        const trigger = e.target.closest('[data-657bell]');
        if (!trigger)
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const uid = session.uid;
        if (session.guest || !uid) {
            community.requireAccount?.();
            return;
        }
        if (notificationPanel?.dialog.open)
            return;
        hideNotificationPreview();
        const d = v61dialog('<div class="pp657head"><h3 id="pp657title">Notifications</h3><button type="button" class="plain" data-657clear>Clear all</button></div>' +
            '<div data-657list></div><p class="muted" role="status" data-657status></p><button type="button" class="plain" data-close>Back</button>');
        d.classList.add('pp657notice');
        d.setAttribute('aria-labelledby', 'pp657title');
        const list = d.querySelector('[data-657list]');
        const clear = d.querySelector('[data-657clear]');
        const status = d.querySelector('[data-657status]');
        let rows = [];
        let openingStatus = false;
        let markup = '';
        let swipe;
        let suppressTap;
        let exit;
        const rowElements = () => [...list.querySelectorAll('[data-657row]')];
        const wantsMotion = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const translate = (x) => `translateX(${x}px)`;
        const draw = () => {
            if (exit)
                return;
            rows = pendingNotifications(uid);
            const seen = notificationSeen();
            const nextMarkup = rows.map(row => {
                const name = esc(notificationName(row));
                const msg = notificationMessage(row);
                const key = esc(row.id);
                const from = esc(row.from);
                const unread = isUnreadNotification(row, seen);
                const followBack = row.kind === 'follow' && row.from && row.from !== uid &&
                    !community.followGraph?.following.has(row.from);
                return `<div class="pp657row" data-657row="${key}">
          <button type="button" data-657item="${key}"><strong>${name}</strong> ${msg}${unread ? ' <span aria-label="Unread">●</span>' : ''}</button>
          <div class="pp657actions">
            ${followBack ? `<button type="button" class="pp651follow" data-651follow="${from}" data-657followback>Follow back</button>` : ''}
            <button type="button" class="plain" data-657dismiss="${key}" aria-label="Dismiss notification: ${name} ${msg}">Dismiss</button>
          </div>
        </div>`;
            }).join('') || '<p class="muted">No notifications.</p>';
            if (nextMarkup !== markup) {
                const active = document.activeElement;
                const focusedRow = active?.closest('[data-657row]')?.dataset['657row'];
                const action = active?.hasAttribute('data-657dismiss') ? '[data-657dismiss]' :
                    active?.hasAttribute('data-657followback') ? '[data-657followback]' : '[data-657item]';
                const index = [...list.children].indexOf(active?.closest('[data-657row]'));
                list.innerHTML = markup = nextMarkup;
                if (focusedRow) {
                    const restored = [...list.children].find(row => row.dataset['657row'] === focusedRow);
                    const fallback = list.children[Math.max(0, Math.min(index, list.children.length - 1))]?.querySelector('[data-657item]');
                    (restored?.querySelector(action) || fallback || d.querySelector('[data-close]'))?.focus();
                }
            }
            clear.disabled = !rows.length;
        };
        const dismiss = (ids) => {
            dismissNotifications(uid, ids);
            refreshNotifications();
        };
        const settleExit = (animation, reflow) => {
            if (exit?.animation !== animation)
                return;
            const removedId = exit.id;
            const positions = reflow && d.open && wantsMotion() ? new Map(rowElements().filter(row => row.dataset['657row'] !== removedId)
                .map(row => [row.dataset['657row'], row.getBoundingClientRect().top])) : null;
            exit = undefined;
            animation.cancel();
            if (!d.open)
                return;
            draw();
            if (positions) {
                const shifts = rowElements().map(row => {
                    const before = positions.get(row.dataset['657row']);
                    return [row, before === undefined ? 0 : before - row.getBoundingClientRect().top];
                });
                for (const [row, shift] of shifts) {
                    if (shift)
                        row.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: 155, easing: 'ease-out' });
                }
            }
            status.textContent = 'Notification dismissed.';
        };
        const dismissRow = (id, direction = 0, offset = 0) => {
            if (uid !== session.uid || exit?.id === id)
                return;
            if (exit)
                settleExit(exit.animation, false);
            const row = rowElements().find(el => el.dataset['657row'] === id);
            if (!row)
                return;
            if (!row.animate || !wantsMotion()) {
                dismiss([id]);
                status.textContent = 'Notification dismissed.';
                return;
            }
            const to = direction * Math.max(row.offsetWidth + 24, Math.abs(offset) + 24);
            const animation = row.animate([
                { transform: translate(offset), opacity: 1 },
                { transform: translate(to), opacity: 0 },
            ], { duration: direction ? 165 : 125, easing: 'ease-out', fill: 'forwards' });
            exit = { id, animation };
            // Save immediately; defer only the list redraw while the row exits.
            dismiss([id]);
            animation.finished.then(() => settleExit(animation, true), () => settleExit(animation, false));
        };
        notificationPanel = { uid, dialog: d, draw };
        refreshNotifications();
        d.addEventListener('close', () => {
            if (exit)
                settleExit(exit.animation, false);
            if (notificationPanel?.dialog === d)
                notificationPanel = undefined;
            if (trigger.isConnected)
                trigger.focus();
        });
        const resetSwipe = (start) => {
            start.row.style.transform = '';
            if (start.offset && start.row.animate && wantsMotion()) {
                start.row.animate([{ transform: translate(start.offset) }, { transform: 'none' }], { duration: 130, easing: 'ease-out' });
            }
        };
        d.addEventListener('pointerdown', ev => {
            if (ev.pointerType !== 'touch' || !ev.isPrimary ||
                ev.target.closest('[data-657dismiss],[data-657followback]'))
                return;
            const row = ev.target.closest('[data-657row]');
            if (!row || row.dataset['657row'] === exit?.id)
                return;
            swipe = { row, pointer: ev.pointerId, x: ev.clientX, y: ev.clientY, offset: 0 };
        });
        d.addEventListener('pointermove', ev => {
            const start = swipe;
            if (start?.pointer !== ev.pointerId || !wantsMotion())
                return;
            const dx = ev.clientX - start.x;
            const dy = ev.clientY - start.y;
            start.offset = Math.abs(dx) >= 8 && Math.abs(dx) > Math.abs(dy) * 1.5 ? dx : 0;
            start.row.style.transform = start.offset ? translate(start.offset) : '';
        });
        d.addEventListener('pointercancel', ev => {
            if (swipe?.pointer !== ev.pointerId)
                return;
            resetSwipe(swipe);
            swipe = undefined;
        });
        d.addEventListener('pointerup', ev => {
            const start = swipe;
            if (start?.pointer !== ev.pointerId)
                return;
            swipe = undefined;
            const dx = ev.clientX - start.x;
            if (!start.row.isConnected || !isNotificationSwipe(dx, ev.clientY - start.y)) {
                resetSwipe(start);
                return;
            }
            const id = start.row.dataset['657row'];
            suppressTap = { id, until: Date.now() + 350 };
            start.row.style.transform = '';
            dismissRow(id, Math.sign(dx), start.offset);
            // Prevent a synthesized click from opening the row after a swipe.
            if (ev.cancelable)
                ev.preventDefault();
        });
        d.addEventListener('click', ev => {
            const clickedRow = ev.target.closest('[data-657row]')?.dataset['657row'];
            if (clickedRow && (clickedRow === exit?.id ||
                (ev.detail !== 0 && clickedRow === suppressTap?.id && Date.now() < suppressTap.until))) {
                ev.stopPropagation();
                ev.preventDefault();
                return;
            }
            if (uid !== session.uid) {
                d.close();
                return;
            }
            const button = ev.target.closest('button');
            if (!button)
                return;
            if (button.hasAttribute('data-close'))
                d.close();
            else if (button === clear) {
                if (exit)
                    settleExit(exit.animation, false);
                const count = rows.length;
                dismiss(rows.map(row => row.id));
                d.querySelector('[data-close]')?.focus();
                status.textContent = count ? 'Notifications cleared.' : '';
            }
            else if (button.dataset['657dismiss']) {
                dismissRow(button.dataset['657dismiss']);
            }
            else if (button.dataset['657item']) {
                const row = rows.find(item => item.id === button.dataset['657item']);
                if (!row)
                    return;
                if (row.kind === 'follow' && row.from) {
                    d.close();
                    dismiss([row.id]);
                    void pp651Open(row.from);
                    return;
                }
                if (row.postType === 'status') {
                    if (openingStatus || !row.postId)
                        return;
                    openingStatus = true;
                    status.textContent = 'Loading play update…';
                    const stillOpen = () => d.open && uid === session.uid &&
                        rows.some(current => current.id === row.id);
                    void readOwnedSharedStatus(fs, db, uid, row.postId).then(post => {
                        if (!stillOpen())
                            return;
                        if (!post) {
                            dismiss([row.id]);
                            status.textContent = 'This shared play update is no longer available.';
                            return;
                        }
                        const content = '<h3>Play update</h3>' + pp656Card(post) +
                            '<form method="dialog"><button type="submit" class="plain">Back</button></form>';
                        d.close();
                        dismiss([row.id]);
                        v61dialog(content).setAttribute('aria-label', 'Play update');
                    }).catch(() => {
                        if (stillOpen())
                            status.textContent = 'Couldn’t load this play update. Try again.';
                    }).finally(() => { openingStatus = false; });
                    return;
                }
                const post = resolveNotificationReview(uid, row);
                if (post) {
                    d.close();
                    dismiss([row.id]);
                    openNotificationReview(post);
                }
                else {
                    dismiss([row.id]);
                    status.textContent = 'This review is no longer available on this device.';
                }
            }
        });
    }, true);
    observeFeedHighlights();
}
export function attachFeedActions() {
    document.addEventListener('click', (e) => {
        let b = e.target.closest('[data-656game],[data-656expand],[data-656back],[data-656detail],[data-656like],[data-656comment],[data-656self]');
        if (!b && !e.target.closest('button,a'))
            b = e.target
                .closest('.pp665compact')
                ?.querySelector('[data-656expand]');
        if (!b)
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (b.hasAttribute('data-656self')) {
            b.closest('.pp667sheet')?.close();
            navigation.page = 'profile';
            render();
            window.scrollTo(0, 0);
            return;
        }
        if (b.hasAttribute('data-656game')) {
            b.closest('.pp667sheet')?.close();
            pp654Open(catalog.find((x) => x.id === b.dataset['656game']) || {
                id: b.dataset['656game'],
                name: b.dataset.name,
            });
            return;
        }
        if (b.hasAttribute('data-656back')) {
            if (navigateBrowserBack())
                return;
            navigation.page = pp665Return;
            render();
            requestAnimationFrame(() => window.scrollTo(0, activityView.pp656Scroll));
            pp643slide(true);
            return;
        }
        let id = b.dataset['656expand'] || b.dataset['656detail'] || b.dataset['656like'] || b.dataset['656comment'], x = pp656Posts.get(id);
        if (!x)
            return;
        if (b.hasAttribute('data-656expand') || b.hasAttribute('data-656detail')) {
            activityView.pp656Selected = x;
            pp665Return = navigation.page;
            activityView.pp656Scroll = window.scrollY;
            navigation.page = 'feedreview';
            render();
            window.scrollTo(0, 0);
            pp643slide();
            ringReveal();
            return;
        }
        if (b.hasAttribute('data-656comment')) {
            const key = pp672PostKey(x);
            if (!key && x.local)
                pp645comments(x.id);
            else
                community.openComments?.(key);
            return;
        }
        if (session.guest) {
            community.requireAccount?.();
            return;
        }
        let v = social({ id });
        if (b.hasAttribute('data-656like')) {
            if (community.toggleReaction) {
                community.toggleReaction(pp672PostKey(x), id, b);
                return;
            }
            designNotice('Community unavailable', 'The community connection is not ready. Please try again.');
            return;
            v.liked = !v.liked;
            v.likers = v.liked ? ['You'] : [];
            saveSocial({ id }, v);
            let sheet = b.closest('.pp667sheet');
            if (sheet) {
                b.setAttribute('aria-pressed', String(v.liked));
                b.innerHTML = ico('Like') + ' ' + v.likers.length;
            }
            pp656Refresh();
            requestAnimationFrame(() => pp657Burst([...document.querySelectorAll('[data-656like]')].find((b) => b.dataset['656like'] === id), v.liked));
            return;
        }
        community.openComments?.(pp672PostKey(x));
    }, true);
}
