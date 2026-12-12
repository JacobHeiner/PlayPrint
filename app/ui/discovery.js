import { platformIcons } from '../domain/platform-icons.js';
import { exploreDiscoveryMount, paintExploreDiscovery } from './explore-discovery.js';
import { exploreReviewSectionsEnabled, exploreReviewsMarkup, mountExploreReviews } from './explore-reviews.js';
import { exploreSearchBarMarkup, mountExploreSearch } from './explore-search.js';
import { publicFeed } from '../services/community-feed.js';
import { profileConnection } from '../services/profiles.js';
import { gameReviewsFor, personalGameScore } from '../services/game-reviews.js';
import { rankGames } from '../domain/search.js';
import { coverUrl, formatGameRelease } from '../domain/game-metadata.js';
import { num } from '../domain/scoring.js';
import { groups, pp670Average, score } from '../domain/scoring.js';
import { canonical, catalog, catalogCanonicalId, gameFor, gameKey, gameMetadataFor, onGameMetadata, recoverGameMetadata } from '../services/catalog.js';
import { gameTitle, pp654Cover, pp666Image, pp666Info } from './game-artwork.js';
import { pp653Credit, pp661Rows } from './game-search.js';
import { navigation } from '../state/navigation.js';
import { combined, reviewLibrary } from '../state/review-library.js';
import { pp643slide } from './activity.js';
import { pp654Backlog } from './backlog.js';
import { esc } from './dom.js';
import { ico } from './icons.js';
import { cartridgeLoading } from './cartridge-loading.js';
import { pp64current, pp64currentDisplay, pp64mark } from './profile.js';
import { fmt, scoreStyle, track } from './reviews.js';
import { pushNextBrowserRoute, render } from './shell.js';
import { v623svg, v6collections } from './tier-lists.js';
export function pp669Rail(title, rows, attr, empty) {
    let unique = [...new Map(rows.filter((x) => x.id && x.name).map((x) => [x.id, x])).values()];
    return ('<section class="pp669section"><h3>' +
        esc(title) +
        '</h3>' +
        (unique.length
            ? '<div class="pp662rail pp669rail" data-carousel-rail role="region" aria-label="' + esc(title) + '">' +
                unique
                    .slice(0, 30)
                    .map((x) => '<button ' +
                    attr +
                    '="' +
                    esc(x.id) +
                    '" aria-label="' +
                    esc(x.name) +
                    '">' +
                    pp654Cover(x.id, x.name) +
                    '</button>')
                    .join('') +
                '</div>'
            : '<p class="muted">' + esc(empty) + '</p>') +
        '</section>');
}
function pp669Genres(id, name) {
    let g = gameFor(id) || gameFor(name || id);
    return (gameMetadataFor(id, name)?.genres ||
        g?.meta?.genres ||
        gameMetadataFor(id, name || g?.name || id)?.genres ||
        []).filter((x) => typeof x === 'string');
}
function pp670Data() {
    let reviewed = combined().filter((x) => Number.isFinite(x.score)), played = new Map(), genres = new Map(), qualities = new Map(), seen = new Set(), known = new Set();
    const add = (m, k, v, color) => {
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
        let per = new Map();
        for (const r of x.reviews) {
            if (!r.deep)
                continue;
            groups.forEach((g, i) => {
                if (r.expanded[i])
                    g.items.forEach((n, j) => {
                        let v = r.details[i][j];
                        if (num(v) && Number.isFinite(v))
                            add(per, n, v * 20, g.color);
                    });
                else if (Number.isFinite(r.direct[i]))
                    add(per, g.name, r.direct[i] * 20, g.color);
            });
        }
        for (const [n, a] of per)
            add(qualities, n, pp670Average(a.values), a.color);
    }
    return { reviewed, played, genres, qualities, seen, known };
}
export function recommendationRail(rows) {
    const cards = rows.map(({ game, reason }) => {
        const cover = coverUrl(game.meta?.image) || coverUrl(game.cover);
        const artwork = pp666Image(game.id, game.name, cover);
        return '<button type="button" data-652gameview="' + esc(game.id) +
            '" aria-label="' + esc(reason ? game.name + '. ' + reason : game.name) +
            '"><span class="pp654cover" data-cached-artwork><span>' + esc(game.name) + '</span>' + artwork +
            '</span>' + (reason ? '<small>' + esc(reason) + '</small>' : '') + '</button>';
    }).join('');
    return '<section class="pp669section"><h3>Games you might like</h3>' +
        (cards ? '<div class="pp662rail pp669rail recommendation-rail" data-carousel-rail role="region" aria-label="Games you might like">' + cards + '</div>' :
            '<p class="muted">No recommendations available yet.</p>') + pp653Credit() + '</section>';
}
export function pp670Stats() {
    let d = pp670Data(), avg = pp670Average(d.reviewed.map((x) => x.score)), rank = (m) => [...m].sort((a, b) => pp670Average(b[1].values) - pp670Average(a[1].values) || b[1].values.length - a[1].values.length), bar = (n, v, color, detail, max = 100) => '<div class="pp670bar"><div class="row"><strong>' +
        esc(n) +
        '</strong><strong>' +
        esc(detail) +
        '</strong></div>' +
        track((v / max) * 100, color, 8) +
        '</div>', ratings = (m) => rank(m)
        .map(([n, a]) => bar(n, pp670Average(a.values), a.color, pp670Average(a.values).toFixed(1) +
        ' · ' +
        a.values.length +
        ' ' +
        (a.values.length === 1 ? 'game' : 'games')))
        .join(''), top = rank(d.qualities)
        .filter(([n, a]) => a.values.length >= 3)
        .slice(0, 3)
        .map(([n]) => n), genreCount = new Set([...d.played.keys(), ...d.genres.keys()]).size, plays = [...d.played].sort((a, b) => b[1] - a[1]);
    return ('<div class="pp670stats"><h2>Your gaming fingerprint</h2><p class="muted">Your preferences evolve with every review.</p><div class="pp670metrics">' +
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
        ' games. Small samples may change substantially.</small></section></div>');
}
export function gameResults(q = '') {
    let rows = [
        ...new Map([...reviewLibrary.library.map((x) => ({ id: gameKey(x), name: x.name })), ...catalog].map((x) => [
            x.id,
            x,
        ])).values(),
    ];
    if (q.trim())
        return pp661Rows(rankGames(rows, q), 'data-pickgame');
    const played = pp64current().map((x) => ({ id: x.gameId, name: x.name }));
    const ids = new Set(reviewLibrary.library.map(gameKey));
    return (pp669Rail('Recently played', played, 'data-pickgame', 'Log a game to see it here.') +
        pp669Rail('Played but not reviewed', played.filter((x) => !ids.has(x.id)), 'data-pickgame', 'No unreviewed games in your play history.'));
}
export function pp654Open(game) {
    if (navigation.page === 'reviewdetail' || navigation.page === 'feedreview')
        pushNextBrowserRoute();
    navigation.pp654Origin = navigation.page;
    navigation.pp654Scroll = window.scrollY;
    navigation.pp654Game = game;
    void recoverGameMetadata(game.id, game.name);
    navigation.pp654Tab = 'Global';
    navigation.routeKey = `game:${game.id}`;
    navigation.page = 'gameprofile';
    render();
    window.scrollTo(0, 0);
    pp643slide();
}
function gamePlatforms(metadata) {
    const icons = platformIcons(metadata?.platformDetails?.length ? metadata.platformDetails : metadata?.platforms ?? []);
    return { count: icons.length, markup: icons.length ? icons.map(({ name, asset, mark }) => '<button type="button" class="platform-icon" data-platform-name="' + esc(name) +
            '" aria-label="' + esc(name) + '" aria-haspopup="dialog">' +
            (asset ? '<span class="platform-symbol" aria-hidden="true" style="mask-image:url(assets/platforms/' +
                asset + '.svg)"></span>' : '') +
            (mark ? '<span class="platform-mark" aria-hidden="true">' + esc(mark) + '</span>' : '') +
            '</button>').join('') : '<span>Unknown</span>' };
}
const gamePageStatuses = new Set(['Playing', 'Playing Regularly', 'Completed', 'Paused', 'Dropped']);
function gameStatusPill(game) {
    const exact = catalogCanonicalId(game.id, game.name);
    const current = pp64currentDisplay().find(row => catalogCanonicalId(row.gameId, row.name) === exact);
    const status = current?.status === 'Stopped' ? 'Dropped' : current?.status;
    return status && gamePageStatuses.has(status)
        ? '<button type="button" class="plain pp654statusPill" data-654action="status" aria-haspopup="dialog" aria-label="' +
            esc('Current status: ' + status + '. Update status') + '">' + pp64mark(status) + '<span>' + esc(status) + '</span></button>'
        : '';
}
function gamePageSummary(metadata) {
    return typeof metadata?.summary === 'string' ? metadata.summary.trim() : '';
}
function gameAboutMarkup(summary) {
    const text = esc(summary);
    return '<section class="pp654about" data-game-about' + (summary ? '' : ' hidden') + '><h3>About the Game</h3>' +
        '<div class="pp654aboutText" id="pp654aboutText"><p data-game-summary>' + text + '</p>' +
        '<p data-game-summary-preview aria-hidden="true">' + text + '</p></div>' +
        '<button type="button" class="plain pp654aboutToggle" data-game-summary-toggle aria-expanded="false" aria-controls="pp654aboutText" hidden>' +
        '<span>Read more</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></section>';
}
function setGameAboutExpanded(about, expanded) {
    const toggle = about.querySelector('[data-game-summary-toggle]');
    if (!toggle || (expanded && toggle.hidden))
        return;
    about.classList.toggle('pp654aboutExpanded', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    const label = toggle.querySelector('span');
    if (label)
        label.textContent = expanded ? 'Read less' : 'Read more';
}
function measureGameAbout(about) {
    const summary = about.querySelector('[data-game-summary]');
    const preview = about.querySelector('[data-game-summary-preview]');
    const toggle = about.querySelector('[data-game-summary-toggle]');
    if (!summary || !preview || !toggle || about.hidden)
        return;
    const fullHeight = parseFloat(getComputedStyle(summary).height);
    const previewHeight = parseFloat(getComputedStyle(preview).height);
    const overflows = fullHeight > previewHeight + 1;
    about.style.setProperty('--pp-about-full-height', fullHeight + 'px');
    about.style.setProperty('--pp-about-preview-height', previewHeight + 'px');
    about.classList.toggle('pp654aboutOverflow', overflows);
    if (!overflows && toggle.getAttribute('aria-expanded') === 'true')
        setGameAboutExpanded(about, false);
    toggle.hidden = !overflows;
}
let gameAboutObserver;
export function mountGameAbout(scope) {
    gameAboutObserver?.disconnect();
    const about = scope.querySelector('[data-game-about]');
    if (!about)
        return;
    measureGameAbout(about);
    // Observe the text, not the animated wrapper, to catch wrapping and font changes
    // without measuring on every frame of the disclosure animation.
    gameAboutObserver ??= new ResizeObserver(entries => {
        const section = entries[0]?.target.closest('[data-game-about]');
        if (section?.isConnected)
            measureGameAbout(section);
    });
    about.querySelectorAll('[data-game-summary], [data-game-summary-preview]').forEach(node => gameAboutObserver?.observe(node));
}
export function pp654GamePage() {
    let x = navigation.pp654Game;
    if (!x)
        return '';
    let m = gameMetadataFor(x.id, x.name) || x.meta, mine = gameReviewsFor(x, reviewLibrary.library), saved = pp654Backlog().includes(x.id);
    const personal = personalGameScore(mine);
    const summary = gamePageSummary(m);
    const platforms = gamePlatforms(m);
    const onShelf = v6collections.some(collection => collection.games.includes(x.id));
    return ('<div class="profileview pp654page"><button class="profileback" data-654action="back" aria-label="Back">' +
        ico('Back') +
        '</button><h2 class="pp654title">' + gameTitle(x.id, x.name) + '</h2>' +
        gameStatusPill(x) +
        '<div class="pp654information"><div class="pp665meta" role="region" aria-label="Game metadata" tabindex="0" data-game-details="' + esc(x.id) + '">' +
        [
            ['Released', 'released', formatGameRelease(m?.released)],
            ['Developer', 'developers', m?.developers?.filter(Boolean).join(', ')],
            ['Genre', 'genres', m?.genres?.filter(Boolean).join(', ')],
        ]
            .map(([label, field, value]) => '<div><small>' + label + '</small><span data-game-field="' +
            field + '">' + esc(value || 'Unknown') + '</span></div>')
            .join('') +
        '<div class="game-platforms"><small>Platforms</small><div class="platform-icons"' +
        (platforms.count >= 5 ? ' data-platforms-dense' : '') + ' data-game-platforms>' + platforms.markup +
        '</div></div></div><div class="pp654hero"><button type="button" class="pp10viewerTrigger" data-pp10open data-name="' + esc(x.name) + '" data-cover="' + esc(pp666Info(x.id, x.name).url) + '" aria-label="Open interactive game case viewer">' +
        pp654Cover(x.id, x.name) +
        '</button></div></div><div id="pp654friendActivity"></div><div class="pp656scores pp665scores">' +
        '<button type="button" data-654action="personal-score"' + (mine.length ? '' : ' disabled') +
        '><span class="pp665scoreLabel">Personal score</span><strong id="pp656personalscore" class="' + (personal === null ? 'pp654unreviewed' : '') + '" style="' +
        (personal === null ? '' : scoreStyle(personal)) + '">' +
        (personal === null ? '–' : fmt(personal)) +
        '</strong><small class="pp665scoreSupport pp654notReviewed">' + (personal === null ? 'Not reviewed' : '&nbsp;') + '</small>' +
        '<span class="score-card-chevron" aria-hidden="true">›</span></button>' +
        '<button type="button" data-665history aria-haspopup="dialog" disabled><span class="pp665scoreLabel">Community score</span><strong id="pp656communityscore">…</strong><small id="pp656communitySupport" class="pp665scoreSupport">&nbsp;</small>' +
        '<span class="score-card-chevron" aria-hidden="true">›</span></button></div>' +
        '<div data-game-average-playtime="' + esc(x.id) + '" hidden></div>' +
        '<div class="pp654actions" role="group" aria-label="Game actions">' +
        [
            ['status', 'Status', 'play', 'Update status', ' aria-haspopup="dialog"'],
            ['review', 'Review', 'plus', 'Leave a review', ''],
            ['backlog', 'Backlog', 'bookmark', 'Backlog', ' aria-pressed="' + saved + '"'],
            ['collection', 'Game Shelf', 'folder', onShelf ? 'Game Shelf: in your collections' : 'Add to Game Shelf',
                ' aria-haspopup="dialog"' + (onShelf ? ' data-active="true"' : '')],
        ]
            .map(([action, label, icon, accessibleLabel, attrs]) => '<button type="button" class="plain" data-654action="' + action + '" aria-label="' + esc(accessibleLabel) +
            '"' + attrs + '>' + (icon === 'play' ? pp64mark('Playing') : v623svg(icon)) +
            '<span>' + label + '</span></button>')
            .join('') +
        '</div>' + gameAboutMarkup(summary) +
        '<button type="button" class="plain pp662mine" data-654action="mine">View my reviews (' +
        mine.length +
        ')</button>' +
        '<h3>Community Reviews</h3><div class="pp64tabs pp654reviewTabs" role="tablist" aria-label="Community reviews">' +
        [['Friends', 'Friends'], ['Global', 'All Reviews']]
            .map((t) => '<button type="button" role="tab" aria-selected="' + (t[0] === navigation.pp654Tab) + '" data-654tab="' +
            t[0] +
            '" class="' +
            (t[0] === navigation.pp654Tab ? 'chosen' : '') +
            '">' +
            t[1] +
            '</button>')
            .join('') +
        '</div><div id="pp654community">' + cartridgeLoading('Loading community reviews') + '</div></div>');
}
export function paintGameMetadata(details, metadata) {
    for (const node of details.querySelectorAll('[data-game-field]')) {
        const field = node.dataset.gameField || '';
        const value = metadata?.[field];
        if (value)
            node.textContent = (field === 'released' ? formatGameRelease(String(value)) :
                Array.isArray(value) ? value.filter(Boolean).join(', ') : String(value)) || 'Unknown';
    }
    const about = details.closest('.pp654page')?.querySelector('[data-game-about]');
    const summaryNode = about?.querySelector('[data-game-summary]');
    const summary = gamePageSummary(metadata);
    if (about && summaryNode && summary) {
        if (summaryNode.textContent !== summary) {
            summaryNode.textContent = summary;
            const preview = about.querySelector('[data-game-summary-preview]');
            if (preview)
                preview.textContent = summary;
            about.hidden = false;
            measureGameAbout(about);
        }
    }
    const platforms = details.querySelector('[data-game-platforms]');
    if (platforms && (metadata?.platformDetails?.length || metadata?.platforms?.length)) {
        const next = gamePlatforms(metadata);
        platforms.toggleAttribute('data-platforms-dense', next.count >= 5);
        if (platforms.innerHTML !== next.markup)
            platforms.innerHTML = next.markup;
    }
}
export function observeGameDetails() {
    document.addEventListener('click', event => {
        if (!(event.target instanceof Element))
            return;
        const toggle = event.target.closest('[data-game-summary-toggle]');
        const about = toggle?.closest('[data-game-about]');
        if (toggle && about)
            setGameAboutExpanded(about, toggle.getAttribute('aria-expanded') !== 'true');
    });
    onGameMetadata(game => {
        for (const details of document.querySelectorAll('[data-game-details]')) {
            const id = details.dataset.gameDetails || '';
            if (id === game.id || catalogCanonicalId(id, navigation.pp654Game?.name) === game.id)
                paintGameMetadata(details, gameMetadataFor(id, navigation.pp654Game?.name));
        }
    });
}
export function selectionPage() {
    return `<div class="panel pp652select"><h2>Select a game</h2><div class="review-game-search"><span aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></span><input type="text" id="gamesearch" placeholder="Search games" autocomplete="off" aria-label="Search games"></div><div id="gameresults">${gameResults()}</div></div>`;
}
export function pp651Search() {
    const users = profileConnection.activeTab === 'Users';
    return `<div class="profileview pp651search" data-explore-hub>${exploreSearchBarMarkup()}
    <div data-explore-discovery-content>${exploreDiscoveryMount()}
      ${exploreReviewSectionsEnabled ? exploreReviewsMarkup() : ''}
      <footer class="ppExploreAttribution">${pp653Credit()}</footer>
    </div>
    <div id="ppExploreSearchResults" data-explore-search-results hidden>
      <div class="ppExploreSearchBody"><div class="pp64tabs pp642feedtabs find-tabs" style="--feed-index:${users ? 1 : 0}">
        <button type="button" data-651tab="Games"${users ? '' : ' class="chosen"'} aria-pressed="${!users}">Games</button>
        <button type="button" data-651tab="Users"${users ? ' class="chosen"' : ''} aria-pressed="${users}">Users</button>
      </div>
      <div data-explore-search-history hidden></div>
      <div id="pp651results" aria-live="polite"></div></div>
    </div>
  </div>`;
}
export function mountExploreHub(parent = document) {
    const hub = parent.querySelector('[data-explore-hub]');
    if (!hub)
        return;
    mountExploreSearch(hub);
    paintExploreDiscovery(publicFeed);
    mountExploreReviews(hub);
}
