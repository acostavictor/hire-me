import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectDigestItems } from '../firebase/weekly-digest.mjs';

const period = ['2026-12-01T00:00:00Z', '2026-12-08T00:00:00Z'];
const pref = { enabled: true, trade: 'Painter', city: 'Orlando', state: 'FL' };
const job = { id: 'one', kind: 'job', status: 'open', visibility: 'public', trade: 'Painter', title: 'Painter needed', city: 'Orlando', state: 'FL', zip: '32801', createdAt: '2026-12-03T10:00:00Z' };

test('only verified opted-in workers receive matching public open jobs, without duplicates', () => {
  const user = { role: 'worker', emailVerified: true };
  assert.equal(selectDigestItems(user, pref, [job, job, { ...job, id: 'two', status: 'closed' }], ...period).length, 1);
  assert.deepEqual(selectDigestItems({ ...user, emailVerified: false }, pref, [job], ...period), []);
  assert.deepEqual(selectDigestItems(user, { ...pref, enabled: false }, [job], ...period), []);
  assert.deepEqual(selectDigestItems(user, { ...pref, state: 'CA' }, [job], ...period), []);
});
test('employer digest excludes non-public workers and private contact data', () => {
  const worker = { ...job, kind: 'worker', available: true, email: 'private@example.test', phone: '123', workAuthorized: true };
  const results = selectDigestItems({ role: 'employer', emailVerified: true }, pref, [worker, { ...worker, id: 'private', visibility: 'private' }], ...period);
  assert.deepEqual(results, [{ id: 'one', trade: 'Painter', city: 'Orlando', state: 'FL' }]);
});
test('ZIP matching and time boundaries require reliable data', () => {
  const user = { role: 'worker', emailVerified: true };
  assert.equal(selectDigestItems(user, { ...pref, zip: '32801' }, [job], ...period).length, 1);
  assert.equal(selectDigestItems(user, { ...pref, zip: '32802' }, [job], ...period).length, 0);
  assert.equal(selectDigestItems(user, pref, [job], 'invalid', period[1]).length, 0);
  assert.equal(selectDigestItems(user, pref, [{ ...job, createdAt: period[1] }], ...period).length, 0);
});
