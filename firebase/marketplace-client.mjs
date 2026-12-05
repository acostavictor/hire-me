/* Experimental Firestore client for the candidate rules. Not loaded by the
   public demo. Firestore rules, not these convenience methods, authorize access. */
export function createMarketplace(db, sdk, uid) {
  if (!db || !sdk || typeof uid !== 'string' || !uid) throw new TypeError('A database, SDK and user ID are required.');
  const { collection, doc, getDoc, getDocs, setDoc, updateDoc, query, where, serverTimestamp, deleteField } = sdk;
  const ref = (group, id) => doc(db, group, id);
  const rows = snapshot => snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
  return {
    async getProfile() {
      const snapshot = await getDoc(ref('users', uid));
      return snapshot.exists() ? snapshot.data() : null;
    },
    async saveProfile(profile) {
      await setDoc(ref('users', uid), profile);
    },
    async createJob(fields) {
      const target = doc(collection(db, 'jobs'));
      await setDoc(target, { ...fields, employerId: uid, status: 'open', createdAt: serverTimestamp() });
      return target.id;
    },
    async listOpenJobs() {
      return rows(await getDocs(query(collection(db, 'jobs'), where('status', '==', 'open'))));
    },
    async listMyJobs() {
      return rows(await getDocs(query(collection(db, 'jobs'), where('employerId', '==', uid))));
    },
    async setJobStatus(jobId, status) {
      await updateDoc(ref('jobs', jobId), { status });
    },
    async apply(jobId, employerId, message = '') {
      await setDoc(ref('applications', `${jobId}_${uid}`), { jobId, workerId: uid, employerId, status: 'applied', message, createdAt: serverTimestamp() });
    },
    async listApplications(role) {
      if (!['worker', 'employer'].includes(role)) throw new TypeError('A valid role is required.');
      return rows(await getDocs(query(collection(db, 'applications'), where(role === 'worker' ? 'workerId' : 'employerId', '==', uid))));
    },
    async setApplicationStatus(id, status) {
      await updateDoc(ref('applications', id), { status, startConfirmation: deleteField() });
    },
    async confirmStart(id, confirmation) {
      await updateDoc(ref('applications', id), { startConfirmation: confirmation });
    }
  };
}
