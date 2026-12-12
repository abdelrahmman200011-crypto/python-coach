import { DEMO_MODE, COACH_EMAIL } from '../config.js';
import * as local from './local.js';
import * as fb from './firebase.js';

const impl = DEMO_MODE ? local : fb;

export const {
  onAuth, signInGoogle, signInDemo, signOut, getDoc, watchDoc, watchCollection, setDoc, updateDoc, deleteDoc, serverNow,
} = impl;

// بيحوّل أي وقت (رقم أو Timestamp بتاع Firestore) لـ milliseconds
export const ms = (v) => (typeof v === 'number' ? v : v?.toMillis ? v.toMillis() : v?.seconds ? v.seconds * 1000 : 0);

export const isCoachEmail = (email) => !!email && email.toLowerCase() === COACH_EMAIL.toLowerCase();

export function newId(len = 20) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const arr = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(arr, (b) => chars[b % chars.length]).join('');
}

// بيتأكد إن المستخدم ليه ملف في users/ وإن عنده قناة إشعارات
export async function ensureProfile(user) {
  const coach = isCoachEmail(user.email);
  const path = 'users/' + user.uid;
  let p = await getDoc(path);
  if (!p) {
    p = {
      name: user.name, email: user.email, photo: user.photo || null,
      role: coach ? 'coach' : 'student',
      ntfyTopic: 'pycoach-' + newId(18),
      notifySetup: false,
      createdAt: Date.now(), lastSeen: Date.now(),
    };
    await setDoc(path, p);
  } else {
    await updateDoc(path, { lastSeen: Date.now(), photo: user.photo || p.photo || null });
  }
  if (coach) await setDoc('settings/app', { coachTopic: p.ntfyTopic, coachName: p.name }, true);
  return p;
}
