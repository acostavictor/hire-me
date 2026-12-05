# Social sign-in and welcome email: implementation plan

FastHire is currently a localStorage demo. Its accounts are not shared, its password hashing is not secure authentication, and it cannot send email. Do not connect OAuth to the current demo session or invite real users to register until the application has a real backend and server-enforced authorization.

## Suggested architecture

Use a managed authentication and database provider, such as Supabase, alongside the existing HostGator static frontend. Confirm the provider's pricing and terms before creating a production project. Supabase supports Google and Facebook OAuth and email/password login. A comparable managed provider may be substituted after evaluation.

1. Create separate development and production projects. Register the exact HTTPS app origins and narrowly scoped redirect URLs for each environment, including the HostGator address after DNS and SSL are ready.
2. Configure a Google Cloud OAuth application and a Meta Facebook Login application. Set the provider's exact callback URL in each developer console; configure consent screens, privacy policy, permitted domains and any required Meta review. Store provider client secrets in the auth provider's server-side configuration, never in the website repository or frontend JavaScript.
3. Replace the demo login and localStorage session with the provider's supported OAuth flow and secure session handling. Use the provider's published browser key only as intended; never expose a service-role key. Handle canceled sign-in, missing email, unverified email, account recovery and duplicate/linked identities explicitly.
4. After first sign-in, ask the person to choose worker or employer and complete the appropriate profile. Never trust a browser-selected role for protected operations: the server and database must enforce access rules. Explicitly design account linking and employer verification; a social login alone does not verify a company or employment authorization.
5. For email/password registration, send a verification message and wait for successful confirmation before enabling verified-only actions. Social providers may supply a verified email and may not follow the same confirmation flow; respect the auth provider's verified-email signal rather than assuming that every Facebook account supplies a verified email.
6. Send a separate welcome email once, only after the trusted backend has observed a verified email. Use a durable idempotency record keyed by user and email version, a server-side job or event handler, retry handling, and a transactional email provider. Don't send a welcome from browser code, from an unverified client claim, or on every login. Configure a verified sending domain and SPF, DKIM and DMARC as advised by the email provider. Treat promotional weekly alerts as a separate opt-in, with an unsubscribe mechanism.
7. Move profiles, jobs, applications and messages into a shared database with row-level access rules and server-side validation. Protect private applicant information, limit data retention, and provide deletion/recovery procedures. Do not migrate the prototype's weak password hashes as real credentials; design a secure account migration and verification process.
8. Test new and returning users for both providers, rejection/cancel, provider callback failure, role selection, email confirmation, missing or unverified email, retry and duplicate welcome prevention. Test isolation between employers and workers and validate on mobile browsers. Keep secrets out of logs and tests.

## External setup needed

- A chosen production authentication/database provider and an owner-controlled project.
- Google Cloud and Meta developer accounts, provider app setup, and the final HTTPS domain.
- A transactional email provider and DNS access for the sending domain.
- A privacy policy, terms and any provider-required review. A legal/security review is appropriate before collecting real applicant data.

Do not send client secrets, passwords or email-provider credentials in chat. Configure them directly in the relevant provider's secure dashboard.

Official references: [Google login](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [Facebook login](https://supabase.com/docs/guides/auth/social-sign-in/auth-facebook), [production SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [production security checklist](https://supabase.com/docs/guides/security/production-checklist).
