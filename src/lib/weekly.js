// 📊 التقرير الأسبوعي — رسالة شخصية لكل طالب عن آخر ٧ أيام (بيتبعت من عند الكوتش)
import { gradeSubmission, isAssigned } from './grading.js';
import { n } from './time.js';

const WEEK = 7 * 864e5;

export function weeklyReport(u, { exams, subs, keys, games }, now = Date.now()) {
  const since = now - WEEK;
  const mine = subs.filter((s) => s.uid === u.id && s.status === 'submitted' && (s.submittedAt || 0) >= since);
  const examById = Object.fromEntries(exams.map((e) => [e.id, e]));
  const graded = mine.filter((s) => examById[s.examId] && examById[s.examId].kind !== 'task')
    .map((s) => gradeSubmission(examById[s.examId], keys.find((k) => k.id === s.examId), s).pct);
  const tasks = mine.filter((s) => examById[s.examId]?.kind === 'task').length;
  const avg = graded.length ? Math.round(graded.reduce((a, b) => a + b, 0) / graded.length) : null;
  const pending = exams.filter((e) => e.published && isAssigned(e, u.id) && (!e.dueAt || e.dueAt > now)
    && !subs.some((s) => s.uid === u.id && s.examId === e.id && s.status === 'submitted')).length;
  const g = games.find((x) => x.id === u.id) || {};
  const bugs = Object.values(g.bugs || {}).filter((t) => t >= since).length;
  const days = Object.values(g.daily?.done || {}).filter((t) => t >= since).length;

  const lines = [];
  if (graded.length) lines.push(`📝 حليت ${n(graded.length)} ${graded.length === 1 ? 'اختبار' : 'اختبارات'} — متوسطك ${n(avg)}٪`);
  if (tasks) lines.push(`📌 خلّصت ${n(tasks)} ${tasks === 1 ? 'تاسك' : 'تاسكات'}`);
  if (days) lines.push(`📅 حليت تحدي اليوم ${n(days)} من ٧ أيام`);
  if (bugs) lines.push(`🐞 صلّحت ${n(bugs)} ${bugs === 1 ? 'باج' : 'باجز'} لتايكو`);
  if (pending) lines.push(`⏳ لسه مستنيك ${n(pending)} ${pending === 1 ? 'حاجة مطلوبة' : 'حاجات مطلوبة'}`);

  const active = graded.length + tasks + days + bugs;
  const first = (u.name || '').split(' ')[0];
  const cheer = !active ? `وحشتنا الأسبوع ده يا ${first} 💙 ابدأ بتحدي النهارده — دقيقتين بس!`
    : avg != null && avg >= 85 ? `أسبوع جامد يا ${first} 🔥 كمّل كده!`
      : active >= 4 ? `شغل حلو يا ${first} 💪 الاستمرارية هي السر`
        : `بداية كويسة يا ${first} 👏 الأسبوع الجاي نزوّد شوية`;
  return {
    active,
    title: '📊 تقريرك الأسبوعي من الكوتش',
    message: [...lines, cheer].join('\n'),
  };
}
