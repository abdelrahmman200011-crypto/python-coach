// وضع تجريبي: قاعدة بيانات على localStorage، بتتزامن لحظياً بين التابات المفتوحة
import { COACH_EMAIL } from '../config.js';

const KEY = 'pc-demo-db';
const AUTH_KEY = 'pc-demo-auth';
const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('pc-demo-db') : null;
const listeners = new Set();
const authListeners = new Set();

const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
};
const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const emit = () => { const db = load(); listeners.forEach((l) => l(db)); };
const save = (db) => { localStorage.setItem(KEY, JSON.stringify(db)); emit(); chan?.postMessage(1); };
if (chan) chan.onmessage = emit;
window.addEventListener('storage', (e) => { if (e.key === KEY) emit(); });

const split = (path) => { const [c, id] = path.split('/'); return [c, id]; };

function setPath(obj, dotted, value) {
  const parts = dotted.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] === null) cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts.at(-1)] = value;
}
function deepMerge(a, b) {
  const out = { ...(a || {}) };
  for (const [k, v] of Object.entries(b)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])
      ? deepMerge(out[k], v) : v;
  }
  return out;
}
const strip = (data) => { const { id, ...rest } = data; return clone(rest); };

// ── auth ──
const currentUser = () => { try { return JSON.parse(sessionStorage.getItem(AUTH_KEY)); } catch { return null; } };
export function onAuth(cb) {
  authListeners.add(cb);
  setTimeout(() => cb(currentUser()), 0);
  return () => authListeners.delete(cb);
}
export async function signInGoogle() { throw new Error('demo'); }
export async function signInDemo(role, name) {
  const slug = (name || 'student').trim().toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, '-');
  const user = role === 'coach'
    ? { uid: 'demo-coach', email: COACH_EMAIL, name: name || 'الكوتش', photo: null }
    : { uid: 'demo-' + slug, email: slug + '@demo.local', name: name || 'طالب', photo: null };
  sessionStorage.setItem(AUTH_KEY, JSON.stringify(user));
  authListeners.forEach((l) => l(user));
}
export async function signOut() {
  sessionStorage.removeItem(AUTH_KEY);
  authListeners.forEach((l) => l(null));
}

// ── data ──
export const serverNow = () => Date.now();
export async function getDoc(path) {
  const [c, id] = split(path);
  const d = load()[c]?.[id];
  return d ? { id, ...clone(d) } : null;
}
export function watchDoc(path, cb) {
  const [c, id] = split(path);
  let last;
  const l = (db) => {
    const d = db[c]?.[id];
    const s = JSON.stringify(d ?? null);
    if (s === last) return;
    last = s;
    cb(d ? { id, ...clone(d) } : null);
  };
  listeners.add(l);
  l(load());
  return () => listeners.delete(l);
}
export function watchCollection(coll, filters, cb) {
  let last;
  const l = (db) => {
    const all = Object.entries(db[coll] || {}).map(([id, d]) => ({ id, ...d }));
    const res = all.filter((d) => (filters || []).every(([f, op, v]) => (op === '==' ? d[f] === v : true)));
    const s = JSON.stringify(res);
    if (s === last) return;
    last = s;
    cb(clone(res));
  };
  listeners.add(l);
  l(load());
  return () => listeners.delete(l);
}
export async function setDoc(path, data, merge = false) {
  const [c, id] = split(path);
  const db = load();
  db[c] = db[c] || {};
  db[c][id] = merge ? deepMerge(db[c][id], strip(data)) : strip(data);
  save(db);
}
export async function updateDoc(path, data) {
  const [c, id] = split(path);
  const db = load();
  if (!db[c]?.[id]) throw new Error('not-found: ' + path);
  for (const [k, v] of Object.entries(data)) setPath(db[c][id], k, clone(v));
  save(db);
}
export async function deleteDoc(path) {
  const [c, id] = split(path);
  const db = load();
  if (db[c]) delete db[c][id];
  save(db);
}
