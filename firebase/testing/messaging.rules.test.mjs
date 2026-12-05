import { readFileSync } from 'node:fs';
import { test, after } from 'node:test';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';

const original = readFileSync(new URL('./firestore.candidate.rules', import.meta.url), 'utf8');
const fragment = readFileSync(new URL('./messaging.rules.fragment', import.meta.url), 'utf8');
const marker = 'match /applications/{applicationId} {';
if (!original.includes(marker)) throw new Error('Application rules not found');
// Test against either the already integrated fragment or a temporary in-memory version.
const rules = original.includes('function parentApplication()') ? original : original.replace(marker, marker + '\n' + fragment);
const env = await initializeTestEnvironment({ projectId: 'demo-fasthire-rules', firestore: { rules } });
after(async () => env.cleanup());
const db = (id, verified = true) => env.authenticatedContext(id, { email_verified: verified }).firestore();
const worker = db('worker-a'), employer = db('employer-a'), outsider = db('worker-b'), unverified = db('worker-a', false);
const message = (senderId, text = 'Hello') => ({ senderId, text, createdAt: serverTimestamp() });

test('application messages are private, append-only, and limited to verified participants', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'applications/message-job_worker-a'), { workerId: 'worker-a', employerId: 'employer-a', jobId: 'job-a' });
  });
  const messageRef = database => doc(database, 'applications/message-job_worker-a/messages/first');
  await assertFails(setDoc(messageRef(outsider), message('worker-b')));
  await assertFails(setDoc(messageRef(unverified), message('worker-a')));
  await assertFails(setDoc(messageRef(worker), message('employer-a')));
  await assertFails(setDoc(messageRef(worker), message('worker-a', '')));
  await assertFails(setDoc(messageRef(worker), message('worker-a', 'x'.repeat(2001))));
  await assertSucceeds(setDoc(messageRef(worker), message('worker-a')));
  await assertSucceeds(getDoc(messageRef(employer)));
  await assertSucceeds(getDocs(collection(employer, 'applications/message-job_worker-a/messages')));
  await assertFails(getDoc(messageRef(outsider)));
  await assertFails(getDocs(collection(outsider, 'applications/message-job_worker-a/messages')));
  await assertFails(updateDoc(messageRef(worker), { text: 'changed' }));
  await assertFails(deleteDoc(messageRef(employer)));
  await assertSucceeds(setDoc(doc(employer, 'applications/message-job_worker-a/messages/second'), message('employer-a', 'Welcome')));
});
