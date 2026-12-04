const { test } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app.js');

test('location search matches city, state and known ZIP, without treating blank radius as all cities', () => {
  const item = { city: 'Orlando', state: 'FL', zip: '32801' };
  assert.equal(app.matchesLocation(item, 'Orlando', ''), true);
  assert.equal(app.matchesLocation(item, 'FL', ''), true);
  assert.equal(app.matchesLocation(item, '32801', ''), true);
  assert.equal(app.matchesLocation(item, 'Miami', ''), false);
  assert.equal(app.matchesLocation({ city: 'Orlando', state: 'FL', zip: '' }, '32801', ''), false);
});

test('only the employer can set status and only the hired worker can confirm', () => {
  app.resetDB();
  const a = app.getDB().applications.find(x => x.id === 'a1');
  app.login('worker@demo.com', 'demo1234');
  app.setAppStatus('a1', 'hired');
  assert.equal(a.status, 'shortlisted');
  app.confirmStart('a1', 'confirmed');
  assert.equal(a.startConfirmation, undefined);
  app.login('employer@demo.com', 'demo1234');
  app.setAppStatus('a1', 'hired');
  assert.equal(a.status, 'hired');
  app.confirmStart('a1', 'confirmed');
  assert.equal(a.startConfirmation, undefined);
  app.login('worker@demo.com', 'demo1234');
  app.confirmStart('a1', 'confirmed');
  assert.equal(a.startConfirmation, 'confirmed');
});

test('viewing milestones count distinct catalog videos only', () => {
  app.resetDB(); app.login('worker@demo.com', 'demo1234');
  const worker = app.getDB().users.find(u => u.email === 'worker@demo.com');
  worker.watchedVideos = {};
  app.markCatalogVideo('floor'); app.markCatalogVideo('floor');
  assert.equal(Object.keys(worker.watchedVideos).length, 1);
  for (const v of app.videoCatalog.slice(1, 5)) app.markCatalogVideo(v[0]);
  assert.match(app.badgeCollection(worker), /5 videos ✓/);
  assert.match(app.badgeCollection(worker), /5 \/ 15/);
  app.markCatalogVideo('not-real');
  assert.equal(Object.keys(worker.watchedVideos).length, 5);
});
