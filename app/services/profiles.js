import { activityVisibilityAvailable, readActivityAudience } from './activity-visibility.js';
import { errorCode } from './firebase-types.js';
import { sameProfileProjection } from '../domain/profile-publication.js';
import { initialGhostEmblem, isEligibleForNewAccountEmblem } from '../domain/emblem-defaults.js';
import { packedEmblemIcon, readEmblemLayers, recoveredEmblemIcon, recoveredEmblemImage, renderPublishedEmblem } from '../ui/emblem-layers.js';
import { auth, gate, scope } from './auth.js';
import { cancelGameSearch } from '../ui/game-search.js';
import { pp652FeedRender, pp652GameSearch, pp652Init, refreshExploreDiscovery } from './community-feed.js';
import { readPref, writePref } from './preferences.js';
import { community, session } from './runtime.js';
import { combined, reviewLibrary } from '../state/review-library.js';
import { pp63DNA, pp63Geometry, pp63History } from '../ui/artwork.js';
import { esc, v61dialog } from '../ui/dom.js';
import { refreshNotifications, replaceFollowNotifications } from '../ui/feed.js';
import { pp64avatar, pp64profile } from '../ui/profile.js';
import { pp651Open } from '../ui/public-profile.js';
import { savedFavorites } from './preferences.js';
import { visibilitySections, profileSections, sectionAudience } from './profile-sections.js';
import { recordAchievementActivity } from './achievement-store.js';
import { followerSignal, friendshipSignal } from '../domain/social-achievements.js';
export const profileConnection = {};
export let socialState;
let knownMutualFriends = new Set();
let followingGraphReady = false;
let discoveryFollowingConfirmed = false;
let followerGraphReady = false;
let followingGraphFailed = false;
let followerGraphFailed = false;
let mutualBaselineEstablished = false;
let followerBaselineEstablished = false;
let knownFollowers = new Set();
export let fs;
export let db;
export let profiles;
export let edges;
let searchTimer;
let searchEpoch = 0;
let profileTimer;
let lastPublic;
let profilePublicationRevision = 0;
let profileWritesStarted = 0;
let socialError = '';
function pp651Status(msg) {
    socialError = msg;
    const el = document.querySelector('#pp651results');
    if (el && profileConnection.activeTab === 'Users' && !el.closest('[data-explore-search-results]')?.hidden)
        el.textContent = msg;
}
export function pp651Avatar(p) {
    return pp64avatar({
        icon: recoveredEmblemIcon(p.icon) ?? p.icon,
        color: p.color,
        iconColor: p.iconColor,
        ringColor: p.ringColor,
        image: p.avatarUrl,
    });
}
function pp651Row(id, p) {
    return ('<div class="pp651row"><button data-651open="' +
        esc(id) +
        '">' +
        pp651Avatar(p) +
        '<strong>' +
        esc(p.displayName || 'Player') +
        '</strong></button>' +
        (id === scope
            ? ''
            : '<button class="pp651follow ' +
                (socialState.following.has(id) ? 'on' : '') +
                '" data-651follow="' +
                esc(id) +
                '">' +
                (socialState.following.has(id) ? 'Following' : 'Follow') +
                '</button>') +
        '</div>');
}
export function playerDiscoveryGraph() {
    if ((session.uid && followingGraphFailed) || (!db && socialError))
        return 'unavailable';
    if (!db || (session.uid && !discoveryFollowingConfirmed))
        return 'connecting';
    return 'ready';
}
export function exploreSearchResultKey(tab, query) {
    return tab + ':' + query.trim();
}
export async function pp651SearchRun() {
    const el = document.querySelector('#pp651results');
    if (!el || el.closest('[data-explore-search-results]')?.hidden)
        return;
    const input = document.querySelector('#pp651query');
    const term = input?.value.trim() || '';
    const key = exploreSearchResultKey(profileConnection.activeTab, term);
    const seq = ++searchEpoch;
    delete el.dataset.ppSearchRendered;
    if (!term) {
        cancelGameSearch(el);
        delete el.dataset.ppSearchRequest;
        el.replaceChildren();
        return;
    }
    // A disconnected user directory can be retried when its existing service becomes ready.
    if (profileConnection.activeTab === 'Games' || db)
        el.dataset.ppSearchRequest = key;
    if (profileConnection.activeTab === 'Games') {
        pp652GameSearch(el);
        return;
    }
    cancelGameSearch(el);
    if (!db) {
        el.textContent = socialError || 'Connecting to Firestore…';
        return;
    }
    if (term.length < 2) {
        el.textContent = 'Enter at least two characters.';
        return;
    }
    const uid = session.uid, guest = session.guest;
    const current = () => seq === searchEpoch && el.isConnected && !!input?.isConnected &&
        !el.closest('[data-explore-search-results]')?.hidden &&
        input.value.trim() === term && profileConnection.activeTab === 'Users' &&
        uid === session.uid && guest === session.guest;
    const q = term.toLowerCase();
    try {
        const query = fs.query(profiles, fs.orderBy('searchName'), fs.startAt(q), fs.endAt(q + '\uf8ff'), fs.limit(50));
        const snap = await fs.getDocs(query);
        if (!current())
            return;
        el.innerHTML =
            snap.docs
                .filter((d) => d.id !== scope)
                .map((d) => pp651Row(d.id, d.data()))
                .join('') || '<p class="muted">No users found.</p>';
        el.dataset.ppSearchRendered = key;
    }
    catch (e) {
        if (current()) {
            delete el.dataset.ppSearchRequest;
            el.textContent = 'Unable to load users. Check Firestore setup and published rules.';
        }
    }
}
function pp651Art() {
    if (!reviewLibrary.library.length)
        return '';
    const art = pp63Geometry({ dna: pp63DNA() }, pp63History()), c = document.createElement('canvas');
    c.width = c.height = 420;
    const x = c.getContext('2d');
    x.fillStyle = '#070d19';
    x.fillRect(0, 0, 420, 420);
    x.translate(30, 30);
    x.lineCap = 'round';
    for (const l of art.lines) {
        x.beginPath();
        l.pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
        if (l.fill) {
            x.closePath();
            x.fillStyle = l.fill;
            x.globalAlpha = 0.13;
            x.fill();
        }
        x.strokeStyle = l.color;
        x.globalAlpha = l.alpha;
        x.lineWidth = l.width;
        x.stroke();
    }
    for (const d of art.dots) {
        x.globalAlpha = d.a;
        x.fillStyle = d.c;
        x.beginPath();
        x.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        x.fill();
    }
    x.globalAlpha = 1;
    const data = c.toDataURL('image/jpeg', 0.72);
    return data.length <= 200000 ? data : '';
}
async function pp685Image(value) {
    if (!value)
        return '';
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(value))
        throw Error('Invalid avatar');
    if (value.length <= 150000)
        return value;
    const im = new Image();
    im.src = value;
    await im.decode();
    const canvas = document.createElement('canvas');
    for (const size of [320, 256, 192, 128]) {
        canvas.width = canvas.height = size;
        canvas.getContext('2d').drawImage(im, 0, 0, size, size);
        for (const quality of [0.85, 0.7, 0.5]) {
            const data = canvas.toDataURL('image/jpeg', quality);
            if (data.length <= 150000)
                return data;
        }
    }
    throw Error('Avatar too large');
}
async function pp651Publish() {
    if (!scope || !db)
        return;
    const uid = scope;
    const revision = profilePublicationRevision;
    const active = () => uid === scope && auth.currentUser?.uid === uid && revision === profilePublicationRevision;
    if (!active())
        return;
    try {
        const visibilityAvailable = await activityVisibilityAvailable(fs, db);
        if (!active())
            return;
        const [setting, activitySetting, collectionAudiences] = await Promise.all([
            visibilityAvailable ? readActivityAudience(fs, db, uid, 'reviews') : null,
            visibilityAvailable ? readActivityAudience(fs, db, uid, 'activity') : null,
            Promise.all(visibilitySections.map(async (name) => {
                try {
                    return [name, await sectionAudience(fs, db, uid, name)];
                }
                catch {
                    return [name, 'public'];
                }
            })),
        ]);
        const visibility = {
            reviews: setting?.audience || 'public',
            activity: activitySetting?.audience || 'public',
            ...Object.fromEntries(collectionAudiences),
        };
        const shareReviews = !setting || (setting.audience === 'public' && !setting.moving);
        if (!active())
            return;
        const p = pp64profile(), name = String(p.name || session.defaultName).slice(0, 80), reviewSummary = (shareReviews ? combined() : [])
            .slice(0, 100)
            .map((x) => ({ name: String(x.name).slice(0, 200), score: Math.round(x.score) }));
        const layers = !p.image ? readEmblemLayers(p) : [];
        const recovered = !p.image && !layers.length ? recoveredEmblemImage(p.emblemRecoveredImage) : '';
        const emblemImage = layers.length ? await renderPublishedEmblem(p, layers) : recovered;
        if (!active())
            return;
        const payload = {
            displayName: name,
            searchName: name.toLowerCase(),
            bio: String(p.bio || '').slice(0, 80),
            avatarUrl: emblemImage || await pp685Image(p.image),
            icon: emblemImage ? packedEmblemIcon(Number(p.icon) || 0) : Number(p.icon) || 0,
            color: p.color || '#8265bd',
            iconColor: p.iconColor || '#ffffff',
            ringColor: p.ringColor || p.color || '#8265bd',
            favorites: savedFavorites(),
            reviewCount: shareReviews ? reviewLibrary.library.length : 0,
            reviewSummary,
            artwork: shareReviews ? pp651Art() : '',
            visibility,
        };
        if (!active())
            return;
        if (lastPublic?.uid === uid && sameProfileProjection(payload, lastPublic.value))
            return;
        // A pending write may supersede the previously confirmed snapshot while
        // the user changes a field back. Never use that old snapshot to skip it.
        lastPublic = undefined;
        profileWritesStarted++;
        await fs.setDoc(fs.doc(profiles, uid), payload);
        if (!active())
            return;
        lastPublic = { uid, value: payload };
        pp685Profiles.set(uid, { p: payload, time: Date.now() });
    }
    catch (e) {
        console.warn('PlayPrint public profile sync failed', errorCode(e));
        pp651Status('Profile sync unavailable. Check Firestore rules.');
    }
}
export function pp651Schedule(force = false) {
    profilePublicationRevision++;
    if (force)
        lastPublic = undefined;
    clearTimeout(profileTimer);
    profileTimer = setTimeout(pp651Publish, 600);
}
async function pp651List(id, kind) {
    if (!db)
        return;
    const d = v61dialog('<h3>' + kind + '</h3><div data-651listbody>Loading…</div><button data-651back>Back</button>');
    d.classList.add('pp651dialog');
    try {
        const snap = await fs.getDocs(fs.query(edges, fs.where(kind === 'Following' ? 'from' : 'to', '==', id)));
        const ids = snap.docs.map((x) => x.data()[kind === 'Following' ? 'to' : 'from']);
        const rows = await Promise.all(ids.map(async (uid) => {
            const p = await loadPublicProfile(uid);
            return p ? pp651Row(uid, p) : '';
        }));
        if (d.isConnected)
            d.querySelector('[data-651listbody]').innerHTML =
                rows.join('') || '<p class="muted">No accounts yet.</p>';
    }
    catch (e) {
        if (d.isConnected)
            d.querySelector('[data-651listbody]').textContent = 'Unable to load accounts.';
    }
}
export function pp651Refresh() {
    refreshNotifications();
    document.querySelectorAll('[data-651follow]').forEach((b) => {
        const on = socialState.following.has(b.dataset['651follow']);
        b.classList.toggle('on', on);
        if (b.hasAttribute('data-657followback') && on)
            b.disabled = true;
        b.textContent = on ? 'Following' : b.hasAttribute('data-657followback') ? 'Follow back' : 'Follow';
    });
    document
        .querySelectorAll('#app [data-651list]:not(.pp689public [data-651list])')
        .forEach((b) => {
        b.querySelector('strong').textContent = String((b.dataset['651list'] === 'Following' ? socialState.following : socialState.followers).size);
    });
}
export async function pp651Init() {
    try {
        fs = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
        db = fs.getFirestore(auth.app);
        profiles = fs.collection(db, 'apps', 'playprint', 'profiles');
        edges = fs.collection(db, 'apps', 'playprint', 'follows');
        pp652Init();
        if (scope) {
            const graphUid = scope;
            let notificationRevision = 0;
            // Avatar/profile recovery is optional for the initial feed. Do not hold
            // the first follow snapshots or the linked profile behind another page's read.
            const readRevision = profilePublicationRevision;
            const priorWrites = profileWritesStarted;
            const account = auth.currentUser;
            const newEmblemCandidate = !!account && !account.isAnonymous && isEligibleForNewAccountEmblem(account.metadata.creationTime, account.metadata.lastSignInTime) && !readPref('playprint.profile64', null);
            const profileRef = fs.doc(profiles, graphUid);
            const remoteProfile = newEmblemCandidate ? fs.getDocFromServer(profileRef) : fs.getDoc(profileRef);
            void remoteProfile.then(remote => {
                if (scope !== graphUid || auth.currentUser?.uid !== graphUid)
                    return;
                if (readRevision === profilePublicationRevision && priorWrites === 0 && profileWritesStarted === 0 &&
                    !lastPublic && remote.exists() && !remote.metadata.fromCache && !remote.metadata.hasPendingWrites) {
                    lastPublic = { uid: graphUid, value: remote.data() };
                }
                if (remote.exists() && !readPref('playprint.profile64', null)) {
                    const p = remote.data();
                    const fallbackIcon = recoveredEmblemIcon(p.icon);
                    // If the private record cannot be restored, keep the flattened emblem
                    // separate from uploaded photos. A thumbnail cannot reconstruct layer edits.
                    const emblemRecoveredImage = fallbackIcon === null ? '' : recoveredEmblemImage(p.avatarUrl);
                    writePref('playprint.profile64', {
                        name: p.displayName,
                        bio: p.bio,
                        icon: fallbackIcon ?? p.icon,
                        color: p.color,
                        iconColor: p.iconColor,
                        ringColor: p.ringColor,
                        image: fallbackIcon === null ? p.avatarUrl : '',
                        ...(emblemRecoveredImage ? { emblemRecoveredImage } : {}),
                    });
                }
                else if (newEmblemCandidate && !remote.exists() && !remote.metadata.fromCache &&
                    !remote.metadata.hasPendingWrites && !readPref('playprint.profile64', null)) {
                    writePref('playprint.profile64', initialGhostEmblem(session.defaultName));
                }
                pp651Schedule();
            }).catch(error => console.warn('Unable to restore public profile details', error));
            fs.onSnapshot(fs.query(edges, fs.where('from', '==', graphUid)), { includeMetadataChanges: true }, (s) => {
                if (scope !== graphUid)
                    return;
                const wasConfirmed = discoveryFollowingConfirmed;
                if (!s.metadata.fromCache)
                    discoveryFollowingConfirmed = true;
                if (followingGraphReady && !s.docChanges().length) {
                    if (wasConfirmed !== discoveryFollowingConfirmed)
                        profileConnection.refreshDiscovery?.();
                    return;
                }
                socialState.following = new Set(s.docs.map((x) => x.data().to));
                followingGraphFailed = false;
                followingGraphReady = true;
                profileConnection.refreshDiscovery?.();
                trackMutualFriends();
                pp651Refresh();
                pp652FeedRender();
                refreshExploreDiscovery(false);
            }, () => {
                if (scope !== graphUid)
                    return;
                followingGraphFailed = true;
                followingGraphReady = false;
                discoveryFollowingConfirmed = false;
                socialState.following.clear();
                profileConnection.refreshDiscovery?.();
                pp651Status('Following unavailable. Check Firestore rules.');
                pp652FeedRender();
                refreshExploreDiscovery(false);
            });
            fs.onSnapshot(fs.query(edges, fs.where('to', '==', graphUid)), (s) => {
                if (scope !== graphUid)
                    return;
                socialState.followers = new Set(s.docs.map((x) => x.data().from));
                const retroactive = !followerBaselineEstablished;
                for (const followerId of socialState.followers) {
                    if (knownFollowers.has(followerId))
                        continue;
                    const signal = followerSignal(graphUid, followerId, Date.now(), retroactive);
                    if (signal)
                        void recordAchievementActivity(signal);
                }
                knownFollowers = new Set(socialState.followers);
                followerBaselineEstablished = true;
                followerGraphFailed = false;
                followerGraphReady = true;
                trackMutualFriends();
                pp652FeedRender();
                refreshExploreDiscovery(false);
                const revision = ++notificationRevision;
                Promise.all(s.docs.map(async (x) => {
                    const v = x.data();
                    const p = await loadPublicProfile(v.from).catch(() => null);
                    const time = v.createdAt?.toMillis() || 0;
                    const legacySeenId = 'follow:' + x.id;
                    return {
                        id: legacySeenId + ':' + time,
                        legacySeenId,
                        kind: 'follow',
                        from: v.from,
                        name: p?.displayName || 'Player',
                        time,
                    };
                }))
                    .then((rows) => {
                    if (scope !== graphUid || revision !== notificationRevision)
                        return;
                    replaceFollowNotifications(graphUid, rows);
                })
                    .catch(() => { });
                pp651Refresh();
            }, () => {
                if (scope !== graphUid)
                    return;
                followerGraphFailed = true;
                followerGraphReady = false;
                socialState.followers.clear();
                pp651Status('Followers unavailable. Check Firestore rules.');
                pp652FeedRender();
                refreshExploreDiscovery(false);
            });
        }
        pp651SearchRun();
        profileConnection.refreshDiscovery?.();
    }
    catch (e) {
        pp651Status('Firestore unavailable. Check database setup and published rules.');
        profileConnection.refreshDiscovery?.();
    }
}
let pp685Profiles;
const profileRequests = new Map();
export function loadPublicProfile(uid, fresh = false) {
    const cached = pp685Profiles.get(uid);
    if (!fresh && cached && Date.now() - cached.time < 60000)
        return Promise.resolve(cached.p);
    const pending = profileRequests.get(uid);
    if (!fresh && pending)
        return pending;
    const ref = fs.doc(profiles, uid);
    const request = (fresh ? fs.getDocFromServer(ref) : fs.getDoc(ref)).then(snapshot => {
        const p = snapshot.exists() ? snapshot.data() : null;
        pp685Profiles.set(uid, { p, time: Date.now() });
        if (pp685Profiles.size > 300)
            pp685Profiles.delete(pp685Profiles.keys().next().value);
        return p;
    }).finally(() => profileRequests.delete(uid));
    profileRequests.set(uid, request);
    return request;
}
const avatarRefreshes = new Set();
export function pp652SearchSafe() {
    pp651SearchRun();
}
export function isInitialFollowGraphSettled() {
    return followingGraphReady && followerGraphReady;
}
export function initialFollowGraphFailed() { return followingGraphFailed || followerGraphFailed; }
export function initializeFollowGraph() {
    discoveryFollowingConfirmed = false;
    followingGraphFailed = followerGraphFailed = false;
    socialState = community.followGraph = { following: new Set(), followers: new Set() };
    knownMutualFriends = new Set();
    followingGraphReady = false;
    followerGraphReady = false;
    mutualBaselineEstablished = false;
    followerBaselineEstablished = false;
    knownFollowers = new Set();
    profileConnection.activeTab = 'Games';
}
function trackMutualFriends() {
    if (!followingGraphReady || !followerGraphReady)
        return;
    const mutual = new Set([...socialState.following].filter(uid => socialState.followers.has(uid)));
    const retroactive = !mutualBaselineEstablished;
    for (const uid of mutual) {
        if (knownMutualFriends.has(uid))
            continue;
        const signal = friendshipSignal(scope || '', uid, Date.now(), retroactive);
        if (signal)
            void recordAchievementActivity(signal);
        const viewer = scope;
        void import('./friend-review-comparisons.js').then(worker => {
            if (viewer === scope)
                worker.queueFriendReviewComparison(uid, retroactive);
        })
            .catch(error => console.warn('Friend review achievement setup', errorCode(error) || 'unavailable'));
    }
    knownMutualFriends = mutual;
    mutualBaselineEstablished = true;
}
export function attachSocialSearchAndFollowing() {
    document.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-651tab],[data-651open],[data-651follow],[data-651list],[data-651back]');
        if (!b)
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (b.hasAttribute('data-651back')) {
            b.closest('dialog')?.close();
            return;
        }
        if (b.hasAttribute('data-651tab')) {
            profileConnection.activeTab = b.dataset['651tab'];
            const users = profileConnection.activeTab === 'Users';
            b.parentElement.style.setProperty('--feed-index', users ? '1' : '0');
            b.parentElement.querySelectorAll('button').forEach(x => {
                x.classList.toggle('chosen', x === b);
                x.setAttribute('aria-pressed', String(x === b));
            });
            const input = document.querySelector('#pp651query');
            if (input) {
                input.placeholder = users ? 'Search usernames' : 'Search games';
                input.setAttribute('aria-label', input.placeholder);
            }
            profileConnection.refreshSearchPresentation?.();
            pp651SearchRun();
            return;
        }
        if (b.hasAttribute('data-651open')) {
            pp651Open(b.dataset['651open']);
            return;
        }
        if (b.hasAttribute('data-651list')) {
            pp651List(b.dataset.uid || scope, b.dataset['651list']);
            return;
        }
        if (!scope) {
            gate('Sign in to follow users');
            return;
        }
        if (!db)
            return;
        const actorUid = scope;
        const id = b.dataset['651follow'];
        if (id === actorUid || (b.hasAttribute('data-657followback') && socialState.following.has(id)))
            return;
        b.disabled = true;
        try {
            const ref = fs.doc(edges, actorUid + '_' + id);
            if (socialState.following.has(id)) {
                await fs.deleteDoc(ref);
                if (scope !== actorUid)
                    return;
                socialState.following.delete(id);
            }
            else {
                await fs.setDoc(ref, { from: actorUid, to: id, createdAt: fs.serverTimestamp() });
                if (scope !== actorUid)
                    return;
                socialState.following.add(id);
                if (socialState.followers.has(id)) {
                    const signal = friendshipSignal(actorUid, id, Date.now());
                    if (signal)
                        void recordAchievementActivity(signal);
                }
            }
            pp651Refresh();
            profileConnection.refreshDiscovery?.();
            const dialog = b.closest('.pp651public');
            if (dialog) {
                dialog.close();
                pp651Open(id);
            }
        }
        catch (e) {
            alert('Unable to update following. Check your connection and Firestore rules.');
        }
        finally {
            b.disabled = b.hasAttribute('data-657followback') && scope === actorUid && socialState.following.has(id);
        }
    }, true);
    document.addEventListener('input', (e) => {
        if (e.target.id === 'pp651query') {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(pp651SearchRun, 250);
        }
    });
    document.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-651list]')) {
            e.preventDefault();
            e.target.click();
        }
    });
}
export function publicDisplayName(post) {
    return pp685Profiles?.get(post.authorId || '')?.p?.displayName || post.displayName || 'Player';
}
export function registerFeedAvatars() {
    community.refreshFeed = () => pp652FeedRender();
    pp685Profiles = new Map();
    community.avatar = (x) => {
        const uid = x.authorId;
        if (!uid || !db)
            return pp651Avatar(x);
        const cached = pp685Profiles.get(uid);
        if (!avatarRefreshes.has(uid) && (!cached || Date.now() - cached.time > 60000)) {
            avatarRefreshes.add(uid);
            loadPublicProfile(uid)
                .then((p) => {
                for (const name of document.querySelectorAll('.pp656author[data-651open] [data-feed-author-name]')) {
                    if (name.closest('[data-651open]')?.dataset['651open'] === uid && p?.displayName &&
                        name.textContent !== p.displayName)
                        name.textContent = p.displayName;
                }
                for (const name of document.querySelectorAll('[data-feed-review-author]')) {
                    if (name.closest('[data-more-reviews]')?.dataset.moreReviews === uid && p?.displayName &&
                        name.textContent !== p.displayName)
                        name.textContent = p.displayName;
                }
                document.querySelectorAll('[data-pp685-avatar]').forEach((el) => {
                    if (el.dataset.pp685Avatar === uid && p) {
                        const t = document.createElement('template');
                        t.innerHTML = pp651Avatar(p);
                        const avatar = t.content.firstElementChild;
                        if (avatar) {
                            avatar.dataset.pp685Avatar = uid;
                            el.replaceWith(avatar);
                        }
                    }
                });
            })
                .catch((e) => console.warn('Avatar lookup failed', errorCode(e)))
                .finally(() => avatarRefreshes.delete(uid));
        }
        return pp651Avatar(cached?.p || x).replace('<span class="pp64avatar"', '<span data-pp685-avatar="' + esc(uid) + '" class="pp64avatar"');
    };
}
export function registerSearchRefresh() {
    community.refreshSearch = () => {
        if (profileConnection.activeTab === 'Games')
            void pp651SearchRun();
    };
}
