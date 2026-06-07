// Browser data services. The DeepSeek key always stays in the Vercel function.
(function () {
  const LOCAL_KEY = 'poem-diary.entries.v1';
  let firestore = null;
  let authUser = null;
  let mode = 'local';

  function readLocal() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch (_) { return []; }
  }

  function writeLocal(entries) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(entries));
  }

  async function init() {
    const localEntries = readLocal();
    try {
      const response = await fetch('/api/config', { cache: 'no-store' });
      const config = await response.json();
      if (!config.firebaseEnabled) {
        return { mode, entries: localEntries, deepseekEnabled: !!config.deepseekEnabled };
      }

      const [{ initializeApp }, auth, fs] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'),
      ]);
      const app = initializeApp(config.firebase);
      const firebaseAuth = auth.getAuth(app);
      const credential = await auth.signInAnonymously(firebaseAuth);
      authUser = credential.user;
      firestore = { db: fs.getFirestore(app), api: fs };
      mode = 'firebase';
      const ref = fs.collection(firestore.db, 'users', authUser.uid, 'entries');
      const snapshot = await fs.getDocs(fs.query(ref, fs.orderBy('createdAt', 'desc')));
      const entries = snapshot.docs.map((doc) => doc.data());
      writeLocal(entries);
      return { mode, entries, uid: authUser.uid, deepseekEnabled: !!config.deepseekEnabled };
    } catch (error) {
      console.warn('[诗签] Firebase unavailable, using local storage.', error);
      return { mode: 'local', entries: localEntries, deepseekEnabled: true, warning: error.message };
    }
  }

  async function saveEntry(entry) {
    const entries = readLocal().filter((item) => item.id !== entry.id);
    entries.unshift(entry);
    writeLocal(entries);
    if (mode === 'firebase' && firestore && authUser) {
      const { doc, setDoc } = firestore.api;
      await setDoc(doc(firestore.db, 'users', authUser.uid, 'entries', entry.id), entry);
    }
    return entry;
  }

  async function deleteEntry(id) {
    writeLocal(readLocal().filter((item) => item.id !== id));
    if (mode === 'firebase' && firestore && authUser) {
      const { doc, deleteDoc } = firestore.api;
      await deleteDoc(doc(firestore.db, 'users', authUser.uid, 'entries', id));
    }
  }

  async function generatePoem(entry) {
    const response = await fetch('/api/deepseek', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        body: entry.body,
        mood: entry.mood,
        place: entry.place,
        date: entry.date,
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || '求诗失败，请稍后再试');
    return payload.poem;
  }

  window.DiaryServices = { init, saveEntry, deleteEntry, generatePoem, readLocal };
})();
