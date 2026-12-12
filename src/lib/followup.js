// «مين محتاج متابعة النهارده»: بيطلّع لكل طالب الأسباب اللي تخلّي الكوتش يكلّمه، مرتّبة من الأخطر.
// كله محسوب من بيانات موجودة (آخر ظهور، الاختبارات المتأخرة، الدرجات) — مفيش Gemini ولا كتابة.
import { studentStats } from './coach.js';
import { n } from './time.js';

export const INACTIVE_DAYS = 4;
const DAY = 24 * 3600 * 1000;

/**
 * @returns {Array<{u, score, reasons: Array<{kind, text, tone}>, overdue, dueSoon, weak}>}
 *   score أعلى = أولوية أعلى. اللي مالوش أسباب مش بيرجع.
 */
export function followUps(team, exams, subs, keys, now = Date.now()) {
  const out = [];
  for (const u of team) {
    const st = studentStats(u.id, exams, subs, keys);
    const reasons = [];
    let score = 0;

    const overdue = st.pending.filter((e) => e.dueAt && e.dueAt < now);
    const dueSoon = st.pending.filter((e) => e.dueAt && e.dueAt >= now && e.dueAt - now < DAY);
    if (overdue.length) {
      reasons.push({ kind: 'overdue', tone: 'danger', text: overdue.length === 1 ? `فاته «${overdue[0].title}»` : `فاته ${n(overdue.length)} اختبارات` });
      score += 40 + overdue.length * 5;
    }
    if (dueSoon.length) {
      reasons.push({ kind: 'dueSoon', tone: 'warn', text: `ما سلّمش «${dueSoon[0].title}» والميعاد خلال يوم` });
      score += 15;
    }

    const lastSeen = u.lastSeen || 0;
    const away = lastSeen ? Math.floor((now - lastSeen) / DAY) : null;
    if (away == null) { reasons.push({ kind: 'inactive', tone: 'warn', text: 'لسه ما فتحش التطبيق' }); score += 20; }
    else if (away >= INACTIVE_DAYS) { reasons.push({ kind: 'inactive', tone: away >= 7 ? 'danger' : 'warn', text: `مختفي من ${n(away)} ${away <= 10 ? "أيام" : "يوم"}` }); score += 20 + Math.min(away, 14); }

    // الدرجات: آخر اختبار ضعيف، أو نازل عن متوسطه اللي قبل كده بوضوح
    const recent = [...st.scores].sort((a, b) => (b.sub.submittedAt || 0) - (a.sub.submittedAt || 0)).map((x) => x.g.pct);
    if (recent.length) {
      const last = recent[0];
      const before = recent.slice(1);
      const prevAvg = before.length ? before.reduce((a, b) => a + b, 0) / before.length : null;
      if (prevAvg != null && prevAvg - last >= 15) {
        reasons.push({ kind: 'dropping', tone: 'danger', text: `درجته نزلت: ${n(last)}٪ بعد متوسط ${n(Math.round(prevAvg))}٪` });
        score += 30;
      } else if (last < 50) {
        reasons.push({ kind: 'low', tone: 'warn', text: `آخر اختبار ${n(last)}٪` });
        score += 20;
      }
    }

    if (!u.notifySetup) { reasons.push({ kind: 'noNotify', tone: 'muted', text: 'الإشعارات مش متفعلة عنده' }); score += 5; }

    // أضعف موضوع (للتلميح بس، مش سبب لوحده)
    const weak = Object.entries(st.byTopic).filter(([, v]) => v.max >= 2)
      .map(([t, v]) => [t, Math.round((v.earned / v.max) * 100)]).sort((a, b) => a[1] - b[1])[0];

    // «الإشعارات مش متفعلة» لوحدها مش كفاية إنه يظهر في القايمة
    if (reasons.some((r) => r.kind !== 'noNotify')) out.push({ u, score, reasons, overdue, dueSoon, weak: weak && weak[1] < 60 ? weak : null });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** نص الإشعار المناسب للسبب الأهم */
export function nudgeMessage(f) {
  const first = f.u.name.split(' ')[0];
  if (f.overdue.length) return { title: `⏰ ${first}، لسه فاضل عليك حاجة`, message: `«${f.overdue[0].title}» عدّى ميعاده — خلّصه النهارده وإحنا مستنيينك 💪`, path: 'exam/' + f.overdue[0].id };
  if (f.dueSoon.length) return { title: `⏰ ${first}، الميعاد قرّب`, message: `«${f.dueSoon[0].title}» ميعاده خلال يوم — ادخل خلّصه`, path: 'exam/' + f.dueSoon[0].id };
  if (f.reasons.some((r) => r.kind === 'inactive')) return { title: `👋 وحشتنا يا ${first}`, message: 'بقالك كام يوم مش موجود — ادخل حل مراجعة النهارده، ٣ دقايق بس 🔁', path: 'practice/review' };
  return { title: `💪 يلا يا ${first}`, message: 'عندك أسئلة مراجعة مستنياك من غلطاتك — ٥ أسئلة بس 🔁', path: 'practice/review' };
}
