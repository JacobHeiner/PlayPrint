import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  discoveryActivity, discoveryWindow, exactDiscoveryRecommendations, rankDiscoveryActivity,
} from '../app/domain/explore-discovery.js';
import { catalogCanonicalId, loadGameCatalog, mapGameMatches, pp660Register, recoverGameMetadata } from '../app/services/catalog.js';
import { discoverySampling, loadExploreDiscovery } from '../app/services/explore-discovery.js';

const now = Date.UTC(2026, 11, 8);
const status = (authorId, gameId, time, extra = {}) => ({
  type: 'status', authorId, gameId, time, name: 'Game ' + gameId,
  postId: encodeURIComponent(authorId + ':status:v7-delete-aware:' + gameId + ':' + time),
  action: 'Started playing', ...extra,
});
const review = (authorId, gameId, time, extra = {}) => ({
  type: 'review', authorId, gameId, time, name: 'Game ' + gameId, score: 85,
  postId: encodeURIComponent(authorId + ':review:' + gameId + ':' + time), ...extra,
});

test('30 days, deletion-aware status eligibility and exact edition keys', () => {
  const rows = [
    status('alice', 'igdb:11', now - discoveryWindow, { name: 'Same Title', feedShared: false }),
    status('bob', 'igdb:11', now - discoveryWindow + 1, { name: 'Same Title' }),
    status('alice', 'igdb:11', now - 3, { name: 'Same Title', action: 'Completed', feedShared: false }),
    status('alice', 'igdb:11', now - 1, { name: 'Same Title', action: 'Completed' }),
    review('alice', 'igdb:11', now - 10, { name: 'Same Title' }),
    review('alice', 'igdb:12', now, { name: 'Same Title' }),
    review('bob', 'igdb:12', now - 1, { name: 'Same Title' }),
    review('carol', 'too-old', now - discoveryWindow - 1),
    review('dave', 'future', now + 1),
    status('alice', 'legacy', now - 1, { postId: 'legacy', feedShared: true }),
    status('alice', 'paused', now - 1, { action: 'Paused playing' }),
  ];
  const eligible = rows.map(row => discoveryActivity(row, now)).filter(Boolean);
  assert.deepEqual(eligible.map(row => row.gameId),
    ['igdb:11','igdb:11','igdb:11','igdb:11','igdb:11','igdb:12','igdb:12']);
  assert.deepEqual(rankDiscoveryActivity(eligible, 'community', now).map(row => [row.id,row.weight,row.participants]),
    [['igdb:11',9,2], ['igdb:12',8,2]]);
  const one = discoveryActivity(review('one','solo',now), now);
  assert.equal(rankDiscoveryActivity([one], 'community', now).length, 0);
  assert.equal(rankDiscoveryActivity([{...one,recentReactions:2}], 'community', now).length, 1);
  assert.equal(rankDiscoveryActivity([one], 'friends', now).length, 1);
});

function fixture({ publicRows, archives, audiences, reactions = {} }) {
  const reads = [];
  const feed = { path: 'feed', firestore: {} };
  const collection = (path, name) => path + '/' + name;
  const pathFor = (uid,type) => 'apps/playprint/profileSections/' + uid + '/sections/' + type;
  const fs = {
    doc: (first, ...parts) => [typeof first === 'string' ? first : first?.path, ...parts].filter(Boolean).join('/'),
    collection,
    where: (...args) => ['where', ...args],
    orderBy: (...args) => ['order', ...args],
    limit: size => ['limit', size],
    query: (path, ...filters) => ({ path: path?.path || path, filters }),
    async getDocFromServer(path) {
      reads.push({ settings: path });
      const items = audiences[path] ?? [{audience:'public'}];
      const value = items.length > 1 ? items.shift() : items[0];
      if (value === 'denied') throw {code:'permission-denied'};
      return {data:()=>value};
    },
    async getDocsFromServer(query) {
      reads.push(query);
      const rows = query.path === 'feed' ? publicRows : archives[query.path] ?? [];
      const matches = rows.filter(row => query.filters.every(([mode,key,op,value]) => mode !== 'where' ||
        (op === '==' ? row[key] === value : op === '<=' ? row[key] <= value : row[key] >= value)));
      const limit = query.filters.find(([op]) => op === 'limit')?.[1];
      const docs = matches.sort((a,b) => b.time - a.time).slice(0, limit).map(row => ({id:row.postId,data:()=>row}));
      return {docs};
    },
    async getCountFromServer(query) {
      reads.push({ count: query });
      return {data:()=>({count:reactions[query.path] || 0})};
    },
  };
  return { fs, reads, pathFor, feed };
}

test('authenticated seed: unshared/missing statuses may count under their audience; never private or wrong-share fallback', async () => {
  const publicRows = [
    status('followed','public-exact',now-1,{feedShared:false}),
    status('public-user','public-exact',now-3),
    status('private','private-copy',now-2,{feedShared:false}),
    status('archive-friend','protected-leak',now-2),
    status('during-move','moving-leak',now-2),
    review('stranger','solo-with-reactions',now-2),
  ];
  const name = (uid,type) => 'apps/playprint/profileSections/' + uid + '/sections/' + type;
  const data = fixture({ publicRows,
    archives: {
      [name('archive-friend','activity')+'/posts']: [status('archive-friend','friend-exact',now-2,{feedShared:false})],
      [name('one-way-restricted','activity')+'/posts']: [status('one-way-restricted','not-allowed',now-2)],
    },
    audiences: {
      [name('private','activity')]: ['denied'],
      [name('archive-friend','activity')]: [{audience:'friends'}],
      [name('one-way-restricted','activity')]: [{audience:'friends'}],
      [name('during-move','activity')]: [{audience:'public',content:{moving:true}}],
    },
    reactions: {['feed/'+publicRows.at(-1).postId+'/reactions']: 2},
  });
  const friends = ['private','archive-friend','followed','one-way-restricted','during-move'];
  const relation = uid => ['archive-friend','during-move','private'].includes(uid) ? 'mutual' :
    friends.includes(uid) ? 'followed' : null;
  const result = await loadExploreDiscovery(data.fs, data.feed, {active:()=>true,viewer:'viewer', friends, relation}, now);
  assert.deepEqual(result.community.map(row=>row.id).sort(), ['public-exact','solo-with-reactions']);
  assert.deepEqual(result.friends.map(row=>row.id).sort(), ['friend-exact','public-exact']);
  assert(!data.reads.some(read=>read.path === name('one-way-restricted','activity')+'/posts'));
  const sample = data.reads.find(read => read.path==='feed');
  assert(sample.filters.some(f=>f[0]==='where'&&f[2]==='>='&&f[3]===now-discoveryWindow));
  assert(sample.filters.some(f=>f[0]==='limit'&&f[1]===discoverySampling.communityPosts));
  assert(data.reads.filter(read=>read.count).length<=discoverySampling.reactionPosts);
  assert(data.reads.filter(read=>read.path&&read!==sample).every(read=>read.filters
    .some(f=>f[0]==='limit'&&f[1]===discoverySampling.eachFriendSection)));
});

test('verified identity collapses legacy Boomerang Fu but not matching edition titles', async () => {
  loadGameCatalog();
  const [verified] = mapGameMatches([{ id: 111529, name: 'Boomerang Fu', releaseLabel: 'Main Game' }]);
  pp660Register(verified);
  const publicRows = [
    review('friend','game-14',now-1,{name:'Boomerang Fu'}),
    review('friend','igdb:111529',now-2,{name:'Boomerang Fu'}),
    status('other','igdb:111529',now-3,{name:'Boomerang Fu'}),
    review('friend','igdb:1029',now-4,{name:'The Legend of Zelda: Ocarina of Time'}),
    review('friend','igdb:405460',now-5,{name:'The Legend of Zelda: Ocarina of Time'}),
    review('friend','igdb:1039',now-6,{name:'The Legend of Zelda: Ocarina of Time 3D'}),
    review('friend','custom:boomerang fu',now-7,{name:'Boomerang Fu'}),
  ];
  const data = fixture({ publicRows, archives:{}, audiences:{},
    reactions:{['feed/'+publicRows[0].postId+'/reactions']:2} });
  const view = { active:()=>true,viewer:'viewer',friends:['friend'],relation:()=> 'followed' };
  const result = await loadExploreDiscovery(data.fs, data.feed, view, now);
  assert.deepEqual(result.friends.map(row => row.id).sort(),
    ['custom:boomerang fu','igdb:1029','igdb:1039','igdb:111529','igdb:405460']);
  assert.equal(result.friends.find(row=>row.id==='igdb:111529').weight, 4);
  assert.deepEqual(result.community.map(row => [row.id,row.participants,row.weight]),
    [['igdb:111529',2,7.3]]);
  const reactions = data.reads.flatMap(read => read.count ? [read.count.path] : []);
  assert(reactions.includes('feed/'+publicRows[0].postId+'/reactions'));
  assert(!reactions.includes('feed/'+publicRows[1].postId+'/reactions'));
  assert.equal(publicRows[0].gameId,'game-14');
});

test('off-rail Lethal Company starts exact proof and reranks the existing authorized sample', async () => {
  loadGameCatalog();
  const originalFetch = globalThis.fetch;
  const fetches = [];
  globalThis.fetch = async url => {
    fetches.push(String(url));
    return Response.json({ id: 212089, name: 'Lethal Company', releaseLabel: 'Main Game',
      first_release_date: 1697932800, cover: { image_id: 'co5ive' },
      platforms: [{ name: 'PC (Microsoft Windows)' }] });
  };
  try {
    const leading = Array.from({length:8}, (_, i) =>
      [review('friend','igdb:'+i,now-5-i), review('other','igdb:'+i,now-5-i)]).flat();
    const publicRows = [...leading,
      review('last','game-15',now-200,{name:'Lethal Company'}),
      review('last','igdb:212089',now-201,{name:'Lethal Company'}),
    ];
    const data = fixture({ publicRows, archives:{}, audiences:{} });
    const result = await loadExploreDiscovery(data.fs, data.feed,
      { active:()=>true,viewer:'viewer',friends:['friend','other','last'],relation:()=> 'followed' }, now);
    assert(!result.community.some(row=>row.id==='game-15' || row.id==='igdb:212089'));
    assert(result.friends.some(row=>row.id==='game-15'));
    assert.equal(catalogCanonicalId('game-15','Lethal Company'),'game-15');
    const count = data.reads.length;
    await recoverGameMetadata('game-15','Lethal Company');
    assert.equal(fetches.length, 1, 'background and foreground share one exact recovery request');
    assert.match(fetches[0], /\/game\?id=212089$/);
    assert(!result.rankVerifiedIdentities().friends.some(row=>row.id==='game-15'));
    assert.equal(result.rankVerifiedIdentities().friends.find(row=>row.id==='igdb:212089').weight,4);
    assert.equal(data.reads.length, count);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('privacy migration or cross-account change cannot paint protected archived data', async () => {
  const path = 'apps/playprint/profileSections/friend/sections/activity';
  const data = fixture({ publicRows:[], archives:{[path+'/posts']:[status('friend','hidden-after-read',now)]},
    audiences:{ [path]: [{audience:'friends'}, {audience:'private'}] } });
  const view = { active:()=>true,viewer:'viewer',friends:['friend'], relation:()=> 'mutual' };
  assert.deepEqual((await loadExploreDiscovery(data.fs, data.feed, view, now)).friends, []);
  assert(data.reads.some(read => read.path === path + '/posts'));
  const stale = fixture({ publicRows:[review('a','same',now),review('b','same',now)], archives:{}, audiences:{} });
  let alive = true;
  const read = stale.fs.getDocsFromServer;
  stale.fs.getDocsFromServer = async query => { const result = await read(query); alive = false; return result; };
  assert.deepEqual(await loadExploreDiscovery(stale.fs, stale.feed, { ...view, active:()=>alive }, now),
    { friends:[], community:[], unavailable:false });
  assert.equal(stale.reads.length, 1, 'obsolete viewer breaks future reads');
});

test('supported gameplay matches rank from favorites without merging reviewed and distinct editions', () => {
  const game = (id, name, genres, count, extra = {}) => ({
    id, name, cover:'https://images.igdb.com/igdb/image/upload/t_cover_big/example.jpg',
    meta:{genres,igdbRatingCount:count,label:'Main Game',...extra},
  });
  const games = [
    game('igdb:1','Favorite',['Platform','Puzzle','Adventure'],100,{mechanics:['puzzle platforming']}),
    game('igdb:2','Revisited',['Platform','Puzzle','Adventure'],100),
    game('igdb:3','Revisited',['Platform','Puzzle','Adventure'],100),
    game('igdb:4','Another Adventure',['Adventure'],5),
    game('igdb:5','Finished',['Platform','Puzzle','Adventure'],950),
    game('igdb:6','Typical Rating',['Action'],200),
  ];
  const favorites = new Set(['igdb:1']), completed = new Set(['igdb:5']);
  const reviews = [{id:'igdb:2',score:88},{id:'igdb:6',score:60}];
  const result = exactDiscoveryRecommendations(games,favorites,reviews,completed);
  assert.equal(result.personalized,true);
  assert.deepEqual(result.items.map(row=>row.game.id), ['igdb:3']);
  assert.match(result.items[0].reason, /Favorite/);
  const generic = exactDiscoveryRecommendations(games,new Set(),[],new Set());
  assert.equal(generic.personalized,false);
  assert.equal(generic.items[0].game.id,'igdb:5');
  assert(generic.items.every(row=>!row.reason));
});

test('compact Explore rails preserve exact artwork hydration even when uncached', () => {
  const ui = readFileSync(new URL('../src/ui/explore-discovery.ts', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles/explore-discovery.css', import.meta.url), 'utf8');
  assert.match(ui, /class="pp654cover" data-defer-artwork/);
  assert.match(ui, /\$\{pp666Image\(game.id, game.name, cover\)\}/,
    'the shared resolver needs an image target for both cached and cold exact IDs');
  assert.match(ui, /const cover = coverUrl\(game.meta\?\.image\) \|\| coverUrl\(game.cover\)/);
  assert.match(ui, /'Games to Discover, general picks'/);
  assert.doesNotMatch(ui, /ppExploreDiscoveryNote|ppExploreDiscoveryReason|data-cached-artwork/);
  assert.match(css, /touch-action: pan-x pan-y pinch-zoom/);
});

test('slow review reaction counts do not block the friend sample; failures are not empty states', async () => {
  const base = fixture({
    publicRows: [review('friend','igdb:101',now), review('other','igdb:101',now-2)],
    archives: {}, audiences: {},
  });
  let finishReactions, beginFriendQuery;
  const friendQuery = new Promise(resolve => { beginFriendQuery = resolve; });
  const reactionGate = new Promise(resolve => { finishReactions = resolve; });
  const read = base.fs.getDocsFromServer;
  base.fs.getDocsFromServer = async query => {
    if (query.filters.some(filter => filter[1] === 'authorId')) {
      beginFriendQuery();
      if (query.filters.some(filter => filter[1] === 'type' && filter[3] === 'status'))
        throw { code: 'failed-precondition' };
    }
    return read(query);
  };
  base.fs.getCountFromServer = () => reactionGate;
  const result = loadExploreDiscovery(base.fs, base.feed, {
    active: () => true, viewer: 'viewer', friends: ['friend'], relation: () => 'followed',
  }, now);
  let timer;
  try {
    // Before this correction, the reaction gate had to complete before
    // either friend query was issued.
    await Promise.race([friendQuery, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('friend sample blocked by reaction lookup')), 200);
    })]);
  } finally {
    clearTimeout(timer);
    finishReactions({ data: () => ({ count: 0 }) });
  }
  const rails = await result;
  assert.equal(rails.friendsUnavailable, true);
  assert.deepEqual(rails.friends.map(game => game.id), ['igdb:101']);
  assert.equal(rails.unavailable, false);
});

test('authorized legacy Ocarina reviews rank the exact remake without rewriting posts or changing activity', async () => {
  loadGameCatalog();
  const title = 'The Legend of Zelda: Ocarina of Time';
  const publicReview = Object.freeze(review('public-friend', 'game-01', now - 3, { name: title }));
  const protectedReview = Object.freeze(review('mutual-friend', 'game-01', now - 4, { name: title }));
  const base = 'apps/playprint/profileSections/';
  const archive = base + 'mutual-friend/sections/reviews';
  const data = fixture({
    publicRows: [publicReview, status('public-friend', 'game-01', now - 6, { name: title }),
      review('public-friend', 'igdb:1029', now - 1, { name: title }),
      review('public-friend', 'igdb:1039', now - 2, { name: title + ' 3D' })],
    archives: { [archive + '/posts']: [protectedReview] },
    audiences: { [archive]: [{ audience: 'friends' }] },
  });
  const friends = ['mutual-friend','public-friend'];
  const result = await loadExploreDiscovery(data.fs, data.feed, {
    active: () => true, viewer: 'viewer', friends, relation: uid => uid === 'mutual-friend' ? 'mutual' : 'followed',
  }, now);
  assert.deepEqual(result.friends.map(({ id, weight }) => [id, weight]).sort(), [
    ['game-01', 2], ['igdb:1029', 4], ['igdb:1039', 4], ['igdb:405460', 8],
  ]);
  assert.equal(publicReview.gameId, 'game-01');
  assert.equal(protectedReview.gameId, 'game-01');
  assert.ok(data.reads.filter(read => read.count).some(({ count }) => count.path === 'feed/' + publicReview.postId + '/reactions'));
});
