/* Construction staffing app v1 — static prototype.
   Single-page app, hash routing, localStorage persistence. No backend.
   Work authorization is a self-attestation checkbox only. This app never
   collects SSNs, passport numbers, or ID document uploads. */
(function () {
'use strict';

/* App name. Update the logo artwork and manifest when changing the brand. */
var APP_NAME = 'FastHire';

/* ---------------- constants ---------------- */
var LS_KEY = 'staffing_app_v1';
var LS_SESSION = 'staffing_app_session';
var LS_LANG = 'staffing_app_lang';

var TRADES = [
  'Carpenter / Woodworker', 'Framer', 'Painter', 'Drywall Installer',
  'Electrician', 'Plumber', 'Roofer', 'Mason', 'Ironworker',
  'Heavy Equipment Operator', 'HVAC Technician', 'Welder',
  'Concrete Finisher', 'General Laborer'
];

var TRAINING_TYPES = [
  'OSHA 10', 'OSHA 30', 'Fall Protection', 'Scaffolding',
  'Forklift Operation', 'CPR / First Aid', 'Trade License',
  'Apprenticeship Completion', 'DOT / CDL', 'HAZWOPER', 'Other Training'
];

/* Florida cities with coordinates, for radius search */
var CITIES = {
  'Orlando': [28.5383, -81.3792], 'Kissimmee': [28.2920, -81.4078],
  'Davenport': [28.1614, -81.6014], 'Winter Park': [28.6000, -81.3392],
  'St. Cloud': [28.2479, -81.2889], 'Apopka': [28.6769, -81.5108],
  'Tampa': [27.9506, -82.4572], 'Jacksonville': [30.3322, -81.6557],
  'Miami': [25.7617, -80.1918], 'Ocala': [29.1872, -82.1401]
};

var I18N = {
  en: {
    tagline: 'Find your next construction job or crew.',
    heroSub: APP_NAME + ' connects subcontractors with construction workers. Training and work authorization are self-reported.',
    findJobs: 'Find Jobs', findWorkers: 'Find Workers', postJob: 'Post a Job',
    searchTrade: 'Trade or keyword', searchLoc: 'City or ZIP',
    searchBtn: 'Search Jobs', howItWorks: 'How it works',
    recentJobs: 'Recent Jobs', popularTrades: 'Popular trades',
    signIn: 'Sign In', signUp: 'Sign Up', signOut: 'Sign Out',
    dashboard: 'Dashboard', messages: 'Messages', admin: 'Admin',
    home: 'Home', jobs: 'Jobs', workers: 'Workers'
  },
  es: {
    tagline: 'Encuentre su próximo trabajo o equipo de construcción.',
    heroSub: APP_NAME + ' conecta a subcontratistas y trabajadores de construcción. La capacitación y autorización de trabajo son declaradas por los trabajadores.',
    findJobs: 'Buscar Trabajos', findWorkers: 'Buscar Trabajadores', postJob: 'Publicar un Trabajo',
    searchTrade: 'Oficio o palabra clave', searchLoc: 'Ciudad o código postal',
    searchBtn: 'Buscar Trabajos', howItWorks: 'Cómo funciona',
    recentJobs: 'Trabajos Recientes', popularTrades: 'Oficios Populares',
    signIn: 'Iniciar Sesión', signUp: 'Registrarse', signOut: 'Cerrar Sesión',
    dashboard: 'Panel', messages: 'Mensajes', admin: 'Admin',
    home: 'Inicio', jobs: 'Trabajos', workers: 'Trabajadores'
  }
};

/* ---------------- utils ---------------- */
function esc(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function uid(prefix) {
  return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function hashPw(s) { /* demo-grade hash only — prototype, not real security */
  var h = 5381;
  for (var i = 0; i < s.length; i++) { h = ((h << 5) + h + s.charCodeAt(i)) | 0; }
  return 'h' + (h >>> 0).toString(16);
}
function todayISO() { return new Date().toISOString().slice(0, 10); }
function fmtDate(iso) {
  if (!iso) return '—';
  var d = new Date(iso + 'T12:00:00');
  return d.toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
function money(n) { return '$' + Number(n).toLocaleString('en-US'); }
function haversineMi(a, b) {
  var R = 3958.8, toRad = Math.PI / 180;
  var dLat = (b[0] - a[0]) * toRad, dLon = (b[1] - a[1]) * toRad;
  var la1 = a[0] * toRad, la2 = b[0] * toRad;
  var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}
function cityCoords(city) {
  if (!city) return null;
  var key = Object.keys(CITIES).find(function (k) {
    return k.toLowerCase() === String(city).trim().toLowerCase();
  });
  return key ? CITIES[key] : null;
}
function withinRadius(itemCity, centerCity, radius) {
  if (!centerCity) return true;
  if (!radius) return String(itemCity || '').toLowerCase().indexOf(String(centerCity).trim().toLowerCase()) !== -1;
  var a = cityCoords(itemCity), b = cityCoords(centerCity);
  if (!a || !b) return String(itemCity || '').toLowerCase().indexOf(String(centerCity).toLowerCase()) !== -1;
  return haversineMi(a, b) <= Number(radius);
}
function certStatus(t) {
  if (!t.expiry) return { label: 'No expiry', cls: 'gray' };
  var now = todayISO();
  if (t.expiry < now) return { label: 'Expired', cls: 'red' };
  var soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  if (t.expiry <= soon) return { label: 'Expiring soon', cls: 'amber' };
  return { label: 'Valid', cls: 'green' };
}
function avgRating(userId) {
  var rs = db.reviews.filter(function (r) { return r.targetUserId === userId; });
  if (!rs.length) return null;
  var sum = rs.reduce(function (a, r) { return a + r.rating; }, 0);
  return { avg: (sum / rs.length).toFixed(1), count: rs.length };
}
function stars(n) {
  var out = '';
  for (var i = 1; i <= 5; i++) out += i <= Math.round(n) ? '★' : '☆';
  return out;
}

/* ---------------- store ---------------- */
var store = {
  get: function (k, fb) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; }
    catch (e) { return fb; }
  },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

function emptyDB() {
  return { users: [], jobs: [], applications: [], threads: [], reviews: [],
           favorites: [], alerts: [], seeded: false };
}

function seedDB() {
  var db0 = emptyDB();
  function W(o) {
    o.role = 'worker'; o.sample = true; o.createdAt = '2026-11-20';
    o.trades = o.trades || { primary: o.trade, secondary: [] };
    o.training = o.training || []; o.history = o.history || []; o.references = o.references || [];
    o.availability = o.availability || 'now';
    db0.users.push(o); return o;
  }
  function E(o) {
    o.role = 'employer'; o.sample = true; o.createdAt = '2026-11-18';
    db0.users.push(o); return o;
  }
  function T(type, issuer, earned, expiry) {
    return { id: uid('tr'), type: type, issuer: issuer, earned: earned, expiry: expiry || '' };
  }

  var e1 = E({ id: 'u_emp1', name: 'Mike Rivera', email: 'employer@demo.com', passHash: hashPw('demo1234'),
    phone: '(407) 555-0142', city: 'Orlando', state: 'FL', zip: '32801',
    company: 'Orlando Build Group', companyTrade: 'General Contractor', companySize: '11-50 employees',
    about: 'General contractor building commercial and residential projects across Central Florida since 2012.' });
  var e2 = E({ id: 'u_emp2', name: 'Sandra Lopez', email: 'sandra@centralflframing.com', passHash: hashPw('demo1234'),
    phone: '(863) 555-0188', city: 'Davenport', state: 'FL', zip: '33837',
    company: 'Central Florida Framing Co.', companyTrade: 'Framing', companySize: '11-50 employees',
    about: 'Framing subcontractor for single-family and townhome communities in the Orlando area.' });
  var e3 = E({ id: 'u_emp3', name: 'Tom Baker', email: 'tom@sunshinepd.com', passHash: hashPw('demo1234'),
    phone: '(407) 555-0119', city: 'Kissimmee', state: 'FL', zip: '34741',
    company: 'Sunshine Painting & Drywall', companyTrade: 'Painting & Drywall', companySize: '1-10 employees',
    about: 'Painting and drywall crew serving commercial build-outs and apartment projects.' });

  W({ id: 'u_w1', name: 'Marcus Johnson', email: 'marcus.j@example.com', passHash: hashPw('demo1234'),
    phone: '(407) 555-0101', city: 'Orlando', state: 'FL', zip: '32805', radius: 25,
    trade: 'Carpenter / Woodworker', trades: { primary: 'Carpenter / Woodworker', secondary: ['Framer'] },
    experienceYears: 12, payType: 'hourly', payMin: 26, payMax: 30, workAuthorized: true, authDate: '2026-11-20',
    training: [T('OSHA 30', 'OSHA', '2024-03-10', '2029-03-10'), T('Fall Protection', 'ABC Safety', '2025-06-01', '2027-06-01')],
    history: [{ employer: 'Orlando Build Group', role: 'Lead Carpenter', start: '2021-02', end: '2026-10' }],
    references: [{ name: 'Mike Rivera', phone: '(407) 555-0142' }] });
  W({ id: 'u_w2', name: 'Elena Rodriguez', email: 'worker@demo.com', passHash: hashPw('demo1234'),
    phone: '(407) 555-0102', city: 'Kissimmee', state: 'FL', zip: '34741', radius: 30,
    trade: 'Painter', trades: { primary: 'Painter', secondary: ['Drywall Installer'] },
    experienceYears: 8, payType: 'hourly', payMin: 22, payMax: 26, workAuthorized: true, authDate: '2026-11-19',
    training: [T('OSHA 10', 'OSHA', '2023-05-15', '2028-05-15'), T('Scaffolding', 'ABC Safety', '2025-01-20', '2027-01-20')],
    history: [{ employer: 'Sunshine Painting & Drywall', role: 'Painter', start: '2022-04', end: '2026-11' }] });
  W({ id: 'u_w3', name: 'James Carter', email: 'james.c@example.com', passHash: hashPw('demo1234'),
    phone: '(863) 555-0103', city: 'Davenport', state: 'FL', zip: '33837', radius: 40,
    trade: 'Framer', trades: { primary: 'Framer', secondary: ['Carpenter / Woodworker'] },
    experienceYears: 15, payType: 'hourly', payMin: 28, payMax: 32, workAuthorized: true, authDate: '2026-11-18',
    training: [T('OSHA 30', 'OSHA', '2023-08-12', '2028-08-12'), T('Fall Protection', 'ABC Safety', '2025-09-05', '2027-09-05')],
    history: [{ employer: 'Central Florida Framing Co.', role: 'Framer', start: '2019-01', end: '2026-11' }] });
  W({ id: 'u_w4', name: 'Sofia Martinez', email: 'sofia.m@example.com', passHash: hashPw('demo1234'),
    phone: '(407) 555-0104', city: 'Orlando', state: 'FL', zip: '32806', radius: 20,
    trade: 'Drywall Installer', trades: { primary: 'Drywall Installer', secondary: [] },
    experienceYears: 6, payType: 'hourly', payMin: 20, payMax: 24, workAuthorized: true, authDate: '2026-11-21',
    training: [T('OSHA 10', 'OSHA', '2024-02-11', '2029-02-11')],
    history: [{ employer: 'Sunshine Painting & Drywall', role: 'Drywall Installer', start: '2023-06', end: '2026-10' }] });
  W({ id: 'u_w5', name: 'David Thompson', email: 'david.t@example.com', passHash: hashPw('demo1234'),
    phone: '(813) 555-0105', city: 'Tampa', state: 'FL', zip: '33602', radius: 50,
    trade: 'Electrician', trades: { primary: 'Electrician', secondary: [] },
    experienceYears: 10, payType: 'hourly', payMin: 34, payMax: 40, workAuthorized: true, authDate: '2026-11-17',
    training: [T('Trade License', 'Florida DBPR', '2020-04-01', '2027-04-01'), T('OSHA 30', 'OSHA', '2023-11-02', '2028-11-02')],
    history: [{ employer: 'BrightPath Electrical', role: 'Journeyman Electrician', start: '2018-03', end: '2026-09' }] });
  W({ id: 'u_w6', name: 'Carlos Mendez', email: 'carlos.m@example.com', passHash: hashPw('demo1234'),
    phone: '(407) 555-0106', city: 'Orlando', state: 'FL', zip: '32807', radius: 25,
    trade: 'Plumber', trades: { primary: 'Plumber', secondary: [] },
    experienceYears: 9, payType: 'hourly', payMin: 32, payMax: 38, workAuthorized: true, authDate: '2026-11-16',
    training: [T('Trade License', 'Florida DBPR', '2021-06-15', '2027-06-15'), T('OSHA 10', 'OSHA', '2024-09-09', '2029-09-09')],
    history: [{ employer: 'Orlando Plumbing Pros', role: 'Plumber', start: '2020-01', end: '2026-10' }] });
  W({ id: 'u_w7', name: 'Angela Brooks', email: 'angela.b@example.com', passHash: hashPw('demo1234'),
    phone: '(904) 555-0107', city: 'Jacksonville', state: 'FL', zip: '32202', radius: 30,
    trade: 'Roofer', trades: { primary: 'Roofer', secondary: ['General Laborer'] },
    experienceYears: 7, payType: 'hourly', payMin: 24, payMax: 28, workAuthorized: true, authDate: '2026-11-15',
    training: [T('Fall Protection', 'ABC Safety', '2025-04-18', '2027-04-18'), T('OSHA 10', 'OSHA', '2023-07-07', '2028-07-07')],
    history: [{ employer: 'First Coast Roofing', role: 'Roofer', start: '2021-05', end: '2026-11' }] });
  W({ id: 'u_w8', name: 'Robert Chen', email: 'robert.c@example.com', passHash: hashPw('demo1234'),
    phone: '(305) 555-0108', city: 'Miami', state: 'FL', zip: '33101', radius: 20,
    trade: 'Mason', trades: { primary: 'Mason', secondary: ['Concrete Finisher'] },
    experienceYears: 11, payType: 'hourly', payMin: 25, payMax: 29, workAuthorized: true, authDate: '2026-11-14',
    training: [T('OSHA 30', 'OSHA', '2022-12-01', '2027-12-01')],
    history: [{ employer: 'South Florida Masonry', role: 'Mason', start: '2017-08', end: '2026-08' }] });
  W({ id: 'u_w9', name: 'Tyrone Williams', email: 'tyrone.w@example.com', passHash: hashPw('demo1234'),
    phone: '(407) 555-0109', city: 'Orlando', state: 'FL', zip: '32808', radius: 40,
    trade: 'Heavy Equipment Operator', trades: { primary: 'Heavy Equipment Operator', secondary: ['General Laborer'] },
    experienceYears: 13, payType: 'hourly', payMin: 30, payMax: 34, workAuthorized: true, authDate: '2026-11-13',
    training: [T('DOT / CDL', 'Florida DHSMV', '2019-05-20', '2027-05-20'), T('OSHA 10', 'OSHA', '2024-01-14', '2029-01-14')],
    history: [{ employer: 'Central Florida Site Work', role: 'Equipment Operator', start: '2016-06', end: '2026-10' }] });
  W({ id: 'u_w10', name: 'Maria Gonzalez', email: 'maria.g@example.com', passHash: hashPw('demo1234'),
    phone: '(407) 555-0110', city: 'Kissimmee', state: 'FL', zip: '34743', radius: 15,
    trade: 'General Laborer', trades: { primary: 'General Laborer', secondary: ['Painter'] },
    experienceYears: 3, payType: 'hourly', payMin: 17, payMax: 20, workAuthorized: true, authDate: '2026-11-22',
    training: [T('OSHA 10', 'OSHA', '2025-10-03', '2030-10-03')],
    history: [{ employer: 'Sunshine Painting & Drywall', role: 'Laborer', start: '2024-11', end: '2026-11' }] });
  W({ id: 'u_w11', name: 'Kevin O\u2019Brien', email: 'kevin.o@example.com', passHash: hashPw('demo1234'),
    phone: '(813) 555-0111', city: 'Tampa', state: 'FL', zip: '33607', radius: 35,
    trade: 'Ironworker', trades: { primary: 'Ironworker', secondary: ['Welder'] },
    experienceYears: 8, payType: 'hourly', payMin: 29, payMax: 33, workAuthorized: true, authDate: '2026-11-12',
    training: [T('Forklift Operation', 'ABC Safety', '2023-06-01', '2026-09-01'),
               T('OSHA 30', 'OSHA', '2024-04-22', '2029-04-22')],
    history: [{ employer: 'Bay Area Steel', role: 'Ironworker', start: '2020-09', end: '2026-10' }] });
  W({ id: 'u_w12', name: 'Ana Lucia Torres', email: 'ana.t@example.com', passHash: hashPw('demo1234'),
    phone: '(407) 555-0112', city: 'Orlando', state: 'FL', zip: '32803', radius: 25,
    trade: 'Painter', trades: { primary: 'Painter', secondary: [] },
    experienceYears: 5, payType: 'hourly', payMin: 21, payMax: 25, workAuthorized: true, authDate: '2026-11-11',
    training: [T('OSHA 30', 'OSHA', '2024-08-19', '2029-08-19'), T('CPR / First Aid', 'Red Cross', '2025-11-02', '2026-12-20')],
    history: [{ employer: 'Orlando Build Group', role: 'Painter', start: '2023-03', end: '2026-09' }] });

  db0.users.push({ id: 'u_admin', role: 'admin', name: 'Site Admin', email: 'admin@demo.com',
    passHash: hashPw('demo1234'), phone: '', city: 'Orlando', state: 'FL', zip: '', sample: true, createdAt: '2026-11-18' });

  function J(o) {
    o.sample = true; o.status = o.status || 'open'; o.createdAt = o.createdAt || '2026-11-25';
    db0.jobs.push(o); return o;
  }
  J({ id: 'j1', employerId: 'u_emp1', title: 'Painters Needed — Commercial Office Build-Out',
    trade: 'Painter', workersNeeded: 4, city: 'Orlando', state: 'FL', zip: '32801',
    startDate: '2026-12-08', duration: '3 months', payRate: 26, payType: 'hourly',
    certsRequired: ['OSHA 10'], authRequired: true,
    description: 'Interior painting for a 40,000 sq ft office build-out in downtown Orlando. Prep, prime, and two coats. Must be comfortable on lifts and scaffolding. Day shift, Monday to Friday.' });
  J({ id: 'j2', employerId: 'u_emp2', title: 'Framers — Single-Family Homes',
    trade: 'Framer', workersNeeded: 6, city: 'Davenport', state: 'FL', zip: '33837',
    startDate: '2026-12-15', duration: '6 months', payRate: 30, payType: 'hourly',
    certsRequired: ['OSHA 30', 'Fall Protection'], authRequired: true,
    description: 'Framing crew for a 60-home community in Davenport. Walls, floors, roof trusses. Bring your own nail gun and tool belt. Work is steady through spring.' });
  J({ id: 'j3', employerId: 'u_emp1', title: 'Carpenter — Custom Woodwork & Trim',
    trade: 'Carpenter / Woodworker', workersNeeded: 2, city: 'Winter Park', state: 'FL', zip: '32789',
    startDate: '2026-12-10', duration: '2 months', payRate: 28, payType: 'hourly',
    certsRequired: [], authRequired: true,
    description: 'Finish carpentry for a custom home in Winter Park: crown molding, built-ins, and stair trim. Detail work. Portfolio or photos of past work appreciated.' });
  J({ id: 'j4', employerId: 'u_emp1', title: 'Licensed Electrician — Retail Fit-Out',
    trade: 'Electrician', workersNeeded: 2, city: 'Orlando', state: 'FL', zip: '32819',
    startDate: '2026-12-14', duration: '6 weeks', payRate: 38, payType: 'hourly',
    certsRequired: ['Trade License'], authRequired: true,
    description: 'Electrical rough-in and trim for a retail space near International Drive. Must hold a valid Florida electrical license. Conduit, panels, and lighting.' });
  J({ id: 'j5', employerId: 'u_emp3', title: 'Drywall Installers — Apartment Complex',
    trade: 'Drywall Installer', workersNeeded: 5, city: 'Kissimmee', state: 'FL', zip: '34741',
    startDate: '2026-12-07', duration: '4 months', payRate: 23, payType: 'hourly',
    certsRequired: ['OSHA 10'], authRequired: false,
    description: 'Hang and finish drywall across 120 units in a new apartment complex. Piece rate available for experienced finishers. Tools provided on site.' });
  J({ id: 'j6', employerId: 'u_emp2', title: 'Roofer — Re-Roof Housing Development',
    trade: 'Roofer', workersNeeded: 3, city: 'St. Cloud', state: 'FL', zip: '34769',
    startDate: '2027-01-05', duration: '2 months', payRate: 26, payType: 'hourly',
    certsRequired: ['Fall Protection'], authRequired: true,
    description: 'Tear-off and re-roof of 18 townhomes. Shingle work, must be comfortable at heights and in Florida heat. Fall protection gear required.' });
  J({ id: 'j7', employerId: 'u_emp1', title: 'Heavy Equipment Operator — Site Work',
    trade: 'Heavy Equipment Operator', workersNeeded: 2, city: 'Orlando', state: 'FL', zip: '32824',
    startDate: '2026-12-09', duration: '3 months', payRate: 32, payType: 'hourly',
    certsRequired: ['DOT / CDL'], authRequired: true, status: 'filled',
    description: 'Excavator and dozer work for a commercial site pad. CDL required. Position filled — listed here as an example of a closed posting.' });
  J({ id: 'j8', employerId: 'u_emp3', title: 'General Laborers — Warehouse Build',
    trade: 'General Laborer', workersNeeded: 8, city: 'Tampa', state: 'FL', zip: '33610',
    startDate: '2026-12-16', duration: '5 months', payRate: 19, payType: 'hourly',
    certsRequired: [], authRequired: false,
    description: 'General labor for a warehouse build in Tampa: site cleanup, material handling, assisting trades. No experience needed, OSHA 10 is a plus.' });

  db0.applications.push(
    { id: 'a1', jobId: 'j1', workerId: 'u_w2', employerId: 'u_emp1', status: 'shortlisted',
      message: 'I have 8 years of commercial painting experience and my OSHA 10. Available to start Dec 8.', createdAt: '2026-11-28' },
    { id: 'a2', jobId: 'j1', workerId: 'u_w12', employerId: 'u_emp1', status: 'applied',
      message: 'Painter with 5 years experience, OSHA 30, available now.', createdAt: '2026-11-30' },
    { id: 'a3', jobId: 'j2', workerId: 'u_w3', employerId: 'u_emp2', status: 'viewed',
      message: '15 years framing, OSHA 30 and fall protection current. I live in Davenport.', createdAt: '2026-11-29' }
  );
  db0.threads.push({ id: 't1', jobId: 'j1', workerId: 'u_w2', employerId: 'u_emp1', sample: true,
    messages: [
      { from: 'u_emp1', text: 'Hi Elena, thanks for applying. Can you start Monday Dec 8 at 7am?', at: '2026-11-29 09:12' },
      { from: 'u_w2', text: 'Yes, Monday 7am works for me. I will bring my own sprayer and brushes.', at: '2026-11-29 10:04' }
    ] });
  db0.reviews.push({ id: 'r1', targetUserId: 'u_w2', authorId: 'u_emp1', jobId: 'j1', rating: 5,
    text: 'Elena is reliable, clean work, and on time every day. Would hire again.', at: '2026-11-30', sample: true });
  db0.alerts.push({ id: 'al1', workerId: 'u_w2', trade: 'Painter', location: 'Orlando', sample: true });
  db0.seeded = true;
  return db0;
}

var db = store.get(LS_KEY, null);
if (!db) { db = seedDB(); store.set(LS_KEY, db); }
function saveDB() { store.set(LS_KEY, db); }

/* ---------------- session / auth ---------------- */
var session = store.get(LS_SESSION, null);
function currentUser() {
  if (!session) return null;
  return db.users.find(function (u) { return u.id === session.userId; }) || null;
}
function login(email, password) {
  var u = db.users.find(function (x) { return x.email.toLowerCase() === String(email).toLowerCase().trim(); });
  if (!u || u.passHash !== hashPw(password)) return null;
  session = { userId: u.id };
  store.set(LS_SESSION, session);
  return u;
}
function logout() { session = null; store.set(LS_SESSION, null); }
function findUser(id) { return db.users.find(function (u) { return u.id === id; }); }
function findJob(id) {
  var j = db.jobs.find(function (x) { return x.id === id; });
  if (j) return j;
  return externalJobs.find(function (x) { return x.id === id; }) || null;
}
function employerOf(job) { return findUser(job.employerId); }

/* ---------------- external jobs (real listings via jobs.json) ---------------- */
/* Real listings are fetched once a day by a GitHub Action (Adzuna API) into
   jobs.json at the repo root. They live only in memory, never in
   localStorage, so they are never saved as user data and the admin
   sample-data tools can never delete them. If jobs.json is missing or the
   fetch fails, the board falls back to local and sample jobs silently. */
var externalJobs = [];
function isValidExternalJob(j) {
  return !!(j && typeof j.id === 'string' && typeof j.title === 'string' &&
    typeof j.applyUrl === 'string' && j.external === true);
}
function setExternalJobs(list) {
  if (!Array.isArray(list)) return;
  externalJobs = list.filter(isValidExternalJob).slice(0, 300);
}
function getExternalJobs() { return externalJobs; }
function loadExternalJobs() {
  if (typeof fetch === 'undefined') return;
  fetch('jobs.json', { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error('no jobs file'); return r.json(); })
    .then(function (data) {
      if (!data || !Array.isArray(data.jobs)) return;
      var before = externalJobs.length;
      setExternalJobs(data.jobs);
      if (externalJobs.length !== before) {
        var r = parseHash();
        if (!r.segs.length || r.segs[0] === 'jobs') render();
      }
    })
    .catch(function () { /* no jobs.json yet: local jobs only, no error shown */ });
}

/* ---------------- language ---------------- */
var lang = store.get(LS_LANG, 'en');
if (I18N[lang] === undefined) lang = 'en';
function t(key) { return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key; }
var SPANISH_TEXT = {
  'Free jobsite learning': 'Aprendizaje gratuito para la obra',
  'Build safety awareness, one short lesson at a time.': 'Aprenda sobre seguridad con lecciones breves.',
  'Awareness only.': 'Solo para concientización.',
  'This activity is not OSHA 10, a certification, or a substitute for employer-provided or site-specific training. Video viewing and identity are not verified. Progress stays on this device.': 'Esta actividad no es OSHA 10 ni una certificación y no reemplaza la capacitación del empleador o de la obra. No se verifica la identidad ni la reproducción del video. El progreso se guarda en este dispositivo.',
  'Fall awareness: leading edges': 'Prevención de caídas: bordes de trabajo',
  'This OSHA video includes a simulated fatal incident that some viewers may find upsetting.': 'Este video de OSHA incluye una simulación de un accidente mortal que puede resultar perturbadora.',
  'Read the OSHA transcript': 'Leer la transcripción de OSHA',
  'open the OSHA video page': 'abrir la página del video de OSHA',
  'Knowledge check': 'Compruebe sus conocimientos',
  'Answer all four correctly to earn the badge. You can try again.': 'Responda correctamente las cuatro preguntas para ganar la insignia. Puede intentarlo de nuevo.',
  '1. What should you do when you find an unprotected fall hazard?': '1. ¿Qué debe hacer si encuentra un riesgo de caída sin protección?',
  'Stop and report it so appropriate protection can be put in place.': 'Detenerse y avisar para que se instale la protección adecuada.',
  'Continue carefully without protection.': 'Continuar con cuidado sin protección.',
  '2. Which is an example of a fall protection system?': '2. ¿Cuál es un ejemplo de un sistema de protección contra caídas?',
  'A guardrail system.': 'Un sistema de barandillas.',
  'A warning to be careful by itself.': 'Una advertencia de tener cuidado por sí sola.',
  '3. Who must select and provide required fall protection for employees?': '3. ¿Quién debe seleccionar y proporcionar la protección contra caídas requerida para los empleados?',
  'The employer.': 'El empleador.',
  'Each worker must purchase it independently.': 'Cada trabajador debe comprarla por su cuenta.',
  '4. Does this quiz replace required jobsite-specific safety training?': '4. ¿Este cuestionario reemplaza la capacitación de seguridad requerida para la obra?',
  'No. Follow your employer’s site-specific training and procedures.': 'No. Siga la capacitación y los procedimientos de su empleador para la obra.',
  'Yes. A quiz badge replaces all required training.': 'Sí. Una insignia reemplaza toda la capacitación requerida.',
  'Check my answers': 'Revisar mis respuestas',
  'Sign in as a worker to save a quiz badge on this device.': 'Inicie sesión como trabajador para guardar una insignia en este dispositivo.',
  'OSHA 10 & 30 study flashcards': 'Tarjetas de estudio para OSHA 10 y 30',
  'Practice general construction safety concepts. These cards are not an official OSHA course, exam, or completion card. OSHA 30 also covers supervisory responsibilities; use an authorized provider for the full course.': 'Practique conceptos generales de seguridad en construcción. Estas tarjetas no son un curso, examen ni tarjeta de finalización oficial de OSHA. OSHA 30 también cubre responsabilidades de supervisión; use un proveedor autorizado para el curso completo.',
  'Learn about OSHA Outreach training': 'Conozca la capacitación Outreach de OSHA',
  'My Dashboard': 'Mi panel', 'My Applications': 'Mis solicitudes', 'My Profile': 'Mi perfil', 'Training': 'Capacitación', 'Job Alerts': 'Alertas de trabajo', 'My Reviews': 'Mis reseñas',
  'Explore free learning': 'Explorar aprendizaje gratuito',
  'Quiz badges are awareness activities, not certifications. Progress is stored only on this device.': 'Las insignias son actividades de concientización, no certificaciones. El progreso se guarda solo en este dispositivo.',
  'What should you do if you see an unprotected fall hazard?': '¿Qué debe hacer si ve un riesgo de caída sin protección?',
  'Stop, keep clear, and report it so appropriate protection can be put in place.': 'Deténgase, manténgase alejado y avise para que se instale la protección adecuada.',
  'Name three types of fall protection systems.': 'Nombre tres tipos de sistemas de protección contra caídas.',
  'Guardrails, safety nets, and personal fall arrest systems. The right system depends on the work and site.': 'Barandillas, redes de seguridad y sistemas personales de detención de caídas. El sistema adecuado depende del trabajo y la obra.',
  'What should you do before working near moving equipment?': '¿Qué debe hacer antes de trabajar cerca de maquinaria en movimiento?',
  'Follow the site traffic plan, stay clear of equipment and blind spots, and communicate with the operator.': 'Siga el plan de tránsito de la obra, aléjese de la maquinaria y sus puntos ciegos y comuníquese con el operador.',
  'What should you do before working near overhead power lines?': '¿Qué debe hacer antes de trabajar cerca de líneas eléctricas aéreas?',
  'Identify the hazard and follow the employer’s procedures and required safe clearances; never assume a line is de-energized.': 'Identifique el peligro y siga los procedimientos y distancias de seguridad requeridas; nunca suponga que una línea está desenergizada.',
  'Who is responsible for providing required safety training?': '¿Quién es responsable de proporcionar la capacitación de seguridad requerida?',
  'The employer is responsible for required training and must ensure workers understand it.': 'El empleador es responsable de la capacitación requerida y debe asegurarse de que los trabajadores la entiendan.',
  'What should a supervisor do when a hazard is reported?': '¿Qué debe hacer un supervisor cuando se informa de un peligro?',
  'Make sure workers are protected, arrange for the hazard to be addressed, and follow up using site procedures.': 'Asegurar que los trabajadores estén protegidos, gestionar la corrección del peligro y dar seguimiento según los procedimientos de la obra.'
};
if (typeof window !== 'undefined' && window.HIREME_ES) Object.assign(SPANISH_TEXT, window.HIREME_ES);
function translateLearningText(root) {
  if (lang !== 'es') return;
  var walker = document.createTreeWalker(root, 4);
  var node;
  while ((node = walker.nextNode())) {
    var text = node.nodeValue, trimmed = text.trim();
    if (SPANISH_TEXT[trimmed]) {
      if (node.parentElement && node.parentElement.tagName === 'OPTION' && !node.parentElement.hasAttribute('value')) node.parentElement.value = trimmed;
      node.nodeValue = text.replace(trimmed, SPANISH_TEXT[trimmed]);
    }
  }
  root.querySelectorAll('[placeholder],[aria-label]').forEach(function (el) {
    ['placeholder', 'aria-label'].forEach(function (attr) {
      var value = el.getAttribute(attr);
      if (value && SPANISH_TEXT[value]) el.setAttribute(attr, SPANISH_TEXT[value]);
    });
  });
}

/* ---------------- search logic (pure, testable) ---------------- */
/* Minimum-pay filter. Local jobs have an hourly payRate. External jobs
   only have the salary as listed, usually annual, so the filter uses a
   rough annual-to-hourly estimate (salary / 2080) for filtering only.
   The app never shows that estimate as an hourly rate. A job with no pay
   info passes the filter, since its pay is unknown, not below the minimum. */
function payMeetsMin(j, minPay) {
  if (typeof j.payRate === 'number' && j.payRate > 0) return j.payRate >= minPay;
  if (j.salaryType === 'annual' && typeof j.salaryMin === 'number') return (j.salaryMin / 2080) >= minPay;
  if (j.salaryType === 'hourly' && typeof j.salaryMin === 'number') return j.salaryMin >= minPay;
  return true;
}
function searchJobs(f) {
  f = f || {};
  return db.jobs.concat(externalJobs).filter(function (j) {
    if (f.status && j.status !== f.status) return false;
    if (f.trade && j.trade !== f.trade) return false;
    if (f.keyword) {
      var hay = (j.title + ' ' + j.description + ' ' + j.trade + ' ' + j.city + ' ' + (j.company || '')).toLowerCase();
      if (hay.indexOf(f.keyword.toLowerCase()) === -1) return false;
    }
    if (f.location && !matchesLocation(j, f.location, f.radius)) return false;
    if (f.minPay && !payMeetsMin(j, Number(f.minPay))) return false;
    if (f.authOnly && !j.authRequired) return false;
    return true;
  }).sort(function (a, b) { return b.createdAt < a.createdAt ? -1 : 1; });
}
function searchWorkers(f) {
  f = f || {};
  return db.users.filter(function (u) {
    if (u.role !== 'worker') return false;
    if (f.trade) {
      var trades = [u.trades.primary].concat(u.trades.secondary || []);
      if (trades.indexOf(f.trade) === -1) return false;
    }
    if (f.keyword) {
      var hay = (u.name + ' ' + u.trade + ' ' + u.city + ' ' + (u.trades.secondary || []).join(' ')).toLowerCase();
      if (hay.indexOf(f.keyword.toLowerCase()) === -1) return false;
    }
    if (f.location && !matchesLocation(u, f.location, f.radius)) return false;
    if (f.cert && !u.training.some(function (x) { return x.type === f.cert; })) return false;
    if (f.availability && u.availability !== f.availability) return false;
    if (f.minExp && (u.experienceYears || 0) < Number(f.minExp)) return false;
    if (f.authorizedOnly && !u.workAuthorized) return false;
    return true;
  }).sort(function (a, b) { return (b.experienceYears || 0) - (a.experienceYears || 0); });
}
function matchesLocation(item, query, radius) {
  var term = String(query || '').trim().toLowerCase();
  if (!term) return true;
  var city = String(item.city || '').toLowerCase();
  var state = String(item.state || '').toLowerCase();
  var zip = String(item.zip || '').toLowerCase();
  if (/^\d/.test(term)) return !!zip && zip.indexOf(term) === 0;
  if (term === state && state) return true;
  if ((city + ', ' + state) === term || city.indexOf(term) !== -1) return true;
  return !!radius && withinRadius(item.city, term, radius);
}
function createUser(data) {
  if (db.users.some(function (u) { return u.email.toLowerCase() === data.email.toLowerCase().trim(); })) {
    return { error: 'That email is already registered. Try signing in.' };
  }
  var u = { id: uid('u'), role: data.role, name: data.name, email: data.email.trim(),
    passHash: hashPw(data.password), phone: data.phone || '', city: data.city || '',
    state: data.state || 'FL', zip: data.zip || '', createdAt: todayISO(), sample: false };
  if (data.role === 'worker') {
    u.radius = Number(data.radius) || 25;
    u.trade = data.trade;
    u.trades = { primary: data.trade, secondary: [] };
    u.experienceYears = Number(data.experienceYears) || 0;
    u.payType = 'hourly'; u.payMin = Number(data.payMin) || 0; u.payMax = Number(data.payMax) || 0;
    u.availability = 'now'; u.availableFrom = '';
    u.workAuthorized = !!data.workAuthorized;
    u.authDate = u.workAuthorized ? todayISO() : '';
    u.training = []; u.history = []; u.references = [];
  } else if (data.role === 'employer') {
    u.company = data.company; u.companyTrade = data.companyTrade || '';
    u.companySize = data.companySize || ''; u.about = data.about || '';
  }
  db.users.push(u); saveDB();
  return { user: u };
}
function createJob(employerId, data) {
  var j = { id: uid('j'), employerId: employerId, title: data.title, trade: data.trade,
    workersNeeded: Number(data.workersNeeded) || 1, city: data.city, state: data.state || 'FL',
    zip: data.zip || '', startDate: data.startDate, duration: data.duration,
    payRate: Number(data.payRate) || 0, payType: 'hourly',
    certsRequired: data.certsRequired || [], authRequired: !!data.authRequired,
    description: data.description, status: 'open', createdAt: todayISO(), sample: false };
  db.jobs.push(j); saveDB();
  return j;
}
function applyToJob(jobId, workerId, message) {
  var job = findJob(jobId);
  if (!job) return { error: 'Job not found.' };
  if (job.external) return { error: 'This is an external posting. Apply on Adzuna instead.' };
  if (job.status !== 'open') return { error: 'This job is no longer open.' };
  if (db.applications.some(function (a) { return a.jobId === jobId && a.workerId === workerId; })) {
    return { error: 'You already applied to this job.' };
  }
  var a = { id: uid('a'), jobId: jobId, workerId: workerId, employerId: job.employerId,
    status: 'applied', message: message || '', createdAt: todayISO() };
  db.applications.push(a); saveDB();
  return { application: a };
}
function deleteSampleData() {
  var before = { users: db.users.length, jobs: db.jobs.length };
  db.users = db.users.filter(function (u) { return !u.sample; });
  db.jobs = db.jobs.filter(function (j) { return !j.sample; });
  db.applications = db.applications.filter(function (a) {
    return findJob(a.jobId) && findUser(a.workerId);
  });
  db.threads = db.threads.filter(function (x) { return !x.sample; });
  db.reviews = db.reviews.filter(function (r) { return !r.sample; });
  db.alerts = db.alerts.filter(function (a) { return !a.sample; });
  db.favorites = db.favorites.filter(function (f) { return findUser(f.workerId); });
  db.seeded = false;
  if (session) {
    var u = currentUser();
    if (!u) { session = null; store.set(LS_SESSION, null); }
  }
  saveDB();
  return before;
}

/* ---------------- branding ---------------- */
function logoHtml() {
  var m = APP_NAME.match(/^(.*?)([A-Z][a-z]*)$/);
  if (m && m[1]) return esc(m[1]) + '<span>' + esc(m[2]) + '</span>';
  return esc(APP_NAME);
}
function applyBranding() {
  if (typeof document === 'undefined') return;
  document.title = APP_NAME + ' — Construction Jobs & Workers';
  var logo = document.getElementById('appLogo');
  if (logo) logo.setAttribute('aria-label', APP_NAME + (lang === 'es' ? ', inicio' : ' home'));
  var els = document.querySelectorAll('.app-name');
  for (var i = 0; i < els.length; i++) els[i].textContent = APP_NAME;
}

/* ---------------- UI state ---------------- */
var flash = null;
var ui = {
  jobFilter: {}, workerFilter: {},
  wTab: 'applications', eTab: 'jobs', aTab: 'overview', empJobSel: '', videoFilter: { query: '', category: '', status: '' }
};
function setFlash(msg, type) { flash = { msg: msg, type: type || 'info' }; }

/* ---------------- shell / router ---------------- */
function parseHash() {
  var h = (typeof location !== 'undefined' ? location.hash : '') || '';
  h = h.replace(/^#/, '');
  var parts = h.split('?');
  var segs = parts[0].split('/').filter(function (s) { return s !== ''; });
  var query = {};
  if (parts[1]) {
    parts[1].split('&').forEach(function (kv) {
      var p = kv.split('=');
      query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
  }
  return { segs: segs, query: query };
}
function go(h) { if (typeof location !== 'undefined') location.hash = h; }
function requireRole(u, role) { return !!(u && u.role === role); }

function renderChrome() {
  var u = currentUser();
  var nav = document.getElementById('mainNav');
  var authArea = document.getElementById('authArea');
  var r = parseHash();
  var cur = r.segs[0] || '';
  var links = [['#/', t('home'), '']];
  if (!u || u.role !== 'employer') links.push(['#/jobs', t('jobs'), 'jobs']);
  if (!u || u.role !== 'worker') links.push(['#/workers', t('workers'), 'workers']);
  links.push(['#/learn', lang === 'es' ? 'Aprender' : 'Free learning', 'learn']);
  if (!u || u.role === 'employer' || u.role === 'admin') links.push(['#/pricing', lang === 'es' ? 'Planes' : 'Pricing', 'pricing']);
  if (u && u.role === 'worker') links.push(['#/dashboard', t('dashboard'), 'dashboard']);
  if (u && u.role === 'employer') links.push(['#/employer', t('dashboard'), 'employer']);
  if (u && u.role === 'admin') links.push(['#/admin', t('admin'), 'admin']);
  if (u) links.push(['#/messages', t('messages'), 'messages']);
  if (!u) links.push(['#/login', t('signIn'), 'login']);
  nav.innerHTML = links.map(function (l) {
    return '<a href="' + l[0] + '" class="' + (cur === l[2] ? 'active' : '') + '">' + esc(l[1]) + '</a>';
  }).join('');
  if (u) {
    authArea.innerHTML = '<span class="small">Hi, ' + esc(u.name.split(' ')[0]) + '</span> ' +
      '<a class="auth" href="#/" onclick="return App.logout(event)">' + esc(t('signOut')) + '</a>';
  } else {
    authArea.innerHTML = '<a class="auth" href="#/login">' + esc(t('signIn')) + '</a> &nbsp;·&nbsp; ' +
      '<a class="auth" href="#/signup">' + esc(t('signUp')) + '</a>';
  }
  var lt = document.getElementById('langToggle');
  if (lt) {
    lt.textContent = lang === 'en' ? 'Español' : 'English';
    lt.setAttribute('aria-label', lang === 'en' ? 'Cambiar a español' : 'Switch to English');
  }
  document.documentElement.lang = lang;
  var install = document.getElementById('installButton');
  if (install) install.textContent = lang === 'es' ? 'Añadir a inicio' : 'Add to home screen';
  document.querySelector('.skip-link').textContent = lang === 'es' ? 'Ir al contenido' : 'Skip to content';
  document.querySelector('.mainnav').setAttribute('aria-label', lang === 'es' ? 'Navegación principal' : 'Main navigation');
  document.querySelector('footer .container').innerHTML = lang === 'es'
    ? '<p><strong>' + esc(APP_NAME) + '</strong> — un mercado laboral para los oficios de la construcción.</p><p>La autorización laboral es una declaración del trabajador. Los empleadores deben realizar su propia verificación I-9 después de contratar. ' + esc(APP_NAME) + ' nunca recopila números de Seguro Social, números de pasaporte ni documentos de identidad.</p><p class="small">Prototipo: los datos se guardan solo en este navegador. Sin pagos ni verificaciones de antecedentes.</p>'
    : '<p><strong>' + esc(APP_NAME) + '</strong> — a job marketplace for the construction trades.</p><p>Work authorization is a worker’s own statement. Employers must complete their own I-9 verification after hiring. ' + esc(APP_NAME) + ' never collects Social Security numbers, passport numbers, or ID documents.</p><p class="small">Prototype: data is stored only in this browser. No payments or background checks.</p>';
}

function render() {
  if (typeof document === 'undefined') return;
  applyBranding();
  renderChrome();
  var r = parseHash();
  var segs = r.segs, q = r.query;
  var u = currentUser();
  var html = '';
  if (segs.length === 0) html = viewHome();
  else if (segs[0] === 'jobs' && segs[1]) html = canViewJob(u, findJob(segs[1])) ? viewJobDetail(segs[1]) : roleRestriction('jobs');
  else if (segs[0] === 'jobs') html = u && u.role === 'employer' ? roleRestriction('jobs') : viewJobs();
  else if (segs[0] === 'workers' && segs[1]) html = canViewWorker(u, segs[1]) ? viewWorkerProfile(segs[1]) : roleRestriction('workers');
  else if (segs[0] === 'workers') html = u && u.role === 'worker' ? roleRestriction('workers') : viewWorkers();
  else if (segs[0] === 'learn') html = viewLearning();
  else if (segs[0] === 'pricing') html = viewPricing();
  else if (segs[0] === 'dashboard') html = requireRole(u, 'worker') ? viewWorkerDashboard(q.tab || ui.wTab) : viewLogin('Please sign in as a worker to see your dashboard.');
  else if (segs[0] === 'employer' && segs[1] === 'new') html = requireRole(u, 'employer') ? viewPostJob() : viewLogin('Please sign in as a subcontractor to post a job.');
  else if (segs[0] === 'employer') html = requireRole(u, 'employer') ? viewEmployerDashboard(q.tab || ui.eTab, q) : viewLogin('Please sign in as a subcontractor to see your dashboard.');
  else if (segs[0] === 'messages' && segs[1]) html = u ? viewThread(segs[1]) : viewLogin('Please sign in to see messages.');
  else if (segs[0] === 'messages') html = u ? viewMessages() : viewLogin('Please sign in to see messages.');
  else if (segs[0] === 'admin') html = requireRole(u, 'admin') ? viewAdmin(q.tab || ui.aTab) : viewLogin('Please sign in as the site admin.');
  else if (segs[0] === 'login') html = viewLogin();
  else if (segs[0] === 'signup') html = viewSignup(q.role || 'worker');
  else html = '<div class="card"><h1>Page not found</h1><p><a href="#/">Back to home</a></p></div>';
  document.getElementById('app').innerHTML =
    '<div class="prototype-banner" role="note">' + (lang === 'es' ? 'Prototipo: los datos se guardan solo en este dispositivo y no se comparten. La navegación y partes de la página principal están en español; las demás páginas están en inglés.' : 'Prototype: accounts, jobs and messages stay on this device and are not shared with other people.') + '</div>' +
    (flash ? '<div class="notice ' + flash.type + '" role="status">' + esc(flash.msg) + '</div>' : '') + html;
  translateLearningText(document.getElementById('app'));
  flash = null;
  if (typeof window !== 'undefined') window.scrollTo(0, 0);
}

function canViewJob(user, job) {
  return !user || user.role !== 'employer' || !!(job && !job.external && job.employerId === user.id);
}
function canViewWorker(user, workerId) {
  return !user || user.role !== 'worker' || user.id === workerId;
}
function roleRestriction(section) {
  return section === 'jobs'
    ? '<div class="card"><h1>Find workers</h1><p>Employer accounts search for workers. You can manage your own job posts in your dashboard.</p><p><a class="btn" href="#/workers">Find workers</a> <a class="btn ghost" href="#/employer">My dashboard</a></p></div>'
    : '<div class="card"><h1>Find jobs</h1><p>Worker accounts search for jobs and can view their own profile.</p><p><a class="btn" href="#/jobs">Find jobs</a> <a class="btn ghost" href="#/dashboard">My dashboard</a></p></div>';
}
function viewPricing() {
  return '<section class="hero"><h1>Employer plans</h1><p>Build your crew and organize hiring.</p></section>' +
    '<div class="notice info">All prototype features are free through January 31, 2027. Paid plans are planned to begin February 1, 2027. Pricing, paid subscriptions, and the 30-day trial are not yet configured. No payment details are collected.</div>' +
    '<div class="grid cols3"><div class="card"><h2>Free</h2><p>Explore job posts and applicants in the prototype.</p></div>' +
    '<div class="card"><h2>Crew</h2><p>Planned: crew requests, applicant pipeline, and start-date tracking.</p><strong>Price to be announced</strong></div>' +
    '<div class="card"><h2>Business</h2><p>Planned: larger teams and additional hiring tools.</p><strong>Price to be announced</strong></div></div>' +
    '<p>Planned: a 30-day free trial once subscriptions launch. Trials and billing are not active yet.</p>';
}
function emailPreferences(u) {
  var p = u.emailPreference || {};
  return '<div class="card"><h3>Weekly email alerts — preview</h3><p class="notice warn">This is a saved preference on this device only. Email delivery and subscriptions are not active.</p>' +
    '<form onsubmit="return App.saveEmailPreference(event)"><label class="checkbox-row"><input type="checkbox" name="enabled"' + (p.enabled ? ' checked' : '') + '> Send me weekly ' + (u.role === 'worker' ? 'job opportunities' : 'available worker updates') + ' when email service launches</label>' +
    '<label>Trade of interest<select name="trade">' + tradeOptions(p.trade || '') + '</select></label>' +
    '<label>City, state or ZIP of interest<input name="location" value="' + esc(p.location || '') + '" placeholder="City, state or ZIP"></label>' +
    '<button class="btn" type="submit">Save preview preference</button></form></div>';
}

/* Free learning is an awareness activity, not verified training. */
var VIDEO_CATALOG = [
  ['floor','Floor openings','Aberturas en el suelo','falls-floor-fnl-eng-web'],['skylight','Skylights','Claraboyas','skylight-fnl-eng-web'],
  ['scaffold','Fixed scaffolds','Andamios fijos','scaffolding-fnl-eng-web'],['bridge','Bridge decking','Tableros de puentes','falls-from-bridge-fnl-eng-web'],
  ['roof','Reroofing','Reparación de techos','reroofing-fnl-eng-web'],['leadingEdge','Leading edge work','Trabajo en bordes','falls-leading-edge-fnl-eng-web'],
  ['cables','Pulling cables','Tendido de cables','pullingcables-fnl-eng-web'],['stone','Laying stone','Colocación de piedra','stone-laying-fnl-eng-web'],
  ['backover','Vehicle back-over','Vehículos en reversa','struck-by-backover-fnl-eng-web'],['crane','Swinging cranes','Movimiento de grúas','struck-by-crane-fnl-eng-web'],
  ['carbon','Carbon monoxide','Monóxido de carbono','carbon-monoxide-fnl-eng-web'],['trench','Trenching','Excavación de zanjas','trench-fnl-eng-web'],
  ['soil','Soil classification','Clasificación del suelo','soil-testing-fnl-eng-web'],['powercrane','Cranes near power lines','Grúas cerca de líneas eléctricas','crane-powerline-fnl-eng-web'],
  ['powerladder','Ladders near power lines','Escaleras cerca de líneas eléctricas','ladder-powerline-fnl-eng-web']
];
function videoCategory(id) {
  if (['floor','skylight','scaffold','bridge','roof','leadingEdge'].indexOf(id) !== -1) return 'falls';
  if (['cables','stone'].indexOf(id) !== -1) return 'lifting';
  if (['backover','crane'].indexOf(id) !== -1) return 'equipment';
  if (['trench','soil'].indexOf(id) !== -1) return 'excavation';
  if (['powercrane','powerladder'].indexOf(id) !== -1) return 'electrical';
  return 'air';
}
var VIDEO_CATEGORIES = { falls: ['Falls', 'Caídas'], lifting: ['Lifting & strain', 'Esfuerzo físico'], equipment: ['Moving equipment', 'Maquinaria'], excavation: ['Excavation', 'Excavaciones'], electrical: ['Electrical', 'Electricidad'], air: ['Air hazards', 'Peligros del aire'] };
function filterVideoCatalog(u, f) {
  return VIDEO_CATALOG.filter(function (v) {
    var watched = !!(u && u.watchedVideos && u.watchedVideos[v[0]]);
    return (!f.query || (v[1] + ' ' + v[2] + ' ' + VIDEO_CATEGORIES[videoCategory(v[0])].join(' ')).toLowerCase().indexOf(f.query.toLowerCase()) !== -1) &&
      (!f.category || videoCategory(v[0]) === f.category) && (!f.status || (f.status === 'watched' ? watched : !watched));
  });
}
function videoCatalog(u) {
  var es = lang === 'es', f = ui.videoFilter;
  var count = VIDEO_CATALOG.filter(function (v) { return u && u.watchedVideos && u.watchedVideos[v[0]]; }).length;
  var next = [1, 5, 10, 25, 50, 100].find(function (n) { return n > count; }) || 100;
  var filtered = filterVideoCatalog(u, f);
  return '<section class="learning-library" aria-labelledby="library-title"><div class="learning-heading"><div><p class="learning-eyebrow">' + (es ? 'APRENDA A SU RITMO' : 'LEARN AT YOUR PACE') + '</p><h2 id="library-title">' + (es ? 'Biblioteca de seguridad' : 'Safety video library') + '</h2><p>' + (es ? 'Elija un tema y vea el video en inglés o español en OSHA.' : 'Choose a topic and watch in English or Spanish on OSHA.') + '</p></div>' +
    '<div class="learning-progress"><strong>' + count + '<span> / ' + VIDEO_CATALOG.length + '</span></strong><span>' + (es ? 'videos marcados como vistos' : 'videos marked watched') + '</span><small>' + (es ? 'Próxima meta: ' : 'Next milestone: ') + next + '</small></div></div>' +
    '<p class="learning-note">' + (es ? 'Usted marca los videos; no verificamos la reproducción. El progreso se guarda solo en este dispositivo. Algunos videos muestran accidentes mortales.' : 'You mark videos watched; playback is not verified. Progress stays on this device. Some videos depict fatal incidents.') + '</p>' +
    '<form class="library-filters" onsubmit="return App.filterVideos(event)"><label>' + (es ? 'Buscar videos' : 'Search videos') + '<input name="query" value="' + esc(f.query) + '" placeholder="' + (es ? 'Ej. caídas o excavaciones' : 'e.g. falls or trenches') + '"></label><label>' + (es ? 'Tema' : 'Topic') + '<select name="category"><option value="">' + (es ? 'Todos los temas' : 'All topics') + '</option>' +
    Object.keys(VIDEO_CATEGORIES).map(function (key) { return '<option value="' + key + '"' + (f.category === key ? ' selected' : '') + '>' + esc(VIDEO_CATEGORIES[key][es ? 1 : 0]) + '</option>'; }).join('') + '</select></label>' +
    '<label>' + (es ? 'Progreso' : 'Progress') + '<select name="status"><option value="">' + (es ? 'Todos' : 'All videos') + '</option><option value="unwatched"' + (f.status === 'unwatched' ? ' selected' : '') + '>' + (es ? 'Por ver' : 'Not marked watched') + '</option><option value="watched"' + (f.status === 'watched' ? ' selected' : '') + '>' + (es ? 'Vistos' : 'Marked watched') + '</option></select></label><button class="btn" type="submit">' + (es ? 'Buscar' : 'Find videos') + '</button></form>' +
    '<p class="library-count" role="status">' + filtered.length + (es ? (filtered.length === 1 ? ' video encontrado' : ' videos encontrados') : (filtered.length === 1 ? ' video found' : ' videos found')) + '</p>' +
    (filtered.length ? '<div class="video-grid">' + filtered.map(function (v, i) {
      var watched = u && u.watchedVideos && u.watchedVideos[v[0]];
      return '<article class="video-card"><div class="video-card-top"><span class="video-symbol" aria-hidden="true">▶</span><span class="video-topic">' + esc(VIDEO_CATEGORIES[videoCategory(v[0])][es ? 1 : 0]) + '</span>' + (watched ? '<span class="video-seen">' + (es ? 'Visto ✓' : 'Watched ✓') + '</span>' : '') + '</div><h3>' + esc(es ? v[2] : v[1]) + '</h3><p>' + (es ? 'Video de OSHA · Inglés y español' : 'OSHA video · English & Spanish') + '</p><div class="video-actions"><a class="btn small secondary" href="https://www.osha.gov/vtools/construction/' + v[3] + '" target="_blank" rel="noopener noreferrer">' + (es ? 'Ver en OSHA ↗' : 'Watch on OSHA ↗') + '</a>' +
        (u && u.role === 'worker' ? '<button class="btn small ghost" type="button" onclick="App.markCatalogVideo(\'' + v[0] + '\')"' + (watched ? ' disabled' : '') + '>' + (watched ? (es ? 'Visto ✓' : 'Marked watched ✓') : (es ? 'Marcar como visto' : 'Mark watched')) + '</button>' : '') + '</div></article>';
    }).join('') + '</div>' : '<div class="card empty">' + (es ? 'No hay videos con esos filtros. Pruebe otro tema o búsqueda.' : 'No videos match. Try another topic or search.') + '</div>') +
    '<p class="library-footer"><a href="https://www.osha.gov/video" target="_blank" rel="noopener noreferrer">' + (es ? 'Ver la biblioteca completa de OSHA ↗' : 'Explore OSHA’s full video library ↗') + '</a></p></section>';
}
function viewLearning() {
  var u = currentUser();
  var done = u && u.learningBadges && u.learningBadges.fallAwarenessV2;
  return '<section class="learning-hero"><div><p class="learning-eyebrow">' + (lang === 'es' ? 'APRENDA. PRACTIQUE. PROGRESE.' : 'LEARN. PRACTICE. GROW.') + '</p><h1>' + (lang === 'es' ? 'Aprendizaje gratuito para la obra' : 'Learn something new today.') + '</h1><p>' + (lang === 'es' ? 'Videos de seguridad, práctica y metas para su jornada.' : 'Safety videos, practice and milestones for your workday.') + '</p><button class="btn" type="button" onclick="App.goLibrary()">' + (lang === 'es' ? 'Explorar videos' : 'Explore videos') + '</button></div><div class="learning-hero-mark" aria-hidden="true">▶</div></section>' +
    '<div class="notice warn"><strong>Awareness only.</strong> This activity is not OSHA 10, a certification, or a substitute for employer-provided or site-specific training. Video viewing and identity are not verified. Progress stays on this device.</div>' +
    videoCatalog(u) + '<details class="learning-detail"><summary>' + (lang === 'es' ? 'Lección destacada: prevención de caídas y cuestionario' : 'Featured lesson: fall awareness and quiz') + '</summary><div class="card"><h2>Fall awareness: leading edges</h2><p>This OSHA video includes a simulated fatal incident that some viewers may find upsetting.</p>' +
    '<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/xTSXFHlfyrg" title="OSHA: Falls in construction, leading edge work" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>' +
    (u && u.role === 'worker' ? '<p><button class="btn ghost" type="button" onclick="App.markVideo()">' + (videoWatched(u) ? (lang === 'es' ? 'Video marcado como visto ✓' : 'Video marked as watched ✓') : (lang === 'es' ? 'Marcar video como visto' : 'Mark video as watched')) + '</button></p><p class="small muted">' + (lang === 'es' ? 'Usted marca el video como visto; no verificamos su reproducción.' : 'You mark the video as watched; playback is not verified.') + '</p>' : '') +
    '<p class="small muted">Video streamed through YouTube. <a href="https://www.osha.gov/vtools/construction/falls-leading-edge-fnl-eng-web-transcript" target="_blank" rel="noopener noreferrer">Read the OSHA transcript</a>. If the player is unavailable, <a href="https://www.osha.gov/vtools/construction/falls-leading-edge-fnl-eng-web" target="_blank" rel="noopener noreferrer">open the OSHA video page</a>.</p>' +
    (done ? '<p>' + learningBadge(u, false) + '</p>' : '') +
    '<h3>Knowledge check</h3><p>Answer all four correctly to earn the badge. You can try again.</p>' +
    '<form onsubmit="return App.learningQuiz(event)">' +
    quizQuestion('q1', '1. What should you do when you find an unprotected fall hazard?', 'Stop and report it so appropriate protection can be put in place.', 'Continue carefully without protection.') +
    quizQuestion('q2', '2. Which is an example of a fall protection system?', 'A guardrail system.', 'A warning to be careful by itself.') +
    quizQuestion('q3', '3. Who must select and provide required fall protection for employees?', 'The employer.', 'Each worker must purchase it independently.') +
    quizQuestion('q4', '4. Does this quiz replace required jobsite-specific safety training?', 'No. Follow your employer’s site-specific training and procedures.', 'Yes. A quiz badge replaces all required training.') +
    '<button class="btn" type="submit">Check my answers</button><p class="quiz-feedback" role="status" aria-live="polite"></p></form>' +
    (!u || u.role !== 'worker' ? '<p class="small muted">Sign in as a worker to save a quiz badge on this device.</p>' : '') + '</div></details>' +
    '<div class="card"><h2>OSHA 10 &amp; 30 study flashcards</h2><p>Practice general construction safety concepts. These cards are not an official OSHA course, exam, or completion card. OSHA 30 also covers supervisory responsibilities; use an authorized provider for the full course.</p>' +
    flashcards() + '<p class="small"><a href="https://www.osha.gov/training/outreach" target="_blank" rel="noopener noreferrer">Learn about OSHA Outreach training</a></p></div>';
}

function quizQuestion(name, question, correct, incorrect) {
  return '<fieldset><legend>' + esc(question) + '</legend>' +
    '<label class="quiz-option"><input type="radio" name="' + name + '" value="safe" required> ' + esc(correct) + '</label>' +
    '<label class="quiz-option"><input type="radio" name="' + name + '" value="unsafe"> ' + esc(incorrect) + '</label></fieldset>';
}
function flashcards() {
  var cards = [
    ['What should you do if you see an unprotected fall hazard?', 'Stop, keep clear, and report it so appropriate protection can be put in place.'],
    ['Name three types of fall protection systems.', 'Guardrails, safety nets, and personal fall arrest systems. The right system depends on the work and site.'],
    ['What should you do before working near moving equipment?', 'Follow the site traffic plan, stay clear of equipment and blind spots, and communicate with the operator.'],
    ['What should you do before working near overhead power lines?', 'Identify the hazard and follow the employer’s procedures and required safe clearances; never assume a line is de-energized.'],
    ['Who is responsible for providing required safety training?', 'The employer is responsible for required training and must ensure workers understand it.'],
    ['What should a supervisor do when a hazard is reported?', 'Make sure workers are protected, arrange for the hazard to be addressed, and follow up using site procedures.']
  ];
  return '<div class="flashcards">' + cards.map(function (c) { return '<details class="flashcard"><summary>' + esc(c[0]) + '</summary><p>' + esc(c[1]) + '</p></details>'; }).join('') + '</div>';
}
function learningBadge(u, compact) {
  var date = u && u.learningBadges && u.learningBadges.fallAwarenessV2;
  if (!date) return '';
  return '<span class="learning-badge' + (compact ? ' compact' : '') + '"><span class="badge-icon" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M20 3l14 6v9c0 9-6 15-14 19C12 33 6 27 6 18V9z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M11 25h18M15 25V14m0 0 10 11m0-11v11" fill="none" stroke="currentColor" stroke-width="2.4"/></svg></span><span><strong>' + (lang === 'es' ? 'Prevención de caídas' : 'Fall awareness') + '</strong><small>' + (lang === 'es' ? 'Cuestionario de cuatro preguntas aprobado' : 'Four-question quiz passed') + ' · ' + esc(fmtDate(date)) + '</small></span></span>';
}
function videoWatched(u) { return !!(u && u.watchedVideos && u.watchedVideos.leadingEdge); }
function videoBadge(u, compact) {
  if (!videoWatched(u)) return '';
  return '<span class="learning-badge video-badge' + (compact ? ' compact' : '') + '"><span class="badge-icon" aria-hidden="true"><svg viewBox="0 0 40 40"><rect x="5" y="8" width="30" height="23" rx="5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M17 14l10 6-10 6z" fill="currentColor"/></svg></span><span><strong>' + (lang === 'es' ? 'Primer video' : 'First video') + '</strong><small>' + (lang === 'es' ? 'Video marcado como visto · ' : 'Video marked watched · ') + esc(fmtDate(u.watchedVideos.leadingEdge)) + '</small></span></span>';
}
function badgeCollection(u) {
  var count = VIDEO_CATALOG.filter(function (v) { return u && u.watchedVideos && u.watchedVideos[v[0]]; }).length;
  return '<div class="badge-collection">' + (learningBadge(u, false) || '<div class="badge-locked"><span aria-hidden="true">🔒</span> ' + (lang === 'es' ? 'Apruebe el cuestionario de caídas' : 'Pass the fall-awareness quiz') + '</div>') + (videoBadge(u, false) || '<div class="badge-locked"><span aria-hidden="true">▶</span> ' + (lang === 'es' ? 'Marque su primer video como visto' : 'Mark your first video watched') + '</div>') + [5,10,25,50,100].map(function (n) {
    return '<span class="' + (count >= n ? 'learning-badge' : 'badge-locked') + '"><span aria-hidden="true">' + (count >= n ? '🏅' : '🔒') + '</span> ' + n + (lang === 'es' ? ' videos' : ' videos') + (count >= n ? ' ✓' : '') + '</span>';
  }).join('') + '</div><p class="small muted">' + (lang === 'es' ? 'Videos distintos marcados como vistos: ' : 'Distinct videos marked watched: ') + count + ' / ' + VIDEO_CATALOG.length + '. ' + (lang === 'es' ? 'Se necesitan más videos para los niveles 25, 50 y 100.' : 'More videos are needed to reach the 25, 50 and 100 milestones.') + '</p>';
}

/* ---------------- shared bits ---------------- */
function statusBadge(s) {
  if (s === 'open') return '<span class="badge green">Open</span>';
  if (s === 'filled') return '<span class="badge gray">Filled</span>';
  return '<span class="badge gray">Closed</span>';
}
function appStatusBadge(s) {
  var map = { applied: ['Applied', 'navy'], viewed: ['Viewed', 'gray'],
    shortlisted: ['Shortlisted', 'orange'], hired: ['Hired', 'green'], declined: ['Declined', 'red'],
    invited: ['Invited', 'amber'] };
  var m = map[s] || [s, 'gray'];
  return '<span class="badge ' + m[1] + '">' + m[0] + '</span>';
}
function availBadge(u) {
  if (u.availability === 'now') return '<span class="badge green">Available now</span>';
  if (u.availability === 'date') return '<span class="badge amber">Available from ' + esc(fmtDate(u.availableFrom)) + '</span>';
  return '<span class="badge gray">Not available</span>';
}
function authBadge(u) {
  if (u.workAuthorized) return '<span class="badge green">Work authorization self-reported</span>';
  return '<span class="badge amber">Work authorization not confirmed</span>';
}
function payLabel(u) {
  if (!u.payMin && !u.payMax) return 'Pay not listed';
  if (u.payMin === u.payMax) return money(u.payMin) + '/hr';
  return money(u.payMin) + '–' + money(u.payMax) + '/hr';
}
function tradeOptions(sel) {
  return '<option value="">All trades</option>' + TRADES.map(function (x) {
    return '<option value="' + esc(x) + '"' + (sel === x ? ' selected' : '') + '>' + esc(x) + '</option>';
  }).join('');
}
function cityOptions() {
  return Object.keys(CITIES).map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
}
/* Pay as shown on cards and the detail page. Local jobs have an hourly
   payRate. External jobs only have the salary as listed on Adzuna, usually
   annual, so show that figure with /yr and never as an hourly rate. */
function payDisplay(j) {
  if (!j.external) return money(j.payRate) + '/hr';
  var unit = j.salaryType === 'annual' ? '/yr' : (j.salaryType === 'hourly' ? '/hr' : '');
  if (typeof j.salaryMin === 'number' && typeof j.salaryMax === 'number' && j.salaryMax > j.salaryMin) {
    return money(j.salaryMin) + ' - ' + money(j.salaryMax) + unit;
  }
  if (typeof j.salaryMin === 'number' && j.salaryMin > 0) return 'From ' + money(j.salaryMin) + unit;
  if (typeof j.salaryMax === 'number' && j.salaryMax > 0) return 'Up to ' + money(j.salaryMax) + unit;
  return 'Pay not listed';
}
function jobCard(j) {
  var e = employerOf(j);
  var company = j.external ? (j.company || '') : (e ? e.company : '');
  var meta = '<span>' + esc(j.trade) + '</span><span>' + esc(j.city) + ', ' + esc(j.state) + '</span>';
  if (j.startDate) meta += '<span>Starts ' + esc(fmtDate(j.startDate)) + '</span>';
  if (j.workersNeeded) meta += '<span>' + j.workersNeeded + ' worker' + (j.workersNeeded > 1 ? 's' : '') + ' needed</span>';
  return '<article class="card"><h3><a href="#/jobs/' + j.id + '">' + esc(j.title) + '</a></h3>' +
    '<div class="job-meta">' + meta + '</div>' +
    '<p class="muted">' + esc(company) + (j.duration ? ' · ' + esc(j.duration) : '') + '</p>' +
    '<p><span class="pay">' + esc(payDisplay(j)) + '</span> ' + statusBadge(j.status) +
    (j.external ? ' <span class="badge external">External posting via Adzuna</span>' : '') +
    (j.authRequired ? ' <span class="badge navy">Work authorization required</span>' : '') + '</p>' +
    '<p>' + esc(j.description.slice(0, 160)) + '…</p>' +
    '<a class="btn small" href="#/jobs/' + j.id + '">View job</a> ' + locationMapLink(j) + '</article>';
}
function locationMapLink(item) {
  var location = [item.city, item.state].filter(Boolean).join(', ');
  if (!location) return '';
  return '<a class="btn small ghost" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(location) + '">Map of city (opens Google Maps)</a>';
}
function workerCard(u) {
  var r = avgRating(u.id);
  var validCerts = u.training.filter(function (x) { return certStatus(x).cls !== 'red'; }).length;
  return '<article class="card"><h3><a href="#/workers/' + u.id + '">' + esc(u.name) + '</a></h3>' +
    '<div class="worker-meta"><span>' + esc(u.trades.primary) + '</span><span>' + esc(u.city) + ', ' + esc(u.state) + '</span>' +
    '<span>' + (u.experienceYears || 0) + ' yrs experience</span></div>' +
    '<p><span class="pay">' + esc(payLabel(u)) + '</span> ' + availBadge(u) + ' ' + authBadge(u) + '</p>' +
    '<p class="muted">' + validCerts + ' current self-reported training record' + (validCerts === 1 ? '' : 's') +
    (r ? ' · <span class="stars">' + stars(r.avg) + '</span> ' + r.avg + ' (' + r.count + ')' : '') + '</p>' +
    '<a class="btn small" href="#/workers/' + u.id + '">View profile</a> ' + locationMapLink(u) + '</article>';
}

/* ---------------- home ---------------- */
function viewHome() {
  var user = currentUser();
  if (user && user.role === 'employer') {
    return '<section class="hero"><h1>Find the right crew for your next job.</h1><p>Search workers by trade and location, or manage your job posts.</p><div class="actions-row"><a class="btn" href="#/workers">Find workers</a><a class="btn ghost" href="#/employer/new">Post a job</a></div></section>' +
      '<div class="card"><h2>Your hiring dashboard</h2><p>Review applicants, saved workers, and your job posts in one place.</p><a class="btn secondary" href="#/employer">Open dashboard</a></div>';
  }
  var open = searchJobs({ status: 'open' }).slice(0, 4);
  var chips = TRADES.slice(0, 8).map(function (x) {
    return '<a class="chip" href="#/jobs" onclick="App.chipSearch(event,\'' + x.replace(/'/g, "\\'") + '\')">' + esc(x) + '</a>';
  }).join('');
  return '<section class="hero"><h1>' + esc(t('tagline')) + '</h1>' +
    '<p>' + esc(t('heroSub')) + '</p>' +
    '<form class="searchbar" onsubmit="return App.homeSearch(event)">' +
    '<select name="trade" class="grow" aria-label="' + esc(t('searchTrade')) + '">' + tradeOptions('') + '</select>' +
    '<input name="location" list="cityList" placeholder="' + esc(t('searchLoc')) + '" aria-label="' + esc(t('searchLoc')) + '">' +
    '<select name="radius" aria-label="Distance"><option value="">Any distance</option>' +
    '<option value="10">Within 10 mi</option><option value="25">Within 25 mi</option>' +
    '<option value="50">Within 50 mi</option><option value="100">Within 100 mi</option></select>' +
    '<button class="btn" type="submit">' + esc(t('searchBtn')) + '</button></form>' +
    '<datalist id="cityList">' + cityOptions() + '</datalist></section>' +
    '<h2>' + esc(t('popularTrades')) + '</h2><div class="trade-chips">' + chips + '</div>' +
    '<h2>' + esc(t('howItWorks')) + '</h2><div class="grid cols3">' +
    '<div class="card"><h3>1. Workers build a profile</h3><p>Trade, experience, pay, and a full list of training and certifications, with expiry dates. One checkbox confirms they are legally authorized to work in the US.</p></div>' +
    '<div class="card"><h3>2. Subcontractors post jobs</h3><p>Post a job in minutes: trade needed, location, start date, pay, and required certifications. Search workers by trade, location, and training.</p></div>' +
    '<div class="card"><h3>3. Message and hire</h3><p>Apply, shortlist, message, and hire in one place. Both sides can leave a rating after the job.</p></div></div>' +
    '<h2>' + esc(t('recentJobs')) + '</h2>' +
    (open.length ? open.map(jobCard).join('') : '<p class="empty">No open jobs right now.</p>') +
    '<p><a class="btn secondary" href="#/jobs">See all jobs</a>' + (!user || user.role !== 'worker' ? ' &nbsp; <a class="btn ghost" href="#/workers">Browse workers</a>' : '') + '</p>';
}

/* ---------------- job board + detail ---------------- */
function viewJobs() {
  var f = ui.jobFilter;
  var results = searchJobs(f);
  return '<h1>Jobs</h1><p class="small muted">Search city, state abbreviation or listed ZIP. Distance calculations cover selected Florida cities only. Map links show the city, not an exact jobsite.</p>' +
    '<form class="filters" onsubmit="return App.jobsFilter(event)"><div class="row">' +
    '<div><label>Keyword<input name="keyword" value="' + esc(f.keyword || '') + '" placeholder="Job title or keyword"></label></div>' +
    '<div><label>Trade<select name="trade">' + tradeOptions(f.trade || '') + '</select></label></div>' +
    '<div><label>Location<input name="location" list="cityList" value="' + esc(f.location || '') + '" placeholder="City"><datalist id="cityList">' + cityOptions() + '</datalist></label></div>' +
    '<div><label>Distance<select name="radius"><option value="">Any distance</option>' +
    ['10', '25', '50', '100'].map(function (r) { return '<option value="' + r + '"' + (String(f.radius || '') === r ? ' selected' : '') + '>Within ' + r + ' mi</option>'; }).join('') + '</select></label></div>' +
    '<div><label>Minimum pay ($/hr)<input name="minPay" type="number" min="0" value="' + esc(f.minPay || '') + '" placeholder="e.g. 25"></label></div>' +
    '<div><label class="checkbox-row" style="margin-top:26px"><input type="checkbox" name="authOnly"' + (f.authOnly ? ' checked' : '') + '> Work authorization required only</label></div>' +
    '</div><div class="actions-row"><button class="btn" type="submit">Apply filters</button>' +
    '<button class="btn ghost" type="button" onclick="App.clearJobFilters()">Clear</button></div></form>' +
    '<p class="muted">' + results.length + ' job' + (results.length === 1 ? '' : 's') + ' found</p>' +
    (results.length ? results.map(jobCard).join('') : '<p class="empty">No jobs match these filters. Try widening the distance or clearing the trade.</p>') +
    (externalJobs.length ? '<p class="muted small">Real listings on this board come from <a href="https://www.adzuna.com" target="_blank" rel="noopener">Adzuna</a>. External postings are marked and apply on Adzuna.</p>' : '');
}

function viewJobDetail(id) {
  var j = findJob(id);
  if (!j) return '<div class="card"><h1>Job not found</h1><p><a href="#/jobs">Back to jobs</a></p></div>';
  var e = employerOf(j);
  var u = currentUser();
  var r = e ? avgRating(e.id) : null;
  var meta = '<span>' + esc(j.trade) + '</span><span>' + esc(j.city) + ', ' + esc(j.state) + ' ' + esc(j.zip) + '</span>';
  if (j.startDate) meta += '<span>Starts ' + esc(fmtDate(j.startDate)) + '</span>';
  if (j.duration) meta += '<span>' + esc(j.duration) + '</span>';
  var html = (u && u.role === 'employer' ? '<p><a href="#/employer">&larr; Back to dashboard</a></p>' : '<p><a href="#/jobs">&larr; Back to jobs</a></p>') + '<div class="card">' +
    '<h1>' + esc(j.title) + '</h1>' +
    '<div class="job-meta">' + meta + '</div>' +
    '<p><span class="pay">' + esc(payDisplay(j)) + '</span> ' + statusBadge(j.status) +
    (j.external ? ' <span class="badge external">External posting via Adzuna</span>' : '') +
    (j.workersNeeded ? ' <span class="badge navy">' + j.workersNeeded + ' worker' + (j.workersNeeded > 1 ? 's' : '') + ' needed</span>' : '') +
    (j.authRequired ? ' <span class="badge navy">Work authorization required</span>' : '') + '</p>' +
    (j.external && j.salaryNote ? '<p class="muted small">' + esc(j.salaryNote) + '</p>' : '') +
    '<h3>About this job</h3><p>' + esc(j.description) + '</p>' +
    (j.external && j.descriptionTruncated ? '<p class="muted small">Short summary from Adzuna. See the full posting on Adzuna for details.</p>' : '');
  if (j.certsRequired && j.certsRequired.length) {
    html += '<h3>Required certifications</h3><p>' + j.certsRequired.map(function (c) { return '<span class="badge navy">' + esc(c) + '</span>'; }).join(' ') + '</p>';
  } else {
    html += '<p class="muted">No certifications required for this job.</p>';
  }
  html += '<h3>Posted by</h3><p><strong>' + esc(j.external ? (j.company || 'Employer not listed') : (e ? e.company : 'Unknown company')) + '</strong>' +
    (e ? ' · ' + esc(e.city) + ', ' + esc(e.state) : '') +
    (r ? ' · <span class="stars">' + stars(r.avg) + '</span> ' + r.avg + ' (' + r.count + ' reviews)' : '') + '</p>' +
    (e && e.about ? '<p class="muted">' + esc(e.about) + '</p>' : '') + '</div>';

  if (j.external) {
    html += '<div class="card"><h3>Apply to this job</h3>' +
      '<p>This is an external posting from Adzuna. You apply on their site, not in FastHire, and your FastHire profile is not sent.</p>' +
      '<p><a class="btn" href="' + esc(j.applyUrl) + '" target="_blank" rel="noopener">Apply on Adzuna</a></p>' +
      '<p class="muted small">Opens Adzuna in a new tab.</p></div>';
    return html;
  }

  if (!u) {
    html += '<div class="notice info">Sign in as a worker to apply to this job. New here? Create a free worker profile.</div>' +
      '<p><a class="btn" href="#/login">Sign in</a> &nbsp; <a class="btn secondary" href="#/signup?role=worker">Create worker profile</a></p>';
  } else if (u.role === 'worker') {
    var mine = db.applications.find(function (a) { return a.jobId === j.id && a.workerId === u.id; });
    if (mine) {
      html += '<div class="notice success">You applied on ' + esc(fmtDate(mine.createdAt)) + '. Status: ' + appStatusBadge(mine.status) + '</div>' +
        '<p><a class="btn secondary" href="#/dashboard">See my applications</a></p>';
    } else if (j.status !== 'open') {
      html += '<div class="notice warn">This job is ' + esc(j.status) + ' and no longer accepting applications.</div>';
    } else {
      if (j.authRequired && !u.workAuthorized) {
        html += '<div class="notice warn">This job requires work authorization. Confirm it on your profile before applying.</div>' +
          '<p><a class="btn secondary" href="#/dashboard?tab=profile">Update my profile</a></p>';
      }
      html += '<div class="card"><h3>Apply to this job</h3>' +
        '<form onsubmit="return App.applyJob(event,\'' + j.id + '\')">' +
        '<label>Message to the subcontractor <span class="hint">Introduce yourself in one or two sentences.</span>' +
        '<textarea name="message" placeholder="Hi, I am a painter with 8 years of experience..."></textarea></label>' +
        '<button class="btn" type="submit"' + (j.authRequired && !u.workAuthorized ? ' disabled' : '') + '>Apply now</button></form></div>';
    }
  } else if (u.role === 'employer' && u.id === j.employerId) {
    var count = db.applications.filter(function (a) { return a.jobId === j.id; }).length;
    html += '<p><a class="btn secondary" href="#/employer?tab=applicants&job=' + j.id + '">View applicants (' + count + ')</a></p>';
  } else if (u.role === 'employer') {
    html += '<div class="notice info">You are signed in as a subcontractor. Switch to a worker account to apply.</div>';
  }
  return html;
}

/* ---------------- worker directory + profile ---------------- */
function viewWorkers() {
  var f = ui.workerFilter;
  var results = searchWorkers(f);
  return '<h1>Workers</h1><p class="muted">Search workers by trade, city, state abbreviation or listed ZIP, training, and availability. Distance calculations cover selected Florida cities only. Map links show the city, not a worker’s exact location.</p>' +
    '<form class="filters" onsubmit="return App.workersFilter(event)"><div class="row">' +
    '<div><label>Keyword<input name="keyword" value="' + esc(f.keyword || '') + '" placeholder="Name or keyword"></label></div>' +
    '<div><label>Trade<select name="trade">' + tradeOptions(f.trade || '') + '</select></label></div>' +
    '<div><label>Location<input name="location" list="cityList" value="' + esc(f.location || '') + '" placeholder="City"><datalist id="cityList">' + cityOptions() + '</datalist></label></div>' +
    '<div><label>Distance<select name="radius"><option value="">Any distance</option>' +
    ['10', '25', '50', '100'].map(function (r) { return '<option value="' + r + '"' + (String(f.radius || '') === r ? ' selected' : '') + '>Within ' + r + ' mi</option>'; }).join('') + '</select></label></div>' +
    '<div><label>Certification<select name="cert"><option value="">Any certification</option>' +
    TRAINING_TYPES.map(function (x) { return '<option value="' + esc(x) + '"' + (f.cert === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label></div>' +
    '<div><label>Availability<select name="availability"><option value="">Any</option>' +
    '<option value="now"' + (f.availability === 'now' ? ' selected' : '') + '>Available now</option>' +
    '<option value="date"' + (f.availability === 'date' ? ' selected' : '') + '>Available from a date</option></select></label></div>' +
    '<div><label>Minimum experience (years)<input name="minExp" type="number" min="0" value="' + esc(f.minExp || '') + '" placeholder="e.g. 5"></label></div>' +
    '<div><label class="checkbox-row" style="margin-top:26px"><input type="checkbox" name="authorizedOnly"' + (f.authorizedOnly ? ' checked' : '') + '> Work authorized only</label></div>' +
    '</div><div class="actions-row"><button class="btn" type="submit">Apply filters</button>' +
    '<button class="btn ghost" type="button" onclick="App.clearWorkerFilters()">Clear</button></div></form>' +
    '<p class="muted">' + results.length + ' worker' + (results.length === 1 ? '' : 's') + ' found</p>' +
    (results.length ? results.map(workerCard).join('') : '<p class="empty">No workers match these filters.</p>');
}

function trainingTable(u, editable) {
  if (!u.training.length) return '<p class="muted">No training listed yet.</p>';
  var rows = u.training.map(function (x) {
    var st = certStatus(x);
    return '<tr><td><strong>' + esc(x.type === 'Other Training' && x.otherName ? x.otherName : x.type) + '</strong></td>' +
      '<td>' + esc(x.issuer || '—') + '</td><td>' + esc(fmtDate(x.earned)) + '</td>' +
      '<td>' + esc(fmtDate(x.expiry)) + '</td><td><span class="badge ' + st.cls + '">' + st.label + '</span></td>' +
      (editable ? '<td><button class="btn small danger" type="button" onclick="App.delTraining(\'' + x.id + '\')">Remove</button></td>' : '') + '</tr>';
  }).join('');
  return '<div class="table-wrap"><table><thead><tr><th>Training</th><th>Issuer</th><th>Earned</th><th>Expires</th><th>Status</th>' +
    (editable ? '<th></th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
}

function viewWorkerProfile(id) {
  var u = findUser(id);
  if (!u || u.role !== 'worker') return '<div class="card"><h1>Worker not found</h1><p><a href="#/workers">Back to workers</a></p></div>';
  var me = currentUser();
  var r = avgRating(u.id);
  var reviews = db.reviews.filter(function (x) { return x.targetUserId === u.id; });
  var html = (me && me.role === 'worker' ? '<p><a href="#/dashboard">&larr; Back to dashboard</a></p>' : '<p><a href="#/workers">&larr; Back to workers</a></p>') + '<div class="card">' +
    '<h1>' + esc(u.name) + '</h1>' +
    '<div class="worker-meta"><span>' + esc(u.trades.primary) + '</span>' +
    ((u.trades.secondary || []).length ? '<span>Also: ' + esc(u.trades.secondary.join(', ')) + '</span>' : '') +
    '<span>' + esc(u.city) + ', ' + esc(u.state) + '</span><span>Willing to travel ' + (u.radius || 25) + ' mi</span></div>' +
    '<p><span class="pay">' + esc(payLabel(u)) + '</span> ' + availBadge(u) + ' ' + authBadge(u) +
    (u.workAuthorized && u.authDate ? ' <span class="muted small">Confirmed ' + esc(fmtDate(u.authDate)) + '</span>' : '') + '</p>' +
    '<p><strong>' + (u.experienceYears || 0) + ' years of experience</strong>' +
    (r ? ' · <span class="stars">' + stars(r.avg) + '</span> ' + r.avg + ' (' + r.count + ' review' + (r.count === 1 ? '' : 's') + ')' : ' · No reviews yet') + '</p>' +
    (me ? '<dl class="kv"><dt>Phone</dt><dd>' + esc(u.phone || '—') + '</dd><dt>Email</dt><dd>' + esc(u.email) + '</dd></dl>' :
      '<p class="muted">' + (lang === 'es' ? 'Inicia sesión para ver la información de contacto.' : 'Sign in to see contact information.') + '</p>') + '</div>';

  html += '<div class="card"><h3>Training &amp; certifications</h3>' + trainingTable(u, false) +
    '<p class="small muted">Expired certifications are shown as expired. Workers see a reminder before a certification expires.</p></div>';

  if ((u.learningBadges && (u.learningBadges.fallAwarenessV2 || u.learningBadges.fallAwareness)) || videoWatched(u)) {
    html += '<div class="card"><h3>Learning badges</h3>' + learningBadge(u, false) + ' ' + videoBadge(u, false) +
      (u.learningBadges && u.learningBadges.fallAwareness && !u.learningBadges.fallAwarenessV2 ? '<p>Earlier one-question activity completed ' + esc(fmtDate(u.learningBadges.fallAwareness)) + '. Complete the new four-question quiz to earn the current badge.</p>' : '') +
      '<p class="small muted">Prototype quiz completion on this device; video viewing and identity are not verified. This is not a certification.</p></div>';
  }

  if (u.history && u.history.length) {
    html += '<div class="card"><h3>Work history</h3><ul class="list-plain">' +
      u.history.map(function (h) {
        return '<li><strong>' + esc(h.role) + '</strong> — ' + esc(h.employer) + '<br><span class="muted">' + esc(h.start) + ' to ' + esc(h.end || 'present') + '</span></li>';
      }).join('') + '</ul></div>';
  }
  if (me && me.role === 'employer') {
    if (u.references && u.references.length) {
      html += '<div class="card"><h3>References</h3><ul class="list-plain">' +
        u.references.map(function (x) { return '<li><strong>' + esc(x.name) + '</strong> — ' + esc(x.phone || '') + '</li>'; }).join('') + '</ul></div>';
    }
  } else if (!me) {
    html += '<p class="muted">Sign in as a subcontractor to see references and contact this worker.</p>';
  }

  if (reviews.length) {
    html += '<div class="card"><h3>Reviews</h3><ul class="list-plain">' +
      reviews.map(function (x) {
        var a = findUser(x.authorId);
        return '<li><span class="stars">' + stars(x.rating) + '</span> ' + esc(x.text) +
          '<br><span class="muted">— ' + esc(a ? (a.company || a.name) : 'Subcontractor') + ', ' + esc(fmtDate(x.at)) + '</span></li>';
      }).join('') + '</ul></div>';
  }

  if (me && me.role === 'employer') {
    var fav = db.favorites.some(function (x) { return x.employerId === me.id && x.workerId === u.id; });
    var myJobs = db.jobs.filter(function (j) { return j.employerId === me.id && j.status === 'open'; });
    html += '<div class="card"><h3>Hire ' + esc(u.name.split(' ')[0]) + '</h3>' +
      '<div class="actions-row"><button class="btn secondary" type="button" onclick="App.favToggle(\'' + u.id + '\')">' +
      (fav ? '★ Saved — remove' : '☆ Save worker') + '</button>' +
      '<button class="btn" type="button" onclick="App.startThread(null,\'' + u.id + '\')">Message</button></div>';
    if (myJobs.length) {
      html += '<form onsubmit="return App.inviteWorker(event,\'' + u.id + '\')" style="margin-top:14px">' +
        '<label>Invite to apply for one of your open jobs<select name="jobId">' +
        myJobs.map(function (j) { return '<option value="' + j.id + '">' + esc(j.title) + ' — ' + esc(j.city) + '</option>'; }).join('') +
        '</select></label><button class="btn" type="submit">Send invite</button></form>';
    } else {
      html += '<p class="muted">Post a job first to invite this worker to apply.</p>';
    }
    var hired = db.applications.find(function (a) { return a.workerId === u.id && a.employerId === me.id && a.status === 'hired'; });
    if (hired) {
      var already = db.reviews.some(function (x) { return x.targetUserId === u.id && x.authorId === me.id && x.jobId === hired.jobId; });
      if (!already) {
        html += '<h3 style="margin-top:18px">Leave a review</h3><form onsubmit="return App.submitReview(event,\'' + u.id + '\',\'' + hired.jobId + '\')">' +
          '<label>Rating<select name="rating"><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — OK</option><option value="2">2 — Poor</option><option value="1">1 — Bad</option></select></label>' +
          '<label>Review<textarea name="text" placeholder="How was the work? On time? Good quality?"></textarea></label>' +
          '<button class="btn" type="submit">Submit review</button></form>';
      }
    }
    html += '</div>';
  }
  if (me && me.id === u.id) {
    html += '<p><a class="btn secondary" href="#/dashboard?tab=profile">Edit my profile</a></p>';
  }
  return html;
}

/* ---------------- worker dashboard ---------------- */
function dashTabs(tabs, active) {
  return '<div class="tabs">' + tabs.map(function (x) {
    return '<button type="button" class="tab' + (x[0] === active ? ' active' : '') + '" onclick="App.setTab(\'' + x[0] + '\')">' + esc(x[1]) + '</button>';
  }).join('') + '</div>';
}

function viewWorkerDashboard(tab) {
  ui.wTab = tab;
  var u = currentUser();
  var html = '<h1>My Dashboard</h1>' +
    dashTabs([['applications', 'My Applications'], ['profile', 'My Profile'], ['training', 'Training'], ['alerts', 'Job Alerts'], ['reviews', 'My Reviews']], tab);

  if (tab === 'applications') {
    var apps = db.applications.filter(function (a) { return a.workerId === u.id; });
    if (!apps.length) {
      html += '<div class="card"><p>No applications yet.</p><p><a class="btn" href="#/jobs">Browse jobs</a></p></div>';
    } else {
      html += apps.map(function (a) {
        var j = findJob(a.jobId);
        var e = j ? employerOf(j) : null;
        return '<div class="card"><h3><a href="#/jobs/' + a.jobId + '">' + esc(j ? j.title : 'Job removed') + '</a></h3>' +
          '<p class="muted">' + esc(e ? e.company : '') + ' · ' + esc(j ? j.city : '') + ' · Applied ' + esc(fmtDate(a.createdAt)) + '</p>' +
    '<p>Status: ' + appStatusBadge(a.status) + '</p>' +
    (a.status === 'hired' && j ? '<p>Proposed start: ' + esc(fmtDate(j.startDate)) + ' · ' + (a.startConfirmation === 'confirmed' ? 'Worker confirmed on this device' : a.startConfirmation === 'declined' ? 'Worker cannot start on this date' : 'Awaiting worker response') + '</p>' +
      '<div class="actions-row"><button class="btn small" type="button" onclick="App.confirmStart(\'' + a.id + '\',\'confirmed\')">Confirm start date</button><button class="btn small ghost" type="button" onclick="App.confirmStart(\'' + a.id + '\',\'declined\')">Cannot start on this date</button></div>' : '') +
          (a.message ? '<p class="muted">“' + esc(a.message) + '”</p>' : '') +
          '<p><a class="btn small secondary" href="#/messages">Messages</a></p></div>';
      }).join('');
    }
  } else if (tab === 'profile') {
    html += '<div class="form-card"><div class="card"><h3>Edit my profile</h3>' +
      '<form onsubmit="return App.saveProfile(event)">' +
      '<label>Full name<input name="name" required value="' + esc(u.name) + '"></label>' +
      '<label>Phone<input name="phone" type="tel" value="' + esc(u.phone || '') + '"></label>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      '<label>City<input name="city" required value="' + esc(u.city) + '"></label>' +
      '<label>ZIP<input name="zip" value="' + esc(u.zip || '') + '"></label></div>' +
      '<label>State (2-letter abbreviation)<input name="state" required pattern="[A-Za-z]{2}" maxlength="2" value="' + esc(u.state || '') + '"></label>' +
      '<label>Willing to travel (miles)<input name="radius" type="number" min="0" max="200" value="' + esc(u.radius || 25) + '"></label>' +
      '<label>Primary trade<select name="trade">' + TRADES.map(function (x) { return '<option value="' + esc(x) + '"' + (u.trades.primary === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label>' +
      '<label>Secondary trades <span class="hint">Hold Ctrl (or Cmd) to pick more than one.</span><select name="secondary" multiple size="5">' +
      TRADES.map(function (x) { return '<option value="' + esc(x) + '"' + ((u.trades.secondary || []).indexOf(x) !== -1 ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label>' +
      '<label>Years of experience<input name="experienceYears" type="number" min="0" max="60" value="' + esc(u.experienceYears || 0) + '"></label>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      '<label>Pay from ($/hr)<input name="payMin" type="number" min="0" value="' + esc(u.payMin || '') + '"></label>' +
      '<label>Pay to ($/hr)<input name="payMax" type="number" min="0" value="' + esc(u.payMax || '') + '"></label></div>' +
      '<label>Availability<select name="availability">' +
      '<option value="now"' + (u.availability === 'now' ? ' selected' : '') + '>Available now</option>' +
      '<option value="date"' + (u.availability === 'date' ? ' selected' : '') + '>Available from a date</option>' +
      '<option value="no"' + (u.availability === 'no' ? ' selected' : '') + '>Not available</option></select></label>' +
      '<label>Available from (if dated)<input name="availableFrom" type="date" value="' + esc(u.availableFrom || '') + '"></label>' +
      '<div class="checkbox-row"><input type="checkbox" name="workAuthorized"' + (u.workAuthorized ? ' checked' : '') + '>' +
      '<span><strong>I confirm I am legally authorized to work in the United States.</strong><br>' +
      '<span class="muted small">Your employer still completes their own I-9 check after hiring. ' +
      (u.authDate ? 'Last confirmed ' + esc(fmtDate(u.authDate)) + '.' : 'Not confirmed yet.') +
      ' We never ask for a Social Security number or ID documents.</span></span></div>' +
      '<button class="btn block" type="submit">Save profile</button></form></div></div>';
  } else if (tab === 'training') {
    html += '<div class="card"><h3>' + (lang === 'es' ? 'Mis insignias de aprendizaje' : 'My learning badges') + '</h3>' + badgeCollection(u) +
      (u.learningBadges && u.learningBadges.fallAwareness && !u.learningBadges.fallAwarenessV2 ? '<p class="small muted">You completed the earlier one-question activity. Try the updated quiz to earn the new badge.</p>' : '') +
      '<p class="small muted">Quiz badges are awareness activities, not certifications. Progress is stored only on this device.</p><a class="btn secondary" href="#/learn">Explore free learning</a></div>';
    var expired = u.training.filter(function (x) { return certStatus(x).cls === 'red'; });
    var soon = u.training.filter(function (x) { return certStatus(x).cls === 'amber'; });
    html += '<div class="card"><h3>My training &amp; certifications</h3>' + trainingTable(u, true) + '</div>';
    if (expired.length || soon.length) {
      html += '<div class="notice warn"><strong>Reminders:</strong> ' +
        (expired.length ? expired.length + ' certification' + (expired.length === 1 ? '' : 's') + ' expired. ' : '') +
        (soon.length ? soon.length + ' expire' + (soon.length === 1 ? 's' : '') + ' within 30 days. ' : '') +
        'Renew them to stay hireable.</div>';
    }
    html += '<div class="card"><h3>Add training</h3><form onsubmit="return App.addTraining(event)">' +
      '<label>Training type<select name="type">' + TRAINING_TYPES.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('') + '</select></label>' +
      '<label>If "Other Training", name it<input name="otherName" placeholder="e.g. Rigging Safety"></label>' +
      '<label>Issuer / school<input name="issuer" placeholder="e.g. OSHA, ABC Safety, Florida DBPR"></label>' +
      '<label>Date earned<input name="earned" type="date" required></label>' +
      '<label>Expiry date <span class="hint">Leave blank if it never expires.</span><input name="expiry" type="date"></label>' +
      '<button class="btn" type="submit">Add training</button></form></div>';
  } else if (tab === 'alerts') {
    html += emailPreferences(u);
    var alerts = db.alerts.filter(function (a) { return a.workerId === u.id; });
    html += '<div class="card"><h3>Job alerts</h3>' +
      (alerts.length ? '<ul class="list-plain">' + alerts.map(function (a) {
        var n = searchJobs({ trade: a.trade, location: a.location }).filter(function (j) { return j.status === 'open'; }).length;
        return '<li><strong>' + esc(a.trade) + '</strong> near <strong>' + esc(a.location) + '</strong> — ' + n + ' open job' + (n === 1 ? '' : 's') +
          ' <button class="btn small danger" type="button" onclick="App.delAlert(\'' + a.id + '\')">Remove</button></li>';
      }).join('') + '</ul>' : '<p class="muted">No alerts yet. Set one and we will count matching jobs for you.</p>') +
      '<form onsubmit="return App.addAlert(event)"><label>Trade<select name="trade">' +
      TRADES.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('') + '</select></label>' +
      '<label>Location<input name="location" list="cityList" required placeholder="City"><datalist id="cityList">' + cityOptions() + '</datalist></label>' +
      '<button class="btn" type="submit">Add alert</button></form></div>';
  } else if (tab === 'reviews') {
    var rs = db.reviews.filter(function (x) { return x.targetUserId === u.id; });
    var r = avgRating(u.id);
    html += '<div class="card"><h3>My reviews</h3>' +
      (r ? '<p><span class="stars">' + stars(r.avg) + '</span> <strong>' + r.avg + '</strong> from ' + r.count + ' review' + (r.count === 1 ? '' : 's') + '</p>' : '<p class="muted">No reviews yet. Reviews appear here after a subcontractor rates your work.</p>') +
      (rs.length ? '<ul class="list-plain">' + rs.map(function (x) {
        var a = findUser(x.authorId);
        return '<li><span class="stars">' + stars(x.rating) + '</span> ' + esc(x.text) +
          '<br><span class="muted">— ' + esc(a ? (a.company || a.name) : 'Subcontractor') + ', ' + esc(fmtDate(x.at)) + '</span></li>';
      }).join('') + '</ul>' : '') + '</div>';
  }
  return html;
}

/* ---------------- employer dashboard ---------------- */
function viewEmployerDashboard(tab, q) {
  ui.eTab = tab;
  var u = currentUser();
  var myJobs = db.jobs.filter(function (j) { return j.employerId === u.id; });
  var html = '<h1>' + esc(u.company || 'My Dashboard') + '</h1>' +
    '<p><a class="btn" href="#/employer/new">+ Post a job</a></p>' +
    dashTabs([['jobs', 'My Jobs'], ['applicants', 'Applicants'], ['saved', 'Saved Workers'], ['alerts', 'Email alerts'], ['company', 'Company Profile']], tab);

  if (tab === 'jobs') {
    if (!myJobs.length) {
      html += '<div class="card"><p>You have not posted a job yet.</p><p><a class="btn" href="#/employer/new">Post your first job</a></p></div>';
    } else {
      html += myJobs.map(function (j) {
        var n = db.applications.filter(function (a) { return a.jobId === j.id; }).length;
        var confirmed = db.applications.filter(function (a) { return a.jobId === j.id && a.status === 'hired' && a.startConfirmation === 'confirmed'; }).length;
        return '<div class="card"><h3><a href="#/jobs/' + j.id + '">' + esc(j.title) + '</a></h3>' +
          '<p class="muted">' + esc(j.trade) + ' · ' + esc(j.city) + ' · Starts ' + esc(fmtDate(j.startDate)) + ' · ' + money(j.payRate) + '/hr</p>' +
          '<p>' + statusBadge(j.status) + ' · ' + n + ' applicant' + (n === 1 ? '' : 's') + ' · ' + confirmed + ' of ' + (j.workersNeeded || 1) + ' start dates confirmed</p>' +
          '<div class="actions-row">' +
          '<a class="btn small secondary" href="#/employer?tab=applicants&job=' + j.id + '">View applicants</a>' +
          (j.status === 'open'
            ? '<button class="btn small ghost" type="button" onclick="App.setJobStatus(\'' + j.id + '\',\'filled\')">Mark filled</button>' +
              '<button class="btn small ghost" type="button" onclick="App.setJobStatus(\'' + j.id + '\',\'closed\')">Close job</button>'
            : '<button class="btn small ghost" type="button" onclick="App.setJobStatus(\'' + j.id + '\',\'open\')">Reopen job</button>') +
          '</div></div>';
      }).join('');
    }
  } else if (tab === 'applicants') {
    var sel = q.job || ui.empJobSel || (myJobs[0] && myJobs[0].id) || '';
    ui.empJobSel = sel;
    html += '<div class="card"><label>Choose a job<select onchange="App.pickEmpJob(this.value)">' +
      myJobs.map(function (j) { return '<option value="' + j.id + '"' + (j.id === sel ? ' selected' : '') + '>' + esc(j.title) + '</option>'; }).join('') +
      '</select></label></div>';
    if (!sel) { html += '<p class="empty">Post a job to see applicants.</p>'; return html; }
    var apps = db.applications.filter(function (a) { return a.jobId === sel; });
    if (!apps.length) { html += '<p class="empty">No applicants yet for this job.</p>'; return html; }
    html += apps.map(function (a) {
      var w = findUser(a.workerId);
      if (!w) return '';
      return '<div class="card"><h3><a href="#/workers/' + w.id + '">' + esc(w.name) + '</a></h3>' +
        '<p class="muted">' + esc(w.trades.primary) + ' · ' + esc(w.city) + ' · ' + (w.experienceYears || 0) + ' yrs · ' + esc(payLabel(w)) + ' · Applied ' + esc(fmtDate(a.createdAt)) + '</p>' +
        '<p>' + appStatusBadge(a.status) + ' ' + authBadge(w) + '</p>' +
        (a.status === 'hired' ? '<p class="muted">Start ' + esc(fmtDate((findJob(a.jobId) || {}).startDate)) + ': ' + (a.startConfirmation === 'confirmed' ? 'worker confirmed' : a.startConfirmation === 'declined' ? 'worker cannot start on this date' : 'awaiting worker response') + '</p>' : '') +
        (learningBadge(w, true) || videoBadge(w, true) ? '<div class="applicant-badges"><span class="small muted">Learning: </span>' + learningBadge(w, true) + ' ' + videoBadge(w, true) + '<p class="small muted">Quiz completion and self-reported viewing only; not a certification or verified training.</p></div>' : '') +
        (a.message ? '<p>“' + esc(a.message) + '”</p>' : '') +
        '<div class="actions-row"><select onchange="App.setAppStatus(\'' + a.id + '\', this.value)" aria-label="Application status">' +
        ['applied', 'viewed', 'shortlisted', 'hired', 'declined'].map(function (s) {
          return '<option value="' + s + '"' + (a.status === s ? ' selected' : '') + '>' + s.charAt(0).toUpperCase() + s.slice(1) + '</option>';
        }).join('') + '</select>' +
        '<button class="btn small secondary" type="button" onclick="App.startThread(\'' + a.jobId + '\',\'' + w.id + '\')">Message</button>' +
        '<a class="btn small ghost" href="#/workers/' + w.id + '">View profile</a></div></div>';
    }).join('');
  } else if (tab === 'alerts') {
    html += emailPreferences(u);
  } else if (tab === 'saved') {
    var favs = db.favorites.filter(function (x) { return x.employerId === u.id; })
      .map(function (x) { return findUser(x.workerId); }).filter(Boolean);
    html += favs.length ? favs.map(workerCard).join('') : '<p class="empty">No saved workers yet. Browse workers and tap “Save worker”.</p>';
  } else if (tab === 'company') {
    html += '<div class="form-card"><div class="card"><h3>Company profile</h3>' +
      '<form onsubmit="return App.saveCompany(event)">' +
      '<label>Company name<input name="company" required value="' + esc(u.company || '') + '"></label>' +
      '<label>Trade focus<input name="companyTrade" value="' + esc(u.companyTrade || '') + '" placeholder="e.g. General Contractor"></label>' +
      '<label>Company size<select name="companySize">' +
      ['1-10 employees', '11-50 employees', '51-200 employees', '200+ employees'].map(function (s) {
        return '<option value="' + s + '"' + (u.companySize === s ? ' selected' : '') + '>' + s + '</option>';
      }).join('') + '</select></label>' +
      '<label>City<input name="city" required value="' + esc(u.city) + '"></label>' +
      '<label>State (2-letter abbreviation)<input name="state" required pattern="[A-Za-z]{2}" maxlength="2" value="' + esc(u.state || '') + '"></label>' +
      '<label>About the company<textarea name="about">' + esc(u.about || '') + '</textarea></label>' +
      '<button class="btn block" type="submit">Save company profile</button></form></div></div>';
  }
  return html;
}

/* ---------------- post a job ---------------- */
function viewPostJob() {
  var u = currentUser();
  return '<h1>Post a job</h1><div class="form-card"><div class="card">' +
    '<form onsubmit="return App.postJob(event)">' +
    '<label>Job title<input name="title" required placeholder="e.g. Painters Needed — Office Build-Out"></label>' +
    '<label>Trade needed<select name="trade">' + TRADES.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('') + '</select></label>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
    '<label>Workers needed<input name="workersNeeded" type="number" min="1" max="100" value="1" required></label>' +
    '<label>Pay ($/hr)<input name="payRate" type="number" min="0" step="0.5" required placeholder="e.g. 26"></label></div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
    '<label>City<input name="city" required value="' + esc(u.city || '') + '"></label>' +
    '<label>ZIP<input name="zip" value="' + esc(u.zip || '') + '"></label></div>' +
    '<label>State (2-letter abbreviation)<input name="state" required pattern="[A-Za-z]{2}" maxlength="2" value="' + esc(u.state || '') + '"></label>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
    '<label>Start date<input name="startDate" type="date" required></label>' +
    '<label>Duration<input name="duration" required placeholder="e.g. 3 months"></label></div>' +
    '<label>Required certifications <span class="hint">Check all that apply.</span></label>' +
    '<div>' + TRAINING_TYPES.map(function (x) {
      return '<label class="checkbox-row" style="margin:6px 0"><input type="checkbox" name="cert" value="' + esc(x) + '"> ' + esc(x) + '</label>';
    }).join('') + '</div>' +
    '<div class="checkbox-row"><input type="checkbox" name="authRequired" checked>' +
    '<span><strong>Work authorization required</strong><br><span class="muted small">Only workers who confirmed they are legally authorized to work in the US can apply. You still complete your own I-9 check after hiring.</span></span></div>' +
    '<label>Job description<textarea name="description" required placeholder="What will the crew do? Hours? Tools needed?"></textarea></label>' +
    '<button class="btn block" type="submit">Post job</button></form></div></div>';
}

/* ---------------- messages ---------------- */
function otherParty(th, me) {
  var otherId = th.workerId === me.id ? th.employerId : th.workerId;
  return findUser(otherId);
}
function viewMessages() {
  var u = currentUser();
  var mine = db.threads.filter(function (x) { return x.workerId === u.id || x.employerId === u.id; });
  if (!mine.length) return '<h1>Messages</h1><div class="card"><p>No messages yet. Apply to a job or invite a worker to start a conversation.</p></div>';
  return '<h1>Messages</h1>' + mine.map(function (x) {
    var other = otherParty(x, u);
    var j = x.jobId ? findJob(x.jobId) : null;
    var last = x.messages[x.messages.length - 1];
    return '<a class="card thread-row" href="#/messages/' + x.id + '"><strong>' + esc(other ? other.name : 'Unknown') + '</strong> · ' +
      esc(j ? j.title : 'General message') + '<br><span class="muted">' + esc(last ? last.text.slice(0, 90) : '') + '</span></a>';
  }).join('');
}
function viewThread(id) {
  var u = currentUser();
  var th = db.threads.find(function (x) { return x.id === id; });
  if (!th || (th.workerId !== u.id && th.employerId !== u.id)) {
    return '<div class="card"><h1>Message not found</h1><p><a href="#/messages">Back to messages</a></p></div>';
  }
  var other = otherParty(th, u);
  var j = th.jobId ? findJob(th.jobId) : null;
  return '<p><a href="#/messages">&larr; Back to messages</a></p>' +
    '<div class="card"><h1>' + esc(other ? other.name : 'Unknown') + '</h1>' +
    '<p class="muted">' + esc(j ? j.title + ' · ' + j.city : 'General message') + '</p>' +
    '<div class="msg-list">' + th.messages.map(function (m) {
      var from = findUser(m.from);
      return '<div class="msg' + (m.from === u.id ? ' mine' : '') + '"><div class="who">' +
        esc(from ? from.name : 'Unknown') + ' · ' + esc(m.at) + '</div>' + esc(m.text) + '</div>';
    }).join('') + '</div>' +
    '<form onsubmit="return App.sendMessage(event,\'' + th.id + '\')">' +
    '<label>Message<textarea name="text" required placeholder="Write a message..."></textarea></label>' +
    '<button class="btn" type="submit">Send</button></form></div>';
}

/* ---------------- auth ---------------- */
function viewLogin(notice) {
  return '<div class="form-card"><h1>Sign in</h1>' +
    (notice ? '<div class="notice info">' + esc(notice) + '</div>' : '') +
    '<div class="card"><form onsubmit="return App.login(event)">' +
    '<label>Email<input name="email" type="email" required placeholder="you@example.com"></label>' +
    '<label>Password<input name="password" type="password" required placeholder="Your password"></label>' +
    '<button class="btn block" type="submit">Sign in</button></form>' +
    '<p class="muted" style="margin-top:14px">No account yet? <a href="#/signup">Create one — it is free.</a></p></div>' +
    '<div class="demo-box"><strong>Demo accounts</strong> (password for all three is <code>demo1234</code>)' +
    '<ul><li>Worker — <code>worker@demo.com</code> (Elena Rodriguez, painter) <button class="btn small ghost" type="button" onclick="App.demoFill(\'worker\')">Fill</button></li>' +
    '<li>Subcontractor — <code>employer@demo.com</code> (Mike Rivera, Orlando Build Group) <button class="btn small ghost" type="button" onclick="App.demoFill(\'employer\')">Fill</button></li>' +
    '<li>Admin — <code>admin@demo.com</code> <button class="btn small ghost" type="button" onclick="App.demoFill(\'admin\')">Fill</button></li></ul>' +
    '<p class="small muted">Demo data is sample data. The admin can delete all sample data from the Admin panel.</p></div></div>';
}

function viewSignup(role) {
  var isWorker = role !== 'employer';
  var html = '<div class="form-card"><h1>Create your account</h1>' +
    '<div class="notice warn" role="note">' + (lang === 'es' ?
      'Esta es una demostración. Los perfiles no se comparten y no se envían correos. No introduzcas contraseñas ni datos personales reales.' :
      'This is a demo. Profiles are not shared and no emails are sent. Do not enter real passwords or personal information.') + '</div>' +
    '<div class="tabs"><button type="button" class="tab' + (isWorker ? ' active' : '') + '" onclick="go(\'#/signup?role=worker\')">I am a worker</button>' +
    '<button type="button" class="tab' + (!isWorker ? ' active' : '') + '" onclick="go(\'#/signup?role=employer\')">I hire workers</button></div>';
  if (isWorker) {
    html += '<div class="card"><form onsubmit="return App.signupWorker(event)">' +
      '<label>Full name<input name="name" required placeholder="e.g. Elena Rodriguez"></label>' +
      '<label>Email<input name="email" type="email" required placeholder="you@example.com"></label>' +
      '<label>Password <span class="hint">At least 6 characters.</span><input name="password" type="password" required minlength="6"></label>' +
      '<label>Phone<input name="phone" type="tel" required placeholder="(407) 555-0100"></label>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      '<label>City<input name="city" required placeholder="Orlando"></label>' +
      '<label>ZIP<input name="zip" placeholder="32801"></label></div>' +
      '<label>State (2-letter abbreviation)<input name="state" required pattern="[A-Za-z]{2}" maxlength="2" placeholder="FL"></label>' +
      '<label>Willing to travel (miles)<input name="radius" type="number" min="0" max="200" value="25"></label>' +
      '<label>Primary trade<select name="trade">' + TRADES.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + '</option>'; }).join('') + '</select></label>' +
      '<label>Years of experience<input name="experienceYears" type="number" min="0" max="60" value="0"></label>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      '<label>Pay from ($/hr)<input name="payMin" type="number" min="0" value="20"></label>' +
      '<label>Pay to ($/hr)<input name="payMax" type="number" min="0" value="25"></label></div>' +
      '<div class="checkbox-row"><input type="checkbox" name="workAuthorized" required>' +
      '<span><strong>I confirm I am legally authorized to work in the United States. *</strong><br>' +
      '<span class="muted small">Required to create a worker profile. Your employer still completes their own I-9 check after hiring. We never ask for a Social Security number or ID documents.</span></span></div>' +
      '<button class="btn block" type="submit">Create worker profile</button></form></div>';
  } else {
    html += '<div class="card"><form onsubmit="return App.signupEmployer(event)">' +
      '<label>Your name<input name="name" required placeholder="e.g. Mike Rivera"></label>' +
      '<label>Email<input name="email" type="email" required placeholder="you@company.com"></label>' +
      '<label>Password <span class="hint">At least 6 characters.</span><input name="password" type="password" required minlength="6"></label>' +
      '<label>Phone<input name="phone" type="tel" placeholder="(407) 555-0100"></label>' +
      '<label>Company name<input name="company" required placeholder="e.g. Orlando Build Group"></label>' +
      '<label>Trade focus<input name="companyTrade" placeholder="e.g. General Contractor"></label>' +
      '<label>Company size<select name="companySize">' +
      ['1-10 employees', '11-50 employees', '51-200 employees', '200+ employees'].map(function (s) { return '<option value="' + s + '">' + s + '</option>'; }).join('') + '</select></label>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      '<label>City<input name="city" required placeholder="Orlando"></label>' +
      '<label>ZIP<input name="zip" placeholder="32801"></label></div>' +
      '<label>State (2-letter abbreviation)<input name="state" required pattern="[A-Za-z]{2}" maxlength="2" placeholder="FL"></label>' +
      '<label>About the company<textarea name="about" placeholder="What kind of work do you do?"></textarea></label>' +
      '<button class="btn block" type="submit">Create subcontractor account</button></form></div>';
  }
  return html + '</div>';
}

/* ---------------- admin ---------------- */
function sampleCounts() {
  return {
    users: db.users.filter(function (u) { return u.sample; }).length,
    jobs: db.jobs.filter(function (j) { return j.sample; }).length,
    threads: db.threads.filter(function (x) { return x.sample; }).length,
    reviews: db.reviews.filter(function (r) { return r.sample; }).length
  };
}
function viewAdmin(tab) {
  ui.aTab = tab;
  var me = currentUser();
  var html = '<h1>Admin Panel</h1>' +
    dashTabs([['overview', 'Overview'], ['users', 'Users'], ['jobs', 'Jobs'], ['sample', 'Sample Data']], tab);
  if (tab === 'overview') {
    var workers = db.users.filter(function (u) { return u.role === 'worker'; }).length;
    var emps = db.users.filter(function (u) { return u.role === 'employer'; }).length;
    var open = db.jobs.filter(function (j) { return j.status === 'open'; }).length;
    html += '<div class="stat-row">' +
      '<div class="stat"><div class="num">' + workers + '</div><div class="lbl">Workers</div></div>' +
      '<div class="stat"><div class="num">' + emps + '</div><div class="lbl">Subcontractors</div></div>' +
      '<div class="stat"><div class="num">' + open + '</div><div class="lbl">Open jobs</div></div>' +
      '<div class="stat"><div class="num">' + db.applications.length + '</div><div class="lbl">Applications</div></div></div>' +
      '<div class="card"><h3>Training types in the catalog</h3><p>' +
      TRAINING_TYPES.map(function (x) { return '<span class="badge navy">' + esc(x) + '</span>'; }).join(' ') + '</p>' +
      '<p class="muted">Workers pick from this list when they add training to their profile. Add new types by editing TRAINING_TYPES in app.js.</p></div>';
  } else if (tab === 'users') {
    html += '<div class="card"><div class="table-wrap"><table><thead><tr><th>Name</th><th>Role</th><th>Email</th><th>City</th><th></th><th></th></tr></thead><tbody>' +
      db.users.map(function (x) {
        return '<tr><td><strong>' + esc(x.name) + '</strong>' + (x.company ? '<br><span class="muted">' + esc(x.company) + '</span>' : '') + '</td>' +
          '<td>' + esc(x.role) + '</td><td>' + esc(x.email) + '</td><td>' + esc(x.city || '—') + '</td>' +
          '<td>' + (x.sample ? '<span class="badge orange">Sample</span>' : '') + '</td>' +
          '<td>' + (x.id !== me.id ? '<button class="btn small danger" type="button" onclick="App.adminDelUser(\'' + x.id + '\')">Delete</button>' : '<span class="muted">You</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  } else if (tab === 'jobs') {
    html += '<div class="card"><div class="table-wrap"><table><thead><tr><th>Job</th><th>Company</th><th>Status</th><th></th><th></th></tr></thead><tbody>' +
      db.jobs.map(function (j) {
        var e = employerOf(j);
        return '<tr><td><a href="#/jobs/' + j.id + '">' + esc(j.title) + '</a></td><td>' + esc(e ? e.company : '') + '</td>' +
          '<td>' + statusBadge(j.status) + '</td><td>' + (j.sample ? '<span class="badge orange">Sample</span>' : '') + '</td>' +
          '<td><button class="btn small danger" type="button" onclick="App.adminDelJob(\'' + j.id + '\')">Delete</button></td></tr>';
      }).join('') + '</tbody></table></div></div>';
  } else if (tab === 'sample') {
    var c = sampleCounts();
    html += '<div class="card"><h3>Sample data</h3>' +
      '<p>The app shipped with sample data so search, filters, and dashboards can be tested right away. It is labeled <span class="badge orange">Sample</span> everywhere it appears.</p>' +
      '<dl class="kv"><dt>Sample users</dt><dd>' + c.users + '</dd><dt>Sample jobs</dt><dd>' + c.jobs + '</dd>' +
      '<dt>Sample threads</dt><dd>' + c.threads + '</dd><dt>Sample reviews</dt><dd>' + c.reviews + '</dd></dl>' +
      '<p class="muted">Deleting sample data removes the 12 sample workers, 3 sample subcontractors, 8 sample jobs, sample applications, messages, and reviews — including the three demo accounts. Your own accounts, jobs, and applications stay.</p>' +
      '<button class="btn danger" type="button" onclick="App.adminDelSample()">Delete all sample data</button></div>';
  }
  return html;
}

/* ---------------- actions ---------------- */
function formVal(form, name) {
  var el = form.elements[name];
  return el ? (typeof el.value === 'string' ? el.value.trim() : el.value) : '';
}
function formChecked(form, name) {
  var el = form.elements[name];
  return !!(el && el.checked);
}
function formMulti(form, name) {
  var els = form.querySelectorAll('select[name="' + name + '"] option:checked');
  var out = [];
  for (var i = 0; i < els.length; i++) out.push(els[i].value);
  return out;
}
function formChecks(form, name) {
  var els = form.querySelectorAll('input[name="' + name + '"]:checked');
  var out = [];
  for (var i = 0; i < els.length; i++) out.push(els[i].value);
  return out;
}
function findOrCreateThread(jobId, workerId, employerId) {
  var th = db.threads.find(function (x) {
    return x.workerId === workerId && x.employerId === employerId && (x.jobId || null) === (jobId || null);
  });
  if (!th) {
    th = { id: uid('t'), jobId: jobId || null, workerId: workerId, employerId: employerId, messages: [] };
    db.threads.push(th); saveDB();
  }
  return th;
}

var App = {
  goLibrary: function () { var target = document.getElementById('library-title'); if (target) { target.setAttribute('tabindex', '-1'); target.focus(); } },
  filterVideos: function (e) {
    e.preventDefault();
    ui.videoFilter = { query: formVal(e.target, 'query').trim(), category: formVal(e.target, 'category'), status: formVal(e.target, 'status') };
    render();
    App.goLibrary();
    return false;
  },
  markCatalogVideo: function (id) {
    var u = currentUser();
    if (!u || u.role !== 'worker' || !VIDEO_CATALOG.some(function (v) { return v[0] === id; })) return;
    u.watchedVideos = u.watchedVideos || {};
    if (!u.watchedVideos[id]) u.watchedVideos[id] = todayISO();
    saveDB(); setFlash(lang === 'es' ? 'Video marcado como visto en este dispositivo.' : 'Video marked watched on this device.', 'success'); render();
    if (typeof document !== 'undefined') App.goLibrary();
  },
  saveEmailPreference: function (e) {
    e.preventDefault();
    var u = currentUser();
    if (!u || (u.role !== 'worker' && u.role !== 'employer')) return false;
    u.emailPreference = { enabled: formChecked(e.target, 'enabled'), trade: formVal(e.target, 'trade'), location: formVal(e.target, 'location') };
    saveDB(); setFlash('Preview preference saved on this device. No emails will be sent.', 'info'); render(); return false;
  },
  confirmStart: function (appId, response) {
    var u = currentUser();
    var a = db.applications.find(function (x) { return x.id === appId; });
    if (!u || u.role !== 'worker' || !a || a.workerId !== u.id || a.status !== 'hired' || ['confirmed', 'declined'].indexOf(response) < 0) return;
    a.startConfirmation = response; saveDB(); setFlash('Response saved on this device only.', 'success'); render();
  },
  toggleLang: function () { App.setLang(lang === 'en' ? 'es' : 'en'); },
  markVideo: function () {
    var u = currentUser();
    if (!requireRole(u, 'worker')) return;
    u.watchedVideos = u.watchedVideos || {};
    if (!u.watchedVideos.leadingEdge) u.watchedVideos.leadingEdge = todayISO();
    saveDB();
    setFlash(lang === 'es' ? '¡Insignia de primer video guardada en este dispositivo!' : 'First video badge saved on this device!', 'success');
    render();
  },
  learningQuiz: function (e) {
    e.preventDefault();
    var score = ['q1', 'q2', 'q3', 'q4'].filter(function (name) {
      var answer = e.target.querySelector('input[name="' + name + '"]:checked');
      return answer && answer.value === 'safe';
    }).length;
    var feedback = e.target.querySelector('.quiz-feedback');
    if (score < 4) {
      feedback.textContent = lang === 'es' ? 'Respondió correctamente ' + score + ' de 4. Repase la lección e intente de nuevo.' : 'You got ' + score + ' of 4 correct. Review the lesson and try again.';
    } else if (!requireRole(currentUser(), 'worker')) {
      feedback.textContent = lang === 'es' ? 'Las 4 respuestas son correctas. Inicie sesión como trabajador y responda de nuevo para guardar la insignia.' : 'All 4 correct. Sign in as a worker and answer again to save your badge on this device.';
    } else {
      var u = currentUser();
      u.learningBadges = u.learningBadges || {};
      u.learningBadges.fallAwarenessV2 = todayISO();
      saveDB();
      setFlash(lang === 'es' ? '¡Correcto! Su insignia se guardó en este dispositivo.' : 'Correct! Your quiz badge was saved on this device.', 'success');
      render();
    }
    return false;
  },
  setLang: function (l) {
    if (I18N[l]) { lang = l; store.set(LS_LANG, l); render(); }
  },
  logout: function (e) { if (e) e.preventDefault(); logout(); setFlash('You are signed out.'); go('#/'); render(); return false; },
  go: function (h) { go(h); },
  setTab: function (tab) {
    var r = parseHash();
    if (r.segs[0] === 'dashboard') ui.wTab = tab;
    if (r.segs[0] === 'employer') ui.eTab = tab;
    if (r.segs[0] === 'admin') ui.aTab = tab;
    render();
  },
  chipSearch: function (e, trade) {
    if (e) e.preventDefault();
    ui.jobFilter = { trade: trade };
    go('#/jobs');
    return false;
  },
  homeSearch: function (e) {
    e.preventDefault();
    ui.jobFilter = {
      trade: formVal(e.target, 'trade') || '',
      location: formVal(e.target, 'location') || '',
      radius: formVal(e.target, 'radius') || ''
    };
    go('#/jobs');
    return false;
  },
  jobsFilter: function (e) {
    e.preventDefault();
    ui.jobFilter = {
      keyword: formVal(e.target, 'keyword'),
      trade: formVal(e.target, 'trade'),
      location: formVal(e.target, 'location'),
      radius: formVal(e.target, 'radius'),
      minPay: formVal(e.target, 'minPay'),
      authOnly: formChecked(e.target, 'authOnly')
    };
    render();
    return false;
  },
  clearJobFilters: function () { ui.jobFilter = {}; render(); },
  workersFilter: function (e) {
    e.preventDefault();
    ui.workerFilter = {
      keyword: formVal(e.target, 'keyword'),
      trade: formVal(e.target, 'trade'),
      location: formVal(e.target, 'location'),
      radius: formVal(e.target, 'radius'),
      cert: formVal(e.target, 'cert'),
      availability: formVal(e.target, 'availability'),
      minExp: formVal(e.target, 'minExp'),
      authorizedOnly: formChecked(e.target, 'authorizedOnly')
    };
    render();
    return false;
  },
  clearWorkerFilters: function () { ui.workerFilter = {}; render(); },
  demoFill: function (role) {
    var map = { worker: 'worker@demo.com', employer: 'employer@demo.com', admin: 'admin@demo.com' };
    var form = document.querySelector('form');
    if (!form) return;
    form.elements['email'].value = map[role] || '';
    form.elements['password'].value = 'demo1234';
  },
  login: function (e) {
    e.preventDefault();
    var u = login(formVal(e.target, 'email'), formVal(e.target, 'password'));
    if (!u) { setFlash('Email or password is wrong. Try again.', 'error'); render(); return false; }
    setFlash('Welcome back, ' + u.name.split(' ')[0] + '.', 'success');
    if (u.role === 'worker') go('#/dashboard');
    else if (u.role === 'employer') go('#/employer');
    else go('#/admin');
    return false;
  },
  signupWorker: function (e) {
    e.preventDefault();
    var f = e.target;
    var pw = formVal(f, 'password');
    if (pw.length < 6) { setFlash('Password must be at least 6 characters.', 'error'); render(); return false; }
    if (!formChecked(f, 'workAuthorized')) {
      setFlash('Please confirm you are legally authorized to work in the United States.', 'error'); render(); return false;
    }
    var res = createUser({
      role: 'worker', name: formVal(f, 'name'), email: formVal(f, 'email'), password: pw,
      phone: formVal(f, 'phone'), city: formVal(f, 'city'), state: formVal(f, 'state').toUpperCase(), zip: formVal(f, 'zip'),
      radius: formVal(f, 'radius'), trade: formVal(f, 'trade'),
      experienceYears: formVal(f, 'experienceYears'),
      payMin: formVal(f, 'payMin'), payMax: formVal(f, 'payMax'), workAuthorized: true
    });
    if (res.error) { setFlash(res.error, 'error'); render(); return false; }
    session = { userId: res.user.id }; store.set(LS_SESSION, session);
    setFlash('Demo profile saved on this device only. It is not visible to other people.', 'info');
    go('#/dashboard?tab=training');
    return false;
  },
  signupEmployer: function (e) {
    e.preventDefault();
    var f = e.target;
    var pw = formVal(f, 'password');
    if (pw.length < 6) { setFlash('Password must be at least 6 characters.', 'error'); render(); return false; }
    var res = createUser({
      role: 'employer', name: formVal(f, 'name'), email: formVal(f, 'email'), password: pw,
      phone: formVal(f, 'phone'), city: formVal(f, 'city'), state: formVal(f, 'state').toUpperCase(), zip: formVal(f, 'zip'),
      company: formVal(f, 'company'), companyTrade: formVal(f, 'companyTrade'),
      companySize: formVal(f, 'companySize'), about: formVal(f, 'about')
    });
    if (res.error) { setFlash(res.error, 'error'); render(); return false; }
    session = { userId: res.user.id }; store.set(LS_SESSION, session);
    setFlash('Demo account saved on this device only. Job posts are not shared.', 'info');
    go('#/employer/new');
    return false;
  },
  saveProfile: function (e) {
    e.preventDefault();
    var u = currentUser();
    var f = e.target;
    u.name = formVal(f, 'name'); u.phone = formVal(f, 'phone');
    u.city = formVal(f, 'city'); u.state = formVal(f, 'state').toUpperCase(); u.zip = formVal(f, 'zip');
    u.radius = Number(formVal(f, 'radius')) || 25;
    u.trade = formVal(f, 'trade');
    u.trades = { primary: u.trade, secondary: formMulti(f, 'secondary') };
    u.experienceYears = Number(formVal(f, 'experienceYears')) || 0;
    u.payMin = Number(formVal(f, 'payMin')) || 0;
    u.payMax = Number(formVal(f, 'payMax')) || 0;
    u.availability = formVal(f, 'availability');
    u.availableFrom = formVal(f, 'availableFrom');
    var wasAuth = u.workAuthorized;
    u.workAuthorized = formChecked(f, 'workAuthorized');
    if (u.workAuthorized && !wasAuth) u.authDate = todayISO();
    if (!u.workAuthorized) u.authDate = '';
    saveDB();
    setFlash('Profile saved.', 'success');
    render();
    return false;
  },
  saveCompany: function (e) {
    e.preventDefault();
    var u = currentUser();
    var f = e.target;
    u.company = formVal(f, 'company'); u.companyTrade = formVal(f, 'companyTrade');
    u.companySize = formVal(f, 'companySize'); u.city = formVal(f, 'city'); u.state = formVal(f, 'state').toUpperCase();
    u.about = formVal(f, 'about');
    saveDB();
    setFlash('Company profile saved.', 'success');
    render();
    return false;
  },
  addTraining: function (e) {
    e.preventDefault();
    var u = currentUser();
    var f = e.target;
    var type = formVal(f, 'type');
    var expiry = formVal(f, 'expiry');
    var earned = formVal(f, 'earned');
    if (!earned) { setFlash('Pick the date you earned this training.', 'error'); render(); return false; }
    if (expiry && expiry < earned) { setFlash('Expiry date cannot be before the date earned.', 'error'); render(); return false; }
    u.training.push({ id: uid('tr'), type: type, otherName: formVal(f, 'otherName'),
      issuer: formVal(f, 'issuer'), earned: earned, expiry: expiry });
    saveDB();
    setFlash('Training added to your profile.', 'success');
    render();
    return false;
  },
  delTraining: function (id) {
    var u = currentUser();
    u.training = u.training.filter(function (x) { return x.id !== id; });
    saveDB(); render();
  },
  addAlert: function (e) {
    e.preventDefault();
    var u = currentUser();
    db.alerts.push({ id: uid('al'), workerId: u.id, trade: formVal(e.target, 'trade'), location: formVal(e.target, 'location') });
    saveDB();
    setFlash('Job alert added.', 'success');
    render();
    return false;
  },
  delAlert: function (id) {
    db.alerts = db.alerts.filter(function (a) { return a.id !== id; });
    saveDB(); render();
  },
  postJob: function (e) {
    e.preventDefault();
    var u = currentUser();
    var f = e.target;
    var j = createJob(u.id, {
      title: formVal(f, 'title'), trade: formVal(f, 'trade'),
      workersNeeded: formVal(f, 'workersNeeded'), city: formVal(f, 'city'),
      state: formVal(f, 'state').toUpperCase(), zip: formVal(f, 'zip'), startDate: formVal(f, 'startDate'),
      duration: formVal(f, 'duration'), payRate: formVal(f, 'payRate'),
      certsRequired: formChecks(f, 'cert'), authRequired: formChecked(f, 'authRequired'),
      description: formVal(f, 'description')
    });
    setFlash('Job posted. Workers can apply now.', 'success');
    go('#/jobs/' + j.id);
    return false;
  },
  setJobStatus: function (jobId, status) {
    var j = findJob(jobId);
    if (!j || j.external) return;
    j.status = status; saveDB();
    setFlash('Job marked as ' + status + '.', 'success');
    render();
  },
  applyJob: function (e, jobId) {
    e.preventDefault();
    var u = currentUser();
    var res = applyToJob(jobId, u.id, formVal(e.target, 'message'));
    if (res.error) { setFlash(res.error, 'error'); render(); return false; }
    setFlash('Application sent. The subcontractor can now see your profile.', 'success');
    go('#/dashboard');
    return false;
  },
  setAppStatus: function (appId, status) {
    var a = db.applications.find(function (x) { return x.id === appId; });
    var u = currentUser();
    if (!a || !u || u.role !== 'employer' || a.employerId !== u.id || ['applied', 'viewed', 'shortlisted', 'hired', 'declined'].indexOf(status) === -1) return;
    if (status !== 'hired' || a.status !== 'hired') delete a.startConfirmation;
    a.status = status; saveDB();
    setFlash('Application marked as ' + status + '.', 'success');
    render();
  },
  pickEmpJob: function (jobId) {
    ui.empJobSel = jobId;
    go('#/employer?tab=applicants&job=' + jobId);
  },
  favToggle: function (workerId) {
    var u = currentUser();
    if (!u || u.role !== 'employer') { setFlash('Sign in as a subcontractor to save workers.', 'error'); render(); return; }
    var i = db.favorites.findIndex(function (x) { return x.employerId === u.id && x.workerId === workerId; });
    if (i === -1) { db.favorites.push({ employerId: u.id, workerId: workerId }); setFlash('Worker saved.', 'success'); }
    else { db.favorites.splice(i, 1); setFlash('Worker removed from saved.', 'info'); }
    saveDB(); render();
  },
  inviteWorker: function (e, workerId) {
    e.preventDefault();
    var u = currentUser();
    var jobId = formVal(e.target, 'jobId');
    var job = findJob(jobId);
    if (!job) { setFlash('Pick one of your open jobs.', 'error'); render(); return false; }
    if (db.applications.some(function (a) { return a.jobId === jobId && a.workerId === workerId; })) {
      setFlash('This worker already applied to that job.', 'info'); render(); return false;
    }
    db.applications.push({ id: uid('a'), jobId: jobId, workerId: workerId, employerId: u.id,
      status: 'invited', message: 'Invited by ' + (u.company || u.name) + ' to apply.', createdAt: todayISO() });
    saveDB();
    setFlash('Invite sent. The worker will see it in their applications.', 'success');
    render();
    return false;
  },
  startThread: function (jobId, otherId) {
    var u = currentUser();
    if (!u) { setFlash('Sign in to message.', 'error'); go('#/login'); return; }
    var empId, wId;
    if (u.role === 'employer') { empId = u.id; wId = otherId; }
    else if (u.role === 'worker') { wId = u.id; empId = otherId; }
    else { setFlash('Admins cannot message from here.', 'error'); return; }
    var th = findOrCreateThread(jobId, wId, empId);
    go('#/messages/' + th.id);
  },
  sendMessage: function (e, threadId) {
    e.preventDefault();
    var u = currentUser();
    var th = db.threads.find(function (x) { return x.id === threadId; });
    if (!th) return false;
    var text = formVal(e.target, 'text');
    if (!text) return false;
    th.messages.push({ from: u.id, text: text,
      at: new Date().toISOString().slice(0, 16).replace('T', ' ') });
    saveDB();
    render();
    return false;
  },
  submitReview: function (e, targetId, jobId) {
    e.preventDefault();
    var u = currentUser();
    var f = e.target;
    db.reviews.push({ id: uid('r'), targetUserId: targetId, authorId: u.id, jobId: jobId,
      rating: Number(formVal(f, 'rating')) || 5, text: formVal(f, 'text'), at: todayISO() });
    saveDB();
    setFlash('Review submitted. Thank you.', 'success');
    render();
    return false;
  },
  adminDelSample: function () {
    if (typeof window !== 'undefined' && !window.confirm('Delete ALL sample data? This removes the sample workers, jobs, applications, messages, reviews, and the demo accounts. Your own data stays.')) return;
    var before = deleteSampleData();
    setFlash('Sample data deleted (' + before.users + ' users, ' + before.jobs + ' jobs removed).', 'success');
    go('#/admin');
    render();
  },
  adminDelUser: function (id) {
    if (typeof window !== 'undefined' && !window.confirm('Delete this user? Their jobs and applications stay but will show as removed.')) return;
    db.users = db.users.filter(function (x) { return x.id !== id; });
    saveDB(); render();
  },
  adminDelJob: function (id) {
    if (typeof window !== 'undefined' && !window.confirm('Delete this job and its applications?')) return;
    db.jobs = db.jobs.filter(function (x) { return x.id !== id; });
    db.applications = db.applications.filter(function (a) { return a.jobId !== id; });
    saveDB(); render();
  }
};
if (typeof window !== 'undefined') window.App = App;

/* ---------------- init ---------------- */
function init() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  applyBranding();
  renderChrome();
  render();
  loadExternalJobs();
  window.addEventListener('hashchange', render);
}
init();

/* Node test API (no DOM in Node) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    APP_NAME: APP_NAME, TRADES: TRADES, TRAINING_TYPES: TRAINING_TYPES, CITIES: CITIES,
    createUser: createUser, createJob: createJob, applyToJob: applyToJob,
    searchJobs: searchJobs, searchWorkers: searchWorkers, seedDB: seedDB,
    deleteSampleData: deleteSampleData, hashPw: hashPw, certStatus: certStatus,
    jobCard: jobCard, viewJobDetail: viewJobDetail, payDisplay: payDisplay,
    setExternalJobs: setExternalJobs, getExternalJobs: getExternalJobs,
    getDB: function () { return db; },
    resetDB: function () { db = seedDB(); saveDB(); return db; },
    login: login, logout: logout, canViewJob: canViewJob, canViewWorker: canViewWorker, viewWorkerProfile: viewWorkerProfile,
    learningQuiz: App.learningQuiz, learningBadge: learningBadge, viewLearning: viewLearning,
    markVideo: App.markVideo, videoBadge: videoBadge, setLang: App.setLang,
    toggleLang: App.toggleLang, getLang: function () { return lang; }, spanishText: SPANISH_TEXT,
    matchesLocation: matchesLocation, confirmStart: App.confirmStart, setAppStatus: App.setAppStatus,
    markCatalogVideo: App.markCatalogVideo, badgeCollection: badgeCollection, videoCatalog: VIDEO_CATALOG,
    filterVideoCatalog: filterVideoCatalog
  };
}
})();
