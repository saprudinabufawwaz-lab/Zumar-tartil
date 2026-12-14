// Konfigurasi Firebase Firestore untuk menyimpan poin & progres murojaah.
const FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

window.MurojaahFirebase = {
  enabled: false,
  db: null,

  async init() {
    if (!FIREBASE_CONFIG.apiKey || !FIREBASE_CONFIG.projectId) {
      this.enabled = false;
      return false;
    }
    try {
      const { initializeApp } = await import(
        "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"
      );
      const { getFirestore } = await import(
        "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"
      );
      const app = initializeApp(FIREBASE_CONFIG);
      this.db = getFirestore(app);
      this.enabled = true;
      return true;
    } catch (err) {
      this.enabled = false;
      return false;
    }
  },

  async saveScoreEntry(payload) {
    if (!this.enabled || !this.db) return false;
    try {
      const { collection, addDoc, serverTimestamp } = await import(
        "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"
      );
      await addDoc(collection(this.db, "murojaah_scores"), {
        ...payload,
        createdAt: serverTimestamp()
      });
      return true;
    } catch (_) {
      return false;
    }
  }
};
