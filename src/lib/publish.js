// نشر اختبار + إشعار للطلاب (مستخدم في صفحة التعديل وفي النشر التلقائي بتاع المساعد)
import { getDoc } from '../backend/index.js';
import { isAssigned } from './grading.js';
import { students } from './coach.js';
import { dueLabel } from './time.js';
import { pushNotify, appLink } from './notify.js';
import { loadExamFull, saveExam } from './examStore.js';

// التذكير قبل الميعاد بقى في lib/reminders.js (بيروح للي ما سلّموش بس) — هنا إشعار النشر والتذكير اليدوي
export async function notifyStudents(exam, eid, users, { onlyPending = false, reminder = false } = {}) {
  const targets = students(users).filter((u) => isAssigned(exam, u.id));
  const isTask = exam.kind === 'task';
  const word = isTask ? 'تاسك' : 'اختبار';
  const due = dueLabel(exam.dueAt);
  let sent = 0;
  for (const u of targets) {
    if (onlyPending) {
      const s = await getDoc('submissions/' + eid + '_' + u.id);
      if (s?.status === 'submitted') continue;
    }
    const ok = await pushNotify(u.ntfyTopic, {
      title: reminder ? `⏰ تذكير: ${exam.title}` : `📝 ${word} جديد مطلوب منك`,
      message: reminder ? `لسه مستنيينك تحل «${exam.title}» — ${due.text}` : `«${exam.title}» — ${due.text}`,
      click: appLink('exam/' + eid), tags: [isTask ? 'pushpin' : 'memo'], priority: 5,
    });
    if (ok) sent++;
  }
  return { sent, total: targets.length };
}

/** ينشر مسودة موجودة (من غير ما يلمس الأسئلة أو الإجابات) */
export async function publishDraft(eid, users, dueAt) {
  const full = await loadExamFull(eid);
  if (!full) throw new Error('الاختبار مش موجود');
  const { id, ...data } = full;
  const exam = { ...data, published: true, publishedAt: Date.now(), dueAt, updatedAt: Date.now() };
  await saveExam(eid, exam, null);
  return notifyStudents(exam, eid, users);
}

export const dueAtDaysAhead = (days, h = 23) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d.getTime(); };
