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
import { v6game, v6SharedRank, resetSharedRank, selectSharedRank } from './tier-lists.js';
import { fmt, scoreStyle } from './reviews.js';
let pp689State = null;
let pp689Origin = null;
let pp689Section = '';
let pp689Sort = 'recent';
let pp689Epoch = 0;
function pp689PostKey(post) {
    return post.local ? post.id : 'public:' + post.authorId + ':' + (post.postId || post.gameId + ':' + post.time + ':' + post.type);
}
function pp689ReviewLink(post) {
    const id = pp689PostKey(post);
    pp656Posts.set(id, post);
    return `<button class="v6publicReview" data-656detail="${esc(id)}">Review</button>`;
}
function pp689CanView(audience, uid) {
    return !audience || audience === 'public' || (audience === 'friends' && !!socialState.following?.has(uid) && !!socialState.followers?.has(uid));
}
function pp689Privacy(section, audience) {
    const label = section.toLowerCase();
    if (audience === 'friends')
        return `<p class="muted ppPrivacyMessage">This user's ${esc(label)} is visible to friends only.</p>`;
    return `<p class="muted ppPrivacyMessage">This user's ${esc(label)} is private.</p>`;
}
function pp689ReviewHistory(posts) {
    const rows = posts.filter(post => post.type === 'review').slice().sort((a, b) => {
        const scoreA = a.finalScore ?? a.score ?? 0, scoreB = b.finalScore ?? b.score ?? 0;
        return pp689Sort === 'highest' ? scoreB - scoreA : pp689Sort === 'lowest' ? scoreA - scoreB : b.time - a.time;
    });
    return `<div class="row reviewtoolbar"><span class="muted">${rows.length} reviews</span><span class="sortcompact"><select aria-label="Sort reviews" data-689sort-select><option value="recent" ${pp689Sort === 'recent' ? 'selected' : ''}>Newest first</option><option value="highest" ${pp689Sort === 'highest' ? 'selected' : ''}>Highest rated</option><option value="lowest" ${pp689Sort === 'lowest' ? 'selected' : ''}>Lowest rated</option></select></span></div>${rows.map((post) => {
        const id = pp689PostKey(post), final = post.finalScore ?? post.score ?? 0;
        pp656Posts.set(id, post);
        return `<article class="reviewentry"><button class="reviewrow" data-656detail="${esc(id)}" aria-label="Open review"><span class="reviewcover">${pp654Cover(post.gameId, post.name)}</span><span class="reviewtitle"><strong>${gameTitle(post.gameId, post.name || post.gameId)}</strong><small>${new Date(post.time).toLocaleDateString()}</small></span><span class="reviewscore"><span class="scoretile" style="${scoreStyle(final)}">${fmt(final)}</span></span><strong class="tierletter">${tier(final)}</strong><span>›</span></button></article>`;
    }).join('') || '<p class="muted">No reviews yet.</p>'}`;
}
function pp689SharedTierLists(value) {
    return readSharedLists(value).map((list, index) => ({
        id: `shared-${index}`,
        name: list.title,
        tiers: Object.fromEntries(['S', 'A', 'B', 'C', 'D', 'F'].map(label => [label, list.groups.find(group => group.label === label)?.games || []])),
        pool: [],
    }));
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
    const v = s.v, id = s.id, posts = s.posts || [], empty = '<p class="muted">No public information available yet.</p>';
    for (const post of posts)
        pp656Posts.set(pp689PostKey(post), post);
    if (pp689Section) {
        let body = empty;
        const sharedSection = pp689Section === 'Rankings' ? 'tierLists' : collectionSections.find(name => profileSections[name].label === pp689Section);
        const audience = (name) => v.visibility?.[name] || 'public';
        const friendsOnlyMessage = (name, label = pp689Section) => pp689CanView(audience(name), id) ? '' : pp689Privacy(label, audience(name));
        if (sharedSection) {
            const gameLinks = (ids) => ids.map(id => {
                const game = v6game(id);
                return '<button class="game row" data-656game="' + esc(id) + '" data-name="' + esc(game.name) +
                    '">' + gameTitle(id, game.name) + '</button>';
            }).join('');
            if (sharedSection === 'tierLists' && pp689Section === 'Rankings') {
                const lists = s.shared?.status === 'available' ? pp689SharedTierLists(s.shared.content.lists) : [];
                const tierMessage = s.shared?.status === 'restricted'
                    ? (friendsOnlyMessage('tierLists') || '<p class="muted ppPrivacyMessage">Unable to load this section right now.</p>')
                    : '';
                const rankingMessage = friendsOnlyMessage('reviews', 'Reviews');
                body = s.sharedError ? '<p class="muted">Unable to load this section right now.</p>' :
                    s.shared === undefined ? '<div class="v6"><div class="v6tabs"><button class="on">Tier Lists</button><button>All Time Rankings</button><button>Category Rankings</button></div><p class="muted">Loading tier lists…</p></div>' :
                        v6SharedRank(posts, lists, tierMessage.replace(/<[^>]*>/g, ''), rankingMessage.replace(/<[^>]*>/g, ''));
            }
            else if (s.sharedError)
                body = '<p class="muted">Unable to load this section right now.</p>';
            else if (s.shared === undefined)
                body = '<p class="muted">Loading…</p>';
            else if (s.shared === null)
                body = '<p class="muted">Nothing has been added yet.</p>';
            else if (s.shared.status === 'restricted')
                body = friendsOnlyMessage(sharedSection) || '<p class="muted">Unable to load this section right now.</p>';
            else {
                const content = s.shared.content;
                body =
                    (sharedSection === 'backlog' ? gameLinks(sharedGames(content.games)) :
                        readSharedLists(content.lists).map(list => '<section><h3>' + esc(list.title) + '</h3>' +
                            list.groups.map(group => (group.label ? '<h4>' + esc(group.label) + '</h4>' : '') +
                                gameLinks(group.games)).join('') + '</section>').join('')) || '<p class="muted">Nothing has been added yet.</p>';
            }
        }
        else if (pp689Section === 'Reviews') {
            body = friendsOnlyMessage('reviews') || pp689ReviewHistory(posts);
        }
        else if (pp689Section === 'Rankings') {
            body = v6SharedRank(posts, [], '<p class="muted">Unable to load tier lists.</p>');
        }
        else if (pp689Section === 'Statistics') {
            const blocked = ['statistics', 'reviews', 'activity'].some(name => !pp689CanView(audience(name), id));
            const privacy = !blocked ? '' : ['statistics', 'reviews', 'activity'].some(name => audience(name) === 'private')
                ? pp689Privacy('Statistics', 'private') : pp689Privacy('Statistics', 'friends');
            body = privacy || pp689Statistics();
        }
        else if (pp689Section === 'Playprint') {
            body = friendsOnlyMessage('reviews') || (typeof v.artwork === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.artwork)
                ? '<img class="pp651art" src="' + esc(v.artwork) + '" alt="Public PlayPrint artwork">'
                : empty);
        }
        else if (pp689Section === 'Play Activity') {
            body = friendsOnlyMessage('activity') || posts.filter((x) => x.type === 'status').sort((a, b) => b.time - a.time).map((x) => pp656Card(x)).join('') || '<p class="muted">No play activity yet.</p>';
        }
        else if (pp689Section === 'Achievements') {
            body = friendsOnlyMessage('achievements') || '<p class="muted">Achievements are not available yet.</p>';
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
        resetSharedRank();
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
        else {
            pp689Section = b.dataset['689section'];
            if (pp689Section === 'Rankings')
                resetSharedRank();
        }
        const name = pp689Section === 'Rankings' ? 'tierLists' : collectionSections.find(section => profileSections[section].label === pp689Section);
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
        const select = event.target.closest('[data-689category], [data-689sort-select]');
        if (!select || navigation.page !== 'publicprofile')
            return;
        if (select.hasAttribute('data-689sort-select'))
            pp689Sort = select.value;
        else
            selectSharedRank(undefined, undefined, select.value);
        render();
    });
    document.addEventListener('click', event => {
        const button = event.target.closest('[data-689rankmode],[data-689tierlist]');
        if (!button || navigation.page !== 'publicprofile' || pp689Section !== 'Rankings')
            return;
        event.preventDefault();
        event.stopImmediatePropagation();
        selectSharedRank(button.dataset['689rankmode'], button.dataset['689tierlist']);
        render();
    }, true);
}
