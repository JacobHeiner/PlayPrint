import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isPasswordResetMissingAccount,passwordResetNotice} from '../app/domain/account-recovery.js';

test('password reset absorbs only the legacy missing-account response',()=>{
  assert.equal(isPasswordResetMissingAccount({code:'auth/user-not-found'}),true);
  for(const code of ['auth/network-request-failed','auth/too-many-requests','auth/invalid-email','auth/invalid-credential','auth/user-disabled','auth/operation-not-allowed']) {
    assert.equal(isPasswordResetMissingAccount({code}),false);
  }
  assert.equal(isPasswordResetMissingAccount(null),false);
  assert.match(passwordResetNotice,/^If an account exists/);
});

test('reset success and no-account response share one notice and all other failures retain the existing retry path',()=>{
  const src=readFileSync(new URL('../src/ui/auth-screen.ts',import.meta.url),'utf8');
  assert.match(src,/sendPasswordResetEmail\(auth, data.get\('email'\) as string\);\s*show\('email', passwordResetNotice\)/);
  assert.match(src,/authState.mode === 'reset' && isPasswordResetMissingAccount\(e\)\) show\('email', passwordResetNotice\);\s*else error\(message\(e\)\)/);
  assert.match(src,/'auth\/network-request-failed': 'Connection failed\. Check your internet connection\.'/);
});
