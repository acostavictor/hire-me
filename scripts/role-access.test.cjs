const { test } = require('node:test');
const assert = require('node:assert/strict');
const { canViewJob, canViewWorker } = require('../app.js');

test('employers can view their own posts but not other job details', () => {
  const employer = { id: 'employer1', role: 'employer' };
  assert.equal(canViewJob(employer, { employerId: 'employer1' }), true);
  assert.equal(canViewJob(employer, { employerId: 'employer2' }), false);
  assert.equal(canViewJob(employer, { employerId: 'employer1', external: true }), false);
  assert.equal(canViewJob(employer, null), false);
  assert.equal(canViewJob({ role: 'worker' }, { employerId: 'employer2' }), true);
});

test('workers can view their own profile but not other worker profiles', () => {
  const worker = { id: 'worker1', role: 'worker' };
  assert.equal(canViewWorker(worker, 'worker1'), true);
  assert.equal(canViewWorker(worker, 'worker2'), false);
  assert.equal(canViewWorker({ role: 'employer' }, 'worker2'), true);
});
