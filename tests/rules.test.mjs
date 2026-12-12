// اختبار قواعد الأمان: بنلعب دور طالب بيحاول يغش بكل الطرق
// تشغيل:  npm run test:rules
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, where, getDocs, serverTimestamp, Timestamp,
} from 'firebase/firestore';

const COACH = { email: 'abdoxxstor@gmail.com', email_verified: true };
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-pycoach',
    firestore: { rules: fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const ago = (min) => Timestamp.fromMillis(Date.now() - min * 60000);
    await setDoc(doc(db, 'exams/e1'), { title: 'E1', kind: 'exam', published: true, assignTo: 'all', timeLimitMin: 30, questionCount: 2 });
    await setDoc(doc(db, 'questions/e1'), { questions: [{ id: 'q1', type: 'mcq', options: ['a', 'b'] }] });
    await setDoc(doc(db, 'keys/e1'), { answers: { q1: 1 } });
    await setDoc(doc(db, 'exams/draft'), { title: 'D', kind: 'exam', published: false, assignTo: 'all' });
    await setDoc(doc(db, 'questions/draft'), { questions: [] });
    await setDoc(doc(db, 'exams/onlyBob'), { title: 'B', kind: 'exam', published: true, assignTo: ['bob'], timeLimitMin: 0 });
    await setDoc(doc(db, 'exams/t1'), { title: 'T', kind: 'task', published: true, assignTo: 'all' });
    await setDoc(doc(db, 'exams/timed'), { title: 'Timed', kind: 'exam', published: true, assignTo: 'all', timeLimitMin: 1 });
    await setDoc(doc(db, 'submissions/timed_alice'), {
      examId: 'timed', uid: 'alice', status: 'in_progress', startedAt: Date.now() - 600000, serverStartedAt: ago(10),
      answers: { q1: 0 }, codeResults: {}, timePerQ: {}, tabSwitches: 0, currentQ: 0, lastActivity: Date.now(),
    });
    await setDoc(doc(db, 'submissions/e1_bob'), { examId: 'e1', uid: 'bob', status: 'submitted', answers: { q1: 1 } });
    await setDoc(doc(db, 'episodes/ep1'), { title: 'Ep', duration: 600 });
    await setDoc(doc(db, 'posts/p1'), { caption: 'hi' });
    await setDoc(doc(db, 'likes/p1_bob'), { postId: 'p1', uid: 'bob', name: 'Bob', at: 1 });
    await setDoc(doc(db, 'users/bob'), { name: 'Bob', role: 'student', email: 'bob@x.com', ntfyTopic: 'pycoach-bobbobbobbob' });
    await setDoc(doc(db, 'settings/app'), { coachTopic: 'pycoach-coachcoachcoach' });
  });
});
after(async () => { await env?.cleanup(); });

const alice = () => env.authenticatedContext('alice', { email: 'alice@x.com', email_verified: true }).firestore();
const coach = () => env.authenticatedContext('coach', COACH).firestore();
const fakeCoach = () => env.authenticatedContext('fake', { ...COACH, email_verified: false }).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const startData = (extra = {}) => ({
  examId: 'e1', uid: 'alice', status: 'in_progress', startedAt: Date.now(), serverStartedAt: serverTimestamp(),
  lastActivity: Date.now(), currentQ: 0, answers: {}, codeResults: {}, timePerQ: {}, tabSwitches: 0, ...extra,
});

// ── الهوية ──
test('anonymous cannot read anything', async () => {
  await assertFails(getDoc(doc(anon(), 'exams/e1')));
  await assertFails(getDoc(doc(anon(), 'posts/p1')));
});
test('student cannot pretend to be coach (role) or write exams', async () => {
  await assertFails(setDoc(doc(alice(), 'users/alice'), { name: 'A', email: 'alice@x.com', role: 'coach', ntfyTopic: 'pycoach-aaaaaaaaaaaa' }));
  await assertFails(setDoc(doc(alice(), 'exams/hack'), { title: 'x', published: true }));
  await assertFails(setDoc(doc(fakeCoach(), 'exams/hack'), { title: 'x', published: true }));
  await assertSucceeds(setDoc(doc(coach(), 'exams/ok'), { title: 'x', published: false }));
});
test('student profile: create ok, cannot change role/email, cannot read others', async () => {
  const db = alice();
  await assertFails(setDoc(doc(db, 'users/alice'), { name: 'A', email: 'other@x.com', role: 'student', ntfyTopic: 'pycoach-aaaaaaaaaaaa' }));
  await assertFails(setDoc(doc(db, 'users/alice'), { name: 'A', email: 'alice@x.com', role: 'student', ntfyTopic: 'pycoach-aaaaaaaaaaaa', admin: true }));
  await assertSucceeds(setDoc(doc(db, 'users/alice'), { name: 'A', email: 'alice@x.com', role: 'student', ntfyTopic: 'pycoach-aaaaaaaaaaaa', notifySetup: false, createdAt: 1, lastSeen: 1, photo: null }));
  await assertSucceeds(updateDoc(doc(db, 'users/alice'), { lastSeen: 2 }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { role: 'coach' }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { email: 'abdoxxstor@gmail.com' }));
  await assertFails(getDoc(doc(db, 'users/bob')));
  await assertFails(setDoc(doc(db, 'settings/app'), { coachTopic: 'x' }));
});
test('certificate English name: Latin letters only, set once, change needs coach approval', async () => {
  const db = alice();
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEn: 'سارة أحمد' }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEnUnlock: true }));
  await assertSucceeds(updateDoc(doc(db, 'users/alice'), { nameEn: 'Alice Smith' }));
  // مرة واحدة بس
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEn: 'My Brother' }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEn: 'My Brother', nameEnUnlock: true }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEnUnlock: true }));
  // طلب تعديل ← الكوتش يوافق ← تعديل واحد ← يتقفل تاني
  await assertSucceeds(updateDoc(doc(db, 'users/alice'), { nameEnReq: 'كتبت الاسم غلط: Alise' }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEnReq: 'x'.repeat(400) }));
  await assertFails(updateDoc(doc(coach(), 'users/alice'), { nameEn: 'Coach Edit' }));
  await assertSucceeds(updateDoc(doc(coach(), 'users/alice'), { nameEnUnlock: true, nameEnReq: null }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEn: "Mary-Jane O'Neil" })); // لازم يقفل السماح معاه
  await assertSucceeds(updateDoc(doc(db, 'users/alice'), { nameEn: "Mary-Jane O'Neil", nameEnUnlock: false }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEn: 'Again Change', nameEnUnlock: false }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEn: 'Again Change', nameEnUnlock: false }));
  await assertFails(setDoc(doc(env.authenticatedContext('carol', { email: 'carol@x.com', email_verified: true }).firestore(), 'users/carol'),
    { name: 'C', email: 'carol@x.com', role: 'student', ntfyTopic: 'pycoach-cccccccccccc', nameEnUnlock: true }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEn: '<script>' }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEn: 'A'.repeat(80) }));
  await assertFails(updateDoc(doc(db, 'users/alice'), { nameEn: 12 }));
  await assertFails(updateDoc(doc(db, 'users/bob'), { nameEn: 'Bob' }));
  await assertFails(setDoc(doc(db, 'settings/app'), { coachNameEn: 'Hacker' }, { merge: true }));
  await assertSucceeds(setDoc(doc(coach(), 'settings/app'), { coachNameEn: 'Abdelrahman' }, { merge: true }));
});

// ── الاختبارات ──
test('questions & keys hidden before start; drafts hidden', async () => {
  const db = alice();
  await assertSucceeds(getDoc(doc(db, 'exams/e1')));
  await assertFails(getDoc(doc(db, 'questions/e1')));
  await assertFails(getDoc(doc(db, 'keys/e1')));
  await assertFails(getDoc(doc(db, 'exams/draft')));
  await assertFails(getDoc(doc(db, 'questions/draft')));
});
test('cannot start with fake time, pre-filled answers, for someone else, or unassigned exam', async () => {
  const db = alice();
  await assertFails(setDoc(doc(db, 'submissions/e1_alice'), startData({ serverStartedAt: Timestamp.fromMillis(Date.now() + 3600000) })));
  await assertFails(setDoc(doc(db, 'submissions/e1_alice'), startData({ answers: { q1: 1 } })));
  await assertFails(setDoc(doc(db, 'submissions/e1_alice'), startData({ status: 'submitted' })));
  await assertFails(setDoc(doc(db, 'submissions/e1_bob'), startData({ uid: 'bob' })));
  await assertFails(setDoc(doc(db, 'submissions/onlyBob_alice'), startData({ examId: 'onlyBob' })));
  await assertFails(setDoc(doc(db, 'submissions/draft_alice'), startData({ examId: 'draft' })));
  await assertFails(setDoc(doc(db, 'submissions/e1_alice'), startData({ feedback: 'great' })));
});
test('full exam flow + tampering attempts', async () => {
  const db = alice();
  const ref = doc(db, 'submissions/e1_alice');
  await assertSucceeds(setDoc(ref, startData()));
  await assertSucceeds(getDoc(doc(db, 'questions/e1')));        // بعد البدء: الأسئلة ظاهرة
  await assertFails(getDoc(doc(db, 'keys/e1')));                 // بس الإجابات لأ
  await assertSucceeds(updateDoc(ref, { answers: { q1: 0 }, tabSwitches: 1 }));
  await assertFails(updateDoc(ref, { tabSwitches: 0 }));         // مايقدرش يمسح عدد مرات الخروج
  await assertFails(updateDoc(ref, { serverStartedAt: serverTimestamp() })); // مايقدرش يعيد العداد
  await assertFails(updateDoc(ref, { startedAt: Date.now() }));
  await assertFails(updateDoc(ref, { feedback: 'ممتاز' }));
  await assertFails(updateDoc(ref, { verifiedCodeResults: {}, verifiedAt: serverTimestamp() }));
  await assertFails(updateDoc(ref, { approved: true }));
  await assertFails(updateDoc(ref, { status: 'submitted', serverSubmittedAt: Timestamp.fromMillis(1) }));
  await assertSucceeds(updateDoc(ref, { answers: { q1: 1 }, status: 'submitted', submittedAt: Date.now(), serverSubmittedAt: serverTimestamp() }));
  await assertSucceeds(getDoc(doc(db, 'keys/e1')));              // بعد التسليم: الإجابات ظاهرة
  await assertFails(updateDoc(ref, { answers: { q1: 0 } }));     // ومفيش تعديل بعد التسليم
  await assertFails(updateDoc(ref, { status: 'in_progress' }));
  await assertFails(deleteDoc(ref));                             // ولا مسح عشان يعيد
});
test('time limit enforced by server clock', async () => {
  const ref = doc(alice(), 'submissions/timed_alice');
  await assertFails(updateDoc(ref, { answers: { q1: 1 } }));     // الوقت خلص من ٩ دقايق
  await assertFails(updateDoc(ref, { answers: { q1: 1 }, status: 'submitted', serverSubmittedAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(ref, { status: 'submitted', submittedAt: Date.now(), serverSubmittedAt: serverTimestamp(), autoSubmitted: true }));
});
test('cannot read or list other students submissions', async () => {
  const db = alice();
  await assertFails(getDoc(doc(db, 'submissions/e1_bob')));
  await assertFails(getDocs(query(collection(db, 'submissions'), where('uid', '==', 'bob'))));
  await assertFails(getDocs(collection(db, 'submissions')));
  await assertSucceeds(getDocs(query(collection(db, 'submissions'), where('uid', '==', 'alice'))));
  await assertSucceeds(getDoc(doc(db, 'submissions/nothing_alice')));  // ممكن يسأل على حله حتى لو مش موجود
});
test('task: only "done" once, cannot self-approve', async () => {
  const db = alice();
  const base = { examId: 't1', uid: 'alice', kind: 'task', status: 'submitted', note: 'done', startedAt: 1, submittedAt: 1, serverSubmittedAt: serverTimestamp(), lastActivity: 1 };
  await assertFails(setDoc(doc(db, 'submissions/t1_alice'), { ...base, approved: true }));
  await assertSucceeds(setDoc(doc(db, 'submissions/t1_alice'), base));
  await assertFails(updateDoc(doc(db, 'submissions/t1_alice'), { approved: true }));
  await assertSucceeds(updateDoc(doc(coach(), 'submissions/t1_alice'), { approved: true }));
});

// ── الترتيب ──
test('leaderboard: coach only', async () => {
  await assertFails(setDoc(doc(alice(), 'leaderboard/alice'), { uid: 'alice', points: 99999 }));
  await assertFails(updateDoc(doc(alice(), 'leaderboard/bob'), { points: 0 }));
  await assertSucceeds(setDoc(doc(coach(), 'leaderboard/alice'), { uid: 'alice', points: 10 }));
  await assertSucceeds(getDoc(doc(alice(), 'leaderboard/alice')));
});

// ── البودكاست ──
test('podcast: cannot fake listening', async () => {
  const db = alice();
  const ref = doc(db, 'listens/ep1_alice');
  const base = { episodeId: 'ep1', uid: 'alice', duration: 600, position: 10, listened: 10, updatedAt: Date.now(), serverUpdatedAt: serverTimestamp() };
  await assertFails(setDoc(ref, { ...base, listened: 590 }));                           // سمع ١٠ دقايق في ثانية؟
  await assertFails(setDoc(ref, { ...base, duration: 30, listened: 30 }));             // مدة مزيفة
  await assertFails(setDoc(ref, { ...base, completed: true, completedAt: 1, serverCompletedAt: serverTimestamp() }));
  await assertFails(setDoc(ref, { ...base, serverUpdatedAt: Timestamp.fromMillis(1) })); // وقت قديم مزيف
  await assertSucceeds(setDoc(ref, base));
  await assertFails(updateDoc(ref, { listened: 580, serverUpdatedAt: serverTimestamp() }));
  await assertFails(updateDoc(ref, { listened: 15, completed: true, completedAt: 1, serverCompletedAt: serverTimestamp() }));
  await assertFails(updateDoc(ref, { listened: 5, serverUpdatedAt: serverTimestamp() }));  // مايرجعش لورا
  await assertSucceeds(updateDoc(ref, { listened: 25, position: 25, serverUpdatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(db, 'listens/ep1_bob'), { ...base, uid: 'bob' }));
});

// ── البوستات ──
test('posts & likes', async () => {
  const db = alice();
  await assertSucceeds(getDoc(doc(db, 'posts/p1')));
  await assertFails(setDoc(doc(db, 'posts/x'), { caption: 'spam' }));
  await assertFails(setDoc(doc(db, 'postImages/x_0'), { data: 'data:image/jpeg;base64,AAA' }));
  await assertFails(setDoc(doc(db, 'likes/p1_bob'), { postId: 'p1', uid: 'bob', name: 'B', at: 1 }));
  await assertFails(setDoc(doc(db, 'likes/nope_alice'), { postId: 'nope', uid: 'alice', name: 'A', at: 1 }));
  await assertFails(setDoc(doc(db, 'likes/p1_alice'), { postId: 'p1', uid: 'alice', name: 'A', at: 1, extra: 1 }));
  await assertSucceeds(setDoc(doc(db, 'likes/p1_alice'), { postId: 'p1', uid: 'alice', name: 'A', at: 1 }));
  await assertFails(deleteDoc(doc(db, 'likes/p1_bob')));
  await assertSucceeds(deleteDoc(doc(db, 'likes/p1_alice')));
});

// ── كشكول الأخطاء ──
test('mastery: own only', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'mastery/alice'), { uid: 'alice', items: {} }));
  await assertFails(setDoc(doc(alice(), 'mastery/bob'), { uid: 'bob', items: {} }));
  await assertFails(getDoc(doc(alice(), 'mastery/bob')));
});
test('mastery: daily review counter has a strict shape', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'mastery/alice'), { uid: 'alice', items: {}, review: { lastDay: '2026-12-2', streak: 3 } }));
  await assertFails(setDoc(doc(alice(), 'mastery/alice'), { uid: 'alice', items: {}, review: { lastDay: '2026-12-2', streak: 3, points: 999 } }));
  await assertFails(setDoc(doc(alice(), 'mastery/alice'), { uid: 'alice', items: {}, review: { streak: 'lots' } }));
  await assertFails(setDoc(doc(alice(), 'mastery/alice'), { uid: 'alice', items: {}, bonus: 1 }));
});

test('follow-ups and reminder logs are coach-only', async () => {
  await assertSucceeds(setDoc(doc(coach(), 'followups/bob'), { nudgedAt: 1 }));
  await assertSucceeds(setDoc(doc(coach(), 'reminders/e1'), { dueAt: 1, day: ['bob'], before3: [] }));
  await assertFails(getDoc(doc(alice(), 'followups/bob')));
  await assertFails(getDocs(collection(alice(), 'reminders')));
  await assertFails(setDoc(doc(alice(), 'followups/alice'), { handledAt: 1 }));
  await assertFails(setDoc(doc(alice(), 'reminders/e1'), { day: [] }));
  await assertFails(setDoc(doc(fakeCoach(), 'followups/bob'), { nudgedAt: 1 }));
});

test('agent (Gemini key, settings, reports) is coach-only', async () => {
  await assertSucceeds(setDoc(doc(coach(), 'agent/config'), { key: 'AIzaSECRET', model: 'm' }));
  await assertSucceeds(setDoc(doc(coach(), 'agentJobs/j1'), { title: 't', flagged: [] }));
  await assertSucceeds(getDoc(doc(coach(), 'agent/config')));
  await assertFails(getDoc(doc(alice(), 'agent/config')));
  await assertFails(getDoc(doc(alice(), 'agentJobs/j1')));
  await assertFails(getDocs(collection(alice(), 'agentJobs')));
  await assertFails(setDoc(doc(alice(), 'agent/config'), { key: 'mine' }));
  await assertFails(setDoc(doc(alice(), 'agent/state'), { done: [] }));
  await assertFails(setDoc(doc(fakeCoach(), 'agentJobs/x'), { title: 'x' }));
  await assertFails(getDoc(doc(anon(), 'agent/config')));
});

test('games: own only, allowed keys, no points', async () => {
  const bob = () => env.authenticatedContext('bob', { email: 'bob@x.com', email_verified: true }).firestore();
  await assertSucceeds(setDoc(doc(alice(), 'games/alice'), { uid: 'alice', secrets: { zen: 1 } }));
  await assertSucceeds(setDoc(doc(alice(), 'games/alice'), { uid: 'alice', bugs: { 'b-add': 1 }, escape: { lab: { locks: { l1: 1 }, start: 1 } } }, { merge: true }));
  await assertSucceeds(getDoc(doc(alice(), 'games/alice')));
  await assertSucceeds(getDoc(doc(coach(), 'games/alice')));
  await assertFails(getDoc(doc(bob(), 'games/alice')));
  await assertFails(setDoc(doc(bob(), 'games/alice'), { uid: 'alice', bugs: {} }));
  await assertFails(setDoc(doc(alice(), 'games/bob'), { uid: 'bob', bugs: {} }));
  await assertFails(setDoc(doc(alice(), 'games/alice'), { uid: 'bob', bugs: {} }));
  // مفيش حقول غريبة (زي نقط) تتحط في المستند
  await assertFails(setDoc(doc(alice(), 'games/alice'), { uid: 'alice', points: 9999 }, { merge: true }));
  await assertFails(setDoc(doc(alice(), 'games/alice'), { uid: 'alice', bugs: 'all' }, { merge: true }));
  await assertFails(getDoc(doc(anon(), 'games/alice')));
});

test('games: daily streak shape', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'games/alice'), { uid: 'alice', daily: { last: '2026-12-03', streak: 2, best: 5, done: { '2026-12-03': 1 } } }, { merge: true }));
  await assertFails(setDoc(doc(alice(), 'games/alice'), { uid: 'alice', daily: { last: '2026-12-03', streak: 2, best: 5, points: 9 } }, { merge: true }));
  await assertFails(setDoc(doc(alice(), 'games/alice'), { uid: 'alice', daily: { last: '2026-12-03', streak: 'lots' } }, { merge: true }));
});

test('shares: student sends own code, coach replies, others blocked', async () => {
  const bob = () => env.authenticatedContext('bob', { email: 'bob@x.com', email_verified: true }).firestore();
  const share = (extra = {}) => ({ uid: 'alice', name: 'Alice', files: { 'main.py': 'print(1)' }, stdin: null, error: null, note: 'help', at: Date.now(), serverAt: serverTimestamp(), ...extra });
  await assertSucceeds(setDoc(doc(alice(), 'shares/s1'), share()));
  await assertFails(setDoc(doc(alice(), 'shares/s2'), share({ uid: 'bob' })));
  await assertFails(setDoc(doc(alice(), 'shares/s3'), share({ reply: 'fake coach reply' })));
  await assertFails(setDoc(doc(alice(), 'shares/s4'), share({ files: { 'helpers.py': 'x' } })));
  await assertFails(setDoc(doc(alice(), 'shares/s5'), share({ serverAt: 1 })));
  await assertFails(setDoc(doc(alice(), 'shares/s6'), share({ note: 'x'.repeat(501) })));
  await assertSucceeds(getDoc(doc(alice(), 'shares/s1')));
  await assertFails(getDoc(doc(bob(), 'shares/s1')));
  await assertSucceeds(getDocs(query(collection(alice(), 'shares'), where('uid', '==', 'alice'))));
  await assertFails(getDocs(collection(alice(), 'shares')));
  await assertFails(updateDoc(doc(alice(), 'shares/s1'), { reply: 'self reply' }));
  await assertSucceeds(updateDoc(doc(coach(), 'shares/s1'), { reply: 'look at line 1', replyAt: 1, seen: true, replySeen: false }));
  await assertFails(updateDoc(doc(coach(), 'shares/s1'), { files: { 'main.py': 'hacked' } }));
  await assertSucceeds(updateDoc(doc(alice(), 'shares/s1'), { replySeen: true }));
  await assertFails(updateDoc(doc(alice(), 'shares/s1'), { replySeen: true, note: 'edited' }));
  await assertFails(deleteDoc(doc(bob(), 'shares/s1')));
  await assertSucceeds(deleteDoc(doc(alice(), 'shares/s1')));
});

test('challenges: coach writes, students read published only', async () => {
  const ch = { title: 'X', level: 1, code: 'def f(): pass', fixed: 'def f(): return 1', tests: [{ call: 'f()', expected: '1' }], createdAt: 1 };
  await assertFails(setDoc(doc(alice(), 'challenges/c1'), { ...ch, published: true }));
  await assertSucceeds(setDoc(doc(coach(), 'challenges/c1'), { ...ch, published: true }));
  await assertSucceeds(setDoc(doc(coach(), 'challenges/c2'), { ...ch, published: false }));
  await assertSucceeds(getDoc(doc(alice(), 'challenges/c1')));
  await assertFails(getDoc(doc(alice(), 'challenges/c2')));
  await assertSucceeds(getDocs(query(collection(alice(), 'challenges'), where('published', '==', true))));
  await assertFails(getDocs(collection(alice(), 'challenges')));
  await assertFails(getDocs(collection(anon(), 'challenges')));
});

test('rooms: coach writes, students read published only', async () => {
  const room = { title: 'R', emoji: '🚪', intro: 'x', locks: [{ id: 'k1', name: 'a', type: 'output', code: 'print(1)', answer: '1', digit: 3 }], createdAt: 1 };
  await assertFails(setDoc(doc(alice(), 'rooms/r1'), { ...room, published: true }));
  await assertSucceeds(setDoc(doc(coach(), 'rooms/r1'), { ...room, published: true }));
  await assertSucceeds(setDoc(doc(coach(), 'rooms/r2'), { ...room, published: false }));
  await assertSucceeds(getDoc(doc(alice(), 'rooms/r1')));
  await assertFails(getDoc(doc(alice(), 'rooms/r2')));
  await assertSucceeds(getDocs(query(collection(alice(), 'rooms'), where('published', '==', true))));
  await assertFails(getDocs(collection(alice(), 'rooms')));
  await assertFails(updateDoc(doc(alice(), 'rooms/r1'), { title: 'hacked' }));
});

test('errors log: anyone signed in writes own, only coach reads/clears', async () => {
  const e = (extra = {}) => ({ uid: 'alice', name: 'Alice', kind: 'error', msg: 'boom', stack: 'at x', extra: '', route: '#/', ua: 'UA', build: 'dev', at: Date.now(), ...extra });
  await assertSucceeds(setDoc(doc(alice(), 'errors/e1'), e()));
  await assertFails(setDoc(doc(alice(), 'errors/e2'), e({ uid: 'bob' })));
  await assertFails(setDoc(doc(alice(), 'errors/e3'), e({ admin: true })));
  await assertFails(setDoc(doc(alice(), 'errors/e4'), e({ msg: 'x'.repeat(301) })));
  await assertFails(setDoc(doc(anon(), 'errors/e5'), e()));
  await assertFails(getDoc(doc(alice(), 'errors/e1')));
  await assertFails(deleteDoc(doc(alice(), 'errors/e1')));
  await assertSucceeds(getDocs(collection(coach(), 'errors')));
  await assertSucceeds(deleteDoc(doc(coach(), 'errors/e1')));
});
