import type { Page, Rating } from '../domain/models.js';
interface LocalEngagement {
  liked: boolean;
  likers?: string[];
  comments: { text: string; time: number }[];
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

import type { ActivityPost, SavedReview } from '../domain/models.js';
import type { ReviewDraft } from '../domain/models.js';
import {
  activeKeys,
  balanced,
  bonus,
  calc,
  displayEarned,
  groups,
  name,
  num,
  score,
  val as reviewRating,
} from '../domain/scoring.js';
import { catalog, gameKey } from '../services/catalog.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { readPref, writePref } from '../services/preferences.js';
import { community, session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { reviewLibrary } from '../state/review-library.js';
import { reviewSession } from '../state/review-session.js';
import { activityView, pp643slide, pp655Icon, pp655Tab, pp656Posts, pp657Burst } from './activity.js';
import { pp654Open } from './discovery.js';
import { esc, pp644date, pp644time, pp64ago, v61dialog } from './dom.js';
import { ico, pp633Icon, pp64svg } from './icons.js';
import { pp645id, pp645refresh } from './journal.js';
import { pp64avatar, pp64events, pp64profile, pp64word } from './profile.js';
import {
  expandedReviews,
  fmt,
  lib,
  reviewDetails,
  reviewRing,
  ringReveal,
  scoreStyle,
  track,
  written,
} from './reviews.js';
import { render, sectionPage } from './shell.js';

export const feedView = {} as { pp657Notifications: FeedNotification[] };

function val(key: string, review: ReviewDraft = reviewSession.d) {
  return reviewRating(key, review);
}

export function pp679History(x: SavedReview) {
  pp656Posts.set(x.id, {
    ...x,
    local: true,
    type: 'review',
    time: x.saved,
    score: score(x),
    gameId: gameKey(x),
    displayName: pp64profile().name,
  });
  return (
    '<div class="engagement"><button data-656like="' +
    esc(x.id) +
    '" aria-label="Like">' +
    ico('Like') +
    ' 0</button><button data-656comment="' +
    esc(x.id) +
    '">' +
    ico('Comment') +
    ' ' +
    social(x).comments.length +
    '</button></div>' +
    pp679Extras(x.id, expandedReviews.has(x.id))
  );
}

function pp657CommentMotion(d: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  d.querySelector<HTMLElement>('.commentBubble:last-child')?.animate(
    [
      { transform: 'translateY(24px)', opacity: 0 },
      { transform: 'translateY(-3px)', opacity: 1 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 350, easing: 'ease-out' },
  );
}

export function pp657Bell() {
  let seen = readPref<string[]>('playprint.notificationSeen', []),
    n = feedView.pp657Notifications.filter((x) => !seen.includes(x.id)).length;
  document
    .querySelectorAll<HTMLElement>('[data-657count]')
    .forEach((e) => (e.textContent = n ? String(Math.min(n, 99)) : ''));
}

let pp665Return: Page = 'home';

export function pp667Breakdown(x: ReviewDraft) {
  if (!x.deep) return { overall: num(x.overall) ? x.overall : null, groups: [], bonus: bonus(x) };
  let z = calc(x);
  return {
    overall: null,
    groups: groups.map((g, i) => ({
      rate: z.groups[i].rate,
      earned: z.groups[i].earned,
      direct: num(x.direct[i]) ? x.direct[i] : null,
      items: x.expanded[i] ? x.details[i].map((v) => (num(v) ? v : v === 'NA' ? 'NA' : null)) : [],
    })),
    bonus: bonus(x),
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
    '<div class="pp679reactions" data-679reactions="' +
    esc(id) +
    '" hidden></div>' +
    (comments
      ? '<button class="pp679comments" data-656comment="' +
        esc(id) +
        '" data-679carousel="' +
        esc(id) +
        '"><span class="pp679preview">Be the first to comment</span><small>View comments ›</small></button>'
      : '')
  );
}

const pp686Week = 604800000;

let pp686Cache: Map<string, Map<string, number>>;

let pp686Watching: Map<HTMLElement, { start: number; timer: number | null }>;

function pp686Store(): [string, Map<string, number>] {
  const key = 'playprint.seenFeed.v1.' + (session.uid || 'guest');
  if (!pp686Cache.has(key)) {
    let rows: [string, number][] = [];
    try {
      rows = JSON.parse(localStorage.getItem(key) || '[]');
    } catch {}
    pp686Cache.set(
      key,
      new Map(
        Array.isArray(rows)
          ? rows.filter(
              (x) =>
                Array.isArray(x) &&
                typeof x[0] === 'string' &&
                Number.isFinite(x[1]) &&
                Date.now() - x[1] < pp686Week,
            )
          : [],
      ),
    );
  }
  return [key, pp686Cache.get(key)!];
}

function pp686New(x: ActivityPost, id: string) {
  const t = Number(x.time);
  return (
    !x.local &&
    x.authorId !== session.uid &&
    Number.isFinite(t) &&
    t <= Date.now() &&
    Date.now() - t < pp686Week &&
    !pp686Store()[1]!.has(id)
  );
}

function pp686Seen(id: string) {
  const [key, m] = pp686Store();
  m!.set(id, Date.now());
  for (const [k, t] of m!) if (Date.now() - t >= pp686Week) m!.delete(k);
  while (m!.size > 2000) m!.delete(m!.keys().next().value!);
  try {
    localStorage.setItem(key, JSON.stringify([...m]));
  } catch {}
  document.querySelectorAll<HTMLElement>('[data-686new]').forEach((el) => {
    if (el.dataset['686new'] === id) {
      el.classList.remove('pp686new');
      el.removeAttribute('data-686new');
      pp686Stop(el);
    }
  });
}

function pp686Stop(el: HTMLElement) {
  const s = pp686Watching.get(el);
  if (s) {
    clearTimeout(s.timer!);
    pp686Watching.delete(el);
    pp686Observer.unobserve(el);
  }
}

let pp686Observer: IntersectionObserver;

function pp686Scan() {
  for (const el of pp686Watching.keys())
    if (!el.isConnected || !el.closest<HTMLElement>('.pp642home') || !el.hasAttribute('data-686new'))
      pp686Stop(el);
  document.querySelectorAll<HTMLElement>('.pp642home [data-686new]').forEach((el) => {
    if (pp686Store()[1]!.has(el.dataset['686new']!)) {
      el.classList.remove('pp686new');
      el.removeAttribute('data-686new');
      return;
    }
    if (!pp686Watching.has(el)) {
      pp686Watching.set(el, { start: 0, timer: null });
      pp686Observer.observe(el);
    }
  });
}

export function pp656Card(x: ActivityPost, expanded = false, history = false) {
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
    name = esc(x.displayName || 'Player'),
    note = x.local && x.type === 'review' ? written(x) : esc(x.note || ''),
    game = esc(x.gameId || '');
  return (
    '<article class="pp64post pp656card ' +
    (expanded ? 'pp665expanded' : 'pp665compact') +
    (!expanded && pp686New(x, id!) ? ' pp686new" data-686new="' + esc(id) : '') +
    '"><div class="pp656head"><button class="pp656author" ' +
    (x.local ? 'data-656self' : 'data-651open="' + esc(x.authorId) + '"') +
    '>' +
    author +
    '<span><strong>' +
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
    '</button><button data-656comment="' +
    esc(id) +
    '" aria-label="Comments">' +
    ico('Comment') +
    ' ' +
    v.comments.length +
    '</button>' +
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
    '</article>'
  );
}

function pp682Breakdown(x: ActivityPost) {
  if (x.local) {
    const review = x as ActivityPost & SavedReview;
    return (review.deep ? reviewRing(review) : '') + reviewDetails(review, { points: displayEarned(review) });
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
    id: '',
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
  };
  for (let i = 0; i < groups.length; i++) {
    if (Array.isArray(b.awards) && b.awards.includes(groups[i].name)) model.awards['g' + i] = true;
    groups[i].items.forEach((n, j) => {
      if (Array.isArray(b.awards) && b.awards.includes(n)) model.awards['d' + i + ':' + j] = true;
    });
  }
  return (
    (hasPoints
      ? reviewRing({ ...model, awards: {} }, points).replace(
          /<small class="ringBonus">.*?<\/small>/,
          '<small class="ringBonus">' +
            (Number(b.bonus) > 0 ? 'Bonus +' + esc(String(b.bonus)) : '&nbsp;') +
            '</small>',
        )
      : deep
        ? '<p class="muted">Weighted category wheel unavailable for this older review.</p>'
        : '') +
    reviewDetails(model, { points: hasPoints ? balanced(points) : points }).replace(
      /(<div class="pp632overall">Overall Score <strong class="pp632score" style=")[^"]*">[^<]*/,
      '$1' + scoreStyle(x.score) + '">' + fmt(x.score),
    )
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
  const author = x.local ? pp64avatar(pp64profile()) : community.avatar?.(x) || '',
    note = x.local ? written(x) : esc(x.note || '');
  return (
    '<div class="profileview profileScreen pp632review pp682public"><div class="sectionhead"><button class="profileback" data-656back aria-label="Back">' +
    ico('Back') +
    '</button><h2>Review Details</h2></div><div class="pp656head"><button class="pp656author" ' +
    (x.local ? 'data-656self' : 'data-651open="' + esc(x.authorId) + '"') +
    '>' +
    author +
    '<strong>' +
    esc(x.displayName || 'Player') +
    '</strong></button><small>' +
    esc(pp64ago(x.time)) +
    '</small></div><div class="pp632hero"><div><h2>' +
    gameTitle(x.gameId || x.name || '', x.name) +
    '</h2></div><strong class="pp632score" style="' +
    scoreStyle(x.score) +
    '">' +
    fmt(x.score) +
    '</strong><button class="detailCover pp682cover" data-656game="' +
    esc(x.gameId || '') +
    '" data-name="' +
    esc(x.name) +
    '">' +
    pp654Cover(x.gameId || x.name!, x.name) +
    '</button></div>' +
    (note
      ? '<div class="written pp682written">' + note + '</div>'
      : '<p class="muted">No written review.</p>') +
    '<div class="socialTabs pp656social"><button data-656like="' +
    esc(id) +
    '" aria-label="Like">' +
    ico('Like') +
    ' 0</button><button data-656comment="' +
    esc(id) +
    '" aria-label="Comments">' +
    ico('Comment') +
    '</button></div>' +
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
  let p = pp64profile(),
    feed = pp655Tab,
    rows = [
      ...pp64events().map((x) => ({ ...x, type: 'status' as const })),
      ...reviewLibrary.library
        .slice()
        .sort((a, b) => b.saved - a.saved)
        .map((x) => ({ ...x, time: x.saved, type: 'review' as const })),
    ].sort((a, b) => b.time - a.time);
  return `<div class="profileview pp642home"><div class="pp642feedbar"><div class="pp64tabs pp642feedtabs" role="tablist" style="--feed-index:${['Friends', 'Popular', 'Global'].indexOf(feed)}">${['Friends', 'Popular', 'Global'].map((x) => `<button role="tab" aria-selected="${feed === x}" data-64="feed" data-id="${x}" class="${feed === x ? 'chosen' : ''}">${pp655Icon(x)}<span>${x}</span></button>`).join('')}</div></div><div class="pp655body"><div id="pp652feed" aria-live="polite">Connecting to community…</div>${feed === 'Friends' ? rows.map((x) => pp656Card({ ...x, displayName: p.name, local: true, gameId: x.type === 'review' ? gameKey(x) : x.gameId, score: x.type === 'review' ? score(x) : 0 }, false)).join('') : ''}</div><button class="v624maker pp643float" data-64="status">${pp633Icon('play')} Update Status</button></div>`;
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

export function socialView(x: { id: string }) {
  let v = social(x),
    a = v.likers || [];
  return `<div class="socialTabs"><button data-like aria-expanded="false">${ico('Like')} ${a.length}</button><button data-comments>${ico('Comment')} ${v.comments.length}</button></div><div id="likerList" hidden>${a.length ? a.map((n) => `<div>${esc(n)}</div>`).join('') : 'No likes yet.'}</div>`;
}

export function commentsPage() {
  let x = reviewLibrary.library.find((r) => r.id === navigation.selectedReview);
  if (!x) return sectionPage('Reviews', lib());
  let v = social(x);
  return `<div class="profileview profileScreen"><div class="sectionhead"><button class="profileback" data-commentback aria-label="Back to review">${ico('Back')}</button><h2>Comments</h2></div><p>${esc(x.name)} · ${pp644date(x.saved)}</p><p class="muted">Local prototype comments</p><div class="commentThread">${v.comments.map((c) => `<div class="commentBubble"><strong>You</strong> <small>${pp644date(c.time) + ' · ' + pp644time(c.time)}</small><p>${esc(c.text)}</p></div>`).join('') || '<p class="muted">No comments yet.</p>'}</div><textarea id="commentText" placeholder="Write a comment" aria-label="Write a comment"></textarea><button class="primary" data-commentadd>Post comment</button></div>`;
}

export function pp645social(x: Pick<ActivityPost, 'id' | 'gameId' | 'time'>) {
  let id = pp645id(x),
    v = social({ id });
  return `<div class="socialTabs pp645social"><button data-645like="${esc(id)}" aria-pressed="${!!v.liked}">${ico('Like')} ${(v.likers || []).length}</button><button data-645comment="${esc(id)}">${ico('Comment')} ${v.comments.length}</button></div>`;
}

export function pp645comments(id: string) {
  let x = pp64events().find((x) => pp645id(x) === id);
  if (!x) return;
  let q = v61dialog(
    `<h3>Comments</h3><p>${esc(x.name)} · ${pp644date(x.time)}</p><div class="commentThread"></div><textarea placeholder="Write a comment" aria-label="Write a comment"></textarea><button class="primary" data-post>Post comment</button><button data-close>Back</button>`,
  );
  q.classList.add('pp64dialog');
  let draw = () =>
    (q.querySelector<HTMLElement>('.commentThread')!.innerHTML =
      social({ id })
        .comments.map(
          (c) =>
            `<div class="commentBubble"><strong>You</strong> <small>${pp644date(c.time)} · ${pp644time(c.time)}</small><p>${esc(c.text)}</p></div>`,
        )
        .join('') || '<p class="muted">No comments yet.</p>');
  draw();
  q.querySelector<HTMLElement>('[data-post]')!.onclick = () => {
    let f = q.querySelector('textarea'),
      t = f!.value.trim();
    if (!t) return;
    let v = social({ id });
    v.comments.push({ text: t, time: Date.now() });
    saveSocial({ id }, v);
    f!.value = '';
    draw();
    pp645refresh();
  };
  q.querySelector<HTMLElement>('[data-close]')!.onclick = () => q.close();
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
  pp686Cache = new Map();
  pp686Watching = new Map();
  pp686Observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement,
          s = pp686Watching.get(el);
        if (!s) continue;
        const visible =
          e.isIntersecting &&
          e.intersectionRect.height >=
            Math.min(e.boundingClientRect.height, e.rootBounds?.height || innerHeight) * 0.5;
        if (visible && !document.hidden) {
          if (!s.start) {
            s.start = performance.now();
            s.timer = setTimeout(() => {
              if (el.isConnected && !document.hidden && el.dataset['686new']) pp686Seen(el.dataset['686new']);
            }, 30000);
          }
        } else if (s.start) {
          clearTimeout(s.timer!);
          if (!document.hidden && performance.now() - s.start >= 1000 && el.dataset['686new'])
            pp686Seen(el.dataset['686new']);
          s.start = 0;
        }
      }
    },
    { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] },
  );
  new MutationObserver(pp686Scan).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', () => {
    for (const el of [...pp686Watching.keys()]) pp686Stop(el);
    if (!document.hidden) pp686Scan();
  });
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
        if (pp686New(x, id!)) pp686Seen(id!);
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
        community.openComments?.(pp672PostKey(x));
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
