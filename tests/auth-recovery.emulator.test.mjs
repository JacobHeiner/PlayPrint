import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const target = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const project = process.env.PLAYPRINT_AUTH_TEST_PROJECT;
const local = /^127\.0\.0\.1:[1-9][0-9]{3,4}$/.test(target || '');
const synthetic = /^demo-playprint-[a-z0-9-]+$/.test(project || '');

test('password reset sets a new credential and rejects reuse of the local recovery code', {skip: !local || !synthetic}, async () => {
  const origin = 'http://' + target;
  const email = 'playprint-qa-' + randomUUID() + '@example.test';
  const password = 'Old-demo-pass-42!', nextPassword = 'New-demo-pass-43!';
  const request = async (endpoint, data) => {
    const response = await fetch(origin + '/identitytoolkit.googleapis.com/v1/accounts:' + endpoint + '?key=emulator', {
      method: 'POST', redirect:'error', credentials:'omit', signal:AbortSignal.timeout(4000),
      headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data),
    });
    return {status: response.status, data: await response.json()};
  };
  const inspect = await fetch(origin + '/emulator/v1/projects/' + project + '/oobCodes', {redirect:'error', signal:AbortSignal.timeout(4000)});
  assert.equal(inspect.status, 200, 'Refuse to create even a synthetic account unless emulator admin endpoint is present');
  assert.ok(Array.isArray((await inspect.json()).oobCodes));
  const created = await request('signUp',{email,password,returnSecureToken:true});
  assert.equal(created.status,200);
  try {
    assert.equal((await request('sendOobCode',{email,requestType:'PASSWORD_RESET'})).status,200);
    const readCodes = await fetch(origin + '/emulator/v1/projects/' + project + '/oobCodes', {redirect:'error',signal:AbortSignal.timeout(4000)});
    const {oobCodes} = await readCodes.json();
    const reset = oobCodes.find(row => row.email === email && row.requestType === 'PASSWORD_RESET');
    assert.ok(reset?.oobCode);
    assert.equal((await request('resetPassword',{oobCode:reset.oobCode,newPassword:nextPassword})).status,200);
    assert.equal((await request('resetPassword',{oobCode:reset.oobCode,newPassword:password})).status,400);
    assert.equal((await request('signInWithPassword',{email,password,returnSecureToken:true})).status,400);
    assert.equal((await request('signInWithPassword',{email,password:nextPassword,returnSecureToken:true})).data.localId,created.data.localId);
    // Emulator behavior here can depend on email-enumeration protection settings.
    // Do not assert a public UI message or infer production provider settings from this API.
  } finally {
    const signIn = await request('signInWithPassword',{email,password:nextPassword,returnSecureToken:true});
    const idToken = signIn.data.idToken || created.data.idToken;
    if(idToken) {
      const cleanup = await request('delete',{idToken});
      assert.equal(cleanup.status,200,'clean up only the synthetic account created by this test');
    }
  }
});
