import { useEffect, useState } from 'react';
import { celebrate } from '../../lib/delight.js';
import { useDoc, go } from '../../lib/hooks.js';
import { useExam, useAnswerKey } from '../../lib/examStore.js';
import { ScoreRing, Spinner, TopicBars } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import Tyko, { moodForScore } from '../../components/Tyko.jsx';
import { QuestionReview } from '../../components/Question.jsx';
import { gradeSubmission, scoreWord } from '../../lib/grading.js';
import { fmtDateTime, fmtDuration, n } from '../../lib/time.js';

// احتفال أول مرة بس يشوف درجة عالية في الاختبار ده
function CelebrateOnce({ id, on }) {
  useEffect(() => {
    if (!on) return;
    const k = 'pc-cheered-' + id;
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { /* عادي */ }
    const t = setTimeout(() => celebrate('win'), 500);
    return () => clearTimeout(t);
  }, [id, on]);
  return null;
}

export default function Result({ id, profile }) {
  const sub = useDoc('submissions/' + id + '_' + profile.id);
  const exam = useExam(id, !!sub);
  const submitted = sub?.status === 'submitted';
  const key = useAnswerKey(id, submitted);
  const [filter, setFilter] = useState('all');

  if (exam === undefined || sub === undefined || (submitted && key === undefined)) return <Spinner label="بنصحح…" />;
  if (submitted && key === null) return (
    <div className="card stack sm">
      <b>مقدرناش نجيب التصحيح دلوقتي 😕</b>
      <div className="muted">إجاباتك محفوظة ومفيش حاجة ضاعت. اتأكد من النت وجرّب تاني.</div>
      <button className="btn primary" onClick={() => window.location.reload()}>حاول تاني</button>
    </div>
  );
  if (!exam || !sub) return <div className="card">مفيش نتيجة. <a href="#/">ارجع</a></div>;
  if (!submitted) { go('exam/' + id); return null; }
  if (exam.kind === 'task') { go('exam/' + id); return null; }

  const g = gradeSubmission(exam, key, sub);
  const weak = Object.entries(g.byTopic).map(([t, v]) => [t, v.max ? v.earned / v.max : 1]).filter(([, p]) => p < 0.7).map(([t]) => t);
  const list = exam.questions.map((q, i) => ({ q, i, gq: g.perQ[q.id] }))
    .filter(({ gq }) => filter === 'all' || (filter === 'wrong' ? ['wrong', 'partial', 'unanswered'].includes(gq.status) : gq.status === 'correct'));

  return (
    <div className="stack">
      <a className="back" href="#/"><Icon name="back" size={16} />الرئيسية</a>
      <CelebrateOnce id={id} on={g.pct >= 85} />
      <section className="card result-hero">
        <Tyko mood={moodForScore(g.pct)} size={120} float /><ScoreRing pct={g.pct} size={150} label={scoreWord(g.pct)} />
        <div>
          <h1>{exam.title}</h1>
          <div className="score-meta">
            <div><b>{n(g.earned)}</b> من {n(g.max)} درجة · ✅ {n(g.correct)} صح من {n(g.total)}</div>
            <div>⏱ خدت {fmtDuration(sub.submittedAt - sub.startedAt)} · سلّمت {fmtDateTime(sub.submittedAt)}</div>
            {sub.autoSubmitted && <div className="text-warn">اتسلّم أوتوماتيك لما الوقت خلص</div>}
          </div>
        </div>
      </section>

      {sub.feedback && (
        <section className="card feedback">
          <div className="card-title">💬 ملاحظات الكوتش</div>
          <p>{sub.feedback}</p>
        </section>
      )}

      <section className="card">
        <div className="card-title">مستواك في كل موضوع</div>
        <TopicBars byTopic={g.byTopic} />
        {weak.length > 0 && <div className="alert info small">📚 ركّز في المراجعة على: {weak.join('، ')}</div>}
      </section>

      <div className="chips">
        {[['all', 'كل الأسئلة'], ['wrong', 'اللي غلطت فيها'], ['right', 'اللي جبتها صح']].map(([k, l]) => (
          <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      {list.map(({ q, i, gq }) => (
        <QuestionReview key={q.id} q={q} index={i} sub={sub} keyVal={key?.answers?.[q.id]} solution={key?.solutions?.[q.id]} grade={gq} />
      ))}
    </div>
  );
}
