import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFacebookSignIn } from '../firebase/facebook-auth.mjs';

function sdkReturning(value, failure) {
  return {
    FacebookAuthProvider: class { addScope(scope) { assert.equal(scope, 'email'); } },
    signInWithPopup: async () => { if (failure) throw failure; return { user: value, credential: { accessToken: 'must-not-be-returned' } }; }
  };
}
test('Facebook sign-in distinguishes verified, unverified, and missing email', async () => {
  for (const [user, status] of [
    [{ uid: 'a', email: 'a@example.test', emailVerified: true }, 'verified'],
    [{ uid: 'b', email: 'b@example.test', emailVerified: false }, 'needs-email-verification'],
    [{ uid: 'c', email: null, emailVerified: false }, 'needs-email']
  ]) {
    const result = await createFacebookSignIn({}, sdkReturning(user))();
    assert.equal(result.status, status);
    assert.equal(JSON.stringify(result).includes('must-not-be-returned'), false);
  }
});
test('Facebook sign-in reports account collisions, blocked popups and cancellations safely', async () => {
  for (const [code, status] of [
    ['auth/account-exists-with-different-credential', 'account-exists'],
    ['auth/popup-blocked', 'popup-blocked'],
    ['auth/popup-closed-by-user', 'cancelled'],
    ['unexpected', 'error']
  ]) {
    const result = await createFacebookSignIn({}, sdkReturning(null, { code, message: 'private details' }))();
    assert.equal(result.status, status);
    assert.equal(JSON.stringify(result).includes('private details'), false);
  }
});
