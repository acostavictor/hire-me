# Product audit and launch priorities

## Current state

HireMe is a useful local demonstration, not yet a shared marketplace. Accounts, passwords, profiles, applications, messages and administrative actions are stored in browser localStorage. Different people and devices cannot see each other's activity; clearing browser data can erase it. The client-side password hash, role checks and demo admin do not provide security. Do not use this prototype for real hiring or personal information.

Training and work authorization are self-reported, not verified. The current radius search only knows a small set of Florida cities; other locations fall back to text matching, and ZIP search is not implemented. External job listings depend on a periodically generated file and may be stale. Spanish currently covers navigation and some home-page text only; trade names, forms, errors, listings and most workflows remain English.

## Before inviting real users

1. Build a shared backend with managed authentication, server-side authorization for every operation, a database, backups, monitoring and recovery. Remove public demo administrator access from production. Protect personal data in transit and at rest, limit retention and provide account deletion and data export.
2. Design worker and company visibility and consent: do not expose contact details or references publicly by default. Add abuse reporting, moderation, employer verification, spam prevention and clear controls for blocking users. Have qualified counsel review privacy, employment, accessibility and applicable hiring requirements before launch. Do not claim credentials or work authorization are verified without an actual verification process.
3. Implement complete, professionally reviewed translations for all screens, validation, emails and accessibility labels. Choose launch languages through interviews with local workers. Let people choose their language independently of their location; leave user-generated listings in their original language unless translation is clearly labeled.
4. Replace the city lookup with a reliable geocoding and distance service, including ZIP codes and locations outside Florida. Clearly distinguish external listings, show their last refresh time, handle expired links and confirm feed licensing and attribution.
5. Test with older workers and subcontractors on real phones, with screen readers, keyboard navigation, 200% zoom and slow connections. Fix form labels, errors, focus management and all untranslated flows. Give users a clear way to get human help.

## Make the product useful on jobsites

- Interview local subcontractors and workers before choosing a first market. Start with one region and a few trades; measure time to first qualified response, filled jobs, show-up rate and repeat use.
- Collect practical job details: crew size, start and end dates, shift, exact or approximate location, hourly rate and overtime, employee versus independent contractor arrangement, tools/PPE, physical requirements, site access and contact preferences. Avoid collecting sensitive identity documents in the app without a reviewed need and controls.
- Add availability calendars, travel radius, trade experience and languages; allow workers to control what employers can see. Distinguish self-reported, expired and independently verified credentials.
- Give subcontractors a simple applicant pipeline, interview scheduling, reminders and a way to confirm attendance. Workers need clear application status, pay information and a way to withdraw. Messaging and notifications must work across devices and support opt-in preferences.
- Establish rules for fake jobs, wage disputes, no-shows, reviews and support. Publish who employs and pays workers, and whether the service is a job board or staffing provider; get jurisdiction-specific professional advice before making commitments.

## Competitive direction

The strongest initial proposition may be a fast, trustworthy local crew search with transparent pay and reliable attendance, rather than a broad national job board. Validate that hypothesis with interviews and a small supervised pilot before building payments, background checks or complex matching. Track both sides of the marketplace and audit matching for unfair outcomes.
