import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails } from '@firebase/rules-unit-testing';
import * as fs from 'firebase/firestore';
import { beginHomeVisit } from '../app/services/home-visit.js';

const local = /^(?:localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '');
test('visit writes and reads are owner-only under unmodified PlayPrint rules', {skip:!local}, async () => {
  const env = await initializeTestEnvironment({projectId:'demo-playprint-home-visit',
    firestore:{rules:readFileSync(new URL('../firestore.rules',import.meta.url),'utf8')}});
  const prefs = 'apps/playprint/users/viewer/preferences/homeVisitV1';
  const store = () => {
    const data = new Map();
    return {getItem: key => data.get(key), setItem: (key,value) => data.set(key,value)};
  };
  try {
    const owner = env.authenticatedContext('viewer').firestore();
    const other = env.authenticatedContext('other').firestore();
    const guest = env.unauthenticatedContext().firestore();
    const old = Date.now() - 14*86400000;
    await fs.setDoc(fs.doc(owner,prefs),{lastVisit:fs.Timestamp.fromMillis(old)});
    assert.equal((await beginHomeVisit(fs,owner,'viewer',store(),()=>true)).previous,old);
    const next = (await fs.getDocFromServer(fs.doc(owner,prefs))).data().lastVisit.toMillis();
    assert.ok(next>old);
    assert.equal((await beginHomeVisit(fs,owner,'viewer',store(),()=>true)).previous,next);
    await assertFails(fs.getDocFromServer(fs.doc(other,prefs)));
    await assertFails(fs.getDocFromServer(fs.doc(guest,prefs)));
    await assertFails(fs.setDoc(fs.doc(other,prefs),{lastVisit:fs.serverTimestamp()}));
  } finally {
    await env.cleanup();
  }
});
