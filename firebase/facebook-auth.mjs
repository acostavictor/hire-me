/* Firebase Facebook sign-in building block. Not wired to the localStorage demo.
   The caller supplies the official Firebase Auth SDK and initialized auth object.
   Do not use this module as authorization for marketplace data. */
export function createFacebookSignIn(auth, sdk) {
  if (!auth || !sdk || typeof sdk.FacebookAuthProvider !== 'function' ||
      typeof sdk.signInWithPopup !== 'function') {
    throw new TypeError('Firebase Auth and the Firebase Auth SDK are required.');
  }
  return async function signInWithFacebook() {
    const provider = new sdk.FacebookAuthProvider();
    provider.addScope('email');
    try {
      // Invoke directly from a user click. Do not save or expose provider tokens.
      const result = await sdk.signInWithPopup(auth, provider);
      const user = result && result.user;
      if (!user || !user.uid) return { status: 'error', reason: 'missing-user' };
      if (!user.email) return { status: 'needs-email', userId: user.uid };
      if (!user.emailVerified) return { status: 'needs-email-verification', userId: user.uid };
      return { status: 'verified', userId: user.uid };
    } catch (error) {
      const code = error && error.code;
      if (code === 'auth/account-exists-with-different-credential') return { status: 'account-exists' };
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return { status: 'cancelled' };
      if (code === 'auth/popup-blocked') return { status: 'popup-blocked' };
      return { status: 'error', reason: 'sign-in-failed' };
    }
  };
}
