// =====================================================================
// FIREBASE ADAPTER (build 17) — loaded on demand by js/online.js only when
// FIREBASE_CONFIG is filled in. Talks to Firebase Auth (Google + guest) and
// Firestore (leaderboard/{uid}, saves/{uid}); the game itself never imports it.
// =====================================================================
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInAnonymously, onAuthStateChanged, signOut, linkWithPopup,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, collection, query, orderBy, limit, getDocs, where,
  getCountFromServer, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const who = (u) => (u ? { uid: u.uid, name: u.displayName || '', guest: u.isAnonymous } : null);

export async function start(cfg, Online) {
  const app = initializeApp(cfg), auth = getAuth(app), fs = getFirestore(app);
  const google = new GoogleAuthProvider();
  try { await getRedirectResult(auth); } catch (e) { Online.authError(e); }
  const api = {
    current: () => who(auth.currentUser),
    // Google sign-in; a guest is upgraded in place (keeps the same account and its data)
    async google() {
      try {
        if (auth.currentUser && auth.currentUser.isAnonymous) {
          try { await linkWithPopup(auth.currentUser, google); return 'linked'; } catch (e) {
            if (e.code !== 'auth/credential-already-in-use' && e.code !== 'auth/email-already-in-use') throw e;
          }
        }
        await signInWithPopup(auth, google); return 'signed-in';
      } catch (e) {
        if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') { await signInWithRedirect(auth, google); return 'redirect'; }
        throw e;
      }
    },
    guest: () => signInAnonymously(auth),
    signOut: () => signOut(auth),
    async getScore(uid) { const s = await getDoc(doc(fs, 'leaderboard', uid)); return s.exists() ? s.data() : null; },
    setScore: (uid, entry) => setDoc(doc(fs, 'leaderboard', uid), { ...entry, at: serverTimestamp() }),
    async top(field, n) { const q = await getDocs(query(collection(fs, 'leaderboard'), orderBy(field, 'desc'), limit(n))); return q.docs.map((d) => ({ id: d.id, ...d.data() })); },
    async above(field, value) { const c = await getCountFromServer(query(collection(fs, 'leaderboard'), where(field, '>', value))); return c.data().count; },
    async getSave(uid) { const s = await getDoc(doc(fs, 'saves', uid)); return s.exists() ? s.data() : null; },
    setSave: (uid, body) => setDoc(doc(fs, 'saves', uid), { ...body, at: serverTimestamp() }),
  };
  Online.attach(api);
  onAuthStateChanged(auth, (u) => Online.authChanged(who(u)));
}
