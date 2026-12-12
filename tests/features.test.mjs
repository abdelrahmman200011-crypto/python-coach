// اختبارات منطق: المتابعة، التذكير الذكي، المراجعة المتباعدة، خريطة المهارات
// تشغيل: node --test tests/features.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followUps, nudgeMessage } from '../src/lib/followup.js';
import { planReminders } from '../src/lib/reminders.js';
import { afterAnswer, srState, todaysReview, nextReviewStreak, shownStreak, dayKey, DAILY } from '../src/lib/review.js';

const H = 3600e3, D = 24 * H;
const NOW = new Date(2026, 11, 2, 12, 0, 0).getTime();
const mcqExam = (id, extra = {}) => ({ id, title: id, kind: 'exam', published: true, assignTo: 'all', questions: [
  { id: 'q1', type: 'mcq', topic: 'loops', options: ['a', 'b'], points: 1 },
  { id: 'q2', type: 'mcq', topic: 'loops', options: ['a', 'b'], points: 1 },
], ...extra });
const key = (id) => ({ id, answers: { q1: 0, q2: 0 } });
const sub = (examId, uid, answers, at) => ({ id: examId + '_' + uid, examId, uid, status: 'submitted', answers, submittedAt: at });
const user = (id, extra = {}) => ({ id, name: id + ' Name', role: 'student', ntfyTopic: 'pycoach-' + id, notifySetup: true, lastSeen: NOW - H, ...extra });

// ── ١. المتابعة ──
test('follow-up: overdue, inactive, dropping are flagged; healthy student is not', () => {
  const exams = [mcqExam('old1'), mcqExam('old2'), mcqExam('late', { dueAt: NOW - 2 * H })];
  const keys = exams.map((e) => key(e.id));
  const subs = [
    sub('old1', 'drop', { q1: 0, q2: 0 }, NOW - 3 * D), sub('old2', 'drop', { q1: 1, q2: 1 }, NOW - D), sub('late', 'drop', { q1: 0, q2: 0 }, NOW - D),
    sub('old1', 'good', { q1: 0, q2: 0 }, NOW - 3 * D), sub('old2', 'good', { q1: 0, q2: 0 }, NOW - D), sub('late', 'good', { q1: 0, q2: 0 }, NOW - D),
  ];
  const team = [user('drop'), user('good'), user('late'), user('ghost', { lastSeen: NOW - 9 * D })];
  const f = followUps(team, exams, subs, keys, NOW);
  const by = Object.fromEntries(f.map((x) => [x.u.id, x.reasons.map((r) => r.kind)]));
  assert.ok(!by.good, 'healthy student hidden');
  assert.deepEqual(by.drop, ['dropping']);
  assert.ok(by.late.includes('overdue'));
  assert.ok(by.ghost.includes('inactive') && by.ghost.includes('overdue'));
  assert.equal(f[0].u.id, 'ghost', 'worst first');
  assert.match(nudgeMessage(f.find((x) => x.u.id === 'late')).path, /^exam\/late$/);
});

test('follow-up: notifications-off alone is not enough to be listed', () => {
  const f = followUps([user('a', { notifySetup: false })], [], [], [], NOW);
  assert.equal(f.length, 0);
});

// ── ٥. التذكير ──
test('reminders: only pending students, day + 3h, no repeats, reset when due date moves', () => {
  const e = { id: 'e', title: 'E', published: true, assignTo: 'all', dueAt: NOW + 10 * H, publishedAt: NOW - 3 * D };
  const users = [user('a'), user('b'), user('c', { ntfyTopic: null }), { id: 'coach', role: 'coach' }];
  const subs = [{ examId: 'e', uid: 'b', status: 'submitted' }];
  const plan = planReminders({ exams: [e], subs, users, records: [], now: NOW });
  assert.deepEqual(plan.map((p) => `${p.uid}:${p.kind}`).sort(), ['a:before3', 'a:day']);
  assert.equal(plan.find((p) => p.kind === 'before3').at, e.dueAt - 3 * H, '3h one is scheduled ahead');

  const rec = { id: 'e', dueAt: e.dueAt, day: ['a'], before3: ['a'] };
  assert.equal(planReminders({ exams: [e], subs, users, records: [rec], now: NOW }).length, 0, 'no repeats');
  const moved = { ...e, dueAt: NOW + 20 * H };
  assert.equal(planReminders({ exams: [moved], subs, users, records: [rec], now: NOW }).length, 2, 'new due date → remind again');
});

test('reminders: skip far exams, past exams, opted-out, and fresh publishes', () => {
  const users = [user('a')];
  const base = { id: 'e', title: 'E', published: true, assignTo: 'all', publishedAt: NOW - 3 * D };
  assert.equal(planReminders({ exams: [{ ...base, dueAt: NOW + 2 * D }], subs: [], users, records: [], now: NOW }).length, 0);
  assert.equal(planReminders({ exams: [{ ...base, dueAt: NOW - H }], subs: [], users, records: [], now: NOW }).length, 0);
  assert.equal(planReminders({ exams: [{ ...base, dueAt: NOW + 5 * H, noRemind: true }], subs: [], users, records: [], now: NOW }).length, 0);
  // اتنشر من ساعة وميعاده بعد ٥ ساعات: إشعار النشر كفاية، بس الـ ٣ ساعات لسه ليه لازمة
  const fresh = planReminders({ exams: [{ ...base, dueAt: NOW + 5 * H, publishedAt: NOW - H }], subs: [], users, records: [], now: NOW });
  assert.deepEqual(fresh.map((p) => p.kind), ['before3']);
  // داخل آخر ٣ ساعات: يتبعت دلوقتي
  const late = planReminders({ exams: [{ ...base, dueAt: NOW + 2 * H }], subs: [], users, records: [], now: NOW });
  assert.deepEqual(late.map((p) => [p.kind, p.at]), [['before3', NOW]]);
});

// ── ٦. المراجعة ──
test('review: correct answers space out, wrong resets to tomorrow', () => {
  let m = {};
  m = afterAnswer(m, true, NOW); assert.equal(m.box, 1); assert.equal(m.mastered, false);
  m = afterAnswer(m, true, NOW + D); assert.equal(m.box, 2); assert.equal(m.mastered, true); assert.ok(m.masteredAt);
  assert.equal(Math.round((m.due - (NOW + D)) / D), 3);
  m = afterAnswer(m, false, NOW + 5 * D); assert.equal(m.box, 0); assert.equal(m.mastered, false);
  assert.equal(dayKey(m.due), dayKey(NOW + 6 * D));
});

test('review: old notebook entries (before this feature) keep their progress', () => {
  assert.deepEqual(srState({}), { box: 0, due: 0 });
  assert.equal(srState({ mastered: true, streak: 2, lastAt: NOW }).box, 2);
  assert.equal(srState({ streak: 1, lastAt: NOW }).box, 1);
});

test('review: max 5 a day, due first, finished after the session', () => {
  const items = Array.from({ length: 8 }, (_, i) => ({ k: 'k' + i, m: i < 7 ? {} : { box: 3, due: NOW + 5 * D, lastAt: NOW - D } }));
  let r = todaysReview(items, NOW);
  assert.equal(r.today.length, DAILY); assert.equal(r.dueTotal, 7); assert.equal(r.finished, false);
  for (const x of r.today) x.m = afterAnswer(x.m, true, NOW);
  r = todaysReview(items, NOW + 60000);
  assert.equal(r.today.length, 0); assert.equal(r.doneToday, 5); assert.equal(r.finished, true);
  r = todaysReview(items, NOW + D); // بكرة: الاتنين اللي فاضلين + اللي طلعوا بدرجة ١
  assert.equal(r.today.length, 5); assert.equal(r.finished, false);
});

test('review streak: consecutive days count, a missed day resets', () => {
  let s = nextReviewStreak({}, NOW); assert.equal(s.streak, 1);
  assert.equal(nextReviewStreak(s, NOW + H), s, 'same day no change');
  s = nextReviewStreak(s, NOW + D); assert.equal(s.streak, 2);
  assert.equal(shownStreak(s, NOW + 2 * D), 2, 'still alive the next day');
  assert.equal(shownStreak(s, NOW + 3 * D), 0, 'broken after a missed day');
  assert.equal(nextReviewStreak(s, NOW + 3 * D).streak, 1);
});
