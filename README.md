# FastHire — Construction Staffing App (v1 prototype)

An Indeed-style web app that connects construction subcontractors with
workers: carpenters, framers, painters, drywall installers, electricians,
plumbers, roofers, masons, ironworkers, heavy equipment operators, and more.

Workers build a profile with their trade, experience, pay, and a catalog of
training and certifications (OSHA 10/30, fall protection, scaffolding,
forklift, CPR, trade licenses, and more, with expiry dates). They confirm
they are legally authorized to work in the US with one checkbox.
Subcontractors post jobs, search workers, shortlist, message, and hire.

**Compliance rule, built into the app:** work authorization is a
self-attestation checkbox only. FastHire never collects Social Security
numbers, passport numbers, or ID document uploads. Employers are responsible
for their own I-9 verification after hiring.

## Files

| File | What it is |
| --- | --- |
| `index.html` | App shell (header, nav, footer). Served as the entry point. |
| `styles.css` | Mobile-first styles: dark navy + safety orange. |
| `app.js` | The whole app: hash routing, all 9 pages, localStorage persistence, seed data. |
| `jobs.json` | Real job listings from Adzuna, written daily by the GitHub Action. Generated, not hand-edited. |
| `scripts/fetch-jobs.mjs` | The Adzuna fetch script: calls the API for 14 trades, normalizes results, writes `jobs.json`. |
| `.github/workflows/fetch-jobs.yml` | Daily workflow that runs the fetch script and commits `jobs.json` when it changes. |
| `app-prompt.md` | The original product spec this was built from. |

The app name is set by `APP_NAME` in `app.js`; the logo artwork and web app manifest also use the FastHire brand.
Change that constant to rename the app everywhere (title, header, footer,
welcome messages).

## Run it locally

No build step, no backend. Any static server works:

```bash
cd construction-staffing-app
python3 -m http.server 8000
# open http://localhost:8000
```

### Add to a phone's home screen

Open the HTTPS site on the phone and choose **Add to home screen** in the header.
On iPhone, use Safari's Share menu and select **Add to Home Screen**. On Android,
the browser may offer an install prompt, or you can use its menu. Availability and
wording vary by browser. The shortcut opens the existing web prototype in a
standalone window where supported; it does not make accounts or data shared
between devices, and it does not provide offline functionality. Existing browser
local data is not intentionally migrated when a browser uses separate storage
for an installed app.

Or open `index.html` directly in a browser (all features work from
`file://` except nothing — localStorage works fine from file URLs in most
browsers, but a local server is the reliable way).

## Demo accounts (password for all three: `demo1234`)

- **Worker** — `worker@demo.com` (Elena Rodriguez, painter, Kissimmee)
- **Subcontractor** — `employer@demo.com` (Mike Rivera, Orlando Build Group)
- **Admin** — `admin@demo.com`

## Pages

1. Home — trade + location search, popular trades, how it works, recent jobs
2. Job board — keyword, trade, location/radius, minimum pay, authorization filters
3. Job detail — full description, required certifications, apply flow
4. Worker directory — searchable by trade, location, certification, availability, experience
5. Worker profile — training catalog with Valid / Expiring soon / Expired badges, work-authorized badge, work history, references (employers only), reviews
6. Worker dashboard — applications, edit profile, training, job alerts, reviews
7. Employer dashboard — my jobs, applicants (shortlist / hire / decline), saved workers, company profile
8. Sign up / login — separate worker and subcontractor flows
9. Admin panel — overview stats, users, jobs, sample-data management

## Sample data

Ships with 12 sample workers, 3 sample subcontractors, 8 sample jobs, plus
sample applications, a message thread, and a review — all labeled `Sample`.
The Admin panel (`Admin → Sample Data`) deletes all of it in one click.
Deleting sample data also removes the three demo accounts above.

## Real job listings

The job board also shows real US construction listings from Adzuna, a job
aggregator that pools postings from employer sites and job boards. External
listings are marked "External posting via Adzuna" and apply on Adzuna, not
in FastHire. They are never saved in the browser and never appear in the
admin panel.

There is no direct Indeed feed. Indeed offers no public API and blocks
scraping, so Indeed listings cannot be pulled directly. Many of the same
postings appear through Adzuna.

How it works: a GitHub Action runs once a day, calls the Adzuna API for 14
trades (carpenter, framer, painter, electrician, plumber, welder, drywall,
roofer, concrete, heavy equipment, mason, laborer, HVAC, ironworker), and
writes `jobs.json` at the repo root. The app loads `jobs.json` on startup
and merges the listings into the board. If `jobs.json` is missing, the
board falls back to local and sample jobs.

To turn it on:

1. Sign up free at https://developer.adzuna.com (about 2 minutes, no
   credit card) and copy your app ID and API key.
2. In the repo, go to Settings, then Secrets and variables, then Actions,
   and add two repository secrets: `ADZUNA_APP_ID` and `ADZUNA_APP_KEY`.
3. Go to the Actions tab, open "Fetch real jobs from Adzuna", and choose
   Run workflow. The first run writes `jobs.json`. After that it updates
   daily on its own.

Adzuna salaries are annual amounts, so the app shows them as listed (for
example "$52,000 - $65,000/yr") and never presents an annual salary as an
hourly rate.

## Crew, learning and pricing prototype

Employers can post a crew request using the job form, manage applicant statuses,
and see the number of locally confirmed starts. A worker can respond to the
posted start date after an application is marked hired. These are demonstrations:
the two accounts must be used in the same browser, and no notifications are sent.

The weekly email switch saves a local preview preference only; no subscriptions,
scheduled jobs or outgoing email service exist. The pricing screen describes
planned plans and a 30-day trial; it does not activate a trial, charge users or
enforce an access end date. Free access is planned through January 31, 2027,
with paid plans planned to begin February 1, 2027; prices remain to be decided.

The OSHA catalog links to the construction hazard videos in English and Spanish;
the full OSHA library remains on OSHA's site. Video completion is self-reported,
not verified. Milestones count unique videos, and a larger catalog is needed to
reach 25, 50 and 100. The activities do not replace required training or issue
OSHA credentials. ZIP matching requires ZIP data in the listing, and radius
calculations only cover the small list of Florida cities in the app. Map links
open an external map of the city, not a precise jobsite or worker location.

## Data & privacy

All data lives in the browser's localStorage (`staffing_app_v1` key). There
is no server, no tracking, and no data leaves the device. Clearing browser
data resets the app to the seed data.

## Deploy to GitHub Pages

1. Create the repo `hire-me` (public) and push these files to the repo root
   (`index.html` must be at the root).
2. Repo → Settings → Pages → Source: **Deploy from a branch**, Branch:
   `main`, Folder: `/ (root)`.
3. The site goes live at `https://<username>.github.io/hire-me/`.

Note: GitHub Pages on a **private** repo requires a paid GitHub plan
(Pro / Team / Enterprise). On a free plan, Pages only works on public repos —
either upgrade, make the repo public, or host the static files elsewhere
(Netlify, Cloudflare Pages, and Vercel all serve static sites from a private
repo for free).

## What v1 does NOT do (by design)

No payments, no payroll, no background checks, no ID document uploads, no
public resume download, no real email. Passwords use a demo-grade hash —
this is a prototype, not production auth.
