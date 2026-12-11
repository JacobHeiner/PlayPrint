import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as fs from 'firebase/firestore';
import { ReviewPager } from '../app/services/review-feeds.js';
import { newest } from '../app/domain/feed-order.js';

const root='apps/playprint';
const local=/^(?:localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||'');

test('real Firestore pages group only followed public reviews, merge eligible archives and keep stable ties',{skip:!local},async()=>{
  const env=await initializeTestEnvironment({projectId:'demo-playprint-review-batching',
    firestore:{rules:readFileSync(new URL('../firestore.rules',import.meta.url),'utf8')}});
  const authors=Array.from({length:15},(_,i)=>'author'+i);
  const posts=authors.flatMap((authorId,i)=>[0,1].map(j=>({authorId,postId:encodeURIComponent(authorId+':review:'+j),
    type:'review',time:1000-i%3-j,gameId:'igdb:'+i,name:'Example',score:80})));
  const held={...posts[0],authorId:'mutualFriend',postId:'friends-only',time:1001};
  const hidden={...posts[2],authorId:'onlyFollowed',postId:'one-way-hidden',time:1002};
  const path=(uid,name='reviews')=>root+'/profileSections/'+uid+'/sections/'+name;
  try {
    await env.withSecurityRulesDisabled(async context=>{
      const db=context.firestore();
      const set=(p,data)=>fs.setDoc(fs.doc(db,p),data);
      await Promise.all([
        ...posts.map(row=>set(root+'/activity/'+row.postId,row)),
        set(root+'/activity/unfollowed',{...posts[0],authorId:'outsider',time:1005}),
        set(path(held.authorId),{audience:'friends',content:{}}),
        set(path(hidden.authorId),{audience:'friends',content:{}}),
        set(path(held.authorId)+'/posts/'+held.postId,held),
        set(path(hidden.authorId)+'/posts/'+hidden.postId,hidden),
        set(root+'/follows/viewer_'+held.authorId,{from:'viewer',to:held.authorId}),
        set(root+'/follows/'+held.authorId+'_viewer',{from:held.authorId,to:'viewer'}),
        set(root+'/follows/viewer_'+hidden.authorId,{from:'viewer',to:hidden.authorId}),
      ]);
    });
    const db=env.authenticatedContext('viewer',{firebase:{sign_in_provider:'password'}}).firestore();
    const pager=new ReviewPager('Friends',fs,fs.collection(db,root+'/activity'),'viewer',
      new Set([...authors,held.authorId,hidden.authorId]),new Set([held.authorId]),true);
    const rows=new Map();
    const allowed=new Set([...posts.map(row=>row.postId),held.postId]);
    assert.equal(await pager.page(rows,()=>true),true);
    assert.equal(rows.size,20);
    assert.equal(await pager.page(rows,()=>true),false);
    assert.ok([...rows.keys()].every(key=>allowed.has(key)));
    assert.deepEqual([...rows.keys()],[...posts,held].sort(newest).map(row=>row.postId));
  } finally {
    await env.cleanup();
  }
});
