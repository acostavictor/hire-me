import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isConstructionJob } from './construction-filter.mjs';
import { normalizeJob } from './fetch-jobs.mjs';

test('rejects unrelated search matches and ambiguous non-jobsite work', () => {
  const cases = [
    ['Mason', 'Speech Language Pathologist - Mason City, IA', 'Healthcare'],
    ['Mason', 'Buyer', 'Mason City construction company'],
    ['Painter', 'Automotive Painter', 'Paint vehicles'],
    ['General Laborer', 'Production General Laborer', 'Bakery production'],
    ['Welder', 'Become a Certified Welder | Welding Training Program', 'Construction'],
    ['Heavy Equipment Operator', 'Landfill Heavy Equipment Operator', 'Construction equipment']
  ];
  for (const [trade, title, description] of cases) {
    assert.equal(isConstructionJob({ title, description }, trade), false, title);
  }
});

test('accepts representative construction roles and rejects unrelated normalized results', () => {
  for (const [trade, title, description] of [
    ['Mason', 'Mason Tender', 'Assist masonry crews'],
    ['Painter', 'Painter', 'Residential construction painting'],
    ['General Laborer', 'General Laborer', 'Work on a construction jobsite'],
    ['Electrician', 'Journeyman Electrician', 'Commercial work'],
    ['Roofer', 'Commercial Roofer', 'Install roofs']
  ]) assert.equal(isConstructionJob({ title, description }, trade), true, title);
  assert.equal(normalizeJob({ id: 1, title: 'Buyer', redirect_url: 'https://example.com' }, 'Mason'), null);
});
