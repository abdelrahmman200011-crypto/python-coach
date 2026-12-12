// النقاط، أيام الالتزام، والشارات
// ⚠️ الترتيب العام بيتحسب عند الكوتش بس (CoachBackground) من بيانات قواعد الأمان بتحميها:
//    - الاختبار: درجته من المفتاح، وأسئلة الكود بنتيجة الكوتش اللي اتحققت (مش نتيجة موبايل الطالب)
//    - التاسك: بس لما الكوتش يعتمده
//    - الحلقة: قواعد الأمان مابتسمحش تتعلّم «خلصت» غير لو اتسمعت فعلاً
//    - التواريخ: من ساعة السيرفر
// كشكول الأخطاء تدريب شخصي ومالوش نقط (لأن الطالب بيشوف الإجابات بعد التسليم).
import { gradeSubmission } from './grading.js';
import { ms } from '../backend/index.js';

export const POINTS = { taskDone: 20, episodeDone: 15 }; // + الاختبار = نسبته المئوية

const day = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const when = (serverTs, clientTs) => ms(serverTs) || clientTs || 0;

export function computeStats(d) {
  let exams = 0, tasks = 0, best = 0;
  const breakdown = { exams: 0, tasks: 0, episodes: 0 };
  const days = new Set();
  const pcts = [];

  for (const s of d.subs) {
    if (s.status !== 'submitted') continue;
    const exam = d.exams.find((e) => e.id === s.examId);
    if (!exam) continue;
    const at = when(s.serverSubmittedAt, s.submittedAt);
    if (exam.kind === 'task') {
      if (!s.approved) continue;
      tasks++; breakdown.tasks += POINTS.taskDone; days.add(day(at));
      continue;
    }
    const g = gradeSubmission(exam, d.keys[s.examId], s);
    exams++; pcts.push(g.pct); best = Math.max(best, g.pct);
    breakdown.exams += g.pct;
    days.add(day(at));
  }
  const episodesDone = d.listens.filter((l) => l.completed && d.episodes.some((e) => e.id === l.episodeId));
  for (const l of episodesDone) { breakdown.episodes += POINTS.episodeDone; days.add(day(when(l.serverCompletedAt, l.completedAt))); }
  const mastered = Object.values(d.mastery || {}).filter((m) => m.mastered).length;
  const points = breakdown.exams + breakdown.tasks + breakdown.episodes;

  // أيام ورا بعض لحد النهارده (أو امبارح لو لسه ماعملش حاجة النهارده)
  let streak = 0;
  const cur = new Date();
  if (!days.has(day(cur))) cur.setDate(cur.getDate() - 1);
  while (days.has(day(cur))) { streak++; cur.setDate(cur.getDate() - 1); }
  const activeToday = days.has(day(Date.now()));

  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
  const facts = { exams, tasks, best, streak, episodes: episodesDone.length, mastered, avg };
  const badges = BADGES.map((b) => ({ ...b, earned: b.test(facts) }));
  return { points, breakdown, streak, activeToday, badges, ...facts };
}

export const BADGES = [
  { id: 'first', title: 'أول خطوة', desc: 'سلّمت أول اختبار', mood: 'happy', test: (f) => f.exams >= 1 },
  { id: 'ace', title: 'عبقري', desc: 'جبت ٩٠٪ أو أكتر في اختبار', mood: 'laughing', test: (f) => f.best >= 90 },
  { id: 'streak3', title: 'ماشي صح', desc: '٣ أيام التزام ورا بعض', mood: 'wink', test: (f) => f.streak >= 3 },
  { id: 'streak7', title: 'أسبوع نار', desc: '٧ أيام التزام ورا بعض', mood: 'cool', test: (f) => f.streak >= 7 },
  { id: 'listener', title: 'مستمع', desc: 'خلّصت ٣ حلقات بودكاست', mood: 'surprised', test: (f) => f.episodes >= 3 },
  { id: 'listener10', title: 'مستمع مخلص', desc: 'خلّصت ١٠ حلقات بودكاست', mood: 'thinking', test: (f) => f.episodes >= 10 },
  { id: 'doer', title: 'منجز', desc: 'الكوتش اعتمدلك ٥ تاسكات', mood: 'happy', test: (f) => f.tasks >= 5 },
  { id: 'five', title: 'محترف', desc: 'سلّمت ٥ اختبارات', mood: 'cool', test: (f) => f.exams >= 5 },
];
