import { firstTourEligible } from '../domain/tutorial-eligibility.js';
import { IGDB_CATALOG_KEY } from '../domain/game-metadata.js';
import { root } from '../ui/dom.js';
import { startApplication } from '../application.js';
import { pp680Prepare, pp680Write } from './account-sync.js';
import { pp653Load } from '../ui/game-search.js';
import { pp652FeedRender, pp652Schedule, waitForInitialHomeFeed, settleInitialHomeFeedFailure, waitForInitialDiscovery } from './community-feed.js';
import { pp651Init, pp651Refresh, pp651Schedule } from './profiles.js';
import { favoritesKey } from './preferences.js';
import { session } from './runtime.js';
import { navigation } from '../state/navigation.js';
import { profileUidFromSearch } from '../domain/profile-link.js';
import { hideAuthScreen, screen, show, showStartupScreen, showConnectionFailure } from '../ui/auth-screen.js';
import { pp654Community } from '../ui/game-community.js';
import { hasRestoredBrowserRoute, render, showVersionWelcome } from '../ui/shell.js';
import { startupDeadline } from '../state/startup.js';
import { waitForInitialFriendsPlaying } from '../ui/friends-are-playing.js';
import { invalidateExploreDiscovery } from '../ui/explore-discovery.js';
export const authState = {};
export let auth;
export let api;
export let user = null;
export let started = false;
export let scope = null;
let guestMemory;
const accountStartupMs = 10_000;
const initialPageMs = 6_000;
const initialSecondaryMs = 2_000;
let starting = null;
let connectionExpired = false;
const connectionMessage = 'Unable to connect. Check your internet connection and try again.';
const config = {
    apiKey: 'AIzaSyAhTPZ_PJecOaGekQymBG_WfSmqYbuYQBA',
    authDomain: 'playprint-4fae8.firebaseapp.com',
    projectId: 'playprint-4fae8',
    storageBucket: 'playprint-4fae8.firebasestorage.app',
    messagingSenderId: '517401167965',
    appId: '1:517401167965:web:37d82341db0c87679ca5b4',
};
function guestCatalogKey(key) {
    return key === IGDB_CATALOG_KEY || key === 'playprint.igdbRecovery.v1' ? 'playprint.guest.' + key : '';
}
function sessionGet() {
    try {
        return sessionStorage.getItem('pp650guest') === '1';
    }
    catch {
        return false;
    }
}
export function sessionSet(v) {
    try {
        if (v)
            sessionStorage.setItem('pp650guest', '1');
        else
            sessionStorage.removeItem('pp650guest');
    }
    catch { }
}
export async function start(u) {
    if (started || (starting && starting.uid === (u?.uid || null)))
        return;
    starting?.attempt.abort();
    const attempt = new AbortController();
    starting = { uid: u?.uid || null, attempt };
    showStartupScreen();
    const restored = await startupDeadline(signal => pp680Prepare(u, signal), accountStartupMs, attempt.signal);
    if (starting?.attempt !== attempt || restored.state === 'cancelled')
        return;
    starting = null;
    if (restored.state !== 'ready') {
        showConnectionFailure('Could not finish loading your account. Retry to continue with your saved data.', false);
        return;
    }
    started = true;
    user = u;
    scope = u?.uid || null;
    session.uid = scope;
    session.defaultName = u?.displayName || 'Player ' + (scope || '').slice(0, 6);
    session.guest = !u;
    session.tourEligible = Boolean(u && !u.isAnonymous && firstTourEligible(u.metadata.creationTime, u.metadata.lastSignInTime));
    session.storage = {
        read(k) {
            if (scope)
                return localStorage.getItem('playprint.account.playprint-4fae8.' + scope + '.' + k);
            const key = guestCatalogKey(k);
            return guestMemory.get(k) ?? (key ? localStorage.getItem(key) : null);
        },
        write(k, v) {
            if (scope) {
                const key = 'playprint.account.playprint-4fae8.' + scope + '.' + k, old = localStorage.getItem(key);
                localStorage.setItem(key, v);
                if (old !== v)
                    pp680Write(k, v, old);
                if (old !== v && ['playprint.profile64', favoritesKey, 'playprint.reviews.v1'].includes(k))
                    pp651Schedule();
                if (old !== v && ['playprint.deletedReviewIds', 'playprint.reviews.v1', 'playprint.activity.v1'].includes(k))
                    pp652Schedule();
            }
            else {
                guestMemory.set(k, v);
                const key = guestCatalogKey(k);
                if (key)
                    localStorage.setItem(key, v);
            }
        },
    };
    startApplication();
    const validSharedProfile = profileUidFromSearch(location.search);
    if (validSharedProfile && !hasRestoredBrowserRoute()) {
        navigation.page = 'publicprofile';
        navigation.routeKey = `user:${validSharedProfile}`;
    }
    else if (!hasRestoredBrowserRoute())
        navigation.page = 'home';
    render();
    const initialPage = navigation.page;
    new MutationObserver(() => {
        const f = document.querySelector('#pp652feed');
        if (f && !f.dataset.loaded) {
            f.dataset.loaded = '1';
            pp652FeedRender();
        }
        pp651Refresh();
        const c = document.querySelector('#pp654community');
        if (c && !c.dataset.loaded) {
            void pp654Community();
        }
    }).observe(root, { childList: true });
    // Start optional services in the background; only the first route's useful content
    // gets a bounded part of the startup budget, while the same cartridge remains mounted.
    const communityReady = (!auth && !u) ? Promise.resolve() : pp651Init();
    // The rails may finish behind the cartridge, but may not hold a ready route
    // beyond the short, shared optional budget. Start them alongside the feed.
    const warmDiscovery = auth && (initialPage === 'home' || initialPage === 'browse')
        ? startupDeadline(waitForInitialDiscovery, initialSecondaryMs) : undefined;
    const warmPlaying = scope && initialPage === 'home'
        ? startupDeadline(waitForInitialFriendsPlaying, initialSecondaryMs) : undefined;
    if (initialPage === 'home' && root.querySelector('#pp652feed')) {
        if (!auth && !u)
            settleInitialHomeFeedFailure();
        else {
            const result = await startupDeadline(waitForInitialHomeFeed, initialPageMs);
            if (result.state !== 'ready')
                settleInitialHomeFeedFailure();
        }
    }
    else if (initialPage === 'publicprofile' && !root.classList.contains('pp663onboarding')) {
        const id = navigation.routeKey.slice(5).split('/')[0] || validSharedProfile;
        if (id) {
            const publicProfile = await import('../ui/public-profile.js');
            const result = await startupDeadline(async (signal) => {
                await communityReady;
                if (signal.aborted)
                    return false;
                return publicProfile.loadInitialPublicProfile(id, navigation.routeKey);
            }, initialPageMs);
            if (result.state !== 'ready' || !result.value)
                publicProfile.showInitialProfileFailure(id);
        }
    }
    await Promise.all([warmDiscovery, warmPlaying]);
    document.documentElement.classList.add('pp650ready');
    root.inert = false;
    hideAuthScreen(showVersionWelcome);
    window.dispatchEvent(new Event('playprint:startup-ready'));
    pp653Load();
}
export function guest() {
    sessionSet(true);
    if (!started)
        start(null);
    else {
        screen.hidden = true;
        root.inert = false;
    }
}
export function gate(title) {
    const d = document.createElement('dialog');
    d.className = 'v61dialog ppPopup';
    d.innerHTML =
        '<h3>' +
            title +
            '</h3><p>Create an account to share your experiences and build your own PlayPrint.</p><button class="primary" data-sign>Sign In</button><button data-browse>Continue Browsing</button>';
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    d.onclick = (e) => {
        if (e.target.closest('[data-sign]')) {
            d.close();
            show();
        }
        else if (e.target.closest('[data-browse]'))
            d.close();
    };
    d.showModal();
}
export function initializeAuthState() {
    authState.mode = 'welcome';
    authState.pending = false;
    connectionExpired = false;
    guestMemory = new Map();
}
export async function connectFirebaseAuth() {
    const result = await startupDeadline(async (signal) => {
        const [app, a] = await Promise.all([
            import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
            import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),
        ]);
        if (signal.aborted)
            return;
        const instance = a.getAuth(app.initializeApp(config));
        await a.setPersistence(instance, a.browserLocalPersistence);
        if (signal.aborted)
            return;
        api = a;
        auth = instance;
        await new Promise((resolve, reject) => {
            let first = true;
            const unsubscribe = a.onAuthStateChanged(auth, (u) => {
                if (first) {
                    first = false;
                    if (signal.aborted || connectionExpired)
                        return;
                    resolve();
                }
                if (started || starting) {
                    const activeUid = started ? scope : starting?.uid;
                    if ((u?.uid || null) !== activeUid) {
                        if (starting) {
                            starting.attempt.abort();
                            starting = null;
                            if (u)
                                void start(u);
                            else
                                show();
                        }
                        else {
                            invalidateExploreDiscovery();
                            root.inert = true;
                            root.replaceChildren();
                            sessionSet(false);
                            location.reload();
                        }
                    }
                    return;
                }
                if (u) {
                    sessionSet(false);
                    void start(u);
                }
                else if (sessionGet() || profileUidFromSearch(location.search))
                    guest();
                else
                    show();
            }, error => {
                if (first)
                    reject(error);
            });
            if (signal.aborted)
                unsubscribe();
            // If the first state times out, ignore that delayed callback but keep observing
            // a later explicit sign-in from Guest mode.
        });
    }, accountStartupMs);
    if (result.state === 'ready')
        return;
    connectionExpired = true;
    if (result.state === 'failed')
        console.warn('PlayPrint connection unavailable', result.error);
    if (!started && !starting)
        showConnectionFailure(connectionMessage);
}
