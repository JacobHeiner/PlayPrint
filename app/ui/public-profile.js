import { readProtectedActivity } from '../services/activity-visibility.js';
import { collectionSections, profileSections, readSharedSection, sharedGames, readSharedLists } from '../services/profile-sections.js';
import { tier } from '../domain/scoring.js';
import { scope } from '../services/auth.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { publicFeed } from '../services/community-feed.js';
import { db, edges, fs, loadPublicProfile, pp651Avatar, socialState } from '../services/profiles.js';
import { community } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { pp643slide } from './activity.js';
import { esc, v61dialog } from './dom.js';
import { pp656Card } from './feed.js';
import { ico } from './icons.js';
import { pp64mark, pp64word } from './profile.js';
import { render } from './shell.js';
import { v6game } from './tier-lists.js';
let pp689State = null;
let pp689Origin = null;
let pp689Section = '';
let pp689Sort = 'recent';
let pp689Epoch = 0;
function pp689Page() {
    const s = pp689State, back = '<button class="profileback" data-689back aria-label="Back">' + ico('Back') + '</button>';
    if (!s || !s.v)
        return '<div class="profileview">' + back + '<p>' + esc(s?.error || 'Loading profile…') + '</p></div>';
    const v = s.v, id = s.id, posts = s.posts || [], reviews = posts.filter((x) => x.type === 'review'), empty = '<p class="muted">No public information available yet.</p>';
    if (pp689Section) {
        let body = empty;
        const sharedSection = collectionSections.find(name => profileSections[name].label === pp689Section);
        if (sharedSection) {
            const gameLinks = (ids) => ids.map(id => {
                const game = v6game(id);
                return '<button class="game row" data-656game="' + esc(id) + '" data-name="' + esc(game.name) +
                    '">' + gameTitle(id, game.name) + '</button>';
            }).join('');
            body = s.sharedError ? '<p>Unable to load this section.</p>' :
                s.shared === undefined ? '<p>Loading…</p>' :
                    s.shared === null ? '<p class="muted">This section is not shared with you.</p>' :
                        (sharedSection === 'backlog' ? gameLinks(sharedGames(s.shared.games)) :
                            readSharedLists(s.shared.lists).map(list => '<section><h3>' + esc(list.title) + '</h3>' +
                                list.groups.map(group => (group.label ? '<h4>' + esc(group.label) + '</h4>' : '') +
                                    gameLinks(group.games)).join('') + '</section>').join('')) ||
                            '<p class="muted">Nothing has been added yet.</p>';
        }
        else if (pp689Section === 'Reviews') {
            let rows = reviews
                .slice()
                .sort((a, b) => pp689Sort === 'highest'
                ? b.score - a.score
                : pp689Sort === 'lowest'
                    ? a.score - b.score
                    : b.time - a.time);
            body =
                '<div class="pp64tabs">' +
                    ['recent', 'highest', 'lowest']
                        .map((k) => '<button data-689sort="' +
                        k +
                        '" class="' +
                        (k === pp689Sort ? 'chosen' : '') +
                        '">' +
                        k[0].toUpperCase() +
                        k.slice(1) +
                        '</button>')
                        .join('') +
                    '</div>' +
                    (rows.map((x) => pp656Card(x, false, true)).join('') || empty);
        }
        else if (pp689Section === 'Rankings') {
            body =
                (Array.isArray(v.reviewSummary)
                    ? v.reviewSummary
                        .slice()
                        .sort((a, b) => b.score - a.score)
                        .map((x, i) => '<div class="game row"><strong>' +
                        (i + 1) +
                        '. ' +
                        esc(x.name) +
                        '</strong><span>' +
                        esc(x.score) +
                        ' · ' +
                        esc(tier(Number(x.score))) +
                        '</span></div>')
                        .join('')
                    : '') || empty;
        }
        else if (pp689Section === 'Playprint') {
            body =
                typeof v.artwork === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.artwork)
                    ? '<img class="pp651art" src="' + esc(v.artwork) + '" alt="Public PlayPrint artwork">'
                    : empty;
        }
        else if (pp689Section === 'Play Activity') {
            body =
                posts
                    .filter((x) => x.type === 'status')
                    .sort((a, b) => b.time - a.time)
                    .map((x) => pp656Card(x))
                    .join('') || empty;
        }
        return ('<div class="profileview"><div class="sectionhead">' +
            back +
            '<h2>' +
            esc(pp689Section) +
            '</h2></div>' +
            body +
            '</div>');
    }
    const latest = posts.filter((x) => x.type === 'status').sort((a, b) => b.time - a.time), status = latest.find((x) => x.status === 'Playing') || latest.find((x) => Date.now() - x.time < 172800000);
    return ('<div class="profileview pp689public">' +
        back +
        '<div class="row" style="justify-content:flex-start;gap:14px"><button class="pp64avatarButton" data-689photo aria-label="View profile picture">' +
        pp651Avatar(v) +
        '</button><div><h2 style="font-size:22px">' +
        esc(v.displayName || 'Player') +
        '</h2><div class="pp643bio">' +
        esc(v.bio || '') +
        '</div></div>' +
        (id === scope
            ? ''
            : '<button class="pp651follow ' +
                (socialState.following.has(id) ? 'on' : '') +
                '" data-651follow="' +
                esc(id) +
                '">' +
                (socialState.following.has(id) ? 'Following' : 'Follow') +
                '</button>') +
        '</div>' +
        (status
            ? '<button class="pp64status" data-656game="' +
                esc(status.gameId) +
                '" data-name="' +
                esc(status.name) +
                '">' +
                pp64mark(status.status) +
                '<span class="pp688statusText"><strong class="pp688action">' +
                esc(pp64word(status, true)) +
                '</strong><span class="pp688viewport"><strong class="pp688title">' +
                gameTitle(status.gameId, status.name) +
                '</strong></span></span></button>'
            : '') +
        '<div class="profileCounters"><div class="profileCounter" role="button" tabindex="0" data-689section="Reviews"><strong>' +
        esc(v.reviewCount || 0) +
        '</strong><span>Reviews</span></div>' +
        ['Following', 'Followers']
            .map((k, i) => '<div class="profileCounter" role="button" tabindex="0" data-651list="' +
            k +
            '" data-uid="' +
            esc(id) +
            '"><strong>' +
            s.counts[i] +
            '</strong><span>' +
            k +
            '</span></div>')
            .join('') +
        '</div><div class="profilegrid">' +
        [
            'Reviews',
            'Rankings',
            'Statistics',
            'Playprint',
            'Backlog',
            'Play Activity',
            'Game Shelf',
            'Tier Lists',
            'Achievements',
        ]
            .map((n) => '<button data-689section="' +
            n +
            '">' +
            ico(n === 'Game Shelf' ? 'Collections' : n === 'Tier Lists' ? 'Rankings' : n) +
            n +
            '</button>')
            .join('') +
        '</div><h3>All Time Favorites</h3><div class="favoritegrid">' +
        Array.from({ length: 4 }, (_, i) => {
            const n = Array.isArray(v.favorites) ? v.favorites[i] : null;
            return ('<div class="pp668favslot"><button class="favoritecase ' +
                (n ? 'filled' : '') +
                '" ' +
                (n ? 'data-656game="' + esc(n) + '" data-name="' + esc(v6game(n).name) + '"' : 'disabled') +
                '>' +
                (n ? pp654Cover(n) : '') +
                '</button></div>');
        }).join('') +
        '</div></div>');
}
export function refreshVisibleProfile() {
    if (navigation.page === 'publicprofile' && pp689State &&
        (!pp689Section || ['Reviews', 'Rankings', 'Play Activity', 'Playprint'].includes(pp689Section))) {
        void pp651Open(pp689State.id, true);
    }
}
export async function pp651Open(id, refresh = false) {
    if (!db)
        return;
    document.querySelectorAll('dialog.pp651dialog[open]').forEach((d) => d.close());
    if (navigation.page !== 'publicprofile')
        pp689Origin = { page: navigation.page, scroll: window.scrollY };
    pp689State = { id };
    if (!refresh) {
        pp689Section = '';
        pp689Sort = 'recent';
    }
    const seq = ++pp689Epoch;
    navigation.page = 'publicprofile';
    render();
    window.scrollTo(0, 0);
    pp643slide();
    try {
        const [p, a, b, posts, reviews, activity] = await Promise.all([
            loadPublicProfile(id, refresh),
            fs.getCountFromServer(fs.query(edges, fs.where('from', '==', id))),
            fs.getCountFromServer(fs.query(edges, fs.where('to', '==', id))),
            fs.getDocsFromServer(fs.query(publicFeed, fs.where('authorId', '==', id))),
            ...(scope ? [readProtectedActivity(fs, db, id, 'reviews'), readProtectedActivity(fs, db, id, 'activity')] :
                [Promise.resolve([]), Promise.resolve([])]),
        ]);
        if (seq !== pp689Epoch)
            return;
        pp689State = p
            ? {
                id,
                v: p,
                counts: [a.data().count, b.data().count],
                posts: [...new Map([...posts.docs.map(d => ({ ...d.data(), postId: d.id })),
                        ...reviews, ...activity].map(post => [post.postId, post])).values()],
            }
            : { id, error: 'Profile unavailable.' };
        if (navigation.page === 'publicprofile')
            render();
    }
    catch {
        if (seq === pp689Epoch) {
            pp689State = { id, error: 'Unable to load profile.' };
            if (navigation.page === 'publicprofile')
                render();
        }
    }
}
export function attachPublicProfileActions() {
    community.publicProfile = pp689Page;
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-689back],[data-689section],[data-689sort],[data-689photo]');
        if (!b || navigation.page !== 'publicprofile')
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (b.hasAttribute('data-689photo')) {
            const d = v61dialog('<div class="pp689zoom">' + pp651Avatar(pp689State.v) + '</div>');
            d.classList.add('pp689photo');
            d.onclick = () => d.close();
            return;
        }
        if (b.hasAttribute('data-689back')) {
            if (pp689Section)
                pp689Section = '';
            else {
                navigation.page = pp689Origin?.page || 'home';
                ++pp689Epoch;
            }
            render();
            window.scrollTo(0, navigation.page === 'publicprofile' ? 0 : pp689Origin?.scroll || 0);
            pp643slide(true);
            return;
        }
        if (b.hasAttribute('data-689sort'))
            pp689Sort = b.dataset['689sort'];
        else
            pp689Section = b.dataset['689section'];
        const name = collectionSections.find(section => profileSections[section].label === pp689Section);
        if (name && pp689State) {
            const state = pp689State;
            const epoch = ++pp689Epoch;
            state.shared = undefined;
            state.sharedError = false;
            void readSharedSection(fs, db, state.id, name).then(backlog => { if (epoch === pp689Epoch)
                state.shared = backlog; }, () => { if (epoch === pp689Epoch)
                state.sharedError = true; }).then(() => {
                if (epoch === pp689Epoch && navigation.page === 'publicprofile' && pp689Section === profileSections[name].label)
                    render();
            });
        }
        render();
        window.scrollTo(0, 0);
        pp643slide();
    }, true);
}
