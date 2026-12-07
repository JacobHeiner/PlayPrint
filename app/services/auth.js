import { IGDB_CATALOG_KEY } from '../domain/game-metadata.js';
import { root } from '../ui/dom.js';
import { startApplication } from '../application.js';
import { pp680Prepare, pp680Write } from './account-sync.js';
import { pp653Load } from '../ui/game-search.js';
import { pp652FeedRender, pp652Schedule } from './community-feed.js';
import { deletedStatusKey } from './activity-sync.js';
import { pp651Init, pp651Refresh, pp651Schedule, pp651SearchRun, profileConnection } from './profiles.js';
import { favoritesKey } from './preferences.js';
import { session } from './runtime.js';
import { navigation } from '../state/navigation.js';
import { profileUidFromSearch } from '../domain/profile-qr.js';
import { hideAuthScreen, screen, show, showConnectionFailure } from '../ui/auth-screen.js';
import { pp654Community } from '../ui/game-community.js';
import { hasRestoredBrowserRoute, render } from '../ui/shell.js';
export const authState = {};
export let auth;
export let api;
export let user = null;
export let started = false;
export let scope = null;
let guestMemory;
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
    if (started)
        return;
    started = true;
    await pp680Prepare(u);
    user = u;
    scope = u?.uid || null;
    session.uid = scope;
    session.defaultName = u?.displayName || 'Player ' + (scope || '').slice(0, 6);
    session.guest = !u;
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
                if (old !== v && ['playprint.deletedReviewIds', deletedStatusKey, 'playprint.reviews.v1', 'playprint.activity.v1'].includes(k))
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
    if (validSharedProfile) {
        navigation.page = 'publicprofile';
        navigation.routeKey = `user:${validSharedProfile}`;
    }
    else if (!hasRestoredBrowserRoute())
        navigation.page = 'home';
    render();
    document.documentElement.classList.add('pp650ready');
    root.inert = false;
    hideAuthScreen();
    pp653Load();
    new MutationObserver(() => {
        const el = document.querySelector('#pp651results');
        if (el && !el.dataset.loaded) {
            el.dataset.loaded = '1';
            profileConnection.activeTab = 'Games';
            pp651SearchRun();
        }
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
    void pp651Init().then(() => {
        if (validSharedProfile)
            return import('../ui/public-profile.js').then(({ pp651Open }) => pp651Open(validSharedProfile));
    }).catch(() => { });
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
    guestMemory = new Map();
}
export async function connectFirebaseAuth() {
    try {
        const [app, a] = await Promise.all([
            import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
            import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),
        ]);
        api = a;
        auth = a.getAuth(app.initializeApp(config));
        await a.setPersistence(auth, a.browserLocalPersistence);
        a.onAuthStateChanged(auth, (u) => {
            if (started) {
                if ((u?.uid || null) !== scope) {
                    sessionSet(false);
                    location.reload();
                }
                return;
            }
            if (u) {
                sessionSet(false);
                start(u);
            }
            else if (sessionGet())
                guest();
            else if (profileUidFromSearch(location.search))
                guest();
            else
                show();
        }, () => showConnectionFailure('Unable to connect. Check your internet connection and try again.'));
    }
    catch (e) {
        console.warn('PlayPrint connection unavailable', e);
        showConnectionFailure('Unable to connect. Check your internet connection and try again.');
    }
}
