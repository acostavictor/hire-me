import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VIDEOS, QUESTIONS, FLASHCARDS, watchedCount, earnedBadges } from '../learning-content.mjs';
test('badge milestones count distinct catalog videos only', () => {
  const progress={watched:[...VIDEOS.slice(0,5).map(v=>v[0]),VIDEOS[0][0],'unknown'],fallQuizPassed:true};
  assert.equal(watchedCount(progress),5);
  assert.deepEqual(earnedBadges(progress),['fall','video1','video5']);
  assert.equal(QUESTIONS.length,4); assert.ok(FLASHCARDS.length>=4);
});
