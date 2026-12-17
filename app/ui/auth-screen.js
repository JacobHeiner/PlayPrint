import { isPasswordResetMissingAccount, passwordResetNotice } from '../domain/account-recovery.js';
import { designConfirm, designNotice } from './design-dialog.js';
import { api, auth, authState, gate, guest, scope, sessionSet, started, user } from '../services/auth.js';
import { session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { brand } from './brand.js';
import { render } from './shell.js';
import { cartridgeLoading, replaceLoadingContent } from './cartridge-loading.js';
export function pp651Logout() {
    return '<button class="pp650logout" data-650logout><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17l5-5-5-5m5 5H3m9-9h7v18h-7"/></svg>Log Out</button>';
}
export let screen;
function error(msg) {
    const e = screen.querySelector('.pp650error');
    if (e)
        e.textContent = msg;
}
function message(e) {
    const c = e?.code || '';
    const messages = {
        'auth/operation-not-allowed': 'This sign in provider is not enabled in Firebase yet.',
        'auth/unauthorized-domain': 'This website must be authorized in Firebase Authentication.',
        'auth/popup-closed-by-user': 'Sign in was cancelled.',
        'auth/invalid-credential': 'Check your email and password and try again.',
        'auth/email-already-in-use': 'An account already exists for this email. Sign in instead.',
        'auth/weak-password': 'Choose a password with at least six characters.',
        'auth/network-request-failed': 'Connection failed. Check your internet connection.',
        'auth/account-exists-with-different-credential': 'Sign in using your original account provider.',
    };
    return messages[c] || 'Unable to complete sign in. Please try again.';
}
export function show(m = 'welcome', notice = '') {
    if (started && session.guest && auth?.currentUser) {
        showConnectionFailure('Your account connection is available again. Retry to open your account.');
        return;
    }
    authState.mode = m;
    screen.hidden = false;
    screen.classList.remove('pp650leaving');
    document.querySelector('#app').inert = true;
    let email = m === 'email' || m === 'create' || m === 'reset';
    let heading = m === 'create'
        ? 'Create your account'
        : m === 'reset'
            ? 'Reset your password'
            : m === 'email'
                ? 'Sign in with email'
                : 'Welcome to PlayPrint';
    replaceLoadingContent(screen, '<div class="pp650wrap">' +
        brand +
        '<h1>' +
        heading
            .split(' ')
            .map((w, i) => '<span style="--i:' + i + '">' + w + '</span>')
            .join(' ') +
        '</h1><div class="pp650body"><p>' +
        (email ? 'Use your email address' : 'Sign in to continue') +
        '</p><div class="pp650error" role="status"></div>' +
        (email
            ? '<form id="pp650form"><input type="email" name="email" autocomplete="email" placeholder="Email address" required>' +
                (m === 'reset'
                    ? ''
                    : '<input type="password" name="password" autocomplete="' +
                        (m === 'create' ? 'new-password' : 'current-password') +
                        '" placeholder="Password" required minlength="6">') +
                '<button class="pp650primary" type="submit">' +
                (m === 'create' ? 'Create Account' : m === 'reset' ? 'Send Reset Email' : 'Sign In') +
                '</button></form>' +
                (m === 'email'
                    ? '<button data-auth="create">Create Account</button><button class="pp650link" data-auth="reset">Forgot password?</button>'
                    : '') +
                '<button class="pp650link" data-auth="welcome">Back</button>'
            : '<button data-auth="google"><span style="color:#4285f4;font-size:23px;font-weight:800">G</span>Continue with Google</button><button data-auth="apple"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M17 12c0-2 1-3 3-4-1-2-3-3-5-3-1 0-2 1-3 1s-2-1-4-1c-3 0-5 3-5 6 0 5 3 10 6 10 1 0 2-1 3-1s2 1 3 1c2 0 4-3 5-6-2-1-3-2-3-3zM12 5c0-3 2-4 4-5 0 3-2 5-4 5z"/></svg>Continue with Apple</button><button data-auth="email">Continue with Email</button><button class="pp650link" data-auth="guest">Continue as Guest</button><button type="button" class="pp650link" data-auth="guide">Preview PlayPrint</button>') +
        '</div></div>');
    error(notice);
    if (!auth)
        screen
            .querySelectorAll('button:not([data-auth="guest"]):not([data-auth="guide"])')
            .forEach((b) => (b.disabled = true));
}
export function showStartupScreen() {
    authState.mode = 'startup';
    screen.hidden = false;
    screen.classList.remove('pp650leaving');
    document.querySelector('#app').inert = true;
    // Keep a single mounted animation when connection hands off to account and page loading.
    if (!screen.querySelector('.pp650checking .pp6112loader'))
        screen.innerHTML = '<div class="pp650wrap pp650checking">' + cartridgeLoading('Starting PlayPrint') + '</div>';
}
export function mountAuthScreen() {
    screen = document.createElement('div');
    screen.id = 'pp650screen';
    document.body.append(screen);
    showStartupScreen();
}
export function hideAuthScreen(afterHide) {
    screen.classList.add('pp650leaving');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        screen.hidden = true;
        afterHide?.();
        return;
    }
    let finished = false;
    const finish = (event) => {
        if (event && (event.target !== screen || event.propertyName !== 'opacity'))
            return;
        if (finished)
            return;
        finished = true;
        screen.removeEventListener('transitionend', finish);
        if (screen.classList.contains('pp650leaving')) {
            screen.hidden = true;
            afterHide?.();
        }
    };
    screen.addEventListener('transitionend', finish);
    setTimeout(finish, 250);
}
export function showConnectionFailure(messageText, allowGuest = true) {
    authState.mode = 'connection-error';
    screen.hidden = false;
    screen.classList.remove('pp650leaving');
    document.querySelector('#app').inert = true;
    screen.innerHTML = '<div class="pp650wrap pp650checking"><p class="pp650connectionError" role="alert">' + messageText + '</p>' +
        '<button type="button" data-650retry>Retry connection</button>' +
        (allowGuest ? '<button type="button" class="pp650link" data-auth="guest">Continue as Guest</button>' : '') + '</div>';
}
export function attachAuthActions() {
    document.addEventListener('click', (e) => {
        if (!started || screen.contains(e.target))
            return;
        const b = e.target.closest('button,[role="button"]');
        if (!b)
            return;
        if (b.hasAttribute('data-650logout')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (b.disabled)
                return;
            const uid = auth.currentUser?.uid;
            b.disabled = true;
            void designConfirm('Log out of PlayPrint?', 'You can sign back in at any time.', 'Log out').then(async (confirmed) => {
                if (!confirmed || auth.currentUser?.uid !== uid)
                    return;
                sessionSet(false);
                await api.signOut(auth);
            }).catch(() => designNotice('Could not log out', 'Please try again.')).finally(() => { b.disabled = false; });
            return;
        }
        if (b.hasAttribute('data-650jump')) {
            e.stopImmediatePropagation();
            if (user)
                document.querySelector('[data-650logout]')?.scrollIntoView({ behavior: 'smooth' });
            else
                gate('Sign in to access account features');
            return;
        }
        if (b.hasAttribute('data-651jump')) {
            e.stopImmediatePropagation();
            if (b.dataset['651jump'] === '0') {
                navigation.page = 'browse';
                render();
            }
            else if (b.dataset['651jump'] === '1' && user) {
                navigation.page = 'profile';
                render();
            }
            else if (user) {
                navigation.page = 'section';
                navigation.section = 'Settings';
                render();
                document.querySelector('[data-650logout]')?.scrollIntoView({ behavior: 'smooth' });
            }
            else
                gate('Sign in to access settings');
            return;
        }
        if (b.hasAttribute('data-651follow') && !scope) {
            e.stopImmediatePropagation();
            gate('Sign in to follow users');
            return;
        }
        if (!session.guest)
            return;
        const nav = b.dataset.shell;
        if (b.hasAttribute('data-656comment') ||
            b.hasAttribute('data-656detail') ||
            b.hasAttribute('data-656expand') ||
            b.hasAttribute('data-656back') ||
            b.hasAttribute('data-656game') ||
            b.hasAttribute('data-sign') ||
            b.hasAttribute('data-help-tutorials') ||
            b.matches('.ppTutorialDialog [data-help-topic], .ppTutorialDialog [data-help-action], .ppWelcomeTour [data-welcome-choice], .ppWalkthrough [data-walk-action]') ||
            b.hasAttribute('data-browse') ||
            b.hasAttribute('data-652gameview') ||
            b.matches('[data-feed-page], [data-689retry]') ||
            b.matches('[data-explore], [data-explore-back], [data-explore-more], [data-explore-game]') ||
            b.matches('[data-explore-search-open], [data-explore-search-back], [data-explore-discovery-game], [data-explore-reviews-tab], [data-explore-reviews-sort], [data-explore-reviews-choice], [data-explore-reviews-more]') ||
            (b.dataset['654action'] === 'back' || b.dataset['654action'] === 'personal-score') ||
            b.hasAttribute('data-651open') ||
            b.matches('[data-popular-sort], [data-popular-choice], [data-654tab], [data-665history], [data-game-more], [data-platform-name]') ||
            b.matches('[data-pp10open], [data-pp10front], [data-pp10back], [data-pp10exit]') ||
            b.matches('[data-search-history-use], [data-search-history-remove], [data-search-history-clear]') ||
            b.hasAttribute('data-651tab') ||
            b.hasAttribute('data-651list') ||
            b.hasAttribute('data-651back') ||
            b.hasAttribute('data-651view') ||
            b.matches('[data-689back], [data-689section="Backlog"], [data-689section="Game Shelf"], [data-689section="Tier Lists"]') ||
            nav === 'home' ||
            nav === 'browse' ||
            b.classList.contains('pp635version') ||
            b.hasAttribute('data-643sample') ||
            b.dataset['64'] === 'feed' ||
            b.hasAttribute('data-close') ||
            b.hasAttribute('data-ok') ||
            b.hasAttribute('data-reviewback'))
            return;
        if (!b.closest('#app') && !b.closest('dialog'))
            return;
        e.preventDefault();
        e.stopImmediatePropagation();
        gate(nav === 'review'
            ? 'Sign in to leave a review'
            : nav === 'profile'
                ? 'Sign in to access your profile'
                : /like/i.test(b.textContent)
                    ? 'Sign in to like a post'
                    : /comment/i.test(b.textContent)
                        ? 'Sign in to comment'
                        : 'Sign in to continue');
    }, true);
    screen.addEventListener('click', async (e) => {
        if (e.target.closest('[data-650retry]')) {
            location.reload();
            return;
        }
        const b = e.target.closest('[data-auth]');
        if (!b || authState.pending)
            return;
        const a = b.dataset.auth;
        if (a === 'guide') {
            void import('./tutorials.js').then(guide => {
                if (b.isConnected)
                    guide.showHelpTutorials(b, { previewOnly: true });
            }).catch(() => { });
            return;
        }
        if (a === 'guest') {
            guest();
            return;
        }
        if (['welcome', 'email', 'create', 'reset'].includes(a)) {
            show(a);
            return;
        }
        if (!auth)
            return;
        authState.pending = true;
        b.disabled = true;
        try {
            const p = a === 'google' ? new api.GoogleAuthProvider() : new api.OAuthProvider('apple.com');
            if (a === 'apple') {
                p.addScope('email');
                p.addScope('name');
            }
            await api.signInWithPopup(auth, p);
        }
        catch (e) {
            error(message(e));
        }
        finally {
            authState.pending = false;
            b.disabled = false;
        }
    });
    screen.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (authState.pending || !auth)
            return;
        authState.pending = true;
        const f = e.target, b = f.querySelector('button'), data = new FormData(f);
        b.disabled = true;
        try {
            if (authState.mode === 'reset') {
                await api.sendPasswordResetEmail(auth, data.get('email'));
                show('email', passwordResetNotice);
            }
            else if (authState.mode === 'create') {
                const c = await api.createUserWithEmailAndPassword(auth, data.get('email'), data.get('password'));
                try {
                    await api.sendEmailVerification(c.user);
                }
                catch { }
            }
            else
                await api.signInWithEmailAndPassword(auth, data.get('email'), data.get('password'));
        }
        catch (e) {
            if (authState.mode === 'reset' && isPasswordResetMissingAccount(e))
                show('email', passwordResetNotice);
            else
                error(message(e));
        }
        finally {
            authState.pending = false;
            b.disabled = false;
        }
    });
}
