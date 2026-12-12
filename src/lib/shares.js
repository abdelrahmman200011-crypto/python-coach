// 📤 «ابعت الكود للكوتش» — الطالب بيبعت ملفات الملعب، والكوتش يرد عليه
import { getDoc, setDoc, updateDoc, serverNow, newId } from '../backend/index.js';
import { pushNotify, appLink } from './notify.js';

export const MAX_NOTE = 500;
export const MAX_FILE = 20000;

// بيبعت ويرجع id. الإشعار للكوتش لو فشل مش مشكلة — الكود اتحفظ وهيلاقيه في صفحته
export async function sendShare(profile, { files, stdin, error, note }) {
  const id = newId();
  const clean = {};
  for (const [k, v] of Object.entries(files).slice(0, 8)) clean[k] = String(v).slice(0, MAX_FILE);
  await setDoc('shares/' + id, {
    uid: profile.id, name: profile.name || 'طالب',
    files: clean, stdin: (stdin || '').slice(0, 2000) || null, error: error ? String(error).slice(0, 2000) : null,
    note: (note || '').trim().slice(0, MAX_NOTE) || null,
    at: Date.now(), serverAt: serverNow(),
  });
  try {
    const s = await getDoc('settings/app');
    await pushNotify(s?.coachTopic, {
      title: `📤 ${profile.name || 'طالب'} بعتلك كود`,
      message: (note || '').trim().slice(0, 140) || 'عاوز رأيك في الكود ده 👀',
      click: appLink('shares/' + id), tags: ['package'], priority: 4,
    });
  } catch (e) { console.warn('share notify', e); }
  return id;
}

export async function replyShare(share, student, reply) {
  await updateDoc('shares/' + share.id, { reply: reply.trim().slice(0, 2000), replyAt: Date.now(), seen: true, replySeen: false });
  await pushNotify(student?.ntfyTopic, {
    title: '💬 الكوتش رد على الكود اللي بعته',
    message: reply.trim().slice(0, 140), click: appLink('practice/play'), tags: ['speech_balloon'],
  }).catch(() => {});
}

// «افتح في الملعب»: بنكتب الملفات في الـ localStorage بتاع الملعب
export const PG_KEY = 'pc-pg-files';
export const confirmReplace = () => window.confirm('ده هيحط الكود ده مكان الكود اللي في الملعب دلوقتي. تكمل؟');
export function stashForPlayground(files, stdin) {
  try { localStorage.setItem(PG_KEY, JSON.stringify({ files: { 'main.py': '', ...files }, active: 'main.py', stdin: stdin || '' })); } catch { /* مليان */ }
}
