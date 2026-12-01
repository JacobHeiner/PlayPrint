import { readProtectedActivity } from '../services/activity-visibility.js';
import { collectionSections, profileSections, readSharedSection, sharedGames, readSharedLists } from '../services/profile-sections.js';
import { groups, tier } from '../domain/scoring.js';
import { scope } from '../services/auth.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { publicFeed } from '../services/community-feed.js';
import { db, edges, fs, loadPublicProfile, pp651Avatar, socialState } from '../services/profiles.js';
import { community } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { pp643slide, pp656Posts } from './activity.js';
import { esc, v61dialog } from './dom.js';
import { pp656Card } from './feed.js';
import { ico } from './icons.js';
import { pp64publicPlaying, sharedProfileHeader, sharedProfileNavigation } from './profile.js';
import { favoriteView } from './settings.js';
import { render } from './shell.js';
import { v6colors, v6cover, v6game } from './tier-lists.js';
let pp689State = null;
let pp689Origin = null;
let pp689Section = '';
let pp689Sort = 'recent';
let pp689Category = 'overall';
let pp689Epoch = 0;
function pp689PostKey(post) {
    return post.local ? post.id : 'public:' + post.authorId + ':' + (post.postId || post.gameId + ':' + post.time + ':' + post.type);
}
function pp689ReviewLink(post) {
    const id = pp689PostKey(post);
    pp656Posts.set(id, post);
    return `<button class="v6publicReview" data-656detail="${esc(id)}">Review</button>`;
}
function pp689Rankings() {
    const reviews = (pp689State?.posts || []).filter(post => post.type === 'review');
    const options = `<option value="overall" ${pp689Category === 'overall' ? 'selected' : ''}>Overall Score</option>` +
        groups.map((group, i) => `<option value="g${i}" ${pp689Category === `g${i}` ? 'selected' : ''}>${esc(group.name)} Overall</option>${group.items.map((name, j) => `<option value="d${i}:${j}" ${pp689Category === `d${i}:${j}` ? 'selected' : ''}>${esc(name)}</option>`).join('')}`).join('');
    const val = (post) => {
        if (pp689Category === 'overall')
            return typeof post.score === 'number' ? post.score : null;
        const [groupPart, itemPart] = pp689Category.slice(1).split(':');
        const group = post.breakdown?.groups?.[Number(groupPart)];
        if (!group)
            return null;
        if (itemPart === undefined) {
            const direct = typeof group.direct === 'number' ? group.direct : group.rate;
            return typeof direct === 'number' ? direct * 20 : null;
        }
        const item = group.items?.[Number(itemPart)];
        return typeof item === 'number' ? item * 20 : null;
    };
    const byGame = new Map();
    for (const post of reviews) {
        const value = val(post);
        if (value === null)
            continue;
        const id = post.gameId || post.name || '';
        const entry = byGame.get(id) || { post, values: [] };
        entry.values.push(value);
        if (post.time > entry.post.time)
            entry.post = post;
        byGame.set(id, entry);
    }
    const rows = [...byGame].map(([id, data]) => ({ id, post: data.post, score: data.values.reduce((a, b) => a + b, 0) / data.values.length }))
        .sort((a, b) => b.score - a.score);
    return `<div class="v6"><div class="v6tabs v6nav"><button class="on">All Time Rankings</button><button>Category Rankings</button></div><label class="muted" for="publicRankingCategory">Rank by</label><select id="publicRankingCategory" data-689category>${options}</select>${rows.map((row, i) => `<div class="v6rankrow"><span class="v6publicPosition">${i + 1}</span><button class="v6publicGame" data-656game="${esc(row.id)}" data-name="${esc(v6game(row.id).name)}">${v6cover(row.id)}<strong>${gameTitle(row.id, v6game(row.id).name)}</strong></button><span class="v6score">${Math.round(row.score)}%</span>${pp689ReviewLink(row.post)}</div>`).join('') || '<p class="muted">No rated games for this selection.</p>'}</div>`;
}
function pp689SharedTierLists(value) {
    const lists = readSharedLists(value);
    const reviews = (pp689State?.posts || []).filter(post => post.type === 'review');
    return `<div class="v6">${lists.map(list => `<section class="ppSharedTierList"><h3>${esc(list.title)}</h3>${list.groups.map(group => {
        const label = ['S', 'A', 'B', 'C', 'D', 'F'].includes(group.label) ? group.label : 'A';
        const color = v6colors[label] || v6colors.A;
        return `<section class="v6tier"><div class="v6tierhead" style="--tier:${color};background:${color}"><b class="v61letter ${label === 'S' ? 'v61gold' : ''}">${esc(group.label || label)}</b><small>${group.games.length} ${group.games.length === 1 ? 'game' : 'games'}</small></div><div class="v6wide">${group.games.map(id => `<div class="v6rankrow"><button class="v6publicGame" data-656game="${esc(id)}" data-name="${esc(v6game(id).name)}">${v6cover(id)}<strong>${gameTitle(id, v6game(id).name)}</strong></button>${reviews.find(post => post.gameId === id) ? pp689ReviewLink(reviews.find(post => post.gameId === id)) : ''}</div>`).join('') || '<small class="muted">No games in this tier.</small>'}</div></section>`;
    }).join('')}</section>`).join('') || '<p class="muted">No saved tier lists.</p>'}</div>`;
}
function pp689Statistics() {
    const reviews = (pp689State?.posts || []).filter(post => post.type === 'review');
    const statuses = (pp689State?.posts || []).filter(post => post.type === 'status');
    const mean = (values) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
    const average = mean(reviews.flatMap(post => typeof post.score === 'number' ? [post.score] : []));
    const qualities = new Map();
    reviews.forEach(post => post.breakdown?.groups?.forEach((group, i) => {
        groups[i]?.items.forEach((label, j) => {
            const value = group.items?.[j];
            if (typeof value === 'number')
                qualities.set(label, [...(qualities.get(label) || []), value * 20]);
        });
    }));
    const qualityRows = [...qualities].map(([label, values]) => ({ label, value: mean(values) }))
        .sort((a, b) => b.value - a.value).slice(0, 6);
    const row = (label, value, color) => `<div class="pp670bar"><div class="row"><strong>${esc(label)}</strong><strong>${value.toFixed(1)}%</strong></div><div class="track"><i class="fill" style="display:block;width:${Math.max(0, Math.min(100, value))}%;background:${color}"></i></div></div>`;
    return `<div class="pp670stats"><h2>${esc(pp689State?.v?.displayName || 'Player')}'s gaming fingerprint</h2><div class="pp670metrics"><div><strong>${new Set(reviews.map(post => post.gameId)).size}</strong><small>Games reviewed</small></div><div><strong>${average === null ? 'N/A' : average.toFixed(1)}</strong><small>Average score</small></div><div><strong>${new Set(statuses.map(post => post.gameId)).size}</strong><small>Games in play activity</small></div></div><section><h3>Highest rated game qualities</h3><p class="muted">Based on individual category ratings shared with you.</p>${qualityRows.map(item => row(item.label, item.value, '#7662bd')).join('') || '<p class="muted">No shared detailed ratings yet.</p>'}</section></div>`;
}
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
                        (sharedSection === 'backlog' ? gameLinks(sharedGames(s.shared.games)) : sharedSection === 'tierLists' ?
                            pp689SharedTierLists(s.shared.lists) :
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
            body = pp689Rankings();
        }
        else if (pp689Section === 'Statistics') {
            body = pp689Statistics();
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
    const follow = id === scope ? '' : '<button class="pp651follow ' +
        (socialState.following.has(id) ? 'on' : '') + '" data-651follow="' + esc(id) + '">' +
        (socialState.following.has(id) ? 'Following' : 'Follow') + '</button>';
    const statusEvents = posts.filter((post) => post.type === 'status').map(post => ({
        gameId: post.gameId, time: post.time, name: post.name || '',
        status: post.status || ({ 'Started playing': 'Playing', 'Paused playing': 'Paused', Completed: 'Completed', Dropped: 'Dropped' }[post.action || ''] || ''),
    }));
    return '<div class="profileview pp689public">' + back +
        sharedProfileHeader(v.displayName || 'Player', v.bio || '', `<button class="pp64avatarButton" data-689photo aria-label="View profile picture">${pp651Avatar(v)}</button>`, follow) +
        pp64publicPlaying(statusEvents) +
        '<div class="profileCounters"><div class="profileCounter" role="button" tabindex="0" data-689section="Reviews"><strong>' +
        esc(v.reviewCount || 0) + '</strong><span>Reviews</span></div>' +
        ['Following', 'Followers'].map((k, i) => '<div class="profileCounter" role="button" tabindex="0" data-651list="' + k + '" data-uid="' + esc(id) + '"><strong>' + s.counts[i] + '</strong><span>' + k + '</span></div>').join('') +
        '</div>' + sharedProfileNavigation(false) + '<h3>All Time Favorites</h3>' + favoriteView(v.favorites || [], false) + '</div>';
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
        pp689Category = 'overall';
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
    document.addEventListener('change', event => {
        const select = event.target.closest('[data-689category]');
        if (!select || navigation.page !== 'publicprofile')
            return;
        pp689Category = select.value;
        render();
    });
}
