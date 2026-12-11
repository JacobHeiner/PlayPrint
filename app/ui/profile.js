import { designNotice } from './design-dialog.js';
import { openPrivacy } from './privacy.js';
import { gameTitle } from './game-artwork.js';
import { profileCardStats } from '../domain/profile-card-stats.js';
import { profileLink } from '../domain/profile-link.js';
import { score } from '../domain/scoring.js';
import { readActivityAudience } from '../services/activity-visibility.js';
import { keepOwnerCurrentStatus } from '../services/current-status-policy.js';
import { activityStatusId, deletedStatusKey } from '../services/activity-sync.js';
import { fs, db } from '../services/profiles.js';
import { sectionAudience } from '../services/profile-sections.js';
import { catalogCanonicalId, gameKey } from '../services/catalog.js';
import { pp653DataSources } from './game-search.js';
import { readPref, writePref } from '../services/preferences.js';
import { community, session } from '../services/runtime.js';
import { reviewLibrary } from '../state/review-library.js';
import { navigation } from '../state/navigation.js';
import { pp641image, pp64activity, pp64gameHistory, pp64toggleGameCategory, pp64update, pp655Switch, profileStatus } from './activity.js';
import { pp63Page } from './artwork.js';
import { pp651Logout } from './auth-screen.js';
import { pp654BacklogPage } from './backlog.js';
import { pp651Search, pp654GamePage, pp670Stats } from './discovery.js';
import { esc, v61dialog } from './dom.js';
import { pp64home, pp656Expanded } from './feed.js';
import { ico, pp64icons, pp64svg } from './icons.js';
import { pp645icon, pp645imageMenu } from './avatar-editor.js';
import { journalState, pp64journal, pp64refreshJournal } from './journal.js';
import { expPreference } from './reviews.js';
import { favoriteView } from './favorites.js';
import { latestActivityByGame } from '../domain/currently-playing.js';
import { profilePlayingShelfGames } from '../domain/profile-playing-shelf.js';
import { currentlyPlayingShelf } from './currently-playing.js';
import { priorityPlayingGames, priorityProfileActivity, verifiedPrimaryGame } from '../domain/primary-game.js';
import { ensureOwnerPrimaryGame, ownerPlayingGuards, ownerPrimaryBusy, effectiveOwnerPrimaryGame, setOwnerPrimaryGame, storedOwnerPrimaryGame } from '../services/primary-game.js';
import { appearance, preferencesPanel, themeAccent } from './settings.js';
import { achievementCelebrationTesterMarkup } from './achievement-celebration.js';
import { profileCounters, render, sectionPage } from './shell.js';
import { v624tipSetting, v625weightSetting, v6Rank, v6Shelf } from './tier-lists.js';
import { achievementPageMarkup, attachAchievementActions, avatarProgressMarkup, ensureOwnAchievementState, levelIndicatorMarkup } from './achievements.js';
import { getCachedAchievementState, readAchievementState } from '../services/achievement-store.js';
import { isAchievementExperienceEnabled } from '../domain/achievement-release.js';
export function pp64profile() {
    return readPref('playprint.profile64', {
        name: readPref('playprint.profileName', session.defaultName || 'Your profile'),
        icon: 0,
        color: '#8265bd',
        image: '',
    });
}
export function pp64avatar(p) {
    let hex = (v, f) => (/^#[0-9a-f]{6}$/i.test(v) ? v : f), c = hex(p.color, '#8265bd'), n = parseInt(c.slice(1), 16), l = 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255), img = /^data:image\/(png|jpeg|webp);base64,/.test(p.image || '');
    return `<span class="pp64avatar" style="background:${c};color:${hex(p.iconColor, l > 150 ? '#171717' : '#ffffff')}; ">${img ? `<img src="${esc(p.image)}" alt="Avatar">` : pp64svg(pp64icons()[p.icon] || pp64icons()[0])}</span>`;
}
function pp64edit() {
    let p = { ...pp64profile() }, dlg = v61dialog(`<h3>Edit Profile</h3><div id="pp64preview">${pp64avatar(p)}</div><div class="pp652editrow"><button id="pp641editimg">Edit Image</button><button id="pp644toggle">Icon Editor</button></div><input type="file" accept="image/*" hidden id="pp64file"><label>Username</label><input id="pp64name" maxlength="32" value="${esc(p.name)}"><label>Bio</label><input id="pp644bio" maxlength="80" value="${esc(p.bio || '')}" placeholder="Write a short bio"><label for="pp64birthyear">Birth year (optional, private)</label><input id="pp64birthyear" type="number" inputmode="numeric" min="1900" max="${new Date().getFullYear()}" step="1" value="${esc(String(readPref('playprint.birthYear', null) ?? ''))}" placeholder="YYYY"><div class="pp644fold"><div><div class="pp64icons">${pp64icons()
        .map((x, i) => `<button data-icon="${i}" aria-label="Avatar ${i + 1}">${pp64svg(x)}</button>`)
        .join('')}</div><div class="pp644colors">${[
        ['iconColor', 'Icon', '#ffffff'],
        ['color', 'Background', '#8265bd'],
    ]
        .map(([k, n, f]) => `<label><input type="color" data-color="${k}" value="${/^#[0-9a-f]{6}$/i.test(p[k]) ? p[k] : f}"><span>${n}</span></label>`)
        .join('')}</div></div></div><button class="pp64primary" id="pp64save">Save Profile</button><button data-close>Cancel</button>`);
    dlg.classList.add('pp64dialog', 'pp644profile');
    let refresh = () => {
        dlg.querySelector('#pp64preview').innerHTML = pp64avatar(p);
        dlg.querySelectorAll('[data-icon]').forEach((b) => {
            let on = +b.dataset.icon === p.icon && !p.image;
            b.classList.toggle('chosen', on);
            b.setAttribute('aria-pressed', String(on));
        });
    };
    refresh();
    dlg.querySelector('#pp644toggle').onclick = (e) => {
        pp645icon(p, refresh);
    };
    dlg.querySelectorAll('[data-color]').forEach((i) => (i.oninput = () => {
        p[i.dataset.color] = i.value;
        refresh();
    }));
    dlg.querySelector('#pp641editimg').onclick = () => {
        pp645imageMenu(p, (img) => {
            p.image = img;
            p.savedImage = img;
            refresh();
        });
    };
    dlg.querySelector('#pp64file').onchange = async (e) => {
        let f = e.target.files[0];
        if (!f)
            return;
        try {
            await pp641image(f, (img) => {
                p.image = img;
                p.savedImage = img;
                refresh();
            });
        }
        catch {
            designNotice('Could not open image', 'Choose another image and try again.');
        }
        e.target.value = '';
    };
    dlg.onclick = (e) => {
        let b = e.target.closest('button');
        if (!b)
            return;
        if (b.hasAttribute('data-icon')) {
            let n = +b.dataset.icon;
            if (!p.image && p.icon === n && p.savedImage)
                p.image = p.savedImage;
            else {
                if (p.image)
                    p.savedImage = p.image;
                p.icon = n;
                p.image = '';
            }
            refresh();
            b.animate([{ transform: 'scale(.88)' }, { transform: 'scale(1)' }], { duration: 180 });
        }
        if (b.hasAttribute('data-close'))
            dlg.close();
        if (b.id === 'pp64save') {
            p.name = dlg.querySelector('#pp64name').value.trim();
            p.bio = dlg.querySelector('#pp644bio').value.trim();
            if (!p.name)
                return;
            const birthYearInput = dlg.querySelector('#pp64birthyear');
            const birthYearText = birthYearInput.value.trim();
            const birthYear = birthYearText ? Number(birthYearText) : null;
            if (birthYearText && (!/^\d{4}$/.test(birthYearText) || !Number.isInteger(birthYear) || birthYear < 1900 || birthYear > new Date().getFullYear())) {
                birthYearInput.setCustomValidity(`Enter a year from 1900 through ${new Date().getFullYear()}, or leave it blank.`);
                birthYearInput.reportValidity();
                return;
            }
            birthYearInput.setCustomValidity('');
            writePref('playprint.profile64', p);
            writePref('playprint.profileName', p.name);
            writePref('playprint.birthYear', birthYear);
            dlg.close();
            render();
        }
    };
}
function ppProfileLink(uid) {
    return profileLink(uid);
}
function ppProfileImage(src) {
    return new Promise(resolve => {
        if (!/^data:image\/(png|jpeg|webp);base64,/.test(src))
            return resolve(null);
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = src;
        setTimeout(() => resolve(null), 2500);
    });
}
function ppProfileAsset(path) {
    return new Promise(resolve => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = new URL(path, document.baseURI).href;
        setTimeout(() => resolve(null), 2500);
    });
}
function ppProfileLogoPart(image, color) {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const ctx = canvas.getContext('2d');
    if (!ctx)
        return canvas;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
}
function ppQrInk(hex) {
    const rgb = hex.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
    if (!rgb)
        return '#101010';
    const original = rgb.slice(1).map(value => parseInt(value, 16));
    const luminance = (values) => values.map(value => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
    let amount = 0;
    let color = original;
    while ((1.05 / (luminance(color) + 0.05)) < 7 && amount < 1) {
        amount += 0.05;
        color = original.map(channel => Math.round(channel * (1 - amount)));
    }
    return '#' + color.map(channel => channel.toString(16).padStart(2, '0')).join('');
}
const loadProfileQr = () => import('../domain/profile-qr.js');
export function warmProfileQr() {
    if (session.uid && navigator.onLine)
        void loadProfileQr().catch(() => undefined);
}
async function ppProfileCard(uid) {
    const profile = pp64profile();
    const [{ profileQrSvg }, [reviews, statistics, achievements]] = await Promise.all([
        loadProfileQr(),
        Promise.allSettled([
            readActivityAudience(fs, db, uid, 'reviews'),
            sectionAudience(fs, db, uid, 'statistics'),
            sectionAudience(fs, db, uid, 'achievements'),
        ]),
    ]);
    if (session.uid !== uid)
        throw Error('Profile changed.');
    const statsPublic = reviews.status === 'fulfilled' && reviews.value.audience === 'public' && !reviews.value.moving &&
        statistics.status === 'fulfilled' && statistics.value === 'public';
    const achievementsPublic = achievements.status === 'fulfilled' && achievements.value === 'public';
    const state = achievementsPublic ? await readAchievementState().catch(() => null) : null;
    if (session.uid !== uid)
        throw Error('Profile changed.');
    const stats = profileCardStats(reviewLibrary.library.map(review => score(review)), statsPublic, achievementsPublic, state);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    if (!ctx)
        throw Error('Canvas is unavailable.');
    const light = document.documentElement.dataset.theme === 'light';
    const page = light ? '#e3e3e3' : '#101010';
    const card = light ? '#ffffff' : '#242424';
    const ink = light ? '#171717' : '#f4f4f4';
    const muted = light ? '#666666' : '#b9b9b9';
    const accent = themeAccent();
    ctx.fillStyle = page;
    ctx.fillRect(0, 0, 1200, 1200);
    ctx.fillStyle = card;
    ctx.beginPath();
    ctx.roundRect(24, 24, 1152, 1152, 42);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.58;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(25, 25, 1150, 1150, 41);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Center the existing artwork and statistics as one group. The border,
    // relative positions, sizes and source image stay identical in every output.
    ctx.save();
    ctx.translate(0, 57);
    const [symbol, play, print] = await Promise.all([
        ppProfileAsset('./assets/playprint-symbol.png'),
        ppProfileAsset('./assets/playprint-word-play.png'),
        ppProfileAsset('./assets/playprint-word-print.png'),
    ]);
    if (symbol && play && print) {
        const scale = 1.65;
        const gap = 6 * scale;
        const logo = [
            { image: ppProfileLogoPart(symbol, accent), width: 30, height: 39 },
            { image: ppProfileLogoPart(play, ink), width: 78, height: 37 },
            { image: ppProfileLogoPart(print, accent), width: 94, height: 34 },
        ];
        let x = (1200 - (logo.reduce((sum, part) => sum + part.width * scale, 0) + gap * (logo.length - 1))) / 2;
        for (const part of logo) {
            ctx.drawImage(part.image, x, 38 + (39 - part.height) * scale / 2, part.width * scale, part.height * scale);
            x += part.width * scale + gap;
        }
    }
    const qrBlob = new Blob([profileQrSvg(ppProfileLink(uid), ppQrInk(accent))], { type: 'image/svg+xml' });
    const qrUrl = URL.createObjectURL(qrBlob);
    try {
        const qrImage = new Image();
        qrImage.src = qrUrl;
        await qrImage.decode();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(600, 465, 348, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(600, 465, 341, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(qrImage, 365, 230, 470, 470);
    }
    finally {
        URL.revokeObjectURL(qrUrl);
    }
    const avatar = await ppProfileImage(profile.image || '');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(600, 465, 75, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(600, 465, 63, 0, Math.PI * 2);
    ctx.clip();
    if (avatar)
        ctx.drawImage(avatar, 537, 402, 126, 126);
    else {
        const avatarColor = /^#[0-9a-f]{6}$/i.test(profile.color) ? profile.color : accent;
        ctx.fillStyle = avatarColor;
        ctx.fillRect(537, 402, 126, 126);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 72px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((profile.name || 'P').trim().charAt(0).toUpperCase(), 600, 465);
    }
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    const name = profile.name.trim() || session.defaultName || 'Player';
    let nameSize = 58;
    ctx.font = `700 ${nameSize}px system-ui, sans-serif`;
    while (ctx.measureText(name).width > 1020 && nameSize > 38) {
        nameSize -= 2;
        ctx.font = `700 ${nameSize}px system-ui, sans-serif`;
    }
    ctx.fillText(name, 600, 870, 1020);
    ctx.textBaseline = 'alphabetic';
    ctx.strokeStyle = light ? '#00000018' : '#ffffff20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(88, 928);
    ctx.lineTo(1112, 928);
    ctx.stroke();
    stats.forEach((stat, index) => {
        const x = 210 + index * 390;
        ctx.fillStyle = accent;
        ctx.font = stat.value.length > 8 ? '700 36px system-ui, sans-serif' : '700 48px system-ui, sans-serif';
        ctx.fillText(stat.value, x, 1000, 330);
        ctx.fillStyle = muted;
        ctx.font = '500 25px system-ui, sans-serif';
        ctx.fillText(stat.label, x, 1042, 340);
    });
    ctx.restore();
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Could not create the profile card image.')), 'image/png'));
}
function ppProfileToast(message) {
    const toast = document.createElement('div');
    toast.className = 'v61toast';
    toast.textContent = message;
    document.body.append(toast);
    setTimeout(() => toast.remove(), 2200);
}
function ppProfileDownload(blob, username) {
    const file = new File([blob], `PlayPrint-${username.replace(/[^a-z0-9_-]/gi, '') || 'profile'}.png`, { type: 'image/png' });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return file;
}
function pp64shareProfile() {
    const uid = session.uid;
    if (!uid)
        return;
    const link = ppProfileLink(uid);
    const close = '<button type="button" class="ppCardClose" data-close aria-label="Close Share Profile"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12m0-12L6 18"/></svg></button>';
    const dialog = v61dialog(`<div class="ppCardDialogHead"><h3>Share Profile</h3>${close}</div><div class="ppCardPreview" aria-live="polite"><span>Preparing your profile card…</span></div><div class="ppCardActions"><button type="button" data-card-share aria-label="Share profile card" title="Share">${ppCardIcon('share')}</button><button type="button" data-card-link aria-label="Copy profile link" title="Copy link">${ppCardIcon('link')}</button><button type="button" data-card-download aria-label="Download profile card" title="Download">${ppCardIcon('download')}</button></div>`);
    dialog.classList.add('ppCardDialog');
    let blob = null;
    let previewUrl = '';
    const username = pp64profile().name || 'profile';
    dialog.addEventListener('close', () => { if (previewUrl)
        URL.revokeObjectURL(previewUrl); });
    void ppProfileCard(uid).then(result => {
        if (!dialog.isConnected)
            return;
        blob = result;
        previewUrl = URL.createObjectURL(result);
        dialog.querySelector('.ppCardPreview').innerHTML = `<img src="${previewUrl}" alt="Shareable PlayPrint profile card">`;
    }).catch(() => {
        const preview = dialog.querySelector('.ppCardPreview');
        if (preview)
            preview.textContent = 'Could not prepare the profile card. Please try again.';
    });
    dialog.onclick = async (event) => {
        if (event.target.closest('[data-close]')) {
            dialog.close();
            return;
        }
        const button = event.target.closest('[data-card-share],[data-card-link],[data-card-download]');
        if (!button)
            return;
        if (button.hasAttribute('data-card-link')) {
            try {
                if (navigator.clipboard?.writeText)
                    await navigator.clipboard.writeText(link);
                else {
                    const input = document.createElement('textarea');
                    input.value = link;
                    input.style.position = 'fixed';
                    input.style.opacity = '0';
                    document.body.append(input);
                    input.select();
                    const copied = document.execCommand('copy');
                    input.remove();
                    if (!copied)
                        throw Error('Clipboard unavailable');
                }
                ppProfileToast('Link copied to clipboard');
            }
            catch {
                ppProfileToast('Could not copy the link');
            }
            return;
        }
        if (!blob)
            return;
        if (!button.hasAttribute('data-card-share')) {
            ppProfileDownload(blob, username);
            return;
        }
        const file = new File([blob], `PlayPrint-${username.replace(/[^a-z0-9_-]/gi, '') || 'profile'}.png`, { type: 'image/png' });
        try {
            if (!navigator.share || !navigator.canShare?.({ files: [file] }))
                throw Error('Image sharing unavailable');
            await navigator.share({ files: [file], title: `${username} on PlayPrint` });
        }
        catch (error) {
            if (error.name === 'AbortError')
                return;
            ppProfileDownload(blob, username);
            ppProfileToast('Image saved to your device');
        }
    };
}
function ppCardIcon(name) {
    const paths = {
        share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 11 6-4m-6 6 6 4"/>',
        link: '<path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1M14 11a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1"/>',
        download: '<path d="M12 3v12m-5-5 5 5 5-5M5 19v2h14v-2"/>',
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
}
function pp64qrIcon() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM19 14v2m2 2v3h-3m-4 0h-2v-2m-3-5h2m3 4v3"/><path d="M5.5 5.5h2v2h-2zM16.5 5.5h2v2h-2zM5.5 16.5h2v2h-2z"/></svg>';
}
export function pp64events() {
    const deleted = new Set(readPref(deletedStatusKey, []));
    return readPref('playprint.activity.v1', [])
        .map((x) => ({
        ...x,
        gameId: x.gameId || gameKey(x),
        status: { 'Currently Playing': 'Playing', 'Recently Completed': 'Completed' }[x.status] || x.status,
    }))
        .filter(event => !deleted.has(activityStatusId(event)))
        .sort((a, b) => b.time - a.time);
}
export function pp64current(events = pp64events()) {
    return latestActivityByGame(events, event => catalogCanonicalId(event.gameId, event.name));
}
// A reset changes the current label only. Historical readers and the renewal
// dialog continue to read the original status and original identity.
export function pp64currentDisplay(events = pp64events()) {
    const guards = ownerPlayingGuards();
    return pp64current(events).filter(row => keepOwnerCurrentStatus(row, undefined, guards));
}
export function pp64meta(s) {
    return ({
        Playing: ['#25834b', 'M8 4l13 8-13 8z'],
        'Playing Regularly': ['#8053be', 'M17 2l4 4-4 4M21 6H7a4 4 0 0 0-4 4v2M7 22l-4-4 4-4M3 18h14a4 4 0 0 0 4-4v-2'],
        Paused: ['#b58a30', 'M8 4v16M16 4v16'],
        Completed: ['#3478bb', 'M4 12l5 5L20 6'],
        Dropped: ['#c74b4b', 'M5 5l14 14M19 5L5 19'],
    }[s] || ['#777777', 'M4 12h16']);
}
export function pp64mark(s) {
    let [c, p] = pp64meta(s);
    return `<span class="pp64mark" style="--status:${c}">${pp64svg(p)}</span>`;
}
export function pp64word(x, current = false) {
    return current && x.status === 'Playing' && Date.now() - x.time >= 172800000
        ? 'Currently playing'
        : x.action ||
            { Playing: 'Started playing', 'Playing Regularly': 'Playing regularly', Paused: 'Paused playing', Completed: 'Completed', Dropped: 'Dropped' }[x.status] ||
            x.status;
}
export function pp64publicPlaying(events, owner = false) {
    const latest = new Map();
    events.slice().sort((a, b) => a.time - b.time)
        .forEach((event) => latest.set(event.gameId, event));
    const rows = [...latest.values()].filter(event => event.status === 'Playing').reverse();
    return rows.length ? `<section class="ppProfilePlaying ${owner ? 'owner' : 'visitor'}"><h3>Currently Playing</h3>${rows.map((event) => `<button class="pp64status" data-656game="${esc(event.gameId)}" data-name="${esc(event.name)}" aria-label="Open ${esc(event.name)}">${pp64mark(event.status)}<span class="pp688statusText"><strong class="pp688action">Currently playing</strong><span class="pp688viewport"><strong class="pp688title">${gameTitle(event.gameId, event.name)}</strong></span></span></button>`).join('')}</section>` : '';
}
export function sharedProfileHeader(name, bio, avatar, controls = '') {
    return `<div class="row ppSharedProfileHeader" style="justify-content:flex-start;gap:14px">${avatar}<div><h2 style="font-size:22px">${esc(name)}</h2><div class="pp643bio">${esc(bio)}</div></div>${controls}</div>`;
}
export function sharedProfileNavigation(owner) {
    const items = ['Reviews', 'Play Activity', 'Rankings', 'Backlog', 'Game Shelf', 'Statistics', 'Playprint', ...(isAchievementExperienceEnabled() ? ['Achievements'] : [])];
    return `<div class="profilegrid ppProfileSectionGrid">${items.map((item) => `<button ${owner ? `data-section="${item}"` : `data-689section="${item}"`}>${ico(item === 'Game Shelf' ? 'Collections' : item)}${item === 'Playprint' ? 'PlayPrint' : item}</button>`).join('')}</div>`;
}
let pp688Animations;
let pp688Resize;
function pp688Animate(view) {
    const title = view.querySelector('.pp688title');
    if (!title)
        return;
    const old = pp688Animations.get(view);
    old?.cancel();
    pp688Animations.set(view, null);
    const distance = Math.max(0, title.scrollWidth - view.clientWidth);
    if (distance < 1 || matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    const travel = (distance / 32) * 1000, total = 2000 + travel + 1500;
    pp688Animations.set(view, title.animate([
        { transform: 'translateX(0)', offset: 0 },
        { transform: 'translateX(0)', offset: 2000 / total },
        { transform: 'translateX(-' + distance + 'px)', offset: (2000 + travel) / total },
        { transform: 'translateX(-' + distance + 'px)', offset: 1 },
    ], { duration: total, iterations: Infinity, easing: 'linear' }));
}
function pp688Scan() {
    for (const [view, animation] of pp688Animations)
        if (!view.isConnected) {
            animation?.cancel();
            pp688Resize.unobserve(view);
            pp688Animations.delete(view);
        }
    document.querySelectorAll('.pp688viewport').forEach((view) => {
        if (!pp688Animations.has(view)) {
            pp688Animations.set(view, null);
            pp688Resize.observe(view);
            pp688Animate(view);
        }
    });
}
export function pp64statusCard() {
    const x = priorityProfileActivity(pp64currentDisplay(), effectiveOwnerPrimaryGame(pp64events()), activityStatusId);
    return x
        ? `<button class="pp64status" data-64="event" data-id="${esc(x.gameId)}" data-time="${x.time}">${pp64mark(x.status)}<span class="pp688statusText"><strong class="pp688action">${esc(pp64word(x, true))}</strong><span class="pp688viewport"><strong class="pp688title">${gameTitle(x.gameId, x.name)}</strong></span></span></button>`
        : '';
}
function pp64click(e) {
    let b = e.target.closest('[data-64]');
    if (!b)
        return;
    e.preventDefault();
    e.stopImmediatePropagation();
    let a = b.dataset['64'], id = b.dataset.id, t = +b.dataset.time;
    if (a === 'game-category') {
        const key = b.dataset.categoryKey;
        const expanded = b.getAttribute('aria-expanded') === 'true';
        pp64toggleGameCategory(key, expanded);
        render();
        return;
    }
    if (a === 'primary-game') {
        if (ownerPrimaryBusy())
            return;
        const current = storedOwnerPrimaryGame();
        const candidate = priorityPlayingGames(pp64currentDisplay(), null, activityStatusId).find(row => row.gameId === id);
        if (!candidate)
            return;
        const selected = verifiedPrimaryGame(pp64currentDisplay(), effectiveOwnerPrimaryGame(pp64events()), activityStatusId);
        const next = selected?.gameId === id ? null : { gameId: candidate.gameId, eventId: activityStatusId(candidate) };
        b.disabled = true;
        void setOwnerPrimaryGame(next, current).then(saved => {
            if (!saved) {
                const note = document.createElement('div');
                note.className = 'v61toast';
                note.setAttribute('role', 'status');
                note.textContent = 'Could not update your Primary Game. Try again when connected.';
                document.body.append(note);
                setTimeout(() => note.remove(), 3000);
            }
            refreshPrimaryProfile();
            if (navigation.page === 'section' && ['Play Activity', 'Backlog'].includes(navigation.section)) {
                for (const button of document.querySelectorAll('[data-64="primary-game"]')) {
                    if (button.dataset.id === id) {
                        button.focus({ preventScroll: true });
                        break;
                    }
                }
            }
        });
        return;
    }
    if (a === 'gamehistory') {
        pp64gameHistory(id);
        return;
    }
    if (a === 'profile')
        pp64edit();
    if (a === 'qr')
        pp64shareProfile();
    if (a === 'event') {
        document.querySelector('dialog.pp64gameHistoryDialog[open]')?.close();
        let x = pp64events().find((x) => b.dataset.eventId ? activityStatusId(x) === b.dataset.eventId : x.gameId === id && x.time === t);
        if (x)
            pp64update(id, x);
    }
    if (a === 'feed') {
        pp655Switch(id);
    }
    if (a === 'status')
        pp64update(id);
    if (a === 'tab') {
        writePref('playprint.activityTab', id);
        writePref('playprint.journalGame', '');
        render();
    }
    if (a === 'journalopen' || a === 'journalback') {
        writePref('playprint.journalGame', a === 'journalopen' ? id : '');
        render();
    }
    if (a === 'journalnew' || a === 'journaledit')
        pp64journal(id, a === 'journaledit' ? t : undefined);
    if (a === 'journaldelete') {
        let dlg = v61dialog('<h3>Delete journal entry?</h3><p>This cannot be undone.</p><button data-cancel>Cancel</button><button style="background:#dc2626;color:white" data-delete>Delete Entry</button>');
        dlg.onclick = (e) => {
            if (e.target.closest('[data-cancel]'))
                dlg.close();
            if (e.target.closest('[data-delete]')) {
                journalState.journalEntries = journalState.journalEntries.filter((x) => !(x.gameId === id && x.time === t));
                writePref('playprint.journal.v1', journalState.journalEntries);
                dlg.close();
                pp64refreshJournal();
            }
        };
    }
}
function ownsPrimaryProfileView() {
    return navigation.page === 'profile' || (navigation.page === 'section' && navigation.section === 'Play Activity');
}
function refreshPrimaryProfile() {
    if (ownsPrimaryProfileView())
        render();
}
export function profilePage() {
    if (navigation.page === 'publicprofile')
        return community.publicProfile?.() || '';
    if (ownsPrimaryProfileView())
        ensureOwnerPrimaryGame(refreshPrimaryProfile);
    if (isAchievementExperienceEnabled() && (navigation.page === 'profile' || (navigation.page === 'section' && navigation.section === 'Achievements')))
        ensureOwnAchievementState();
    if (navigation.page === 'section' && navigation.section === 'Achievements' && !isAchievementExperienceEnabled())
        return '';
    if (navigation.page === 'section')
        return sectionPage(navigation.section, navigation.section === 'Settings'
            ? appearance() +
                achievementCelebrationTesterMarkup() +
                expPreference() +
                preferencesPanel() +
                v625weightSetting() +
                v624tipSetting() +
                '<button class="plain" data-privacy-info>Privacy</button>' +
                pp651Logout() +
                pp653DataSources()
            : navigation.section === 'Statistics'
                ? pp670Stats()
                : navigation.section === 'Playprint'
                    ? pp63Page()
                    : navigation.section === 'Rankings'
                        ? v6Rank()
                        : navigation.section === 'Game Shelf'
                            ? v6Shelf()
                            : navigation.section === 'Play Activity'
                                ? pp64activity()
                                : navigation.section === 'Backlog'
                                    ? pp654BacklogPage()
                                    : navigation.section === 'Achievements'
                                        ? achievementPageMarkup(getCachedAchievementState())
                                        : '<p class="muted">Reserved for the next integration phase.</p>');
    if (navigation.page === 'home')
        return pp64home();
    if (navigation.page === 'browse')
        return pp651Search();
    if (navigation.page === 'gameprofile')
        return pp654GamePage();
    if (navigation.page === 'feedreview')
        return pp656Expanded();
    if (navigation.page !== 'profile')
        return `<div class="profileview"><h2>Search</h2><p class="muted">Reserved for a future development phase.</p></div>`;
    const progression = getCachedAchievementState();
    const xp = session.uid ? progression?.lifetimeXP : undefined;
    return `<div class="profileview"><div class="row pp64profileHeader"><button class="pp64avatarButton ppAchievementAvatarButton" data-64="profile" aria-label="Edit profile">${avatarProgressMarkup(pp64avatar(pp64profile()), xp)}</button><div class="pp64profileIdentity"><div class="ppAchievementProfileName"><h2>${esc(pp64profile().name)}</h2></div><div class="pp643bio">${esc(pp64profile().bio || '')}</div><div class="ppAchievementProfileLevel">${levelIndicatorMarkup(xp)}</div></div><div class="ppProfileTools"><button class="gear" data-section="Settings" aria-label="Settings" title="Settings">${ico('Settings')}</button>${session.uid ? `<button class="gear pp64qrButton" data-64="qr" aria-label="Share profile" title="Share profile">${pp64qrIcon()}</button>` : ''}</div></div>${profileStatus()}${profileCounters()}${sharedProfileNavigation(true)}${favoriteView()}${currentlyPlayingShelf(profilePlayingShelfGames(pp64currentDisplay(), effectiveOwnerPrimaryGame(pp64events()), activityStatusId))}</div>`;
}
export function observeProfileStatus() {
    pp688Animations = new Map();
    pp688Resize = new ResizeObserver((entries) => {
        for (const e of entries)
            pp688Animate(e.target);
    });
    new MutationObserver(pp688Scan).observe(document.documentElement, { childList: true, subtree: true });
    document.fonts?.ready.then(() => {
        for (const view of pp688Animations.keys())
            pp688Animate(view);
    });
}
export function attachProfileHandlers() {
    document.addEventListener('click', pp64click, true);
    let ownedView = false;
    new MutationObserver(() => {
        const visible = ownsPrimaryProfileView();
        if (visible && !ownedView)
            ensureOwnerPrimaryGame(refreshPrimaryProfile, true);
        ownedView = visible;
    }).observe(document.querySelector('#app') || document.body, { childList: true });
    window.addEventListener('focus', () => {
        if (ownsPrimaryProfileView())
            ensureOwnerPrimaryGame(refreshPrimaryProfile, true);
    });
    attachAchievementActions(render);
    document.addEventListener('click', event => {
        const tile = event.target.closest('[data-currently-playing-open]');
        if (!tile || navigation.page !== 'profile')
            return;
        // The shared shelf drag guard runs in capture; only taps and keyboard activations reach this route.
        tile.closest('.profileview')?.querySelector('.profilegrid [data-section="Play Activity"]')?.click();
    });
    document.addEventListener('click', event => {
        if (!event.target.closest('[data-privacy-info]'))
            return;
        void openPrivacy();
    });
}
