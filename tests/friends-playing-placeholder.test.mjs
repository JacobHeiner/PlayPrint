import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../src/ui/friends-are-playing.ts', import.meta.url), 'utf8');
const script = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText
  .replace(/^import .*;\r?$/gm, '').replace(/^export /gm, '');

function fixture({ friends = ['friend'], pageContents = [[]], graphReady = true, scope = 'me', online = true } = {}) {
  const published = [];
  const timers = new Map();
  let timerId = 0;
  let index = -1;
  let html = '';
  const rail = { classList: { add() {} }, scrollLeft: 0, addEventListener() {}, insertAdjacentHTML() {} };
  const host = {
    dataset: {}, hidden: true, isConnected: true,
    get innerHTML() { return html; },
    set innerHTML(value) { html = value; published.push(value); },
    replaceChildren() { this.innerHTML = ''; },
    querySelector(selector) {
      const pending = html.includes('ppFriendsPlayingSkeleton');
      if (selector === '.ppFriendsPlayingSkeleton') return pending ? rail : undefined;
      if (selector.includes('ppFriendsPlayingRail') && html.includes('ppFriendsPlayingRail') && !pending) return rail;
      return null;
    },
  };
  const env = {
    scope, pp655Tab: 'Friends', initialFollowGraphFailed: () => false, isInitialFollowGraphSettled: () => graphReady,
    socialState: { following: new Set(friends), followers: new Set(friends) },
    navigator: { onLine: online }, document: { querySelector: () => host, activeElement: null },
    navigation: { page: 'home' }, db: {}, fs: {},
    window: {
      setTimeout: (work, duration) => { const id = ++timerId; timers.set(id, { work, duration }); return id; },
      clearTimeout: id => timers.delete(id),
    },
    friendsArePlayingCandidates: xs => xs, shouldScanFriendsPlaying: (more, railInfo) => more && !railInfo,
    FriendsArePlayingPages: class {
      get more() { return index + 1 < pageContents.length; }
      async next() { index++; }
      visible() { return pageContents[index] ?? []; }
      hasFailures = false;
      hasUnverifiedPlaying = false;
    },
    esc: String, pp654Cover: () => '<span class="pp654cover"></span>', gameTitle: (_, title) => `<span class="gameTitleText">${title}</span>`,
    gameFor: () => undefined, pp651Avatar: () => '<span class="pp64avatar"></span>',
  };
  const mod = new Function(...Object.keys(env), script + '\nreturn {friendsArePlayingMount, friendsArePlayingMarkup, paintFriendsArePlaying};')(...Object.values(env));
  return { mod, host, published, timers };
}

const activeGame = [{ gameId: 'game', name: 'Example Game',
  players: [{ uid: 'friend', player: { displayName: 'A Friend' } }],
}];
const turn = () => new Promise(resolve => setImmediate(resolve));

test('the initial signed-in Home HTML reserves the actual cover/caption/player footprint', () => {
  const { mod } = fixture({ graphReady: false });
  const markup = mod.friendsArePlayingMount();
  assert.match(markup, /^<div data-friends-playing-root><section class="ppFriendsPlaying".*aria-busy="true">/);
  for (const className of ['ppFriendsPlayingGroup', 'pp64gameCover', 'pp64gameCaption', 'ppFriendsPlayingPlayer']) {
    assert.ok(markup.includes(className), className);
    assert.ok(mod.friendsArePlayingMarkup(activeGame).includes(className), className);
  }
  assert.doesNotMatch(markup, /data-playing-game|data-playing-friend|<button/);
  assert.match(fixture({ scope: null }).mod.friendsArePlayingMount(), /data-friends-playing-root hidden/);
  assert.match(fixture({ friends: [] }).mod.friendsArePlayingMount(), /data-friends-playing-root hidden/);
  assert.match(fixture({ online: false }).mod.friendsArePlayingMount(), /data-friends-playing-root hidden/);
});

test('empty intermediate batches retain the initial reservation until real tiles replace it', async () => {
  const { mod, host, published, timers } = fixture({ pageContents: [[], activeGame] });
  host.innerHTML = mod.friendsArePlayingMount();
  mod.paintFriendsArePlaying({});
  await turn();
  assert.equal(host.hidden, false);
  assert.match(host.innerHTML, /ppFriendsPlayingSkeleton/);
  assert.equal(host.dataset.initialPlayingReady, undefined);
  const scan = [...timers.values()].find(timer => timer.duration === 100);
  assert.ok(scan, 'the placeholder rail does not pause paging');
  scan.work();
  await turn();
  assert.equal(host.hidden, false);
  assert.equal(host.dataset.initialPlayingReady, 'true');
  assert.match(host.innerHTML, /data-playing-game="game"/);
  assert.doesNotMatch(host.innerHTML, /ppFriendsPlayingSkeleton/);
  assert.ok(published.every(Boolean), 'real data replaces the placeholder without clearing the host');
});

test('a verified empty result collapses rather than leaving blank cards or holding startup', async () => {
  const { mod, host } = fixture();
  host.innerHTML = mod.friendsArePlayingMount();
  mod.paintFriendsArePlaying({});
  await turn();
  assert.equal(host.hidden, true);
  assert.equal(host.innerHTML, '');
  assert.equal(host.dataset.initialPlayingReady, 'true');
});
