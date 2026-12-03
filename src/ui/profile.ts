import { openPrivacy } from './privacy.js';
import { gameTitle } from './game-artwork.js';
import type { ActivityEvent } from '../domain/models.js';
import type { PlayerProfile } from '../domain/models.js';
import { gameKey } from '../services/catalog.js';
import { pp653DataSources } from './game-search.js';
import { readPref, writePref } from '../services/preferences.js';
import { community, session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { pp641image, pp64activity, pp64update, pp655Switch, profileStatus } from './activity.js';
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
import { appearance, preferencesPanel } from './settings.js';
import { profileCounters, render, sectionPage } from './shell.js';
import { v624tipSetting, v625weightSetting, v6Rank, v6Shelf } from './tier-lists.js';

export function pp64profile(): PlayerProfile {
  return readPref('playprint.profile64', {
    name: readPref('playprint.profileName', session.defaultName || 'Your profile'),
    icon: 0,
    color: '#8265bd',
    image: '',
  });
}

export function pp64avatar(p: Partial<PlayerProfile>) {
  let hex = (v: string | undefined, f: string) => (/^#[0-9a-f]{6}$/i.test(v!) ? v : f),
    c = hex(p.color, '#8265bd'),
    n = parseInt(c!.slice(1), 16),
    l = 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255),
    img = /^data:image\/(png|jpeg|webp);base64,/.test(p.image || '');
  return `<span class="pp64avatar" style="background:${c};color:${hex(p.iconColor, l > 150 ? '#171717' : '#ffffff')}; ">${img ? `<img src="${esc(p.image)}" alt="Avatar">` : pp64svg(pp64icons()[p.icon!] || pp64icons()[0])}</span>`;
}

function pp64edit() {
  let p = { ...pp64profile() },
    dlg = v61dialog(
      `<h3>Edit Profile</h3><div id="pp64preview">${pp64avatar(p)}</div><div class="pp652editrow"><button id="pp641editimg">Edit Image</button><button id="pp644toggle">Icon Editor</button></div><input type="file" accept="image/*" hidden id="pp64file"><label>Username</label><input id="pp64name" maxlength="32" value="${esc(p.name)}"><label>Bio</label><input id="pp644bio" maxlength="80" value="${esc(p.bio || '')}" placeholder="Write a short bio"><div class="pp644fold"><div><div class="pp64icons">${pp64icons()
        .map((x, i) => `<button data-icon="${i}" aria-label="Avatar ${i + 1}">${pp64svg(x)}</button>`)
        .join('')}</div><div class="pp644colors">${[
        ['iconColor', 'Icon', '#ffffff'],
        ['color', 'Background', '#8265bd'],
      ]
        .map(
          ([k, n, f]) =>
            `<label><input type="color" data-color="${k}" value="${/^#[0-9a-f]{6}$/i.test(p[k as 'color' | 'iconColor' | 'ringColor']!) ? p[k as 'color' | 'iconColor' | 'ringColor'] : f}"><span>${n}</span></label>`,
        )
        .join(
          '',
        )}</div></div></div><button class="pp64primary" id="pp64save">Save Profile</button><button data-close>Cancel</button>`,
    );
  dlg.classList.add('pp64dialog', 'pp644profile');
  let refresh = () => {
    dlg.querySelector<HTMLElement>('#pp64preview')!.innerHTML = pp64avatar(p);
    dlg.querySelectorAll<HTMLElement>('[data-icon]').forEach((b) => {
      let on = +b.dataset.icon! === p.icon && !p.image;
      b.classList.toggle('chosen', on);
      b.setAttribute('aria-pressed', String(on));
    });
  };
  refresh();
  dlg.querySelector<HTMLElement>('#pp644toggle')!.onclick = (e) => {
    pp645icon(p, refresh);
  };
  dlg.querySelectorAll<HTMLInputElement>('[data-color]').forEach(
    (i) =>
      (i.oninput = () => {
        p[i.dataset.color as 'color' | 'iconColor' | 'ringColor'] = i.value;
        refresh();
      }),
  );
  dlg.querySelector<HTMLElement>('#pp641editimg')!.onclick = () => {
    pp645imageMenu(p, (img) => {
      p.image = img;
      p.savedImage = img;
      refresh();
    });
  };
  dlg.querySelector<HTMLElement>('#pp64file')!.onchange = async (e) => {
    let f = (e.target as HTMLInputElement).files![0];
    if (!f) return;
    try {
      await pp641image(f, (img) => {
        p.image = img;
        p.savedImage = img;
        refresh();
      });
    } catch {
      alert('Could not open image.');
    }
    (e.target as HTMLInputElement).value = '';
  };
  dlg.onclick = (e) => {
    let b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.hasAttribute('data-icon')) {
      let n = +b.dataset.icon!;
      if (!p.image && p.icon === n && p.savedImage) p.image = p.savedImage;
      else {
        if (p.image) p.savedImage = p.image;
        p.icon = n;
        p.image = '';
      }
      refresh();
      b.animate([{ transform: 'scale(.88)' }, { transform: 'scale(1)' }], { duration: 180 });
    }
    if (b.hasAttribute('data-close')) dlg.close();
    if (b.id === 'pp64save') {
      p.name = dlg.querySelector<HTMLInputElement>('#pp64name')!.value.trim();
      p.bio = dlg.querySelector<HTMLInputElement>('#pp644bio')!.value.trim();
      if (!p.name) return;
      writePref('playprint.profile64', p);
      writePref('playprint.profileName', p.name);
      dlg.close();
      render();
    }
  };
}

export function pp64events() {
  return readPref<ActivityEvent[]>('playprint.activity.v1', [])
    .map((x) => ({
      ...x,
      gameId: x.gameId || gameKey(x),
      status: { 'Currently Playing': 'Playing', 'Recently Completed': 'Completed' }[x.status] || x.status,
    }))
    .sort((a, b) => b.time - a.time);
}

export function pp64current() {
  return [
    ...new Map(
      pp64events()
        .reverse()
        .map((x) => [x.gameId, x]),
    ).values(),
  ].sort((a, b) => b.time - a.time);
}

export function pp64meta(s: string) {
  return (
    {
      Playing: ['#25834b', 'M8 4l13 8-13 8z'],
      Paused: ['#b58a30', 'M8 4v16M16 4v16'],
      Completed: ['#3478bb', 'M4 12l5 5L20 6'],
      Dropped: ['#c74b4b', 'M5 5l14 14M19 5L5 19'],
    }[s] || ['#777777', 'M4 12h16']
  );
}

export function pp64mark(s: string) {
  let [c, p] = pp64meta(s);
  return `<span class="pp64mark" style="--status:${c}">${pp64svg(p)}</span>`;
}

export function pp64word(x: { status?: string; action?: string; time?: number }, current = false) {
  return current && x.status === 'Playing' && Date.now() - x.time! >= 172800000
    ? 'Currently playing'
    : x.action ||
        { Playing: 'Started playing', Paused: 'Paused playing', Completed: 'Completed', Dropped: 'Dropped' }[
          x.status!
        ] ||
        x.status;
}

export function pp64publicPlaying(events: ActivityEvent[], owner = false) {
  const latest = new Map<string, ActivityEvent>();
  events.slice().sort((a, b) => a.time - b.time)
    .forEach((event) => latest.set(event.gameId, event));
  const rows = [...latest.values()].filter(event => event.status === 'Playing').reverse();
  return rows.length ? `<section class="ppProfilePlaying ${owner ? 'owner' : 'visitor'}"><h3>Currently Playing</h3>${rows.map((event) => `<button class="pp64status" data-656game="${esc(event.gameId)}" data-name="${esc(event.name)}" aria-label="Open ${esc(event.name)}">${pp64mark(event.status)}<span class="pp688statusText"><strong class="pp688action">Currently playing</strong><span class="pp688viewport"><strong class="pp688title">${gameTitle(event.gameId, event.name)}</strong></span></span></button>`).join('')}</section>` : '';
}

export function sharedProfileHeader(name: string, bio: string, avatar: string, controls = '') {
  return `<div class="row ppSharedProfileHeader" style="justify-content:flex-start;gap:14px">${avatar}<div><h2 style="font-size:22px">${esc(name)}</h2><div class="pp643bio">${esc(bio)}</div></div>${controls}</div>`;
}

export function sharedProfileNavigation(owner: boolean) {
  const items = ['Reviews', 'Rankings', 'Statistics', 'Playprint', 'Backlog', 'Play Activity', 'Game Shelf', 'Achievements'];
  return `<div class="profilegrid">${items.map((item) => `<button ${owner ? `data-section="${item}"` : `data-689section="${item}"`}>${ico(item === 'Game Shelf' ? 'Collections' : item)}${item}</button>`).join('')}</div>`;
}

let pp688Animations: Map<HTMLElement, Animation>;

let pp688Resize: ResizeObserver;

function pp688Animate(view: HTMLElement) {
  const title = view.querySelector<HTMLElement>('.pp688title');
  if (!title) return;
  const old = pp688Animations.get(view);
  old?.cancel();
  pp688Animations.set(view, null!);
  const distance = Math.max(0, title.scrollWidth - view.clientWidth);
  if (distance < 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const travel = (distance / 32) * 1000,
    total = 2000 + travel + 1500;
  pp688Animations.set(
    view,
    title.animate(
      [
        { transform: 'translateX(0)', offset: 0 },
        { transform: 'translateX(0)', offset: 2000 / total },
        { transform: 'translateX(-' + distance + 'px)', offset: (2000 + travel) / total },
        { transform: 'translateX(-' + distance + 'px)', offset: 1 },
      ],
      { duration: total, iterations: Infinity, easing: 'linear' },
    ),
  );
}

function pp688Scan() {
  for (const [view, animation] of pp688Animations)
    if (!view.isConnected) {
      animation?.cancel();
      pp688Resize.unobserve(view);
      pp688Animations.delete(view);
    }
  document.querySelectorAll<HTMLElement>('.pp688viewport').forEach((view) => {
    if (!pp688Animations.has(view)) {
      pp688Animations.set(view, null!);
      pp688Resize.observe(view);
      pp688Animate(view);
    }
  });
}

export function pp64statusCard() {
  let a = pp64current(),
    playing = a.filter((x) => x.status === 'Playing'),
    x = playing[0] || a.find((x) => Date.now() - x.time < 172800000);
  return x
    ? `<button class="pp64status" data-64="event" data-id="${esc(x.gameId)}" data-time="${x.time}">${pp64mark(x.status)}<span class="pp688statusText"><strong class="pp688action">${esc(pp64word(x, true))}</strong><span class="pp688viewport"><strong class="pp688title">${gameTitle(x.gameId, x.name)}</strong></span></span></button>`
    : '';
}

function pp64click(e: MouseEvent) {
  let b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-64]');
  if (!b) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  let a = b.dataset['64'],
    id = b.dataset.id,
    t = +b.dataset.time!;
  if (a === 'profile') pp64edit();
  if (a === 'event') {
    let x = pp64events().find((x) => x.gameId === id && x.time === t);
    if (x) pp64update(id!, x);
  }
  if (a === 'feed') {
    pp655Switch(id!);
  }
  if (a === 'status') pp64update(id!);
  if (a === 'tab') {
    writePref('playprint.activityTab', id);
    writePref('playprint.journalGame', '');
    render();
  }
  if (a === 'journalopen' || a === 'journalback') {
    writePref('playprint.journalGame', a === 'journalopen' ? id : '');
    render();
  }
  if (a === 'journalnew' || a === 'journaledit') pp64journal(id!, a === 'journaledit' ? t : undefined);
  if (a === 'journaldelete') {
    let dlg = v61dialog(
      '<h3>Delete journal entry?</h3><p>This cannot be undone.</p><button data-cancel>Cancel</button><button style="background:#dc2626;color:white" data-delete>Delete Entry</button>',
    );
    dlg.onclick = (e) => {
      if ((e.target as HTMLElement).closest<HTMLElement>('[data-cancel]')) dlg.close();
      if ((e.target as HTMLElement).closest<HTMLElement>('[data-delete]')) {
        journalState.journalEntries = journalState.journalEntries.filter(
          (x) => !(x.gameId === id && x.time === t),
        );
        writePref('playprint.journal.v1', journalState.journalEntries);
        dlg.close();
        pp64refreshJournal();
      }
    };
  }
}

export function profilePage() {
  if (navigation.page === 'publicprofile') return community.publicProfile?.() || '';
  if (navigation.page === 'section')
    return sectionPage(
      navigation.section,
      navigation.section === 'Settings'
        ? appearance() +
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
                    : '<p class="muted">Reserved for the next integration phase.</p>',
    );
  if (navigation.page === 'home') return pp64home();
  if (navigation.page === 'browse') return pp651Search();
  if (navigation.page === 'gameprofile') return pp654GamePage();
  if (navigation.page === 'feedreview') return pp656Expanded();
  if (navigation.page !== 'profile')
    return `<div class="profileview"><h2>Search</h2><p class="muted">Reserved for a future development phase.</p></div>`;
  return `<div class="profileview"><div class="row" style="justify-content:flex-start;gap:14px"><button class="pp64avatarButton" data-64="profile" aria-label="Edit profile">${pp64avatar(pp64profile())}</button><div><h2 style="font-size:22px">${esc(pp64profile().name)}</h2><div class="pp643bio">${esc(pp64profile().bio || '')}</div></div><button class="gear" data-section="Settings" aria-label="Settings">${ico('Settings')}</button></div>${profileStatus()}${profileCounters()}<div class="profilegrid">${['Reviews', 'Rankings', 'Statistics', 'Playprint', 'Backlog', 'Play Activity', 'Game Shelf', 'Achievements'].map((n) => `<button data-section="${n}">${ico(n === 'Game Shelf' ? 'Collections' : n)}${n}</button>`).join('')}</div>${favoriteView()}</div>`;
}

export function observeProfileStatus() {
  pp688Animations = new Map();
  pp688Resize = new ResizeObserver((entries) => {
    for (const e of entries) pp688Animate(e.target as HTMLElement);
  });
  new MutationObserver(pp688Scan).observe(document.documentElement, { childList: true, subtree: true });
  document.fonts?.ready.then(() => {
    for (const view of pp688Animations.keys()) pp688Animate(view);
  });
}

export function attachProfileHandlers() {
  document.addEventListener('click', pp64click, true);
  document.addEventListener('click', event => {
    if (!(event.target as Element).closest('[data-privacy-info]')) return;
    void openPrivacy();
  });
}
