import { useCollection, useNow } from '../../lib/hooks.js';
import { Badge, Empty, Progress, Spinner, useToast } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import Tyko from '../../components/Tyko.jsx';
import MorningTyko from '../../components/MorningTyko.jsx';
import InstallApp from '../../components/InstallApp.jsx';
import { DailyCard } from './Games.jsx';
import { gradeSubmission, isAssigned, scoreTone } from '../../lib/grading.js';
import { clock, dueLabel, isSameDay, n } from '../../lib/time.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStudentData, collectMistakes } from '../../lib/studentData.js';
import { todaysReview, shownStreak, questionsWord, minutesWord } from '../../lib/review.js';

export default function StudentHome({ profile }) {
  const exams = useCollection('exams', [['published', '==', true]]);
  const subs = useCollection('submissions', [['uid', '==', profile.id]]);
  // العداد بالثانية بس لو فيه حاجة مطلوبة النهارده (غير كده كل نص دقيقة — أخف على الموبايل والبطارية)
  const urgentSoon = !!exams && !!subs && exams.some((e) => e.dueAt && e.dueAt - Date.now() < 36 * 3600e3
    && subs.find((s) => s.examId === e.id)?.status !== 'submitted');
  const now = useNow(urgentSoon ? 1000 : 30000);
  const toast = useToast();
  const seen = useRef(null);

  // تنبيه داخل التطبيق لو نزل حاجة جديدة وهو فاتح
  useEffect(() => {
    if (!exams) return;
    const ids = new Set(exams.map((e) => e.id));
    if (seen.current) for (const e of exams) if (!seen.current.has(e.id) && isAssigned(e, profile.id)) toast(`📝 نزل ${e.kind === 'task' ? 'تاسك' : 'اختبار'} جديد: ${e.title}`, 'info', 7000);
    seen.current = ids;
  }, [exams, profile.id, toast]);

  if (!exams || !subs) return <Spinner />;
  const mine = exams.filter((e) => isAssigned(e, profile.id));
  const subOf = (e) => subs.find((s) => s.examId === e.id);
  const pending = mine.filter((e) => subOf(e)?.status !== 'submitted').sort((a, b) => (a.dueAt || 9e15) - (b.dueAt || 9e15));
  const today = pending.filter((e) => e.dueAt && (isSameDay(e.dueAt, now) || e.dueAt < now));
  const later = pending.filter((e) => !today.includes(e));
  const done = mine.filter((e) => subOf(e)?.status === 'submitted').sort((a, b) => subOf(b).submittedAt - subOf(a).submittedAt);

  const hour = new Date().getHours();
  const hi = hour < 12 ? 'صباح الخير' : hour < 18 ? 'أهلاً' : 'مساء الخير';

  return (
    <div className="stack">
      <div className="hero card"><Tyko mood={pending.length ? 'wink' : 'laughing'} size={92} float />
        <div className="grow">
          <h1>{hi} يا {profile.name.split(' ')[0]} 👋</h1>
          <p className="muted">{pending.length ? `عندك ${n(pending.length)} ${pending.length === 1 ? 'حاجة مطلوبة' : 'حاجات مطلوبة'}${today.length ? ` — منهم ${n(today.length)} النهارده` : ''}` : 'مفيش حاجة مطلوبة دلوقتي — برافو 🎉'}</p>
        </div>
        <div className="hero-stat"><b>{n(done.length)}</b><span>خلّصتهم</span></div>
      </div>

      <MorningTyko />
      <DailyCard uid={profile.id} />
      <InstallApp compact />

      {!profile.notifySetup && (
        <a className="card notify-cta" href="#/notify">
          <div className="big-emoji">🔔</div>
          <div className="grow"><b>فعّل الإشعارات</b><div className="small muted">عشان يوصلك على الموبايل أول ما الكوتش ينزّل اختبار.</div></div>
          <Icon name="next" />
        </a>
      )}

      <ReviewCardLater profile={profile} />

      {today.length > 0 && (
        <section className="stack sm">
          <h2>🔥 مطلوب النهارده</h2>
          {today.map((e) => <ExamItem key={e.id} e={e} s={subOf(e)} now={now} urgent />)}
        </section>
      )}
      {later.length > 0 && (
        <section className="stack sm">
          <h2>📅 جاي</h2>
          {later.map((e) => <ExamItem key={e.id} e={e} s={subOf(e)} now={now} />)}
        </section>
      )}
      {mine.length === 0 && <Empty icon="🌱" title="لسه مفيش اختبارات">أول ما الكوتش ينزّل حاجة هتظهر هنا ويوصلك إشعار.</Empty>}

      {done.length > 0 && (
        <section className="stack sm">
          <h2>✅ خلّصتهم</h2>
          {done.slice(0, 5).map((e) => <ExamItem key={e.id} e={e} s={subOf(e)} now={now} />)}
          {done.length > 5 && <a href="#/results" className="btn ghost">كل النتايج</a>}
        </section>
      )}
    </div>
  );
}

function ExamItem({ e, s, now, urgent }) {
  const due = dueLabel(e.dueAt, now);
  const isTask = e.kind === 'task';
  const submitted = s?.status === 'submitted';
  const prog = s?.status === 'in_progress';
  const answered = Object.keys(s?.answers || {}).length;
  const left = e.dueAt ? e.dueAt - now : null;
  const href = submitted && !isTask ? '#/result/' + e.id : '#/exam/' + e.id;
  return (
    <a className={'card exam-item' + (urgent ? ' urgent' : '')} href={href}>
      <div className="exam-item-icon">{isTask ? '📌' : '📝'}</div>
      <div className="grow">
        <div className="row gap wrap">
          <b>{e.title}</b>
          {prog && <Badge tone="info">كمّل من حيث وقفت</Badge>}
        </div>
        <div className="small muted">
          {!isTask && <>{n(e.questionCount ?? e.questions?.length ?? 0)} سؤال{e.timeLimitMin ? ` · ${n(e.timeLimitMin)} دقيقة` : ''} · </>}
          {!submitted && <span className={'text-' + due.tone}>{due.text}</span>}
          {submitted && 'اتسلّم ✓'}
        </div>
        {prog && <Progress value={answered} max={e.questionCount ?? e.questions?.length ?? 1} thin />}
      </div>
      {!submitted && urgent && left > 0 && <div className="countdown">{clock(left)}</div>}
      {submitted && !isTask && <ScoreBadge e={e} s={s} />}
      {!submitted && <Icon name="next" />}
    </a>
  );
}

// كارت «مراجعة النهارده» — بيتحمّل بعد الصفحة بشوية (بيحتاج المفاتيح والأسئلة القديمة)
function ReviewCardLater({ profile }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), 1200); return () => clearTimeout(t); }, []);
  return on ? <ReviewCard profile={profile} /> : null;
}
function ReviewCard({ profile }) {
  const d = useStudentData(profile);
  const all = useMemo(() => (d ? collectMistakes(d) : null), [d]);
  if (!all || !all.length) return null;
  const plan = todaysReview(all);
  const streak = shownStreak(d.reviewMeta);
  if (plan.finished || !plan.today.length) {
    return (
      <a className="card review-cta done" href="#/practice/review">
        <div className="big-emoji">✅</div>
        <div className="grow"><b>مراجعة النهارده خلصت</b><div className="small muted">ارجع بكرة لأسئلة جديدة</div></div>
        {streak > 0 && <div className="review-streak sm">🔥 {n(streak)}</div>}
      </a>
    );
  }
  return (
    <a className="card review-cta" href="#/practice/review">
      <div className="big-emoji">🔁</div>
      <div className="grow">
        <b>مراجعة النهارده: {questionsWord(plan.today.length)}</b>
        <div className="small muted">من غلطاتك القديمة — {minutesWord(Math.max(1, Math.round(plan.today.length * 0.6)))} بس{streak > 0 ? ` · ما تكسرش الـ 🔥 ${n(streak)}` : ''}</div>
      </div>
      <Icon name="next" />
    </a>
  );
}

function ScoreBadge({ s }) {
  return s.feedback ? <Badge tone="primary">💬 ملاحظات</Badge> : <Badge tone="success">شوف النتيجة</Badge>;
}
