const { test } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app.js');

test('signed-out worker profile omits phone, email and references from rendered HTML', () => {
  app.resetDB();
  app.logout();
  const html = app.viewWorkerProfile('u_w1');
  assert.doesNotMatch(html, /marcus\.j@example\.com|\(407\) 555-0101|\(407\) 555-0142/);
  assert.match(html, /Sign in to see contact information/);
  app.login('employer@demo.com', 'demo1234');
  const signedIn = app.viewWorkerProfile('u_w1');
  assert.match(signedIn, /marcus\.j@example\.com/);
  assert.match(signedIn, /\(407\) 555-0101/);
  app.logout();
});
