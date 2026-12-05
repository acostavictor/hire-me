# Limited Firebase launch candidate

This is a separate, limited release, not an upgrade of the browser-local demo.
`launch.html`, `launch.mjs`, and `launch.css` are the release UI. A deployment
bundle uses `launch.html` as `index.html`, includes the existing shared style,
icons, install script, web manifest, and network-only service worker. The
prototype `index.html` and `app.js` must not be included in the launch bundle.

Implemented in the candidate: email/password registration and verification,
profile setup, opt-in worker directory, posting and closing jobs with hourly
pay, job applications and employer status, worker start confirmation, and
English/Spanish interface. Contact records are not readable without a verified
account and profile. The rules permit any such account to get a contact by user
ID; they do not verify employers, prevent scraping by signed-in users, or
prevent users sharing contact details themselves. Worker directory listing is
opt-in and visible to employers. All listed profile data is self-reported.

Not implemented: welcome email, subscription/weekly digest delivery,
training portal and badges, messages, payments, reviews, maps, precise-radius
search, employer verification, administrative moderation, self-service account
deletion, or production backups. Do not imply these features are available.
Support requests go to support@fasthire.app. Production operating policies,
privacy notice, moderation, account deletion, abuse/rate controls, recovery and
billing monitoring need to be established before inviting the public.

`firebase/testing/firestore.candidate.rules` is the rule set tested for this
limited release. It is NOT the same as `firebase/firestore.rules`, which stays
deny-all. Emulator tests never alter the live project. Coordinate any production
rules change with deployment and test using separate worker/employer accounts.
Publishing the candidate rules changes live access and must be reviewed before
use. Email verification must be tested with real, user-controlled mailboxes.

On the FastHire cPanel account the domain list displayed document root
`/home2/acostav/public_html/fasthire` on December 5, 2026. Check it again before
uploading; never overwrite another domain's files. DNS resolved to the hosting
server, and HTTPS returned a 403 page while the directory was empty. After
upload, verify the domain, TLS, JavaScript MIME type and all production flows.
A real-world launch has not been verified by local emulator tests.

## Learning and external jobs update

The follow-up candidate adds free learning content, a four-question practice
quiz, flashcards, self-reported learning badges, and worker-entered certification
notes. A worker can opt to share a copy with signed-in verified employer
accounts; an employer who knows that worker's ID can read the shared copy.
Video marks and quiz badges are self-reported; these are not OSHA certifications.
The featured video is embedded; the other catalog entries open OSHA. Only 15
videos are in this catalog, so milestones above 15 cannot yet be earned.
Existing prototype progress on other devices is not automatically migrated.

The jobs page reads the Adzuna feed from this repository's main branch and
shows its last fetched date; GitHub Actions must have valid Adzuna credentials
and run successfully to refresh it. The page links to other job boards but
does not import Craigslist or Facebook Marketplace listings.

Deploy the updated Firestore rules and the updated site files together after
review and testing. The current published rules do not yet permit the new
learning collections.

## Search and notification preferences

The live-candidate worker and employer searches now offer keyword and ZIP-area distance filtering. Distances are approximate straight-line distances based on internal points of 2020 Census ZIP Code Tabulation Areas, from the 2026 Gazetteer file: https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2026.html. Some ZIPs have no corresponding area. Listings without a usable ZIP or coordinates are excluded and counted when radius filtering is applied. The currently published Adzuna feed has no coordinates; future feed refreshes can include them when provided by Adzuna. Jobs without usable location data cannot reliably be included in radius results. Filtering minimum pay applies to FastHire jobs with hourly pay only.

Profiles can save or withdraw an interest in weekly emails through the existing alertsEnabled field, but no weekly email is delivered. A trusted sender with scheduled operation, consent and unsubscribe handling, delivery tracking, abuse protection, and HostGator SMTP configuration must be built and tested before describing alerts as active. This change does not deploy a sender.

## Pending consent and applicant-profile update

The candidate now records explicit opt-in as `emailDigestConsentVersion: 2026-12` alongside `alertsEnabled`; previously saved interest alone is not migrated to consent. Users can clear their choice in the profile. Publish the updated candidate Firestore rules before deploying this UI, or profile saves will be rejected. This does not activate email delivery: the separate digest service still needs its secure runtime, sender, unsubscribe endpoint, scheduler, and end-to-end testing.

An employer reviewing an application can see the worker's wage and secondary trades only if the worker has opted into a discoverable worker card. These fields are self-reported.
