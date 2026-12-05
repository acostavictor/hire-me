const { test } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app.js');

function submission(answers) {
  const feedback = { textContent: '' };
  return { feedback, event: { preventDefault() {}, target: { querySelector(selector) {
    if (selector === '.quiz-feedback') return feedback;
    const match = selector.match(/name="(q\d)"/);
    return match && answers[match[1]] ? { value: answers[match[1]] } : null;
  } } } };
}

test('four correct answers are required to earn the current badge', () => {
  app.resetDB();
  app.login('worker@demo.com', 'demo1234');
  const worker = app.getDB().users.find(u => u.email === 'worker@demo.com');
  worker.learningBadges = { fallAwareness: '2026-01-01' };
  assert.equal(app.learningBadge(worker, false), '');
  const failed = submission({ q1: 'safe', q2: 'safe', q3: 'unsafe', q4: 'safe' });
  app.learningQuiz(failed.event);
  assert.match(failed.feedback.textContent, /3 of 4/);
  assert.equal(worker.learningBadges.fallAwarenessV2, undefined);
  app.learningQuiz(submission({ q1: 'safe', q2: 'safe', q3: 'safe', q4: 'safe' }).event);
  assert.ok(worker.learningBadges.fallAwarenessV2);
  assert.match(app.learningBadge(worker, true), /Four-question quiz passed/);
});

test('lesson includes four questions, an embedded player and flashcards', () => {
  const html = app.viewLearning();
  assert.equal((html.match(/<fieldset>/g) || []).length, 4);
  assert.match(html, /youtube-nocookie\.com\/embed/);
  assert.match(html, /<details class="flashcard">/);
});

test('video milestone is self-reported and recorded once per video', () => {
  app.resetDB(); app.login('worker@demo.com', 'demo1234');
  const worker = app.getDB().users.find(u => u.email === 'worker@demo.com');
  assert.equal(app.videoBadge(worker, false), '');
  app.markVideo();
  const date = worker.watchedVideos.leadingEdge;
  app.markVideo();
  assert.equal(worker.watchedVideos.leadingEdge, date);
  assert.match(app.videoBadge(worker, true), /Video marked watched/);
  assert.match(app.videoBadge(worker, true), /<svg/);
});

test('Spanish learning translations and badge labels are available', () => {
  app.setLang('es');
  assert.equal(app.spanishText['Knowledge check'], 'Compruebe sus conocimientos');
  assert.match(app.videoBadge({ watchedVideos: { leadingEdge: '2026-01-01' } }, false), /Primer video/);
  app.setLang('en');
});

test('language toggle switches in both directions', () => {
  app.setLang('en');
  app.toggleLang();
  assert.equal(app.getLang(), 'es');
  app.toggleLang();
  assert.equal(app.getLang(), 'en');
});

test('video library filters by bilingual search, topic and saved progress', () => {
  const worker = { watchedVideos: { floor: '2026-12-05' } };
  assert.deepEqual(app.filterVideoCatalog(worker, { query: 'excavac' }).map(v => v[0]), ['trench', 'soil']);
  assert.deepEqual(app.filterVideoCatalog(worker, { category: 'falls', status: 'watched' }).map(v => v[0]), ['floor']);
  assert.equal(app.filterVideoCatalog(worker, { category: 'falls', status: 'unwatched' }).length, 5);
  assert.equal(app.filterVideoCatalog(worker, { query: 'nonexistent' }).length, 0);
});
