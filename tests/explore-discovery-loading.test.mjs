import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// Exercise the actual compiled entry point while replacing only its platform contracts.
const uiPath = new URL('../app/ui/explore-discovery.js', import.meta.url);
const source = readFileSync(uiPath, 'utf8');
const mocks = new Set([
  '../services/auth.js', '../services/catalog.js', '../services/explore-discovery.js',
  '../services/preferences.js', '../services/profiles.js', '../services/recommendation-catalog.js',
  '../services/runtime.js', '../state/navigation.js', '../state/review-library.js',
  './discovery.js', './dom.js', './game-artwork.js', './game-search.js', './explore.js',
]);
async function fixture(tag) {
  const stub = `
    export let scope='viewer', settled=true;
    export const session={uid:'viewer',guest:false}, navigation={page:'home'};
    export const fs={}, socialState={following:new Set(['friend']),followers:new Set(['friend'])};
    export const isInitialFollowGraphSettled=()=>settled;
    export function setSettled(value){settled=value}
    export function setOwner(id){ scope=id; session.uid=id; }
    export function setAuthScope(id){ scope=id; }
    export const prefs=new Map(), favorites=[], savedFavorites=()=>favorites, readPref=(key,empty)=>prefs.get(key)??empty, reviewLibrary={library:[]};
    export const gameKey=game=>game.id, catalog=[], searchableRecommendations=[];
    export const recommendationGame=id=>[...catalog,...searchableRecommendations].find(game=>game.id===id);
    export const aliases=new Map(), catalogCanonicalId=id=>aliases.get(id) ?? id, onGameMetadata=()=>{};
    export const requests=[];
    export function loadExploreDiscovery(_fs,feed,view){
      return new Promise(resolve=>requests.push({feed,view,resolve}));
    }
    export const pp654Open=()=>{};
    export const esc=value=>String(value);
    export const gameTitle=(_id,name)=>name, pp666Image=()=>'<img>';
    export const exploreButtons=()=>'<div id="find-explore">CATEGORY_RANKS</div>';
  `;
  const url = 'data:text/javascript,' + encodeURIComponent(stub + '\n// fixture: ' + tag);
  const code = source.replace(/from '([^']+)'/g, (_, path) =>
    'from ' + JSON.stringify(mocks.has(path) ? url : new URL(path, uiPath).href));
  const [module, platform] = await Promise.all([
    import('data:text/javascript,' + encodeURIComponent(code)),
    import(url),
  ]);
  let host;
  const original = globalThis.document;
  globalThis.document = { querySelector() { return host; } };
  return {
    ...module, platform, feed: {},
    show() {
      if (host) host.isConnected = false;
      platform.navigation.page = 'browse';
      return host = { innerHTML: '', isConnected: true, querySelectorAll: () => [] };
    },
    leave() { platform.navigation.page = 'home'; if (host) host.isConnected = false; host = undefined; },
    clean() { this.leave(); module.invalidateExploreDiscovery(); globalThis.document = original; },
  };
}

function title(name) {
  return { community: [], friends: [{ id: 'igdb:1', name }], unavailable: false };
}
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

test('off-page warm-up is reused on every remount; unresolved account/follow state never starts a duplicate', async () => {
  const f = await fixture('startup');
  try {
    f.setExploreVisibilityLive(true);
    f.platform.setSettled(false);
    await f.prepareExploreDiscovery(f.feed);
    assert.equal(f.platform.requests.length, 0);
    const early = f.show();
    f.paintExploreDiscovery(f.feed);
    assert.match(early.innerHTML, /Checking recent activity/);
    assert.equal(f.platform.requests.length, 0);
    f.platform.setSettled(true);
    f.leave();
    const warming = f.prepareExploreDiscovery(f.feed);
    assert.equal(f.platform.requests.length, 1);
    const first = f.show();
    f.paintExploreDiscovery(f.feed);
    const second = f.show();
    f.paintExploreDiscovery(f.feed);
    assert.equal(f.platform.requests.length, 1);
    assert(f.platform.requests[0].view.active(), 'replacing DOM does not revoke the account work');
    f.platform.requests[0].resolve(title('Cached exact friend game'));
    await warming;
    await flush();
    assert.doesNotMatch(first.innerHTML, /Cached exact friend game/);
    assert.match(second.innerHTML, /Cached exact friend game/);
    f.leave();
    const third = f.show();
    f.paintExploreDiscovery(f.feed);
    assert.match(third.innerHTML, /Cached exact friend game/);
    assert.equal(f.platform.requests.length, 1);
  } finally { f.clean(); }
});

test('follow change and account replacement revoke stale results and cap outstanding server work', async () => {
  const f = await fixture('isolation');
  try {
    const host = f.show();
    f.paintExploreDiscovery(f.feed);
    const old = f.platform.requests[0];
    assert.equal(old.view.relation('friend'), 'mutual');
    f.platform.socialState.followers.clear();
    f.paintExploreDiscovery(f.feed);
    const changed = f.platform.requests[1];
    assert.equal(changed.view.relation('friend'), 'followed');
    assert(!old.view.active());
    f.platform.setOwner('second-viewer');
    f.invalidateExploreDiscovery();
    f.paintExploreDiscovery(f.feed);
    assert.equal(f.platform.requests.length, 2, 'obsolete SDK work holds its physical slots until it settles');
    assert(!changed.view.active());
    old.resolve(title('Private old viewer'));
    changed.resolve(title('Private old graph'));
    await flush();
    assert.doesNotMatch(host.innerHTML, /Private old/);
    const remount = f.show();
    f.paintExploreDiscovery(f.feed);
    assert.equal(f.platform.requests.length, 3);
    f.platform.requests[2].resolve(title('Fresh second viewer'));
    await flush();
    assert.match(remount.innerHTML, /Fresh second viewer/);
  } finally { f.clean(); }
});

test('deadline settles the current Explore mount without waiting for the SDK; late result never populates cache', async () => {
  const f = await fixture('deadline');
  const original = [globalThis.setTimeout, globalThis.clearTimeout];
  const timers = new Set();
  globalThis.setTimeout = fn => { timers.add(fn); return fn; };
  globalThis.clearTimeout = fn => timers.delete(fn);
  try {
    const first = f.show();
    f.paintExploreDiscovery(f.feed);
    const request = f.platform.requests[0];
    const second = f.show();
    f.paintExploreDiscovery(f.feed);
    assert.equal(timers.size, 1, 'remounts share the same deadline');
    for (const timeout of [...timers]) timeout();
    await flush();
    assert.match(first.innerHTML, /Checking recent activity/);
    assert.match(second.innerHTML, /Community activity unavailable/);
    assert(!request.view.active());
    request.resolve(title('Expired friend title'));
    await flush();
    const third = f.show();
    f.paintExploreDiscovery(f.feed);
    assert.doesNotMatch(third.innerHTML, /Expired friend title/);
    assert.match(third.innerHTML, /Community activity unavailable/);
  } finally { f.clean(); [globalThis.setTimeout, globalThis.clearTimeout] = original; }
});

test('fresh checked ranks are not reused without a live visibility stream and loss immediately drops rendered ranks', async () => {
  const f = await fixture('visibility-stream');
  try {
    const one = f.show();
    f.paintExploreDiscovery(f.feed);
    f.platform.requests[0].resolve(title('First fresh friend game'));
    await flush();
    assert.match(one.innerHTML, /First fresh friend game/);
    const two = f.show();
    f.paintExploreDiscovery(f.feed);
    assert.equal(f.platform.requests.length, 2);
    assert.doesNotMatch(two.innerHTML, /First fresh friend game/);
    f.setExploreVisibilityLive(true);
    f.platform.requests[1].resolve(title('Live cached friend game'));
    await flush();
    const three = f.show();
    f.paintExploreDiscovery(f.feed);
    assert.match(three.innerHTML, /Live cached friend game/);
    assert.equal(f.platform.requests.length, 2);
    f.setExploreVisibilityLive(false);
    assert.doesNotMatch(three.innerHTML, /Live cached friend game/);
    assert.equal(f.platform.requests.length, 2, 'a lost listener does not start a retry loop');
  } finally { f.clean(); }
});

test('age refresh reuses still-current ranks without flashing empty and does not retain failed friend data', async () => {
  const f = await fixture('age');
  const now = Date.now;
  try {
    const start = now();
    Date.now = () => start;
    f.setExploreVisibilityLive(true);
    let host = f.show();
    f.paintExploreDiscovery(f.feed);
    f.platform.requests[0].resolve(title('Current during recheck'));
    await flush();
    for (let visit = 0; visit < 5; visit++) {
      host = f.show();
      f.paintExploreDiscovery(f.feed);
      assert.match(host.innerHTML, /Current during recheck/);
    }
    assert.equal(f.platform.requests.length, 1, 'five subsequent mounts reuse the first server sample');
    Date.now = () => start + 31000;
    host = f.show();
    f.paintExploreDiscovery(f.feed);
    assert.match(host.innerHTML, /Current during recheck/);
    assert.doesNotMatch(host.innerHTML, /Checking recent activity/);
    assert.equal(f.platform.requests.length, 2);
    f.platform.requests[1].resolve({community:[], friends:[], unavailable:false, friendsUnavailable:true});
    await flush();
    assert.doesNotMatch(host.innerHTML, /Current during recheck/);
    assert.match(host.innerHTML, /Friend activity unavailable/);
    assert.match(host.innerHTML, /Not enough recent public activity/);
  } finally { f.clean(); Date.now = now; }
});


test('Explore does not recommend a saved legacy favorite under its verified canonical ID', async () => {
  const f = await fixture('verified-favorite');
  try {
    const game = (id, name) => ({ id, name, cover: 'https://images.igdb.com/igdb/image/upload/t_cover_big/sample.jpg', meta: {genres:['Platform','Puzzle','Adventure'], igdbRatingCount:140, label:'Main Game'} });
    f.platform.catalog.push(game('legacy-a','Old Name'));
    f.platform.searchableRecommendations.push(
      game('igdb:501','Known Favorite'),
      game('igdb:502','Independent Edition'),
      game('igdb:503','Another Adventure'),
    );
    f.platform.aliases.set('legacy-a','igdb:501');
    f.platform.favorites.push('legacy-a');
    const host = f.show();
    f.paintExploreDiscovery(f.feed);
    f.platform.requests[0].resolve({ community: [], friends: [], unavailable: false });
    await flush();
    assert.match(host.innerHTML, /Games You Might Like/);
    assert.doesNotMatch(host.innerHTML, /data-explore-discovery-game="(?:legacy-a|igdb:501)"/);
    assert.match(host.innerHTML, /data-explore-discovery-game="igdb:502"/);
    assert.match(host.innerHTML, /data-explore-discovery-game="igdb:503"/);
    assert.deepEqual(f.platform.favorites, ['legacy-a']);
  } finally { f.clean(); }
});

test('Explore starts with noninteractive cover-shaped slots in both popular shelves and keeps an edition line on loaded tiles', async () => {
  const f = await fixture('carousel-placeholders');
  try {
    const first = f.exploreDiscoveryMount();
    assert.match(first, /<h3>Popular on PlayPrint<\/h3>/);
    assert.match(first, /<h3>Popular with Friends<\/h3>/);
    assert.equal((first.match(/class="pp654cover ppExploreDiscoveryPlaceholder"/g) || []).length, 10);
    assert.equal((first.match(/class="muted ppExploreDiscoveryEdition"><\/small>/g) || []).length, 10);
    assert.doesNotMatch(first, /<button|tabindex=/);
    const host = f.show();
    f.setExploreVisibilityLive(true);
    f.paintExploreDiscovery(f.feed);
    assert.match(host.innerHTML, /ppExploreDiscoveryLoading/);
    f.platform.requests[0].resolve({ community: [{ id: 'igdb:2', name: 'Cold art' }],
      friends: [{ id: 'igdb:3', name: 'Unknown year' }], unavailable: false });
    await flush();
    assert.doesNotMatch(host.innerHTML, /ppExploreDiscoveryLoading/);
    assert.match(host.innerHTML, /class="ppExploreDiscoveryTile" data-explore-discovery-game="igdb:3"/);
    assert.match(host.innerHTML, /class="muted ppExploreDiscoveryEdition" aria-hidden="true"><\/small>/);

    f.paintExploreDiscovery(f.feed, true);
    assert.doesNotMatch(host.innerHTML, /ppExploreDiscoveryLoading/);
    assert.match(host.innerHTML, /Unknown year/);
    f.platform.requests[1].resolve({ community: [], friends: [], unavailable: false });
    await flush();
    assert.doesNotMatch(host.innerHTML, /ppExploreDiscoveryLoading/);
    assert.match(host.innerHTML, /Not enough recent friend activity/);

    f.platform.setOwner('');
    const guest = f.exploreDiscoveryMount();
    assert.equal((guest.match(/class="pp654cover ppExploreDiscoveryPlaceholder"/g) || []).length, 5);
    assert.match(guest, /Sign in to see what friends are playing/);
  } finally { f.clean(); }
});

test('Explore keeps the categories between the two popularity rails and suggestions even during loading', async () => {
  const f = await fixture('rail-order');
  try {
    const html = f.exploreDiscoveryMount();
    const terms = ['Popular on PlayPrint', 'Popular with Friends', 'CATEGORY_RANKS'];
    const positions = [...terms, /Games (You Might Like|to Discover)/.exec(html)?.[0]].map(term => html.indexOf(term));
    assert(positions.every((value, index) => value >= 0 && (!index || value > positions[index - 1])));
    assert.doesNotMatch(html, /data-explore-reviews/);
  } finally { f.clean(); }
});
