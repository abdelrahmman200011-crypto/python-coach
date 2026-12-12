import { useExam } from '../../lib/examStore.js';
import { useEffect, useState } from 'react';
import { useDoc, useNow, go } from '../../lib/hooks.js';
import { updateDoc, deleteDoc } from '../../backend/index.js';
import { Avatar, Badge, Modal, ScoreRing, Spinner, TopicBars, useToast, Rich } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { QuestionReview, TestResults } from '../../components/Question.jsx';
import { gradeSubmission, scoreWord } from '../../lib/grading.js';
import { isOnline } from '../../lib/coach.js';
import { clock, fmtDateTime, fmtDuration, n, relTime } from '../../lib/time.js';
import { runCode } from '../../lib/runner.js';
import { pushNotify, appLink } from '../../lib/notify.js';

export default function SubmissionView({ sid }) {
  const sub = useDoc('submissions/' + sid);
  const examId = sub?.examId;
  const exam = useExam(examId);
  const key = useDoc(examId ? 'keys/' + examId : null);
  const student = useDoc(sub?.uid ? 'users/' + sub.uid : null);
  const now = useNow(2000);
  const toast = useToast();
  const [filter, setFilter] = useState('all');
  const [feedback, setFeedback] = useState(null);
  const [reset, setReset] = useState(false);
  const [rerun, setRerun] = useState({});

  useEffect(() => { if (sub && feedback === null) setFeedback(sub.feedback || ''); }, [sub, feedback]);

  if (sub === undefined || (examId && (exam === undefined || key === undefined))) return <Spinner />;
  if (!sub || !exam) return <div className="card">مش لاقيين الحل ده. <a href="#/">ارجع</a></div>;

  const isTask = exam.kind === 'task';
  const g = !isTask ? gradeSubmission(exam, key, sub) : null;
  const live = sub.status === 'in_progress';
  const answered = Object.keys(sub.answers || {}).length;

  const saveFeedback = async () => {
    await updateDoc('submissions/' + sid, { feedback, feedbackAt: Date.now() });
    await pushNotify(student?.ntfyTopic, { title: '💬 الكوتش كتبلك ملاحظات', message: `على «${exam.title}»`, click: appLink('result/' + examId), tags: ['speech_balloon'] });
    toast('اتبعتت الملاحظات ✓', 'success');
  };
  const doReset = async () => {
    await deleteDoc('submissions/' + sid);
    toast('اتمسح الحل — يقدر يبدأ من الأول', 'info');
    go('exams/' + examId);
  };
  const rerunQ = async (q) => {
    setRerun((r) => ({ ...r, [q.id]: 'running' }));
    const res = await runCode(sub.answers?.[q.id] || q.starter || '', q.tests);
    setRerun((r) => ({ ...r, [q.id]: res }));
  };

  const qs = isTask ? [] : exam.questions.map((q, i) => ({ q, i, gq: g.perQ[q.id] })).filter(({ q, gq }) =>
    filter === 'all' || (filter === 'wrong' && ['wrong', 'partial'].includes(gq.status)) || (filter === 'unanswered' && gq.status === 'unanswered') || (filter === 'code' && q.type === 'code'));

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <a className="back" href={'#/exams/' + examId}><Icon name="back" size={16} />{exam.title}</a>
          <div className="row gap">
            <Avatar name={student?.name} photo={student?.photo} online={isOnline(student, now)} size={48} />
            <div>
              <h1>{student?.name}</h1>
              <div className="small muted">{exam.title}</div>
            </div>
          </div>
        </div>
        {live ? <Badge tone="success" pulse>🔴 بيحل دلوقتي — لايف</Badge> : <Badge tone="primary">سلّم {relTime(sub.submittedAt, now)}</Badge>}
      </div>

      {!isTask && (
        <div className="grid-2">
          <section className="card score-card">
            <ScoreRing pct={g.pct} label={live ? 'لحد دلوقتي' : scoreWord(g.pct)} />
            <div className="score-meta">
              <div><b>{n(g.earned)}</b> من {n(g.max)} درجة</div>
              <div>✅ {n(g.correct)} صح · ✍️ جاوب {n(g.answered)} من {n(g.total)}</div>
              <div>⏱ {live ? `بقاله ${clock(now - sub.startedAt)}` : `خد ${fmtDuration(sub.submittedAt - sub.startedAt)}`}</div>
              <div className={sub.tabSwitches ? 'text-warn' : ''}>👀 خرج من صفحة الاختبار {n(sub.tabSwitches || 0)} مرة</div>
              {live && <div>📍 واقف عند سؤال {n((sub.currentQ || 0) + 1)} · آخر حركة {relTime(sub.lastActivity, now)}</div>}
              <div className="small muted">بدأ {fmtDateTime(sub.startedAt)}{sub.submittedAt ? ` · سلّم ${fmtDateTime(sub.submittedAt)}` : ''}</div>
            </div>
          </section>
          <section className="card">
            <div className="card-title">المستوى حسب الموضوع</div>
            <TopicBars byTopic={g.byTopic} />
          </section>
        </div>
      )}

      {isTask && (
        <section className="card">
          <div className="card-title">ملاحظة الطالب</div>
          <p>{sub.note || '—'}</p>
          <div className="small muted">خلّص {fmtDateTime(sub.submittedAt)}</div>
          <div className="row gap wrap" style={{ marginTop: 10 }}>
            {sub.approved
              ? <><Badge tone="success">✅ معتمد (+٢٠ نقطة)</Badge><button className="btn sm ghost" onClick={() => updateDoc('submissions/' + sid, { approved: false, approvedAt: null })}>إلغاء الاعتماد</button></>
              : <button className="btn success" onClick={async () => { await updateDoc('submissions/' + sid, { approved: true, approvedAt: Date.now() }); await pushNotify(student?.ntfyTopic, { title: '✅ الكوتش اعتمد التاسك', message: `«${exam.title}» — +٢٠ نقطة`, click: appLink('exam/' + examId), tags: ['white_check_mark'] }); toast('اتعتمد ✓', 'success'); }}>✅ اعتمد التاسك (+٢٠ نقطة)</button>}
          </div>
        </section>
      )}

      <section className="card form">
        <div className="card-title">ملاحظاتك ليه 💬</div>
        <textarea rows={3} value={feedback ?? ''} onChange={(e) => setFeedback(e.target.value)} placeholder="مثلاً: شغلك في الـ Loops ممتاز، راجع الوراثة و super() تاني…" />
        <div className="row gap wrap">
          <button className="btn primary" onClick={saveFeedback}><Icon name="send" size={16} />ابعت الملاحظات</button>
          <button className="btn ghost danger" onClick={() => setReset(true)}>اسمحله يعيد من الأول</button>
        </div>
      </section>

      {!isTask && (
        <>
          <div className="chips">
            {[['all', 'كل الأسئلة'], ['wrong', 'الغلط'], ['unanswered', 'ماتجاوبتش'], ['code', 'أسئلة الكود']].map(([k, l]) => (
              <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>
          {qs.map(({ q, i, gq }) => (
            <QuestionReview key={q.id} q={q} index={i} sub={sub} keyVal={key?.answers?.[q.id]} solution={key?.solutions?.[q.id]} grade={gq}>
              {q.type === 'code' && (
                <div className="row gap">
                  <button className="btn sm" disabled={rerun[q.id] === 'running'} onClick={() => rerunQ(q)}>
                    <Icon name="play" size={14} />{rerun[q.id] === 'running' ? 'بيشغّل…' : 'شغّل الكود بتاعه تاني عندي'}
                  </button>
                </div>
              )}
              {rerun[q.id] && rerun[q.id] !== 'running' && <TestResults result={rerun[q.id]} />}
            </QuestionReview>
          ))}
          {qs.length === 0 && <div className="muted">مفيش أسئلة هنا.</div>}
        </>
      )}

      <Modal open={reset} onClose={() => setReset(false)} title="إعادة الاختبار"
        actions={<><button className="btn" onClick={() => setReset(false)}>لأ</button><button className="btn danger" onClick={doReset}>امسح حله</button></>}>
        هيتمسح حل {student?.name} الحالي ({n(answered)} إجابة) ويقدر يبدأ «{exam.title}» من الأول.
      </Modal>
    </div>
  );
}
