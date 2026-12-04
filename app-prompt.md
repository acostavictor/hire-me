# Construction Staffing App Prompt

Paste this into an AI app builder (v0, Lovable, Bolt, Cursor, or similar) to build the web application. Drafted Dec 2, 2026.

```
You are a senior full-stack developer and a construction industry HR specialist. Build a web application called FastHire - an Indeed-style job marketplace just for construction workers and the subcontractors who hire them.

THE PROBLEM
Construction subcontractors struggle to find legal, trained, available workers fast. Workers in the trades have no single place to show their trade, training, and work authorization. This app connects both sides.

USERS
1. Workers: carpenters/woodworkers, framers, painters, drywall installers, electricians, plumbers, roofers, masons, ironworkers, heavy equipment operators, general laborers, and other trades.
2. Subcontractors / construction companies / subconsultants: post jobs, search workers, manage applications.
3. Admin (me): manage users, trades, training types, and reported listings.

WORKER PROFILES (the core)
Each worker creates a profile with:
- Name, phone, email, city/state/ZIP, willing-to-travel radius.
- Primary trade and secondary trades (from a fixed list).
- Years of experience per trade.
- Availability: available now, available from a date, or not available.
- Pay expectations: hourly rate or salary range.
- Work authorization: a required self-attestation checkbox: "I confirm I am legally authorized to work in the United States." Show a badge on the profile ("Work authorized in the US") only when attested.
- Training and certifications catalog: a structured list the worker can add to, each with type, issuer, date earned, and expiry date. Include: OSHA 10, OSHA 30, Fall Protection, Scaffolding, Forklift Operation, CPR/First Aid, trade license (with license number and state), apprenticeship completion, DOT/CDL, Hazwoper, and a free-text "other training" option. Expired certifications show as expired, and the worker gets a reminder before expiry.
- Work history: past employers/projects, with role and dates.
- References (optional).
- Profile photo (optional).

IMPORTANT COMPLIANCE RULE
- Work authorization is a self-attestation only. Do NOT collect or store Social Security numbers, passport numbers, or photos/scans of ID documents anywhere in the app.
- Employers are responsible for their own I-9 verification after hiring. The app only records the worker's attestation and the date it was made.

SUBCONTRACTOR SIDE
- Company profile: company name, trade focus, location, size, contact.
- Post a job: title, trade needed, number of workers, location, start date, duration, pay rate, required certifications, description, and whether work authorization is required.
- Search and filter workers by trade, location/radius, certification, availability, and years of experience.
- View worker profiles, save/favorite workers, invite them to apply.
- Manage applications: see applicants per job, shortlist, message, hire/reject.
- Job listings show a clear status: open, filled, closed.

MATCHING AND SEARCH (Indeed-style)
- A homepage job search: keyword/trade, location, radius.
- A worker search for employers with the same filters.
- Results show the key facts at a glance: trade, location, rate, availability, certifications, work-authorized badge.
- Workers can set job alerts by trade and location.

REAL JOB LISTINGS (Adzuna)
- The job board also shows real US construction listings from Adzuna, a job aggregator. A daily job fetches them through the Adzuna API and saves them to jobs.json. The app loads jobs.json on startup and merges the listings into the board.
- Mark external listings clearly ("External posting via Adzuna"). Their detail page shows an "Apply on Adzuna" button that opens the Adzuna posting in a new tab. Never route an external application through the in-app apply flow, and never save external listings in the app database.
- There is no direct Indeed feed (Indeed offers no public API and blocks scraping). Many of the same postings appear through Adzuna.
- Adzuna salaries are annual amounts. Show them as listed (for example "$52,000 - $65,000/yr") and never present an annual salary as an hourly rate.
- If jobs.json is missing or fails to load, the board falls back to local and sample jobs with no error shown.

MESSAGING AND HIRING
- In-app messaging between a subcontractor and a worker about a specific job.
- Application status tracking for both sides: applied, viewed, shortlisted, hired, declined.
- After a job ends, the subcontractor can leave a rating and short review of the worker, and the worker can rate the subcontractor. Ratings are visible on profiles.

PAGES
1. Home: search bar (trade + location), popular trades, how it works, recent jobs.
2. Job board: list of jobs with filters.
3. Job detail: full description, requirements, apply button.
4. Worker directory (for employers): searchable worker cards.
5. Worker profile page: full profile with training catalog and authorization badge.
6. Worker dashboard: my profile, my applications, job alerts, training expiry reminders.
7. Employer dashboard: my jobs, applicants, saved workers, messages.
8. Sign up / login: separate flows for worker and subcontractor, email + password.
9. Admin panel: users, jobs, trades, training types, reports.

DESIGN
- Mobile-first: most workers will use phones. Big tap targets, simple forms, fast load.
- Clean, trustworthy, construction feel: dark navy, safety orange accents, no stock-photo clutter.
- Plain language everywhere. No jargon. Spanish language toggle if easy to add, since many trades workers prefer Spanish (flag: Spanish toggle is a v1 nice-to-have).

TECHNICAL
- Build with a modern stack of your choice. Use a real database, real authentication, and real data persistence. No mock data in the final build.
- Seed the app with realistic sample data: 12 sample workers across trades, 8 sample jobs, so the search and filters can be tested immediately. Label the sample data clearly and make it deletable from the admin panel.
- Make all forms validate input and show clear error messages.

WHAT NOT TO BUILD IN V1
- No payments, no payroll, no background checks, no document uploads for IDs.
- No public resume download.

SUCCESS CHECK
When you are done, I should be able to: create a worker profile with a trade, an OSHA 30 cert with an expiry date, and the work authorization attestation; create a subcontractor account and post a painter job in Orlando; search for painters near Orlando and see the work-authorized badge; apply to the job as the worker; and see the application in the employer dashboard.
```

## Real job listings (added Dec 2, 2026)

The prompt above now includes the Adzuna integration: a GitHub Action fetches real US construction listings daily into jobs.json, and the app merges them into the job board with an external badge and an Apply on Adzuna button. Setup needs a free Adzuna account and two repo secrets, see the README.
