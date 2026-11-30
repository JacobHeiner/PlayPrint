import { score } from '../domain/scoring.js';
import { gate, scope } from '../services/auth.js';
import { gameFor, gameKey, pp660Register } from '../services/catalog.js';
import { pp652Add, publicFeed } from '../services/community-feed.js';
import { recommendationGame } from '../services/recommendation-catalog.js';
import { writePref } from '../services/preferences.js';
import { fs, pp651SearchRun, socialState } from '../services/profiles.js';
import { navigation } from '../state/navigation.js';
import { reviewLibrary } from '../state/review-library.js';
import { reviewSession } from '../state/review-session.js';
import { pp643slide, pp64update } from './activity.js';
import { pp654Backlog, pp656Add } from './backlog.js';
import { pp654Open } from './discovery.js';
import { esc, pp644date, v61dialog } from './dom.js';
import { pp656Card } from './feed.js';
import { beginSharedReview, fmt, ringReveal, scoreStyle } from './reviews.js';
import { render } from './shell.js';
import { v6col, v6collections, v6game, v6id, v6save } from './tier-lists.js';
let pp654Epoch = 0;
let pp665History = [];
export async function pp654Community() {
    pp665History = [];
    const el = document.querySelector('#pp654community'), game = navigation.pp654Game;
    if (!el || !game)
        return;
    const epoch = ++pp654Epoch, tab = navigation.pp654Tab;
    if (!publicFeed) {
        el.textContent = 'Community unavailable.';
        return;
    }
    try {
        const snap = await fs.getDocs(fs.query(publicFeed, fs.where('gameId', '==', game.id), fs.limit(100)));
        if (epoch !== pp654Epoch || !el.isConnected)
            return;
        let all = snap.docs
            .map((d) => ({ ...d.data(), postId: d.id }))
            .filter((x) => x.type === 'review' && Number.isFinite(x.score) && Number.isFinite(x.time));
        pp665History = all;
        let users = new Map();
        for (let x of all) {
            let a = users.get(x.authorId) || [];
            a.push(x.score);
            users.set(x.authorId, a);
        }
        let av = [...users.values()].map((a) => a.reduce((s, n) => s + n, 0) / a.length);
        let scoreEl = document.querySelector('#pp656communityscore');
        if (scoreEl) {
            let avg = av.length ? av.reduce((s, n) => s + n, 0) / av.length : null;
            scoreEl.textContent = avg === null ? 'N/A' : fmt(avg);
            scoreEl.style.cssText = avg === null ? '' : scoreStyle(avg);
        }
        let rows = all
            .filter((x) => x.type === 'review' && (tab !== 'Friends' || socialState.following.has(x.authorId)))
            .sort((a, b) => b.time - a.time);
        el.innerHTML =
            (tab === 'Popular'
                ? '<p class="muted">Popularity ranking is not available yet. Showing recent reviews.</p>'
                : '') + (rows.map((x) => pp656Card(x)).join('') || '<p class="muted">No reviews yet.</p>');
    }
    catch {
        if (el.isConnected)
            el.textContent = 'Unable to load community reviews.';
    }
}
export function attachGameCommunityActions() {
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-652add],[data-652gameview]');
        if (!b)
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (b.dataset['652add'])
            pp652Add(b.dataset['652add'], pp651SearchRun);
        else {
            const id = b.dataset['652gameview'] || '';
            const recommended = b.closest('.recommendation-rail');
            const game = recommended ? recommendationGame(id) : gameFor(id);
            if (game)
                pp654Open(recommended ? pp660Register(game) : game);
        }
    }, true);
    document.addEventListener('click', (e) => {
        if (!e.target.closest('[data-665history]'))
            return;
        e.stopImmediatePropagation();
        let rows = [...pp665History].sort((a, b) => a.time - b.time), users = new Map(), points = rows.map((x) => {
            let v = users.get(x.authorId) || [0, 0];
            v = [v[0] + x.score, v[1] + 1];
            users.set(x.authorId, v);
            return [...users.values()].reduce((a, v) => a + v[0] / v[1], 0) / users.size;
        });
        let xy = points.map((n, i) => [
            30 + (270 * (rows[i].time - rows[0].time)) / Math.max(1, rows.at(-1).time - rows[0].time),
            120 - (n * 105) / 102,
        ]);
        let dlg = v61dialog('<h3>Community score history</h3>' +
            (!rows.length
                ? '<p>No review history available.</p>'
                : '<h2>' +
                    fmt(points.at(-1)) +
                    '</h2><svg viewBox="0 0 320 140" role="img" aria-label="Community score history">' +
                    [0, 50, 102]
                        .map((n) => '<text x="0" y="' +
                        (124 - (n * 105) / 102) +
                        '" fill="currentColor" font-size="10">' +
                        n +
                        '</text><path d="M30 ' +
                        (120 - (n * 105) / 102) +
                        'H300" stroke="currentColor" opacity=".15"/>')
                        .join('') +
                    '<polyline points="' +
                    xy.map((p) => p.join(',')).join(' ') +
                    '" fill="none" stroke="#3478bb" stroke-width="2"/>' +
                    xy.map((p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="#3478bb"/>').join('') +
                    '</svg><div class="row"><small>' +
                    esc(pp644date(rows[0].time)) +
                    '</small><small>' +
                    esc(pp644date(rows.at(-1).time)) +
                    '</small></div><p class="muted">Cumulative average, equally weighted per reviewer. Based on available reviews.</p>') +
            '<button data-close>Back</button>');
        dlg.querySelector('[data-close]').onclick = () => dlg.close();
        dlg.querySelector('svg')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350 });
    }, true);
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-654action],[data-654tab],[data-654open],[data-reviewback]');
        if (!b)
            return;
        if (b.hasAttribute('data-reviewback')) {
            if (!navigation.pp654ReviewReturn)
                return;
            navigation.pp654ReviewReturn = false;
            e.stopImmediatePropagation();
            navigation.page = 'gameprofile';
            render();
            window.scrollTo(0, 0);
            pp643slide(true);
            return;
        }
        e.stopImmediatePropagation();
        if (b.dataset['654open']) {
            pp654Open(v6game(b.dataset['654open']));
            return;
        }
        if (b.dataset['654tab']) {
            navigation.pp654Tab = b.dataset['654tab'];
            render();
            return;
        }
        const action = b.dataset['654action'], game = navigation.pp654Game;
        if (!game)
            return;
        if (action === 'back') {
            navigation.page = navigation.pp654Origin;
            render();
            window.scrollTo(0, navigation.pp654Scroll);
            pp643slide(true);
            if (navigation.page === 'browse') {
                const t = document.querySelector('[data-651tab="Games"]');
                setTimeout(() => t?.click(), 0);
            }
            return;
        }
        if (!scope) {
            gate('Sign in to use this feature');
            return;
        }
        if (action === 'status') {
            pp64update(game.id);
            return;
        }
        if (action === 'backlog') {
            let a = pp654Backlog();
            if (a.includes(game.id))
                writePref('playprint.backlog.v1', a.filter((x) => x !== game.id));
            else
                pp656Add(game.id);
            render();
        }
        if (action === 'collection') {
            let dlg = v61dialog('<h3>Add to Collection</h3>' +
                v6collections
                    .map((c) => '<button data-654col="' +
                    esc(c.id) +
                    '">' +
                    esc(c.name) +
                    (c.games.includes(game.id) ? ' ✓' : '') +
                    '</button>')
                    .join('') +
                '<button data-newcol>New Collection</button><button data-close>Cancel</button>');
            dlg.onclick = (ev) => {
                let z = ev.target.closest('button');
                if (!z)
                    return;
                if (z.hasAttribute('data-close'))
                    dlg.close();
                if (z.hasAttribute('data-newcol')) {
                    let n = prompt('Collection name');
                    if (!n?.trim())
                        return;
                    v6collections.push({ id: v6id(), name: n.trim(), games: [game.id] });
                    v6save();
                    dlg.close();
                }
                if (z.dataset['654col']) {
                    let c = v6col(z.dataset['654col']);
                    if (c && !c.games.includes(game.id)) {
                        c.games.push(game.id);
                        v6save();
                    }
                    dlg.close();
                }
            };
        }
        if (action === 'review') {
            if (reviewSession.d.name &&
                reviewSession.stage !== 'select' &&
                !confirm('Start a new review? Your unfinished review may be replaced.'))
                return;
            beginSharedReview(game);
        }
        if (action === 'mine') {
            let list = reviewLibrary.library
                .filter((y) => gameKey(y) === game.id)
                .sort((a, b) => b.saved - a.saved), x = list[0];
            if (list.length > 1) {
                let dlg = v61dialog('<h3>My reviews</h3>' +
                    list
                        .map((y) => '<button data-reviewid="' +
                        esc(y.id) +
                        '">' +
                        esc(fmt(score(y))) +
                        ' · ' +
                        esc(new Date(y.saved || Date.now()).toLocaleDateString()) +
                        '</button>')
                        .join('') +
                    '<button data-close>Back</button>');
                dlg.onclick = (e) => {
                    let b = e.target.closest('button');
                    if (!b)
                        return;
                    dlg.close();
                    if (b.dataset.reviewid) {
                        navigation.pp654ReviewReturn = true;
                        navigation.selectedReview = b.dataset.reviewid;
                        navigation.page = 'reviewdetail';
                        render();
                        window.scrollTo(0, 0);
                        ringReveal();
                    }
                };
                return;
            }
            if (!x) {
                alert('You have not reviewed this game yet.');
                return;
            }
            navigation.pp654ReviewReturn = true;
            navigation.selectedReview = x.id;
            navigation.page = 'reviewdetail';
            render();
            window.scrollTo(0, 0);
            pp643slide();
            ringReveal();
        }
    }, true);
}
