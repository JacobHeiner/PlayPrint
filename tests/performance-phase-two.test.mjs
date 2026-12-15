import test from 'node:test';
import assert from 'node:assert/strict';
import { ReviewPager } from '../app/services/review-feeds.js';
import { activityVisibilityAvailable } from '../app/services/activity-visibility.js';
import { boundedArtworkRetryHints, maxArtworkRetryHints } from '../app/state/artwork-retry-cache.js';

function homeFixture(n, rowsPerAuthor, groupError) {
  const firestore = {};
  const authors = Array.from({length:n}, (_,i) => 'user'+i);
  const feed = {path:'activity',firestore};
  const docs = authors.flatMap((authorId, i) => Array.from({length:rowsPerAuthor}, (_, j) => ({
    id: encodeURIComponent(authorId+':review:'+j),
    data: () => ({authorId, type:'review', time:1000 + i%4 - j*2}),
  })));
  const counts = {queries:0, lookup:0, returned:0, chargedMinimum:0, fallback:0};
  const sdk = {
    doc:(_db,...parts)=>({path:parts.join('/')}), where:(...spec)=>spec,
    limit:n=>['limit',n], orderBy:(...spec)=>['order',...spec], startAfter:doc=>['after',doc.id],
    query:(parent,...next)=>({path:parent.path,spec:[...(parent.spec||[]),...next]}),
    getDocFromServer:async()=>{counts.lookup++;return {data:()=>({audience:'public'})}},
    getDocsFromServer:async({spec})=>{
      const author=spec.find(x=>x[0]==='authorId'), type=spec.find(x=>x[0]==='type')?.[2];
      if(author?.[1]==='in'&&groupError) {counts.fallback++;throw {code:groupError};}
      let rows = docs.filter(row=>row.data().type===type && (author[1]==='in' ?
        author[2].includes(row.data().authorId) : author[2]===row.data().authorId))
        .sort((a,b)=>b.data().time-a.data().time || (a.id<b.id ? 1 : a.id===b.id ? 0 : -1));
      const after=spec.find(x=>x[0]==='after')?.[1];
      if(after) rows=rows.slice(rows.findIndex(row=>row.id===after)+1);
      rows=rows.slice(0,spec.find(x=>x[0]==='limit')[1]);
      counts.queries++;
      counts.returned+=rows.length;
      counts.chargedMinimum+=Math.max(1,rows.length);
      return {size:rows.length,docs:rows};
    },
  };
  return {counts, make:()=>new ReviewPager('Friends',sdk,feed,'viewer',new Set(authors),new Set(),true)};
}

async function pages(pager, pages=4){
  const out=new Map(), boundaries=[];
  while(pages--){
    const more=await pager.page(out,()=>true);
    boundaries.push(out.size);
    if(!more)break;
  }
  return {ids:[...out.keys()],boundaries};
}

test('batching keeps mixed public review page boundaries and order, including same timestamps', async()=>{
  for (const rowsPerAuthor of [0,1,8]) {
    const legacy=homeFixture(30,rowsPerAuthor,'failed-precondition');
    const candidate=homeFixture(30,rowsPerAuthor);
    const expected=await pages(legacy.make());
    const actual=await pages(candidate.make());
    assert.deepEqual(actual,expected);
    assert.equal(legacy.counts.fallback,3); // first pager falls back
    await pages(legacy.make()); // don't try these same three index shapes again
    assert.equal(legacy.counts.fallback,3);
  }
});

test('sparse 30-follow first page reduces queries and equivalent minimum document reads',async()=>{
  const legacy=homeFixture(30,1,'failed-precondition');
  const candidate=homeFixture(30,1);
  assert.deepEqual(await pages(candidate.make(),1),await pages(legacy.make(),1));
  assert.equal(legacy.counts.queries,79);
  assert.equal(legacy.counts.lookup,30);
  assert.equal(candidate.counts.lookup,30);
  assert.ok(candidate.counts.queries < 45, JSON.stringify(candidate.counts));
  assert.ok(candidate.counts.lookup+candidate.counts.chargedMinimum < 100, JSON.stringify(candidate.counts));
  console.log('30-friend sparse fixture', JSON.stringify({legacy:legacy.counts, candidate:candidate.counts}));
});

test('batching does not treat permission or transport failures as missing indexes',async()=>{
  for (const code of ['permission-denied','unavailable']) {
    const fixture=homeFixture(3,1,code);
    await assert.rejects(pages(fixture.make()), {code});
    assert.equal(fixture.counts.fallback,1);
  }
});

test('overlapping activity capability probes share one request per database; failures never stick',async()=>{
  let requests=0, fail='permission-denied';
  const sdk={doc:()=>({}), getDocFromServer:async()=>{
    requests++;
    if (fail) throw {code:fail};
  }};
  const a={}, b={};
  assert.deepEqual(await Promise.all(Array.from({length:5},()=>activityVisibilityAvailable(sdk,a))),Array(5).fill(false));
  assert.equal(requests,1);
  fail='unavailable';
  await assert.rejects(activityVisibilityAvailable(sdk,a),{code:'unavailable'});
  fail=null;
  assert.equal(await activityVisibilityAvailable(sdk,a),true);
  assert.equal(await activityVisibilityAvailable(sdk,a),true);
  assert.equal(await activityVisibilityAvailable(sdk,b),true);
  assert.equal(requests,4);
});

test('artwork retry cache bounds only disposable active hints and retains the new hint',()=>{
  const prior=Object.fromEntries(Array.from({length:2000},(_,i)=>['id'+i,200+i]));
  const again=boundedArtworkRetryHints({...prior,never:'invalid',old:99},100,'artwork:edition',120);
  assert.equal(Object.keys(again).length,maxArtworkRetryHints);
  assert.equal(again['artwork:edition'],120);
  assert.equal(again.id1999,2199);
  assert.equal(again.old,undefined);
  assert.equal(again.never,undefined);
  assert.deepEqual(boundedArtworkRetryHints(null,100,'known',110),{known:110});
});

test('Home Friends first page exposes five and uses no more reads than the old 20-item page', async () => {
  const old = homeFixture(30,8), current = homeFixture(30,8);
  const oldResult = await pages(old.make(), 1);
  const data = new Map();
  assert.equal(await current.make().page(data, () => true, 5), true);
  assert.deepEqual([...data.keys()], oldResult.ids.slice(0,5));
  assert.ok(current.counts.chargedMinimum <= old.counts.chargedMinimum);
  console.log('Home Friends: 30 authors, 8 reviews each; first 20 vs. first 5',
    JSON.stringify({previous:old.counts, current:current.counts}));
});
