import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const local = /^(?:127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '');
test('journal bookmark preferences are readable and writable only by their signed-in owner', { skip:!local }, async () => {
  const env = await initializeTestEnvironment({projectId:'demo-playprint-bookmarks-rules',
    firestore:{rules:readFileSync(new URL('../firestore.rules',import.meta.url),'utf8')}});
  try {
    const path = 'apps/playprint/users/bookmark-owner/preferences/playprint.journalBookmarks.v1';
    const claim = {firebase:{sign_in_provider:'password'}};
    const owner = env.authenticatedContext('bookmark-owner', claim).firestore();
    const other = env.authenticatedContext('other-bookmark-user', claim).firestore();
    const guest = env.unauthenticatedContext().firestore();
    const value = JSON.stringify({'s:demo-status':{saved:true,at:321}});
    await assertSucceeds(setDoc(doc(owner,path),{value}));
    assert.equal((await assertSucceeds(getDoc(doc(owner,path)))).data().value,value);
    await assertFails(getDoc(doc(other,path)));
    await assertFails(getDoc(doc(guest,path)));
    await assertFails(setDoc(doc(other,path),{value:'{}'}));
    await assertFails(setDoc(doc(guest,path),{value:'{}'}));
  } finally { await env.cleanup(); }
});
