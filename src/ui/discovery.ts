import { eligibleRelease, rankGames } from '../domain/search.js';
import { num } from '../domain/scoring.js';
import type { Game } from '../domain/models.js';
import { groups, pp670Average, score } from '../domain/scoring.js';
import { canonical, catalog, gameFor, gameKey, onGameMetadata, pp653Meta, recoverGameMetadata } from '../services/catalog.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { pp653Credit, pp661Rows } from './game-search.js';
import { navigation } from '../state/navigation.js';
import { combined, reviewLibrary } from '../state/review-library.js';
import { pp643slide } from './activity.js';
import { pp654Backlog } from './backlog.js';
import { esc } from './dom.js';
import { ico } from './icons.js';
import { pp64current, pp64mark } from './profile.js';
import { fmt, scoreStyle, track } from './reviews.js';
import { favorites } from './settings.js';
import { render } from './shell.js';
import { v623svg } from './tier-lists.js';

export function pp669Rail(title: string, rows: Game[], attr: string, empty?: string) {
  let unique = [...new Map(rows.filter((x) => x.id && x.name).map((x) => [x.id, x])).values()];
  return (
    '<section class="pp669section"><h3>' +
    esc(title) +
    '</h3>' +
    (unique.length
      ? '<div class="pp662rail pp669rail">' +
        unique
          .slice(0, 30)
          .map(
            (x) =>
              '<button ' +
              attr +
              '="' +
              esc(x.id) +
              '" aria-label="' +
              esc(x.name) +
              '">' +
              pp654Cover(x.id, x.name) +
              '</button>',
          )
          .join('') +
        '</div>'
      : '<p class="muted">' + esc(empty) + '</p>') +
    '</section>'
  );
}

function pp669Genres(id: string, name?: string) {
  let g = gameFor(id) || gameFor(name || id);
  return (
    pp653Meta.get(id)?.genres ||
    g?.meta?.genres ||
    pp653Meta.get(canonical(name || g?.name || id))?.genres ||
    []
  ).filter((x) => typeof x === 'string');
}

function pp670Data() {
  type ScoreBucket = { values: number[]; color: string };
  let reviewed = combined().filter((x) => Number.isFinite(x.score)),
    played = new Map<string, number>(),
    genres = new Map<string, ScoreBucket>(),
    qualities = new Map<string, ScoreBucket>(),
    seen = new Set<string>(),
    known = new Set<string>();
  const add = (m: Map<string, ScoreBucket>, k: string, v: number, color: string) => {
    let a = m.get(k) || { values: [], color };
    a.values.push(v);
    m.set(k, a);
  };
  for (const x of pp64current()) {
    seen.add(x.gameId);
    for (const g of new Set(pp669Genres(x.gameId, x.name))) {
      known.add(x.gameId);
      played.set(g, (played.get(g) || 0) + 1);
    }
  }
  for (const x of reviewed) {
    seen.add(x.id);
    for (const g of new Set(pp669Genres(x.id, x.name))) {
      known.add(x.id);
      add(genres, g, x.score, '#268b78');
    }
    let per = new Map<string, ScoreBucket>();
    for (const r of x.reviews) {
      if (!r.deep) continue;
      groups.forEach((g, i) => {
        if (r.expanded[i])
          g.items.forEach((n, j) => {
            let v = r.details[i][j];
            if (num(v) && Number.isFinite(v)) add(per, n, v! * 20, g.color);
          });
        else if (Number.isFinite(r.direct[i])) add(per, g.name, (r.direct[i] as number) * 20, g.color);
      });
    }
    for (const [n, a] of per) add(qualities, n, pp670Average(a.values)!, a.color);
  }
  return { reviewed, played, genres, qualities, seen, known };
}

export function pp669Recommendations() {
  let d = pp670Data(),
    weights = new Map<string, number>();
  for (const [g, a] of d.genres) {
    let n = a.values.length,
      mean = pp670Average(a.values);
    weights.set(g, ((Math.max(0, mean! - 60) / 40) * n) / (n + 2));
  }
  for (const id of favorites)
    if (id) {
      let g = gameFor(id);
      d.seen.add(g?.id || id);
      for (const genre of new Set(pp669Genres(id, g?.name)))
        weights.set(genre, (weights.get(genre) || 0) + 0.5);
    }
  return catalog
    .filter(x => !d.seen.has(x.id) && !x.meta?.excludedFromSearch &&
      (!x.exactOnly || eligibleRelease(x.meta?.label || '', x.name)))
    .map((x) => ({
      x,
      w: [...new Set(pp669Genres(x.id, x.name))].reduce((s, g) => s + (weights.get(g) || 0), 0),
    }))
    .filter((x) => x.w > 0)
    .sort((a, b) => b.w - a.w || a.x.name.localeCompare(b.x.name))
    .map((x) => x.x);
}

export function pp670Stats() {
  let d = pp670Data(),
    avg = pp670Average(d.reviewed.map((x) => x.score)),
    rank = (m: Map<string, { values: number[]; color: string }>) =>
      [...m].sort(
        (a, b) =>
          pp670Average(b[1].values)! - pp670Average(a[1].values)! || b[1].values.length - a[1].values.length,
      ),
    bar = (n: string, v: number, color: string, detail: string, max = 100) =>
      '<div class="pp670bar"><div class="row"><strong>' +
      esc(n) +
      '</strong><strong>' +
      esc(detail) +
      '</strong></div>' +
      track((v / max) * 100, color, 8) +
      '</div>',
    ratings = (m: Map<string, { values: number[]; color: string }>) =>
      rank(m)
        .map(([n, a]) =>
          bar(
            n,
            pp670Average(a.values)!,
            a.color,
            pp670Average(a.values)!.toFixed(1) +
              ' · ' +
              a.values.length +
              ' ' +
              (a.values.length === 1 ? 'game' : 'games'),
          ),
        )
        .join(''),
    top = rank(d.qualities)
      .filter(([n, a]) => a.values.length >= 3)
      .slice(0, 3)
      .map(([n]) => n),
    genreCount = new Set([...d.played.keys(), ...d.genres.keys()]).size,
    plays = [...d.played].sort((a, b) => b[1] - a[1]);
  return (
    '<div class="pp670stats"><h2>Your gaming fingerprint</h2><p class="muted">Your preferences evolve with every review.</p><div class="pp670metrics">' +
    [
      [d.reviewed.length, 'Games reviewed'],
      [avg === null ? 'N/A' : avg.toFixed(1), 'Average score'],
      [genreCount, 'Known genres'],
    ]
      .map(([v, n]) => '<div><strong>' + v + '</strong><small>' + n + '</small></div>')
      .join('') +
    '</div><section><h3>Highest rated genres</h3>' +
    (ratings(d.genres) ||
      '<p class="muted">Review games with genre information to see your preferences.</p>') +
    '</section><section><h3>Most played genres</h3><p class="muted">Based on unique games in your logged play history.</p>' +
    (plays
      .map(([n, v]) => bar(n, v, '#268b78', v + ' ' + (v === 1 ? 'game' : 'games'), plays[0][1]))
      .join('') || '<p class="muted">Log your play activity to build these statistics.</p>') +
    '</section><section><h3>Highest rated game qualities</h3><p class="muted">Based only on ratings you explicitly submitted. Scores shown out of 100.</p>' +
    (ratings(d.qualities) ||
      '<p class="muted">Complete detailed reviews to discover your favorite game qualities.</p>') +
    '</section><section class="pp670personality"><h3>' +
    ico('Playprint') +
    ' Your gaming personality</h3><p>' +
    (top.length
      ? 'Your highest rated qualities across at least three games are ' + esc(top.join(', ')) + '.'
      : 'Keep reviewing games to reveal consistent patterns in your gaming preferences.') +
    '</p><small class="muted">Genre data available for ' +
    d.known.size +
    ' of ' +
    d.seen.size +
    ' games. Small samples may change substantially.</small></section></div>'
  );
}

export function gameResults(q = '') {
  let rows = [
    ...new Map(
      [...reviewLibrary.library.map((x) => ({ id: gameKey(x), name: x.name })), ...catalog].map((x) => [
        x.id,
        x,
      ]),
    ).values(),
  ];
  if (q.trim())
    return pp661Rows(
      rankGames(rows, q),
      'data-pickgame',
    );
  let played = pp64current().map((x) => ({ id: x.gameId, name: x.name })),
    reviewed = combined(reviewLibrary.library.slice().reverse()),
    ids = new Set(reviewed.map((x) => x.id));
  reviewed.sort(
    (a, b) =>
      Math.max(...b.reviews.map((x) => Number(x.saved || x.time || 0))) -
      Math.max(...a.reviews.map((x) => Number(x.saved || x.time || 0))),
  );
  return (
    pp669Rail('Recently played', played, 'data-pickgame', 'Log a game to see it here.') +
    pp669Rail(
      'Played but not reviewed',
      played.filter((x) => !ids.has(x.id)),
      'data-pickgame',
      'No unreviewed games in your play history.',
    ) +
    pp669Rail('Previously reviewed', reviewed, 'data-pickgame', 'Your reviewed games will appear here.')
  );
}

export function pp654Open(game: Game) {
  navigation.pp654Origin = navigation.page;
  navigation.pp654Scroll = window.scrollY;
  navigation.pp654Game = game;
  void recoverGameMetadata(game.id, game.name);
  navigation.pp654Tab = 'Friends';
  navigation.page = 'gameprofile';
  render();
  window.scrollTo(0, 0);
  pp643slide();
}

export function pp654GamePage() {
  let x = navigation.pp654Game;
  if (!x) return '';
  let m = pp653Meta.get(x.id) || x.meta || pp653Meta.get(canonical(x.name)),
    mine = reviewLibrary.library.filter((y) => gameKey(y) === x.id),
    saved = pp654Backlog().includes(x.id);
  return (
    '<div class="profileview pp654page"><button class="profileback" data-654action="back" aria-label="Back">' +
    ico('Back') +
    '</button><div class="pp654hero">' +
    pp654Cover(x.id) +
    '</div><h2>' +
    gameTitle(x.id, x.name) +
    '</h2><div class="pp665meta" data-game-details="' + esc(x.id) + '">' +
    [
      ['Released', 'released', m?.released],
      ['Developer', 'developers', m?.developers?.filter(Boolean).join(', ')],
      ['Genre', 'genres', m?.genres?.filter(Boolean).join(', ')],
      ['Platform', 'platforms', m?.platforms?.filter(Boolean).join(', ')],
    ]
      .map(([label, field, value]) => '<div><small>' + label + '</small><span data-game-field="' +
        field + '">' + esc(value || 'Unknown') + '</span></div>')
      .join('') +
    '</div><div class="pp656scores pp665scores"><span>Personal score <strong style="' +
    (mine.length ? scoreStyle(mine.reduce((a, r) => a + score(r)!, 0) / mine.length) : '') +
    '">' +
    (mine.length ? fmt(mine.reduce((a, r) => a + score(r)!, 0) / mine.length) : 'N/A') +
    '</strong></span><span>Community score <strong id="pp656communityscore">…</strong></span><button data-665history>Score History<strong><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l4 2"/></svg></strong></button></div><div class="pp654actions">' +
    [
      ['status', 'Update status', 'play'],
      ['review', 'Leave review', 'plus'],
      ['backlog', saved ? 'Remove backlog' : 'Add to backlog', 'bookmark'],
      ['collection', 'Add to Game Shelf', 'folder'],
    ]
      .map(
        ([k, n, i]) =>
          '<button class="plain" data-654action="' +
          k +
          '">' +
          (i === 'play' ? pp64mark('Playing') : v623svg(i)) +
          '<span>' +
          n +
          '</span></button>',
      )
      .join('') +
    '</div><button class="plain pp662mine" data-654action="mine">View my reviews (' +
    mine.length +
    ')</button>' +
    (m ? pp653Credit() : '') +
    '<h3>Community Reviews</h3><div class="pp64tabs">' +
    ['Friends', 'Popular', 'Global']
      .map(
        (t) =>
          '<button data-654tab="' +
          t +
          '" class="' +
          (t === navigation.pp654Tab ? 'chosen' : '') +
          '">' +
          t +
          '</button>',
      )
      .join('') +
    '</div><div id="pp654community">Loading reviews…</div></div>'
  );
}

export function observeGameDetails() {
  onGameMetadata(game => {
    for (const node of document.querySelectorAll<HTMLElement>(
      `[data-game-details="${game.id}"] [data-game-field]`,
    )) {
      const value = game.meta?.[node.dataset.gameField || ''];
      node.textContent = (Array.isArray(value) ? value.filter(Boolean).join(', ') : String(value || '')) || 'Unknown';
    }
  });
}

export function selectionPage() {
  return `<div class="panel pp652select"><h2>Select a game</h2><div style="display:flex;align-items:center;gap:8px"><span style="width:24px;flex-shrink:0"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></span><input type="text" id="gamesearch" placeholder="Search games" autocomplete="off" aria-label="Search games"></div><div id="gameresults">${gameResults()}</div></div>`;
}

export function pp651Search() {
  return '<div class="profileview pp651search"><input id="pp651query" class="pp669search" type="search" placeholder="Search games" autocomplete="off"><div class="pp64tabs"><button data-651tab="Games" class="chosen">Games</button><button data-651tab="Users">Users</button></div><div id="pp651results" aria-live="polite">Loading users…</div></div>';
}
