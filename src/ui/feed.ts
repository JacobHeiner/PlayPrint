import { publicDisplayName } from '../services/profiles.js';
import { highlightReview, observeFeedHighlights } from './feed-highlights.js';
import { openLocalComments, type LocalComment } from '../services/comments.js';
import type { Page, Rating } from '../domain/models.js';
interface LocalEngagement {
  liked: boolean;
  likers?: string[];
  comments: LocalComment[];
}

interface FeedNotification {
  id: string;
  from?: string;
  type?: string;
  text?: string;
  time: number;
  name: string;
  message: string;
  post?: ActivityPost;
}

import type { ActivityPost, SavedReview, SharedBreakdown } from '../domain/models.js';
import type { ReviewDraft } from '../domain/models.js';
import {
  activeKeys,
  balanced,
  bonus,
  calc,
  calculatedScore,
  displayEarned,
  displayMax,
  groups,
  name,
  num,
  personalAdjustment,
  score,
  val as reviewRating,
} from '../domain/scoring.js';
import { catalog, gameKey } from '../services/catalog.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { readPref, writePref } from '../services/preferences.js';
import { community, session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { reviewSession } from '../state/review-session.js';
import { activityView, pp643slide, pp655Icon, pp655Tab, pp656Posts, pp657Burst } from './activity.js';
import { pp654Open } from './discovery.js';
import { esc, pp64ago, v61dialog } from './dom.js';
import { commentIcon, ico, pp633Icon, pp64svg } from './icons.js';
import { pp645id } from './journal.js';
import { pp64avatar, pp64profile, pp64word } from './profile.js';
import {
  expandedReviews,
  fmt,
  lib,
  reviewDetails,
  registerReviewForSharing,
  ringReveal,
  scoreStyle,
  track,
  publishedWritten,
} from './reviews.js';
import { navigateBrowserBack, render } from './shell.js';
import { cartridgeLoading } from './cartridge-loading.js';

export const feedView = {} as { pp657Notifications: FeedNotification[] };

function val(key: string, review: ReviewDraft = reviewSession.d) {
  return reviewRating(key, review);
}

export function pp679History(x: SavedReview, expanded = expandedReviews.has(x.id)) {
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

export function pp657Bell() {
  let seen = readPref<string[]>('playprint.notificationSeen', []),
    n = feedView.pp657Notifications.filter((x) => !seen.includes(x.id)).length;
  document
    .querySelectorAll<HTMLElement>('[data-657count]')
    .forEach((e) => (e.textContent = n ? String(Math.min(n, 99)) : ''));
}

let pp665Return: Page = 'home';

export function pp667Breakdown(x: ReviewDraft): SharedBreakdown {
  const values = { calculatedScore: calculatedScore(x), personalAdjustment: personalAdjustment(x), finalScore: score(x) };
  if (!x.deep) return { overall: num(x.overall) ? x.overall : null, groups: [], bonus: bonus(x), awards: [], ...values };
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

function pp667Bar(label: string, value: Rating, color: string) {
  return (
    '<div class="pp667bar"><div class="row"><span>' +
    esc(label) +
    '</span><strong>' +
    (num(value) ? fmt(value * 20) : value === 'NA' ? 'N/A' : 'Not rated') +
    '</strong></div>' +
    (num(value) ? track(value * 20, color, 7) : '') +
    '</div>'
  );
}

function pp667Details(x: ActivityPost) {
  let b = x.local ? pp667Breakdown(x as ActivityPost & SavedReview) : x.breakdown;
  if (!b) return '<p class="muted">Detailed scores were not shared with this review.</p>';
  return (
    '<h3>Score breakdown</h3>' +
    (num(b.overall) ? pp667Bar('Overall Experience', b.overall, '#7662bd') : '') +
    (Array.isArray(b.groups)
      ? b.groups
          .slice(0, 3)
          .map((v, i) => {
            let g = groups[i];
            return (
              '<details class="pp667category" open><summary>' +
              pp667Bar(g.name, v.rate!, g.color) +
              '</summary>' +
              (Array.isArray(v.items) && v.items.length
                ? v.items
                    .slice(0, g.items.length)
                    .map((n, j) => pp667Bar(g.items[j], n, g.color))
                    .join('')
                : '<p class="muted">No individual subcategory ratings.</p>') +
              '</details>'
            );
          })
          .join('')
      : '') +
    '<p>Bonus points: ' +
    esc(String(b.bonus ?? 0)) +
    '</p>' +
    (Array.isArray(b.awards) ? b.awards.map((n) => '<p>★ ' + esc(String(n)) + '</p>').join('') : '')
  );
}

export function pp672PostKey(x: ActivityPost) {
  return (
    x.postId ||
    (x.local && session.uid
      ? encodeURIComponent(session.uid + ':' + (x.type === 'review' ? 'review:' + x.id : pp645id(x)))
      : null)
  );
}

function pp679Extras(id: string, comments = false) {
  return (
    '<button type="button" class="pp679reactions" aria-label="See who reacted" aria-haspopup="dialog" data-679reactions="' +
    esc(id) +
    '" hidden></button>' +
    (comments
      ? '<button class="pp679comments" data-656comment="' +
        esc(id) +
        '" data-679carousel="' +
        esc(id) +
        '"><span class="commentPreviewHeading">Comments <span class="commentPreviewCount">' + commentIcon() + '</span></span><span class="pp679preview"><span class="commentPreviewAvatar" hidden></span><span class="commentPreviewText">Share your thoughts</span></span></button>'
      : '')
  );
}

export function pp656Card(x: ActivityPost, expanded = false, history = false, footer = '', feedTab?: string) {
  let id = x.local
    ? x.type === 'review'
      ? x.id
      : pp645id(x)
    : 'public:' + x.authorId + ':' + (x.postId || x.gameId + ':' + x.time + ':' + x.type);
  pp656Posts.set(id!, x);
  let v = social({ id }),
    remote = community.reactionState?.(pp672PostKey(x)),
    likes = remote?.count ?? (v.likers || []).length,
    author = x.local ? pp64avatar(pp64profile()) : community.avatar?.(x) || '',
    name = x.type === 'review' && (x.local || x.authorId === session.uid) ? 'You' : esc(publicDisplayName(x)),
    note = x.type === 'review' ? publishedWritten({ ...x, id: id! }) : esc(x.note || ''),
    game = esc(x.gameId || '');
  return (
    '<article class="pp64post pp656card ' +
    (expanded ? 'pp665expanded' : 'pp665compact') +
    (!expanded && !history && highlightReview(x, id!, feedTab) ? ' pp686new" data-686new="' + esc(id) : '') +
    '"><div class="pp656head"><button class="pp656author" ' +
    (x.local ? 'data-656self' : 'data-651open="' + esc(x.authorId) + '"') +
    '>' +
    author +
    (name === 'You' ? '<span><strong>' : '<span><strong data-feed-author-name>') +
    name +
    '</strong> <span class="muted">' +
    esc(x.type === 'review' ? 'posted a review' : x.action || pp64word(x)) +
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
    pp654Cover(x.gameId || x.name!, x.name) +
    '</button><div class="pp665cardtext" ' +
    (x.type === 'review' && !expanded ? 'data-656expand="' + esc(id) + '" role="button" tabindex="0"' : '') +
    '><strong>' +
    gameTitle(x.gameId || x.name || '', x.name) +
    '</strong>' +
    (note ? '<div class="pp656note ' + (expanded ? 'full' : '') + '">' + note + '</div>' : '') +
    '</div>' +
    '</div>' +
    '<div class="socialTabs pp656social"><button data-656like="' +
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
    '</button>') +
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
    ((expanded || history) && x.type === 'review' ? pp679Extras(id!, expanded) : '') +
    footer + '</article>'
  );
}

function pp682Breakdown(x: ActivityPost) {
  if (x.local) {
    const review = x as ActivityPost & SavedReview;
    return reviewDetails(review, { points: displayEarned(review), weights: displayMax(review), bonus: bonus(review), calculatedScore: calculatedScore(review) ?? undefined, personalAdjustment: personalAdjustment(review), finalScore: score(review) ?? undefined });
  }
  const b = x.breakdown;
  if (!b) return '<p class="muted">Detailed scores were not shared with this review.</p>';
  const rows = Array.isArray(b.groups) ? b.groups : [],
    valid = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 5,
    deep = rows.length === 3,
    points = groups.map((g, i) => {
      const n = rows[i]?.earned;
      return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
    }),
    hasPoints = deep && points.every((n) => n !== null) && points.reduce((a, b) => a + b, 0) <= 100.001;
  const model: ReviewDraft = {
    name: x.name || '',
    note: x.note || '',
    cursor: [0, 0, 0],
    id: x.postId || `shared:${x.authorId || 'viewer'}:${x.gameId}:${x.time}`,
    deep,
    overall: valid(b.overall) ? b.overall : null,
    weights: [1, 1, 1],
    expanded: groups.map((g, i) => Array.isArray(rows[i]?.items) && rows[i].items.length > 0),
    direct: groups.map((g, i) => (valid(rows[i]?.direct) ? rows[i].direct : null)),
    details: groups.map((g, i) =>
      g.items.map((n, j) =>
        valid(rows[i]?.items?.[j]) ? rows[i].items[j] : rows[i]?.items?.[j] === 'NA' ? 'NA' : null,
      ),
    ),
    awards: {},
    calculatedScore: typeof b.calculatedScore === 'number' ? b.calculatedScore : typeof x.calculatedScore === 'number' ? x.calculatedScore : undefined,
    personalAdjustment: typeof b.personalAdjustment === 'number' ? b.personalAdjustment : typeof x.personalAdjustment === 'number' ? x.personalAdjustment : undefined,
    finalScore: typeof b.finalScore === 'number' ? b.finalScore : typeof x.finalScore === 'number' ? x.finalScore : undefined,
  };
  for (let i = 0; i < groups.length; i++) {
    if (Array.isArray(b.awards) && b.awards.includes(groups[i].name)) model.awards['g' + i] = true;
    groups[i].items.forEach((n, j) => {
      if (Array.isArray(b.awards) && b.awards.includes(n)) model.awards['d' + i + ':' + j] = true;
    });
  }
  const weights = groups.map((_, i) => rows[i]?.weight);
  return reviewDetails(model, {
    points: hasPoints ? balanced(points) : points,
    weights: deep && weights.every((weight): weight is number =>
      typeof weight === 'number' && Number.isFinite(weight) && weight >= 0 && weight <= 100)
      ? balanced(weights) : undefined,
    bonus: b.bonus === 1 || b.bonus === 2 ? b.bonus : undefined,
    calculatedScore: typeof b.calculatedScore === 'number' ? b.calculatedScore : typeof x.calculatedScore === 'number' ? x.calculatedScore : undefined,
    personalAdjustment: typeof b.personalAdjustment === 'number' ? b.personalAdjustment : typeof x.personalAdjustment === 'number' ? x.personalAdjustment : 0,
    finalScore: typeof b.finalScore === 'number' ? b.finalScore : typeof x.finalScore === 'number' ? x.finalScore : typeof x.score === 'number' ? x.score : undefined,
  }).replace(
    /(<div class="pp632overall">Overall Score <strong class="pp632score" style=")[^"]*">[^<]*/,
    '$1' + scoreStyle(x.score) + '">' + fmt(x.score),
  );
}

export function pp656Expanded() {
  const x = activityView.pp656Selected;
  if (!x)
    return (
      '<div class="profileview"><button class="profileback" data-656back>' + ico('Back') + '</button></div>'
    );
  const id = x.local
    ? x.id
    : 'public:' + x.authorId + ':' + (x.postId || x.gameId + ':' + x.time + ':' + x.type);
  pp656Posts.set(id!, x);
  const game = esc(gameKey({ gameId: x.gameId, name: x.name || '' }));
  const author = x.local ? pp64avatar(pp64profile()) : community.avatar?.(x) || '',
    note = publishedWritten({ ...x, id: id! });
  const shareOnly = x.type === 'review' && !x.local && !x.breakdown;
  if (shareOnly) registerReviewForSharing(id!, {
    id: id!, name: x.name || x.gameName || 'Game review', gameId: x.gameId,
    note: x.note || '', overall: typeof x.rating === 'number' ? x.rating : typeof x.score === 'number' ? x.score / 20 : null,
    deep: false, weights: [1, 1, 1], direct: [null, null, null], details: groups.map(() => groups[0]!.items.map(() => null)),
    cursor: [0, 0, 0], expanded: [false, false, false], awards: {}, calculatedScore: x.calculatedScore ?? undefined,
    personalAdjustment: x.personalAdjustment, finalScore: x.finalScore ?? x.score ?? undefined,
  });
  return (
    '<div class="profileview profileScreen pp632review pp682public"><div class="sectionhead"><button class="profileback" data-656back aria-label="Back">' +
    ico('Back') +
    '</button><h2>Review Details</h2></div><div class="pp656head"><button class="pp656author" ' +
    (x.local ? 'data-656self' : 'data-651open="' + esc(x.authorId) + '"') +
    '>' +
    author +
    '<strong data-feed-author-name>' +
    esc(publicDisplayName(x)) +
    '</strong></button><small>' +
    esc(pp64ago(x.time)) +
    '</small></div><div class="pp632hero"><div><h2><button type="button" class="review-game-title" data-656game="' +
    game + '" data-name="' + esc(x.name) + '">' +
    gameTitle(x.gameId || x.name || '', x.name, true) +
    '</button></h2></div><strong class="pp632score" style="' +
    scoreStyle(x.score) +
    '">' +
    fmt(x.score) +
    '</strong><button class="detailCover pp682cover" data-656game="' +
    game +
    '" data-name="' +
    esc(x.name) + '" aria-label="View game details for ' + esc(x.name) +
    '">' +
    pp654Cover(x.gameId || x.name!, x.name) +
    '</button></div>' +
    (shareOnly ? `<div class="pp633shareRow"><button class="pp631share pp633share" data-pp633share-review="${esc(id)}">${pp633Icon('share')}Share</button></div>` : '') +
    (note
      ? '<div class="written pp682written">' + note + '</div>'
      : '<p class="muted">No written review.</p>') +
    '<div class="socialTabs pp656social"><button data-656like="' +
    esc(id) +
    '" aria-label="Like">' +
    ico('Like') +
    ' 0</button></div>' +
    pp679Extras(id!, true) +
    pp682Breakdown(x) +
    '</div>'
  );
}

function pp656Refresh() {
  let y = window.scrollY;
  render();
  window.scrollTo(0, y);
}

export function pp64home() {
  const feed = pp655Tab;
  const tabs = ['Friends', 'Popular', 'Global'];
  return `<div class="profileview pp642home"><div class="pp642feedbar"><div class="pp64tabs pp642feedtabs" role="tablist" style="--feed-index:${tabs.indexOf(feed)}">${tabs.map((x) => `<button role="tab" aria-selected="${feed === x}" data-64="feed" data-id="${x}" class="${feed === x ? 'chosen' : ''}">${pp655Icon(x)}<span>${x}</span></button>`).join('')}</div><div class="feed-new-wrap"><button type="button" data-feed-new hidden></button></div></div><div class="pp655body"><div id="pp652feed">${cartridgeLoading('Loading community reviews')}</div></div><button class="v624maker pp643float" data-64="status">${pp633Icon('play')} Update Status</button></div>`;
}

// Local social data boundary; future account integration belongs here.
export function social(x: { id?: string }) {
  return (
    readPref<Record<string, LocalEngagement>>('playprint.social.v1', {})[x.id!] || {
      liked: false,
      comments: [],
    }
  );
}

export function saveSocial(x: { id?: string }, v: LocalEngagement) {
  let all = readPref<Record<string, LocalEngagement>>('playprint.social.v1', {});
  all[x.id!] = v;
  writePref('playprint.social.v1', all);
}

export function pp645social(x: Pick<ActivityPost, 'id' | 'gameId' | 'time'>) {
  let id = pp645id(x),
    v = social({ id });
  return `<div class="socialTabs pp645social"><button data-645like="${esc(id)}" aria-pressed="${!!v.liked}">${ico('Like')} ${(v.likers || []).length}</button><button data-645comment="${esc(id)}">${commentIcon()} <span data-local-comment-count="${esc(id)}">${v.comments.filter((comment) => !comment.deleted).length}</span></button></div>`;
}

export function pp645comments(id: string) {
  const key = { id };
  openLocalComments(id, () => social(key).comments, (comments) => {
    saveSocial(key, { ...social(key), comments });
    const count = comments.filter((comment) => !comment.deleted).length;
    for (const trigger of document.querySelectorAll<HTMLElement>('[data-local-comment-count]')) {
      if (trigger.dataset.localCommentCount === id) trigger.textContent = String(count);
    }
  });
}

export function attachFeedNotifications() {
  feedView.pp657Notifications = [];
  document.addEventListener(
    'click',
    (e) => {
      if (!(e.target as HTMLElement).closest<HTMLElement>('[data-657bell]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (session.guest) {
        community.requireAccount?.();
        return;
      }
      let d = v61dialog(
        '<h3>Notifications</h3><button data-657read>Mark all as read</button><div data-657list></div><button data-close>Back</button>',
      );
      d.classList.add('pp657notice');
      let draw = () => {
        let seen = readPref<string[]>('playprint.notificationSeen', []);
        d.querySelector<HTMLElement>('[data-657list]')!.innerHTML =
          feedView.pp657Notifications
            .map(
              (n, i) =>
                '<button data-657item="' +
                i +
                '"><strong>' +
                esc(n.name) +
                '</strong> ' +
                esc(n.message) +
                (seen.includes(n.id) ? '' : ' <span>●</span>') +
                '</button>',
            )
            .join('') || '<p>No notifications yet.</p>';
        pp657Bell();
      };
      draw();
      d.onclick = (ev) => {
        let b = (ev.target as HTMLElement).closest('button');
        if (!b) return;
        if (b.hasAttribute('data-close')) d.close();
        if (b.hasAttribute('data-657read')) {
          writePref(
            'playprint.notificationSeen',
            feedView.pp657Notifications.map((n) => n.id),
          );
          draw();
        }
        if (b.hasAttribute('data-657item')) {
          let n = feedView.pp657Notifications[+b.dataset['657item']!];
          writePref('playprint.notificationSeen', [
            ...new Set([...readPref<string[]>('playprint.notificationSeen', []), n.id]),
          ]);
          d.close();
          pp657Bell();
          if (n.post) {
            activityView.pp656Selected = n.post;
            activityView.pp656Scroll = window.scrollY;
            navigation.page = 'feedreview';
            render();
            pp643slide();
          }
        }
      };
    },
    true,
  );
  observeFeedHighlights();
}

export function attachFeedActions() {
  document.addEventListener(
    'click',
    (e) => {
      let b: HTMLButtonElement | null | undefined = (e.target as HTMLElement).closest<HTMLButtonElement>(
        '[data-656game],[data-656expand],[data-656back],[data-656detail],[data-656like],[data-656comment],[data-656self]',
      );
      if (!b && !(e.target as HTMLElement).closest<HTMLButtonElement>('button,a'))
        b = (e.target as HTMLElement)
          .closest<HTMLElement>('.pp665compact')
          ?.querySelector<HTMLButtonElement>('[data-656expand]');
      if (!b) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (b.hasAttribute('data-656self')) {
        b.closest<HTMLDialogElement>('.pp667sheet')?.close();
        navigation.page = 'profile';
        render();
        window.scrollTo(0, 0);
        return;
      }
      if (b.hasAttribute('data-656game')) {
        b.closest<HTMLDialogElement>('.pp667sheet')?.close();
        pp654Open(
          catalog.find((x) => x.id === b.dataset['656game']) || {
            id: b.dataset['656game']!,
            name: b.dataset.name!,
          },
        );
        return;
      }
      if (b.hasAttribute('data-656back')) {
        if (navigateBrowserBack()) return;
        navigation.page = pp665Return;
        render();
        requestAnimationFrame(() => window.scrollTo(0, activityView.pp656Scroll));
        pp643slide(true);
        return;
      }
      let id =
          b.dataset['656expand'] || b.dataset['656detail'] || b.dataset['656like'] || b.dataset['656comment'],
        x = pp656Posts.get(id!);
      if (!x) return;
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
        if (!key && x.local) pp645comments(x.id!);
        else community.openComments?.(key);
        return;
      }
      if (session.guest) {
        community.requireAccount?.();
        return;
      }
      let v = social({ id });
      if (b.hasAttribute('data-656like')) {
        if (community.toggleReaction) {
          community.toggleReaction(pp672PostKey(x), id!, b);
          return;
        }
        alert('Community connection is not ready. Please try again.');
        return;
        v.liked = !v.liked;
        v.likers = v.liked ? ['You'] : [];
        saveSocial({ id }, v);
        let sheet = b!.closest<HTMLElement>('.pp667sheet');
        if (sheet) {
          b!.setAttribute('aria-pressed', String(v.liked));
          b!.innerHTML = ico('Like') + ' ' + v.likers!.length;
        }
        pp656Refresh();
        requestAnimationFrame(() =>
          pp657Burst(
            [...document.querySelectorAll<HTMLElement>('[data-656like]')].find(
              (b) => b.dataset['656like'] === id,
            )!,
            v.liked,
          ),
        );
        return;
      }
      community.openComments?.(pp672PostKey(x));
    },
    true,
  );
}
