import { gradeSubmission, isAssigned } from './grading.js';

export const ONLINE_MS = 70000;
export const isOnline = (u, now = Date.now()) => !!u?.lastSeen && now - u.lastSeen < ONLINE_MS;
export const students = (users) => (users || []).filter((u) => u.role === 'student');

/** إحصائيات طالب واحد عبر كل الاختبارات */
export function studentStats(uid, exams, subs, keys) {
  const published = (exams || []).filter((e) => e.published && isAssigned(e, uid));
  const mine = (subs || []).filter((s) => s.uid === uid);
  const done = mine.filter((s) => s.status === 'submitted');
  const byTopic = {};
  const scores = [];
  for (const s of done) {
    const exam = exams?.find((e) => e.id === s.examId);
    if (!exam || exam.kind === 'task') continue;
    const g = gradeSubmission(exam, keys?.find((k) => k.id === s.examId), s);
    scores.push({ sub: s, exam, g });
    for (const [t, v] of Object.entries(g.byTopic)) {
      byTopic[t] = byTopic[t] || { earned: 0, max: 0 };
      byTopic[t].earned += v.earned; byTopic[t].max += v.max;
    }
  }
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b.g.pct, 0) / scores.length) : null;
  const doneIds = new Set(done.map((s) => s.examId));
  const pending = published.filter((e) => !doneIds.has(e.id));
  const inProgress = mine.find((s) => s.status === 'in_progress');
  return { assigned: published.length, done: done.length, pending, avg, byTopic, scores, inProgress };
}
