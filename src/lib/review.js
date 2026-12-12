// «مراجعة النهارده»: تكرار متباعد على كشكول الأخطاء.
// كل غلطة ليها «درجة» (box). تجاوب صح ← الدرجة تطلع والسؤال يرجعلك بعد مدة أطول (١، ٣، ٧، ١٤، ٣٠ يوم).
// تغلط ← ترجع للأول ويرجعلك بكرة. الطالب بيحل ٥ بس في اليوم عشان تبقى عادة خفيفة مش واجب تقيل.
export const DAILY = 5;
export const INTERVAL_DAYS = [0, 1, 3, 7, 14, 30];
export const MASTER_BOX = 2; // زي القديم: صح مرتين ورا بعض = اتقنتها
const DAY = 24 * 3600 * 1000;

export const dayKey = (ts = Date.now()) => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const startOfDay = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** الدرجة والميعاد الجاي لأي عنصر (حتى القديم اللي اتسجل قبل الميزة دي) */
export function srState(m = {}) {
  if (m.box != null) return { box: m.box, due: m.due ?? 0 };
  if (!m.lastAt) return { box: 0, due: 0 }; // غلطة جديدة: مستحقة فوراً
  const box = m.mastered ? MASTER_BOX : Math.min(m.streak || 0, MASTER_BOX - 1);
  return { box, due: m.lastAt + INTERVAL_DAYS[box] * DAY };
}

/** الحالة الجديدة بعد إجابة */
export function afterAnswer(m = {}, ok, now = Date.now()) {
  const { box } = srState(m);
  const nb = ok ? Math.min(box + 1, INTERVAL_DAYS.length - 1) : 0;
  // صح ← بعد المدة (من أول اليوم عشان يظهر الصبح)؛ غلط ← بكرة
  const due = ok ? startOfDay(now) + INTERVAL_DAYS[nb] * DAY : startOfDay(now) + DAY;
  const streak = ok ? (m.streak || 0) + 1 : 0;
  const mastered = nb >= MASTER_BOX;
  return {
    box: nb, due, streak, mastered, tries: (m.tries || 0) + 1, lastAt: now, lastOk: ok,
    ...(mastered && !m.mastered ? { masteredAt: now } : m.masteredAt ? { masteredAt: m.masteredAt } : {}),
  };
}

/**
 * @param mistakes من collectMistakes
 * @returns {{today: item[], doneToday: number, dueTotal: number, finished: boolean}}
 */
export function todaysReview(mistakes, now = Date.now()) {
  const doneToday = mistakes.filter((x) => x.m.lastAt && dayKey(x.m.lastAt) === dayKey(now)).length;
  const due = mistakes.filter((x) => srState(x.m).due <= now && !(x.m.lastAt && dayKey(x.m.lastAt) === dayKey(now)))
    .sort((a, b) => srState(a.m).due - srState(b.m).due || srState(a.m).box - srState(b.m).box);
  const left = Math.max(0, DAILY - doneToday);
  return { today: due.slice(0, left), doneToday, dueTotal: due.length, finished: doneToday > 0 && (left === 0 || due.length === 0) };
}

/** عدّاد أيام المراجعة: بيتحدث لما يخلّص جلسة النهارده */
export function nextReviewStreak(review = {}, now = Date.now()) {
  const today = dayKey(now);
  if (review.lastDay === today) return review;
  const yesterday = dayKey(now - DAY);
  return { lastDay: today, streak: review.lastDay === yesterday ? (review.streak || 0) + 1 : 1 };
}

/** العدّاد زي ما يتعرض (لو فوّت امبارح يبقى صفر) */
export function shownStreak(review = {}, now = Date.now()) {
  if (review.lastDay === dayKey(now) || review.lastDay === dayKey(now - DAY)) return review.streak || 0;
  return 0;
}

// ── عدّ بالعامية (١ سؤال ← سؤال واحد، ٢ ← سؤالين...) ──
const ar = new Intl.NumberFormat('ar-EG');
const count = (k, one, two, few, many) => (k === 1 ? one : k === 2 ? two : `${ar.format(k)} ${k <= 10 ? few : many}`);
export const questionsWord = (k) => count(k, 'سؤال واحد', 'سؤالين', 'أسئلة', 'سؤال');
export const minutesWord = (k) => count(k, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة');
export const backInWord = (days) => (days <= 1 ? 'بكرة' : `بعد ${count(days, 'يوم', 'يومين', 'أيام', 'يوم')}`);
