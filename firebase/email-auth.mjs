/* Firebase email/password adapter for the new shared application.
   This is not wired to the browser-local demo. The caller supplies the official
   modular Firebase Auth SDK and an initialized Auth instance. */
export function createEmailAuth(auth, sdk) {
  const names = ['createUserWithEmailAndPassword', 'signInWithEmailAndPassword',
    'sendEmailVerification', 'sendPasswordResetEmail', 'reload', 'signOut'];
  if (!auth || !sdk || names.some(name => typeof sdk[name] !== 'function')) {
    throw new TypeError('An initialized Firebase Auth instance and Auth SDK are required.');
  }
  const normalizeEmail = email => String(email || '').trim();
  const verificationState = user => user && user.emailVerified === true ? 'verified' : 'verification-required';
  async function refreshVerification(user) {
    await sdk.reload(user);
    // Firestore rules evaluate the ID token, not just the local user object.
    // Refresh it after verification so protected calls see the new claim.
    if (user.emailVerified) await user.getIdToken(true);
    return { status: verificationState(user) };
  }
  return {
    async register(email, password) {
      let credential;
      try {
        credential = await sdk.createUserWithEmailAndPassword(auth, normalizeEmail(email), password);
      } catch (error) {
        if (error && error.code === 'auth/weak-password') return { status: 'weak-password' };
        if (error && error.code === 'auth/invalid-email') return { status: 'invalid-email' };
        // Do not disclose whether an address already has an account.
        return { status: 'registration-unavailable' };
      }
      try {
        await sdk.sendEmailVerification(credential.user);
        return { status: 'verification-sent' };
      } catch (_) {
        // The account already exists at this point; offer a resend rather than
        // encouraging a second registration attempt.
        return { status: 'account-created-email-not-sent' };
      }
    },
    async signIn(email, password) {
      try {
        const result = await sdk.signInWithEmailAndPassword(auth, normalizeEmail(email), password);
        return await refreshVerification(result.user);
      } catch (_) { return { status: 'sign-in-unavailable' }; }
    },
    async checkVerification() {
      if (!auth.currentUser) return { status: 'signed-out' };
      try {
        return await refreshVerification(auth.currentUser);
      } catch (_) { return { status: 'verification-check-unavailable' }; }
    },
    async resendVerification() {
      if (!auth.currentUser) return { status: 'signed-out' };
      try {
        await sdk.reload(auth.currentUser);
        if (auth.currentUser.emailVerified) {
          await auth.currentUser.getIdToken(true);
          return { status: 'verified' };
        }
        await sdk.sendEmailVerification(auth.currentUser);
        return { status: 'verification-sent' };
      } catch (_) { return { status: 'email-unavailable' }; }
    },
    async requestPasswordReset(email) {
      try { await sdk.sendPasswordResetEmail(auth, normalizeEmail(email)); } catch (_) { /* Do not reveal account existence. */ }
      return { status: 'reset-request-received' };
    },
    async signOut() {
      try { await sdk.signOut(auth); return { status: 'signed-out' }; }
      catch (_) { return { status: 'sign-out-unavailable' }; }
    }
  };
}
