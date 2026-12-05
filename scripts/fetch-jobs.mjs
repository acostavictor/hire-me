#!/usr/bin/env node
/* HireMe: fetch real US construction job listings from the Adzuna API
   and write them to jobs.json at the repo root.
   Run by .github/workflows/fetch-jobs.yml once a day, or by hand:
     node scripts/fetch-jobs.mjs [--out jobs.json] [--fixture mock.json]
   Credentials come only from the environment (ADZUNA_APP_ID and
   ADZUNA_APP_KEY). In the workflow those are GitHub repo secrets. No key
   is ever written to a file. Without credentials the script logs a clear
   message and exits 0 without writing anything, so the workflow run
   stays green and commits nothing.
   Adzuna free tier: 250 calls a day, 25 a minute, no credit card.
   Signup: https://developer.adzuna.com/signup
   This script makes 14 calls per run, one per trade, one page each. */
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { isConstructionJob } from './construction-filter.mjs';

var ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
var DEFAULT_OUT = path.join(ROOT, 'jobs.json');
var MAX_JOBS = 300;
var RESULTS_PER_PAGE = 50;
var DELAY_MS = 350;

/* One API call per trade, mapped to the closest HireMe trade name. */
export var QUERIES = [
  { what: 'carpenter', trade: 'Carpenter / Woodworker' },
  { what: 'framer', trade: 'Framer' },
  { what: 'painter', trade: 'Painter' },
  { what: 'electrician', trade: 'Electrician' },
  { what: 'plumber', trade: 'Plumber' },
  { what: 'welder', trade: 'Welder' },
  { what: 'drywall installer', trade: 'Drywall Installer' },
  { what: 'roofer', trade: 'Roofer' },
  { what: 'concrete finisher', trade: 'Concrete Finisher' },
  { what: 'heavy equipment operator', trade: 'Heavy Equipment Operator' },
  { what: 'mason', trade: 'Mason' },
  { what: 'general laborer', trade: 'General Laborer' },
  { what: 'HVAC technician', trade: 'HVAC Technician' },
  { what: 'ironworker', trade: 'Ironworker' }
];

var US_STATES = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA',
  Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE', Florida: 'FL', Georgia: 'GA',
  Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA',
  Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD',
  Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS',
  Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV',
  'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM',
  'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH',
  Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI',
  'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX',
  Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA',
  'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
  'District of Columbia': 'DC'
};

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

/* Adzuna location.display_name looks like "Denver, Colorado" or
   "New York, New York". Fall back to the area array when it is missing. */
export function parseLocation(result) {
  var display = (result.location && result.location.display_name) || '';
  var parts = display.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  if (parts.length >= 2) {
    var statePart = parts[parts.length - 1];
    var state = US_STATES[statePart] || (/^[A-Z]{2}$/.test(statePart) ? statePart : '');
    return { city: parts[0], state: state };
  }
  if (parts.length === 1) return { city: parts[0], state: '' };
  var area = (result.location && result.location.area) || [];
  if (area.length >= 2) {
    var st = US_STATES[area[1]] || (/^[A-Z]{2}$/.test(area[1]) ? area[1] : '');
    return { city: area[area.length - 1] || '', state: st };
  }
  return { city: '', state: '' };
}

/* Adzuna US salaries are annual amounts. A range under $1,000 can only be
   hourly (a data quirk), so treat that as hourly to keep the display sane.
   Never present an annual salary as an hourly rate. */
export function salaryTypeOf(min, max) {
  if (min == null && max == null) return 'unknown';
  if (max != null && max < 1000) return 'hourly';
  return 'annual';
}

function salaryNoteFor(type) {
  if (type === 'annual') return 'Salary as listed by the employer (annual).';
  if (type === 'hourly') return 'Pay as listed by the employer (hourly).';
  return 'Pay not listed on Adzuna.';
}

/* Turn one Adzuna result into a HireMe job. Returns null when the result
   is unusable (no id, no title, or no apply link). */
export function normalizeJob(result, trade) {
  if (!result || result.id == null || !result.title || !result.redirect_url) return null;
  if (!isConstructionJob(result, trade)) return null;
  var loc = parseLocation(result);
  var min = (result.salary_min == null ? null : Number(result.salary_min));
  var max = (result.salary_max == null ? null : Number(result.salary_max));
  var salaryType = salaryTypeOf(min, max);
  var created = String(result.created || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(created)) created = new Date().toISOString().slice(0, 10);
  var description = String(result.description || '').trim();
  return {
    id: 'ext-' + String(result.id),
    employerId: null,
    company: (result.company && result.company.display_name) || 'Employer not listed',
    title: String(result.title).trim(),
    trade: trade,
    workersNeeded: 1,
    city: loc.city,
    state: loc.state,
    zip: '',
    latitude: typeof result.latitude === 'number' && result.latitude >= -90 && result.latitude <= 90 ? result.latitude : null,
    longitude: typeof result.longitude === 'number' && result.longitude >= -180 && result.longitude <= 180 ? result.longitude : null,
    startDate: '',
    duration: '',
    payRate: null,
    payType: salaryType,
    salaryMin: min,
    salaryMax: max,
    salaryType: salaryType,
    salaryNote: salaryNoteFor(salaryType),
    certsRequired: [],
    authRequired: false,
    description: description || 'See the full posting on Adzuna for details.',
    descriptionTruncated: true,
    external: true,
    source: 'Adzuna',
    applyUrl: result.redirect_url,
    status: 'open',
    createdAt: created
  };
}

export function dedupeAndCap(jobs, cap) {
  var seen = new Set();
  var out = [];
  for (var i = 0; i < jobs.length; i++) {
    var j = jobs[i];
    if (!j || seen.has(j.applyUrl)) continue;
    seen.add(j.applyUrl);
    out.push(j);
  }
  out.sort(function (a, b) {
    if (a.createdAt < b.createdAt) return 1;
    if (a.createdAt > b.createdAt) return -1;
    return 0;
  });
  return out.slice(0, cap == null ? MAX_JOBS : cap);
}

async function fetchQuery(what, appId, appKey) {
  var url = 'https://api.adzuna.com/v1/api/jobs/us/search/1' +
    '?app_id=' + encodeURIComponent(appId) +
    '&app_key=' + encodeURIComponent(appKey) +
    '&results_per_page=' + RESULTS_PER_PAGE +
    '&what=' + encodeURIComponent(what);
  var res = await fetch(url);
  if (res.status === 401 || res.status === 403) {
    throw new Error('Adzuna rejected the credentials (HTTP ' + res.status + '). Check ADZUNA_APP_ID and ADZUNA_APP_KEY.');
  }
  if (!res.ok) throw new Error('Adzuna request failed for "' + what + '" (HTTP ' + res.status + ').');
  return res.json();
}

function parseArgs(argv) {
  var out = DEFAULT_OUT, fixture = null;
  for (var i = 0; i < argv.length; i++) {
    if (argv[i] === '--out' && argv[i + 1]) out = argv[++i];
    else if (argv[i] === '--fixture' && argv[i + 1]) fixture = argv[++i];
  }
  return { out: out, fixture: fixture };
}

async function main() {
  var args = parseArgs(process.argv.slice(2));
  var byQuery = {};
  if (args.fixture) {
    byQuery = JSON.parse(readFileSync(args.fixture, 'utf8'));
    console.log('Using fixture ' + args.fixture + ' instead of the live API.');
  } else {
    var appId = process.env.ADZUNA_APP_ID;
    var appKey = process.env.ADZUNA_APP_KEY;
    if (!appId || !appKey) {
      console.log('Adzuna credentials are not set (ADZUNA_APP_ID / ADZUNA_APP_KEY). Skipping the fetch. Add the two secrets to the repo to enable real job listings.');
      return;
    }
    for (var qi = 0; qi < QUERIES.length; qi++) {
      var q = QUERIES[qi];
      try {
        var data = await fetchQuery(q.what, appId, appKey);
        var results = (data && data.results) || [];
        byQuery[q.what] = results;
        console.log('  ' + q.what + ': ' + results.length + ' listings');
      } catch (e) {
        if (String(e.message).indexOf('rejected the credentials') !== -1) throw e;
        console.warn('  ' + q.what + ': skipped (' + e.message + ')');
        byQuery[q.what] = [];
      }
      await sleep(DELAY_MS);
    }
  }
  var jobs = [];
  for (var k = 0; k < QUERIES.length; k++) {
    var query = QUERIES[k];
    var list = byQuery[query.what] || [];
    for (var i = 0; i < list.length; i++) {
      var job = normalizeJob(list[i], query.trade);
      if (job) jobs.push(job);
    }
  }
  var finalJobs = dedupeAndCap(jobs, MAX_JOBS);
  var payload = { fetchedAt: new Date().toISOString(), count: finalJobs.length, jobs: finalJobs };
  writeFileSync(args.out, JSON.stringify(payload, null, 2) + '\n');
  console.log('Wrote ' + finalJobs.length + ' jobs to ' + args.out + ' (from ' + jobs.length + ' normalized listings; duplicates removed, capped at ' + MAX_JOBS + ').');
}

var isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch(function (e) {
    console.error('Fetch failed: ' + e.message);
    process.exit(1);
  });
}
