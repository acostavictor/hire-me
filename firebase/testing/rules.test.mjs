// Local emulator only: candidate rules are not deployed to Firebase.
import { readFileSync } from 'node:fs';
import { test, after } from 'node:test';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, deleteField } from 'firebase/firestore';

const env = await initializeTestEnvironment({
  projectId: 'demo-fasthire-rules',
  firestore: { rules: readFileSync(new URL('./firestore.candidate.rules', import.meta.url), 'utf8') }
});
after(async () => env.cleanup());
const verified = id => env.authenticatedContext(id, { email_verified: true, email: id + '@example.test' }).firestore();
const unverified = id => env.authenticatedContext(id, { email_verified: false }).firestore();
const profile = role => ({ role, name: 'Demo User', city: 'Orlando', state: 'FL', zip: '32801', trade: 'Painter', alertsEnabled: false });
const worker = verified('worker-a'), employer = verified('employer-a'), otherEmployer = verified('employer-b');
const jobData = () => ({ employerId: 'employer-a', title: 'Painter', trade: 'Painter', city: 'Orlando', state: 'FL', zip: '32801', startDate: '2027-01-02', workersNeeded: 2, status: 'open', createdAt: serverTimestamp() });

test('deny unverified access and protect immutable private roles', async () => {
  await assertFails(setDoc(doc(unverified('worker-a'), 'users/worker-a'), profile('worker')));
  await assertSucceeds(setDoc(doc(worker, 'users/worker-a'), profile('worker')));
  await assertFails(getDoc(doc(otherEmployer, 'users/worker-a')));
  await assertFails(updateDoc(doc(worker, 'users/worker-a'), { role: 'employer' }));
  await assertFails(updateDoc(doc(worker, 'users/worker-a'), { secret: 'not-allowed' }));
});

test('only the posting employer can create and change a job', async () => {
  await assertSucceeds(setDoc(doc(employer, 'users/employer-a'), profile('employer')));
  await assertSucceeds(setDoc(doc(otherEmployer, 'users/employer-b'), profile('employer')));
  await assertFails(setDoc(doc(worker, 'jobs/forged'), jobData()));
  await assertSucceeds(setDoc(doc(employer, 'jobs/job-a'), jobData()));
  await assertSucceeds(getDoc(doc(worker, 'jobs/job-a')));
  await assertFails(getDoc(doc(otherEmployer, 'jobs/job-a')));
  await assertSucceeds(setDoc(doc(employer, 'jobs/job-with-pay'), { ...jobData(), description: 'Painting interiors', payRate: 25.5 }));
  await assertFails(setDoc(doc(employer, 'jobs/job-invalid-pay'), { ...jobData(), description: 'Work', payRate: -1 }));
  await assertFails(updateDoc(doc(otherEmployer, 'jobs/job-a'), { status: 'closed' }));
  await assertFails(updateDoc(doc(employer, 'jobs/job-a'), { employerId: 'employer-b' }));
});

test('applications remain private to the worker and hiring employer', async () => {
  const application = { jobId: 'job-a', workerId: 'worker-a', employerId: 'employer-a', status: 'applied', message: 'Hello', createdAt: serverTimestamp() };
  await assertFails(setDoc(doc(worker, 'applications/wrong-id'), application));
  await assertFails(setDoc(doc(worker, 'applications/job-a_worker-a'), { ...application, employerId: 'employer-b' }));
  await assertSucceeds(setDoc(doc(worker, 'applications/job-a_worker-a'), application));
  await assertFails(getDoc(doc(otherEmployer, 'applications/job-a_worker-a')));
  await assertFails(updateDoc(doc(worker, 'applications/job-a_worker-a'), { status: 'hired' }));
  await assertFails(updateDoc(doc(employer, 'applications/job-a_worker-a'), { status: 'hired', startConfirmation: 'confirmed' }));
  await assertSucceeds(updateDoc(doc(employer, 'applications/job-a_worker-a'), { status: 'hired' }));
  await assertSucceeds(updateDoc(doc(worker, 'applications/job-a_worker-a'), { startConfirmation: 'confirmed' }));
  await assertFails(updateDoc(doc(employer, 'applications/job-a_worker-a'), { startConfirmation: 'confirmed' }));
  await assertSucceeds(updateDoc(doc(employer, 'applications/job-a_worker-a'), { status: 'declined', startConfirmation: deleteField() }));
  await assertSucceeds(updateDoc(doc(employer, 'jobs/job-a'), { status: 'closed' }));
  await assertSucceeds(getDoc(doc(worker, 'jobs/job-a')));
});

// Exercise the same async client calls against the emulator rules. This stays
// local and does not publish the candidate rules or create real users.
test('candidate client supports the basic hiring flow with isolated queries', async () => {
  const sdk = await import('firebase/firestore');
  const { createMarketplace } = await import('../marketplace-client.mjs');
  const workerClient = createMarketplace(worker, sdk, 'worker-a');
  const employerClient = createMarketplace(employer, sdk, 'employer-a');
  const otherClient = createMarketplace(otherEmployer, sdk, 'employer-b');
  const id = await employerClient.createJob({ title: 'Carpenter', trade: 'Carpenter', city: 'Orlando', state: 'FL', zip: '32801', startDate: '2027-02-01', workersNeeded: 3 });
  const open = await workerClient.listOpenJobs();
  if (!open.some(item => item.id === id)) throw new Error('New job missing from open jobs');
  await workerClient.apply(id, 'employer-a', 'Available');
  const employerApplications = await employerClient.listApplications('employer');
  const application = employerApplications.find(item => item.jobId === id);
  if (!application) throw new Error('Application missing for hiring employer');
  const unrelated = await otherClient.listApplications('employer');
  if (unrelated.some(item => item.jobId === id)) throw new Error('Application leaked to another employer');
  await employerClient.setApplicationStatus(application.id, 'hired');
  await workerClient.confirmStart(application.id, 'confirmed');
  const own = await workerClient.listApplications('worker');
  if (!own.some(item => item.id === application.id && item.startConfirmation === 'confirmed')) throw new Error('Confirmation missing');
});

test('contact records require a verified signed-in account and cannot be listed', async () => {
  const { collection, getDocs } = await import('firebase/firestore');
  await assertSucceeds(setDoc(doc(worker, 'contacts/worker-a'), { email: 'worker-a@example.test', phone: '555-0100', name: 'Demo User' }));
  await assertFails(setDoc(doc(worker, 'contacts/worker-a'), { email: 'spoof@example.test', phone: '', name: 'Demo User' }));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'contacts/worker-a')));
  await assertFails(getDoc(doc(unverified('employer-a'), 'contacts/worker-a')));
  await assertFails(getDoc(doc(verified('no-profile'), 'contacts/worker-a')));
  await assertSucceeds(getDoc(doc(employer, 'contacts/worker-a')));
  await assertFails(getDocs(collection(employer, 'contacts')));
  await assertFails(setDoc(doc(otherEmployer, 'contacts/worker-a'), { email: 'other@example.test', phone: '', name: 'Demo User' }));
});

test('only employers can search opted-in worker cards and workers own their listing', async () => {
  const { collection, getDocs, query, where } = await import('firebase/firestore');
  const card = { name: 'Demo User', city: 'Orlando', state: 'FL', zip: '32801', trade: 'Painter', available: true };
  await assertSucceeds(setDoc(doc(worker, 'workerCards/worker-a'), card));
  await assertFails(setDoc(doc(otherEmployer, 'workerCards/worker-a'), card));
  await assertFails(getDocs(collection(worker, 'workerCards')));
  await assertFails(getDocs(collection(env.unauthenticatedContext().firestore(), 'workerCards')));
  await assertSucceeds(getDocs(query(collection(employer, 'workerCards'), where('available', '==', true))));
});

test('worker wage and secondary trades are valid and match the discoverable card', async () => {
  await assertFails(updateDoc(doc(worker, 'users/worker-a'), { hourlyRate: -1 }));
  await assertFails(updateDoc(doc(worker, 'users/worker-a'), { hourlyRate: 1001 }));
  await assertFails(updateDoc(doc(worker, 'users/worker-a'), { secondaryTrades: 'x'.repeat(301) }));
  await assertFails(updateDoc(doc(employer, 'users/employer-a'), { hourlyRate: 30 }));
  await assertSucceeds(updateDoc(doc(worker, 'users/worker-a'), { hourlyRate: 32.5, secondaryTrades: 'Drywall, Framing' }));
  const details = { name: 'Demo User', city: 'Orlando', state: 'FL', zip: '32801', trade: 'Painter', available: true, hourlyRate: 32.5, secondaryTrades: 'Drywall, Framing' };
  await assertFails(setDoc(doc(worker, 'workerCards/worker-a'), { ...details, hourlyRate: 99 }));
  await assertFails(setDoc(doc(worker, 'workerCards/worker-a'), { ...details, secondaryTrades: 'Electrician' }));
  await assertSucceeds(setDoc(doc(worker, 'workerCards/worker-a'), details));
  const visible = await assertSucceeds(getDoc(doc(employer, 'workerCards/worker-a')));
  if (visible.data().hourlyRate !== 32.5) throw new Error('Expected employer to see the worker-provided wage');
});

test('learning progress is private and shared only when the worker opts in', async () => {
  const { writeBatch, collection, getDocs } = await import('firebase/firestore');
  const data = { watched: ['floor', 'roof'], fallQuizPassed: true, certificationNote: 'OSHA 10 (self-reported)' };
  await assertSucceeds(setDoc(doc(worker, 'learningProgress/worker-a'), data));
  await assertFails(getDoc(doc(otherEmployer, 'learningProgress/worker-a')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'learningShares/worker-a')));
  await assertFails(setDoc(doc(otherEmployer, 'learningShares/worker-a'), data));
  await assertFails(setDoc(doc(worker, 'learningShares/worker-a'), {...data, fallQuizPassed: false}));
  const batch = writeBatch(worker);
  batch.set(doc(worker, 'learningProgress/worker-a'), data);
  batch.set(doc(worker, 'learningShares/worker-a'), data);
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(doc(employer, 'learningShares/worker-a')));
  await assertFails(getDocs(collection(employer, 'learningShares')));
  await assertFails(setDoc(doc(worker, 'learningProgress/worker-a'), {...data, watched: ['unknown-video']}));
});

test('email consent is optional, owner-controlled, and version validated', async () => {
  await assertSucceeds(updateDoc(doc(worker,'users/worker-a'),{alertsEnabled:true,emailDigestConsentVersion:'2026-12'}));
  await assertFails(updateDoc(doc(otherEmployer,'users/worker-a'),{alertsEnabled:false,emailDigestConsentVersion:''}));
  await assertFails(updateDoc(doc(worker,'users/worker-a'),{alertsEnabled:true,emailDigestConsentVersion:'unknown'}));
  await assertFails(updateDoc(doc(worker,'users/worker-a'),{alertsEnabled:false,emailDigestConsentVersion:'2026-12'}));
  await assertSucceeds(updateDoc(doc(worker,'users/worker-a'),{alertsEnabled:false,emailDigestConsentVersion:''}));
});

test('prototype worker profile fields are validated and remain owner-only', async () => {
  const target=doc(worker,'users/worker-a');
  const fields={radius:25,experienceYears:8,payMin:20,payMax:35,availability:'date',availableFrom:'2027-01-01',workAuthorized:true};
  await assertSucceeds(updateDoc(target,fields));
  await assertFails(getDoc(doc(otherEmployer,'users/worker-a')));
  await assertFails(updateDoc(target,{radius:201}));
  await assertFails(updateDoc(target,{experienceYears:61}));
  await assertFails(updateDoc(target,{payMin:50,payMax:10}));
  await assertFails(updateDoc(target,{availability:'invalid'}));
  await assertFails(updateDoc(target,{workAuthorized:'yes'}));
});
test('public worker previews are opt-in, limited and removable', async () => {
  const { collection, getDocs, query, where, deleteDoc } = await import('firebase/firestore');
  const visitor=env.unauthenticatedContext().firestore();
  const item={trade:'Painter',city:'Orlando',state:'FL',available:true};
  await assertSucceeds(getDoc(doc(worker,'publicWorkerPreviews/worker-a')));
  await assertFails(getDoc(doc(visitor,'workerCards/worker-a')));
  await assertFails(setDoc(doc(worker,'publicWorkerPreviews/worker-a'),{...item,phone:'555-1234'}));
  await assertFails(setDoc(doc(otherEmployer,'publicWorkerPreviews/worker-a'),item));
  await assertSucceeds(setDoc(doc(worker,'publicWorkerPreviews/worker-a'),item));
  await assertSucceeds(getDocs(query(collection(visitor,'publicWorkerPreviews'),where('available','==',true))));
  await assertFails(getDocs(collection(visitor,'publicWorkerPreviews')));
  await assertSucceeds(deleteDoc(doc(worker,'publicWorkerPreviews/worker-a')));
});
