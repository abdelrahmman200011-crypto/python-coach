// تذكير ذكي قبل الميعاد — بيروح بس للي ما سلّموش.
// بيشتغل من CoachBackground (جهاز الكوتش) كل ما التطبيق مفتوح:
//   • «فاضل يوم»: لما يبقى فاضل أقل من ٢٤ ساعة (ولسه أكتر من ٣) ← يتبعت فوراً للي ما سلّموش
//   • «فاضل ٣ ساعات»: بيتجدول على ntfy للي ما سلّموش وقت الجدولة (أو يتبعت فوراً لو الوقت عدّى)
// اللي اتبعتله متسجّل في reminders/{examId} عشان مايتكررش. لو الكوتش غيّر الميعاد، العدّاد بيبدأ من الأول.
import { isAssigned } from './grading.js';
import { students } from './coach.js';

const H = 3600 * 1000;

/** بيرجع الإشعارات المطلوبة دلوقتي: [{examId, uid, topic, kind: 'day'|'before3', at?}] */
export function planReminders({ exams, subs, users, records, now = Date.now() }) {
  const out = [];
  const team = students(users).filter((u) => u.ntfyTopic);
  for (const e of exams) {
    if (!e.published || e.noRemind || !e.dueAt || e.dueAt <= now || e.dueAt - now > 24 * H) continue;
    const rec = records.find((r) => r.id === e.id);
    const same = rec && rec.dueAt === e.dueAt;
    const sentDay = new Set(same ? rec.day || [] : []);
    const sent3 = new Set(same ? rec.before3 || [] : []);
    // اتنشر جوه الفترة دي ← إشعار «اختبار جديد» لسه واصلهم، فمانكررش
    const publishedAt = e.publishedAt || 0;
    const skipDay = publishedAt > e.dueAt - 24 * H;
    const skip3 = publishedAt > e.dueAt - 3 * H;
    for (const u of team) {
      if (!isAssigned(e, u.id)) continue;
      const s = subs.find((x) => x.examId === e.id && x.uid === u.id);
      if (s?.status === 'submitted') continue;
      if (!skipDay && !sentDay.has(u.id) && e.dueAt - now > 3 * H) out.push({ examId: e.id, uid: u.id, topic: u.ntfyTopic, kind: 'day' });
      if (!skip3 && !sent3.has(u.id)) out.push({ examId: e.id, uid: u.id, topic: u.ntfyTopic, kind: 'before3', at: Math.max(now, e.dueAt - 3 * H) });
    }
  }
  return out;
}

export function reminderText(exam, kind, inProgress) {
  const word = exam.kind === 'task' ? 'التاسك' : 'الاختبار';
  if (kind === 'day') return {
    title: `⏰ فاضل أقل من يوم: ${exam.title}`,
    message: inProgress ? `إنت بدأت ${word} — كمّله وسلّمه قبل الميعاد 💪` : `لسه ما سلّمتش ${word} — خلّصه النهارده`,
  };
  return { title: '⏰ فاضل ٣ ساعات!', message: `على ميعاد «${exam.title}». لو لسه ماخلصتش ادخل خلّصه دلوقتي 💪` };
}
