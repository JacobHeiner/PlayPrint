import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as fs from 'firebase/firestore';
import { FriendsArePlayingPages } from '../app/services/friends-are-playing.js';
import { loadProfileStatusPage } from '../app/services/currently-playing-cursor.js';

const root = 'apps/playprint';
const local = /^(?:localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '');
const authors = ['alice', 'bob'];
const primary = 'status:v7-delete-aware:quest';

test('Friends Are Playing groups exact games and rechecks visibility using independent Firestore accounts', { skip: !local }, async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-playprint-friends-playing',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
  const claims = { firebase: { sign_in_provider: 'password' } };
  const make = (authorId, gameId, name, action, time) => ({authorId, gameId, name, action, time, note:'', score:0, displayName:authorId, type:'status'});
  const section = uid => root + '/profileSections/' + uid + '/sections/activity';
  const publicPost = (uid, id) => root + '/activity/' + encodeURIComponent(uid + ':' + id);
  try {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      const set = (path, data) => fs.setDoc(fs.doc(db,path), data);
      await Promise.all([
        set(section('alice'), { audience:'public', content:{ primaryGame:{ gameId:'igdb:301',eventId:primary } } }),
        set(section('bob'), { audience:'friends', content:{} }),
        set(root + '/follows/viewer_bob', { from:'viewer',to:'bob' }),
        set(root + '/follows/bob_viewer', { from:'bob',to:'viewer' }),
        set(root + '/follows/outsider_bob', { from:'outsider',to:'bob' }),
        set(publicPost('alice',primary),make('alice','igdb:301','Same title','Currently playing',1000)),
        set(publicPost('alice','status:v7-delete-aware:another'),make('alice','igdb:302','Same title','Started playing',1100)),
        set(publicPost('alice','status:legacy-orphan'),make('alice','igdb:999','Legacy','Started playing',1102)),
        set(section('bob') + '/posts/' + encodeURIComponent('bob:status:v7-delete-aware:same'),make('bob','igdb:301','Same title','Started playing',1200)),
      ]);
    });
    const build = (id, mutual) => {
      const db = env.authenticatedContext(id, claims).firestore();
      const feed = fs.collection(db, root + '/activity');
      return new FriendsArePlayingPages(authors, {
        canView: (uid,audience) => audience === 'public' || (uid === 'bob' && mutual),
        readPage: (uid,guard,previous,signal) => loadProfileStatusPage(fs,db,feed,uid,guard,previous,signal),
        readProfile: async () => null,
      });
    };
    const friend = build('viewer',true);
    await friend.next();
    assert.deepEqual(friend.visible().map(g=>[g.gameId,g.primary,g.players.map(p=>p.uid)]),
      [['igdb:301',true,['alice','bob']],['igdb:302',false,['alice']]]);
    const oneWay = build('outsider',false);
    await oneWay.next();
    assert.deepEqual(oneWay.visible().map(g=>[g.gameId,g.players.map(p=>p.uid)]),
      [['igdb:301',['alice']],['igdb:302',['alice']]]);
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await fs.setDoc(fs.doc(db,section('bob')),{audience:'private',content:{}});
      await fs.setDoc(fs.doc(db,publicPost('alice','status:v7-delete-aware:pause')),make('alice','igdb:301','Same title','Paused playing',1300));
    });
    const afterChange = build('viewer',true);
    await afterChange.next();
    assert.deepEqual(afterChange.visible().map(g=>g.gameId), ['igdb:302']);
    assert.equal(afterChange.hasFailures,false,'privacy denial is not a network error');
  } finally {
    await env.cleanup();
  }
});
