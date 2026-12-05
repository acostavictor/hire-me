# FastHire: Firebase setup and migration

This folder is preparation, not a working Firebase integration. The existing
website still uses localStorage and demo-only authentication. Do not enter real
applicant details or publish it as a working hiring service.

## Current project status (December 5, 2026)

- Firebase project **FastHire** has been created and is on Blaze (pay as you go).
- The web app **FastHire Web** has been registered without Firebase Hosting.
- Email/password has been enabled under Firebase Authentication. The current
  FastHire site does not yet use Firebase, enforce email verification, or send a
  welcome message.
- The default Firestore database was created in `us-east1` (South Carolina),
  Standard edition, with production-mode rules that deny all client access.
  Optional scheduled backups were left disabled. A tested backup and recovery
  plan is required before real user data is stored.
- A budget alert is not a hard spending cap. Review costs and set monitoring
  before deploying production workloads.
- Facebook Login has not been enabled or connected. `facebook-auth.mjs` is an
  isolated, dependency-injected building block tested with mock SDK calls; it
  is not loaded by the website and does not provide marketplace access.

## Facebook Login setup

1. In [Meta for Developers](https://developers.facebook.com/), sign in with the
   account that owns the business integration. Check My Apps before creating a
   duplicate. Complete any developer account and terms steps yourself.
2. Create or configure the FastHire app for Facebook Login for consumers, as
   offered by Meta's current dashboard. Configure the Firebase OAuth redirect URI
   shown under Authentication → Sign-in method → Facebook; for the registered
   Firebase app it follows `https://fasthire-82f2b.firebaseapp.com/__/auth/handler`.
   Configure the HTTPS domain, privacy policy, data deletion information, and any
   Meta permissions, live-mode or review steps Meta requires.
3. Enter the Meta App ID and App Secret directly in Firebase Authentication's
   Facebook provider settings. Never copy the app secret into source code,
   public files, issues or chat. Do not enable the provider until its redirect
   and credentials are correct.
4. Integrate Firebase Auth into the real application and use the official
   Firebase SDK. Complete worker/employer onboarding, verified-email handling,
   account collision/linking, sign-out, and server-enforced access rules before
   enabling Facebook sign-in for actual marketplace data. The isolated module
   in this folder handles popup results but is not a production integration.
5. Test popup restrictions and the selected mobile-browser flow against the
   final HostGator domain. Firebase documents additional requirements when using
   redirect flows in browsers that block third-party storage.

## Project setup reference

1. Sign in at <https://console.firebase.google.com/> with the Google account
   that should own the business project. Never share its password or verification
   codes in chat.
2. Create a project with a recognizable name such as **FastHire**. Choose the
   no-cost Spark plan; do not link a billing account unless you deliberately
   choose a paid plan. Google may ask the account owner to review and accept
   terms. Analytics is optional for the first prototype.
3. In **Build → Authentication**, get started and enable the **Email/Password**
   sign-in provider. Firebase's hosted verification-email template can be used
   for initial testing. Confirm email before enabling protected app actions.
4. In **Build → Firestore Database**, create a database in a suitable region.
   Select locked/production rules; the default rule file in this repository
   denies all client reads and writes. The database location may have lasting
   consequences, so confirm the region before creating it.
5. Register a web app in **Project settings → Your apps**. Its Firebase web
   configuration is a client identifier, not a service-account key. The project
   owner may provide the web configuration when asked; do not share passwords,
   service-account JSON, private keys or other secrets in chat.
6. In Authentication settings, configure only the HTTPS domains actually used
   for development and production. Finish DNS and HTTPS for `fasthire.app`
   before adding it as a production sign-in domain.

## What remains to implement before real sign-ups

- Replace the demo login and session with Firebase Authentication, including
  registration, verification, password reset, sign-out and error handling.
- Build a shared Firestore data model for roles, profiles, jobs, applications,
  messages, badges and preferences. Replace the deny-all rules only alongside
  tested, least-privilege rules; never authorize based solely on a client-side
  role flag. Test employer/worker isolation and unverified users with emulators.
- Add separate, unchecked opt-in settings for workers' job alerts and employers'
  worker alerts, scoped by trade and area. Store consent and unsubscribe changes
  in the backend. Existing browser-only preview preferences are not subscriptions.
- Create a trusted server-side email workflow that sends the welcome message
  once after verified email and sends weekly digests only to opted-in users.
  Firebase-hosted verification email and a separate welcome/digest sender are
  different systems. Configure `support@fasthire.app` as a reply address where
  supported, and verify HostGator's SMTP and mailing-list policies before use.
- Firebase Cloud Functions deployment requires a Blaze billing account, even
  though the service has a no-cost usage allowance. If avoiding a billing account
  is a hard requirement, evaluate an appropriately secured external scheduler and
  server-side sender (for example, a supported cPanel cron job) before choosing
  that architecture. Never put privileged credentials in public web files.
- Plan account migration: the local demo password hashes are not suitable for
  production. Users must register or reset credentials securely; existing local
  data will not automatically sync to Firebase.
- Review backups, least-privilege rules, consent, unsubscribes, rate limits,
  logging, abuse response and privacy policies before inviting real users.

## References

- [Firebase email/password](https://firebase.google.com/docs/auth/web/password-auth)
- [Firebase Facebook Login](https://firebase.google.com/docs/auth/web/facebook-login)
- [Redirect best practices](https://firebase.google.com/docs/auth/web/redirect-best-practices)
- [Firebase email verification](https://firebase.google.com/docs/auth/web/manage-users)
- [Firestore security rules](https://firebase.google.com/docs/firestore/security/get-started)
- [Firebase Cloud Functions billing](https://firebase.google.com/docs/functions/faq-and-troubleshooting)
- [HostGator mail policy](https://www.hostgator.com/help/article/mail-policy-and-limits)

## Local work in progress

The repository now contains experimental `email-auth.mjs`,
`marketplace-client.mjs`, and `weekly-digest.mjs` modules. They are not
connected to the existing site. The candidate Firestore rules in
`testing/firestore.candidate.rules` are only for local testing: do not deploy
them. They cover a small initial job/application flow, not the complete
application, production abuse prevention, worker discovery or training data.

Unit tests can be run from the repository root with
`node --test scripts/*.test.cjs scripts/*.test.mjs`. Firestore rules are tested
with a local Firestore emulator, not against the real database; install the
pinned dependencies in `firebase/testing`, make Java 21 available, and run
`npx firebase emulators:exec --only firestore --project demo-fasthire-rules --config firebase.emulator.json "node --test rules.test.mjs"`
from that directory. The emulator downloads separately on first use.

The verified HostGator mailbox exists, but SMTP credentials must only be added
to a server-side secret store. Firebase verification messages and the separate
welcome/digest workflow need their own setup and end-to-end delivery tests.
No welcome emails or weekly digests are sent by these experimental modules.
