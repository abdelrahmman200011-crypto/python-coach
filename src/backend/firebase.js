import { initializeApp } from 'firebase/app';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, onAuthStateChanged, signOut as fbSignOut, connectAuthEmulator,
} from 'firebase/auth';
import {
  initializeFirestore, doc, getDoc as fGet, onSnapshot, setDoc as fSet, updateDoc as fUpdate,
  deleteDoc as fDel, collection, query, where, serverTimestamp, connectFirestoreEmulator,
} from 'firebase/firestore';
import { firebaseConfig } from '../config.js';
import { currentSlot } from '../lib/accounts.js';

let app, auth, db;
function init() {
  if (app) return;
  // كل حساب على الجهاز ليه نسخة Firebase باسمها (عشان التبديل بين الحسابات يبقى بضغطة)
  const slot = currentSlot();
  app = slot === 'main' ? initializeApp(firebaseConfig) : initializeApp(firebaseConfig, slot);
  auth = getAuth(app);
  db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  // npm run dev:emulator = تجربة على محاكي Firebase المحلي
  if (import.meta.env.VITE_EMULATOR === '1') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
}
// وقت السيرفر (مش وقت الموبايل) — قواعد الأمان بتتأكد منه
export const serverNow = () => serverTimestamp();
const ref = (path) => { init(); return doc(db, ...path.split('/')); };
const strip = (data) => { const { id, ...rest } = data; return rest; };
const withId = (s) => (s.exists() ? { id: s.id, ...s.data() } : null);

export function onAuth(cb) {
  init();
  return onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email, name: u.displayName || u.email, photo: u.photoURL } : null));
}
export async function signInGoogle() {
  init();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) {
      await signInWithRedirect(auth, provider);
    } else throw e;
  }
}
export async function signInDemo() { throw new Error('not in demo mode'); }
export async function signOut() { init(); await fbSignOut(auth); }

export async function getDoc(path) {
  try { return withId(await fGet(ref(path))); } catch (e) { console.warn('getDoc', path, e.code); return null; }
}
export function watchDoc(path, cb) {
  return onSnapshot(ref(path), (s) => cb(withId(s)), (e) => { console.warn('watchDoc', path, e.code); cb(null); });
}
export function watchCollection(coll, filters, cb) {
  init();
  const q = query(collection(db, coll), ...(filters || []).map(([f, op, v]) => where(f, op, v)));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))), (e) => { console.warn('watchCollection', coll, e.code); cb([]); });
}
export const setDoc = (path, data, merge = false) => fSet(ref(path), strip(data), { merge });
export const updateDoc = (path, data) => fUpdate(ref(path), data);
export const deleteDoc = (path) => fDel(ref(path));
