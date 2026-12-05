import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmailAuth } from '../firebase/email-auth.mjs';

function fakeSdk(overrides = {}) {
  return {
    createUserWithEmailAndPassword: async () => ({ user: { emailVerified: false } }),
    signInWithEmailAndPassword: async () => ({ user: { emailVerified: false } }),
    sendEmailVerification: async () => {}, sendPasswordResetEmail: async () => {},
    reload: async () => {}, signOut: async () => {}, ...overrides
  };
}
test('registers and sends verification without exposing credentials', async () => {
  let emailSent;
  const sdk = fakeSdk({ createUserWithEmailAndPassword: async (_auth, email) => { emailSent = email; return { user: {} }; } });
  const result = await createEmailAuth({}, sdk).register(' test@example.test ', 'example-password');
  assert.equal(emailSent, 'test@example.test');
  assert.deepEqual(result, { status: 'verification-sent' });
});
test('reports email delivery failure without pretending account creation failed', async () => {
  const sdk = fakeSdk({ sendEmailVerification: async () => { throw Error('smtp internal detail'); } });
  assert.deepEqual(await createEmailAuth({}, sdk).register('a@example.test', 'pass'), { status: 'account-created-email-not-sent' });
});
test('reloads user before returning verified status', async () => {
  let refreshed = false;
  const user = { emailVerified: false, getIdToken: async force => { refreshed = force; } };
  const sdk = fakeSdk({ signInWithEmailAndPassword: async () => ({ user }), reload: async u => { u.emailVerified = true; } });
  assert.deepEqual(await createEmailAuth({}, sdk).signIn('a@example.test', 'pass'), { status: 'verified' });
  assert.equal(refreshed, true);
});
test('unverified users stay unverified and reset response does not disclose accounts', async () => {
  const sdk = fakeSdk({ sendPasswordResetEmail: async () => { throw { code: 'auth/user-not-found' }; } });
  const service = createEmailAuth({ currentUser: { emailVerified: false } }, sdk);
  assert.deepEqual(await service.checkVerification(), { status: 'verification-required' });
  assert.deepEqual(await service.requestPasswordReset('nobody@example.test'), { status: 'reset-request-received' });
});
