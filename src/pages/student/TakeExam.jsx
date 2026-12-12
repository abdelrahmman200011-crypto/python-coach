import { useCallback, useEffect, useRef, useState } from 'react';
import { useDoc, useNow, go } from '../../lib/hooks.js';
import { getDoc, setDoc, updateDoc, serverNow, ms } from '../../backend/index.js';
import { useExam } from '../../lib/examStore.js';

// مهلة بعد ما الوقت يخلص عشان التسليم يوصل (قواعد الأمان بتدّي ٣ دقايق)
const SUBMIT_GRACE_MS = 60000;
import { Badge, CodeBlock, Modal, Progress, Rich, Spinner, useToast } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import Tyko from '../../components/Tyko.jsx';
import CodeEditor from '../../components/CodeEditor.jsx';
import { QuestionHeader, TestResults } from '../../components/Question.jsx';
import { gradeSubmission, isAnswered, TYPE_LABEL } from '../../lib/grading.js';
import { clock, dueLabel, fmtDateTime, n } from '../../lib/time.js';
import { preloadPython, runCode, compactResult } from '../../lib/runner.js';
import { pushNotify, appLink } from '../../lib/notify.js';

// منع نسخ الأسئلة (مسموح جوه خانات الكتابة بس)
const isEditable = (el) => !!el?.closest?.('textarea, input, .cm-editor');
const blockCopy = (e) => { if (!isEditable(e.target)) e.preventDefault(); };

async function notifyCoach(msg) {
  const s = await getDoc('settings/app');
  return pushNotify(s?.coachTopic, msg);
}

export default function TakeExam({ id, profile }) {
  const sid = id + '_' + profile.id;
  const sub = useDoc('submissions/' + sid);
  // الأسئلة نفسها مش بتتقري غير بعد ما الطالب يدوس «ابدأ»
  const exam = useExam(id, !!sub);

  useEffect(() => { if (exam?.kind !== 'task' && sub?.status === 'submitted') go('result/' + id); }, [sub?.status, exam?.kind, id]);

  if (exam === undefined || sub === undefined) return <Spinner />;
  if (!exam) return <div className="card">الاختبار ده مش موجود أو اتشال. <a href="#/">ارجع</a></div>;
  if (exam.kind === 'task') return <TaskView exam={exam} sub={sub} sid={sid} profile={profile} />;
  if (sub?.status === 'submitted') return <Spinner />;
  if (!sub) return <Intro exam={exam} sid={sid} profile={profile} />;
  if (!Array.isArray(exam.questions)) return <Spinner label="بنجهّز الأسئلة…" />;
  if (exam.questions.length === 0) return <div className="card stack sm"><b>مقدرناش نجيب الأسئلة 😕</b><div className="muted">اتأكد من النت وجرّب تاني — وقتك محسوب من ساعة ما بدأت.</div><button className="btn primary" onClick={() => window.location.reload()}>حاول تاني</button></div>;
  return <Runner exam={exam} sub={sub} sid={sid} profile={profile} />;
}

function Intro({ exam, sid, profile }) {
  const [busy, setBusy] = useState(false);
  const hasCode = !!exam.hasCode;
  useEffect(() => { if (hasCode) preloadPython().catch(() => {}); }, [hasCode]);
  const counts = exam.typeCounts || {};
  const due = dueLabel(exam.dueAt);

  const start = async () => {
    setBusy(true);
    try {
      await setDoc('submissions/' + sid, {
        examId: exam.id, uid: profile.id, status: 'in_progress', startedAt: Date.now(), serverStartedAt: serverNow(), lastActivity: Date.now(),
        currentQ: 0, answers: {}, codeResults: {}, timePerQ: {}, tabSwitches: 0,
      });
    } catch (e) { setBusy(false); alert('مقدرناش نبدأ الاختبار: ' + (e.code || e.message)); return; }
    notifyCoach({ title: `🚀 ${profile.name} بدأ الاختبار`, message: `«${exam.title}»`, click: appLink('sub/' + sid), tags: ['rocket'], priority: 3 });
  };

  return (
    <div className="intro card">
      <a className="back" href="#/"><Icon name="back" size={16} />رجوع</a>
      <div className="intro-icon"><Tyko mood="cool" size={130} float /></div>
      <h1>{exam.title}</h1>
      {exam.description && <p className="muted"><Rich text={exam.description} /></p>}
      <div className="intro-facts">
        <div><b>{n(exam.questionCount || 0)}</b><span>سؤال</span></div>
        <div><b>{exam.timeLimitMin ? n(exam.timeLimitMin) : '∞'}</b><span>دقيقة</span></div>
        <div><b>{n(exam.totalPoints || 0)}</b><span>درجة</span></div>
      </div>
      <div className="chips center">
        {Object.entries(counts).map(([t, c]) => <Badge key={t}>{TYPE_LABEL[t]}: {n(c)}</Badge>)}
      </div>
      <ul className="rules">
        <li>إجاباتك بتتحفظ أوتوماتيك أول بأول، ولو النت فصل كمّل عادي.</li>
        {exam.timeLimitMin > 0 && <li>العداد بيبدأ أول ما تدوس «ابدأ»، ولما الوقت يخلص الاختبار بيتسلّم لوحده.</li>}
        {hasCode && <li>أسئلة الكود: اكتب الحل ودوس «شغّل التيستات» عشان تشوف النتيجة قبل ما تسلّم.</li>}
        <li>الأسئلة مش بتظهر غير بعد ما تدوس «ابدأ»، ومش هتقدر تنسخها.</li>
        <li>الكوتش بيشوف لو خرجت من صفحة الاختبار 😉</li>
        <li className={'text-' + due.tone}>{due.text}</li>
      </ul>
      <button className="btn primary lg block" disabled={busy} onClick={start}><Icon name="play" />{busy ? 'لحظة…' : 'ابدأ الاختبار'}</button>
    </div>
  );
}

function Runner({ exam, sub, sid, profile }) {
  const path = 'submissions/' + sid;
  const qs = exam.questions;
  const [answers, setAnswers] = useState(() => sub.answers || {});
  const [codeRes, setCodeRes] = useState(() => sub.codeResults || {});
  const [idx, setIdx] = useState(() => Math.min(sub.currentQ || 0, qs.length - 1));
  const [running, setRunning] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(null);
  const [saved, setSaved] = useState(true);
  const toast = useToast();
  const now = useNow(1000);

  const ans = useRef(answers); ans.current = answers;
  const cres = useRef(codeRes); cres.current = codeRes;
  const idxRef = useRef(idx); idxRef.current = idx;
  const times = useRef({ ...(sub.timePerQ || {}) });
  const qStart = useRef(Date.now());
  const tabs = useRef(sub.tabSwitches || 0);
  const done = useRef(false);

  const commitTime = useCallback(() => {
    const qid = qs[idxRef.current]?.id;
    const dt = Date.now() - qStart.current;
    qStart.current = Date.now();
    if (qid && document.visibilityState === 'visible') times.current[qid] = (times.current[qid] || 0) + dt;
  }, [qs]);

  const flushData = () => ({
    answers: ans.current, codeResults: cres.current, timePerQ: times.current,
    currentQ: idxRef.current, lastActivity: Date.now(), tabSwitches: tabs.current,
  });
  const flush = useCallback(async () => {
    if (done.current) return;
    commitTime();
    try {
      await updateDoc(path, flushData());
      setSaved(true);
    } catch (e) { console.warn(e); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, commitTime]);

  // حفظ أوتوماتيك بعد أي تغيير
  useEffect(() => {
    setSaved(false);
    const t = setTimeout(() => flush(), 700);
    return () => clearTimeout(t);
  }, [answers, codeRes, idx, flush]);
  useEffect(() => { const t = setInterval(() => flush(), 20000); return () => clearInterval(t); }, [flush]);

  // الخروج من الصفحة
  useEffect(() => {
    const onVis = () => {
      if (done.current) return;
      if (document.visibilityState === 'hidden') {
        const qid = qs[idxRef.current]?.id;
        times.current[qid] = (times.current[qid] || 0) + (Date.now() - qStart.current);
        tabs.current += 1;
        flush();
      } else { qStart.current = Date.now(); }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [flush, qs]);

  useEffect(() => { if (qs.some((q) => q.type === 'code')) preloadPython().catch(() => {}); }, [qs]);

  const goTo = (i) => { commitTime(); setIdx(Math.max(0, Math.min(qs.length - 1, i))); setGridOpen(false); window.scrollTo(0, 0); };
  const setAns = (qid, v) => setAnswers((a) => ({ ...a, [qid]: v }));

  const runTests = async (q) => {
    setRunning(true);
    const r = await runCode(answers[q.id] ?? q.starter ?? '', q.tests);
    setCodeRes((c) => ({ ...c, [q.id]: compactResult(r) }));
    setRunning(false);
  };

  // الوقت — محسوب من وقت السيرفر اللي بدأ فيه
  const startMs = ms(sub.serverStartedAt) || sub.startedAt;
  const deadline = exam.timeLimitMin ? startMs + exam.timeLimitMin * 60000 : null;

  const submit = useCallback(async (auto = false) => {
    if (done.current) return;
    done.current = true;
    setConfirm(false);
    setSubmitting('بنصحح أسئلة الكود…');
    const finalRes = { ...cres.current };
    const codeQs = qs.filter((q) => q.type === 'code');
    for (let i = 0; i < codeQs.length; i++) {
      const q = codeQs[i];
      const code = ans.current[q.id];
      if (code == null || code.trim() === (q.starter || '').trim()) { delete finalRes[q.id]; continue; }
      setSubmitting(`بنصحح أسئلة الكود… ${n(i + 1)}/${n(codeQs.length)}`);
      finalRes[q.id] = compactResult(await runCode(code, q.tests));
    }
    cres.current = finalRes;
    setSubmitting('بنسلّم…');
    const submittedAt = Date.now();
    const finalize = { status: 'submitted', submittedAt, serverSubmittedAt: serverNow(), autoSubmitted: auto, lastActivity: submittedAt };
    const late = deadline && Date.now() > deadline + SUBMIT_GRACE_MS;
    try {
      // لو الوقت عدّى: بنقفل الاختبار بس من غير ما نغيّر أي إجابة
      if (late) await updateDoc(path, finalize);
      else await updateDoc(path, { ...flushData(), ...finalize, codeResults: finalRes });
    } catch (e) {
      console.warn('submit failed, finalizing only', e);
      try { await updateDoc(path, finalize); } catch (e2) { console.warn(e2); }
    }
    try {
      const key = await getDoc('keys/' + exam.id);
      const g = gradeSubmission(exam, key, { answers: ans.current, codeResults: finalRes });
      await notifyCoach({
        title: `✅ ${profile.name} سلّم${auto ? ' (الوقت خلص)' : ''}`,
        message: `«${exam.title}» — ${g.pct}% (${g.earned}/${g.max})${tabs.current ? ` · خرج من الصفحة ${tabs.current} مرة` : ''}`,
        click: appLink('sub/' + sid), tags: ['white_check_mark'], priority: 4,
      });
    } catch (e) { console.warn(e); }
    go('result/' + exam.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qs, exam, profile.name, sid, deadline, path]);
  const left = deadline ? deadline - now : null;
  useEffect(() => {
    if (deadline && left <= 0 && !done.current) { toast('⏰ الوقت خلص — بنسلّم إجاباتك', 'warn'); submit(true); }
  }, [left, deadline, submit, toast]);

  const q = qs[idx];
  const answeredCount = qs.filter((x) => isAnswered(x, answers[x.id], codeRes[x.id])).length;
  const unanswered = qs.length - answeredCount;
  const res = codeRes[q.id];

  if (submitting) return <div className="center-screen"><Spinner label={submitting} /></div>;

  return (
    <div className="runner no-copy" onCopy={blockCopy} onCut={blockCopy} onContextMenu={(e) => { if (!isEditable(e.target)) e.preventDefault(); }}>
      <div className="runner-bar">
        <button className="icon-btn" onClick={() => go('')} title="خروج (إجاباتك محفوظة)"><Icon name="back" /></button>
        <div className="grow">
          <div className="runner-title ellipsis">{exam.title}</div>
          <div className="small muted">جاوبت {n(answeredCount)} من {n(qs.length)} · {saved ? 'محفوظ ✓' : 'بيحفظ…'}</div>
        </div>
        {left != null && <div className={'timer' + (left < 5 * 60000 ? ' danger' : left < 15 * 60000 ? ' warn' : '')}><Icon name="clock" size={16} />{clock(left)}</div>}
        <button className="icon-btn" onClick={() => setGridOpen(true)} title="كل الأسئلة"><Icon name="grid" /></button>
      </div>
      <Progress value={idx + 1} max={qs.length} thin />

      <div className="card q-card" key={q.id}>
        <QuestionHeader q={q} index={idx} total={qs.length} />
        <div className="q-text"><Rich text={q.text} /></div>
        {q.code && <CodeBlock code={q.code} />}

        {q.type === 'mcq' && (
          <div className="options">
            {q.options.map((o, i) => (
              <button key={i} className={'option' + (answers[q.id] === i ? ' selected' : '')} onClick={() => setAns(q.id, i)}>
                <span className="opt-letter">{'أبجد'[i]}</span>{q.mono ? <pre className="opt-code" dir="ltr">{o}</pre> : <span dir="auto">{o}</span>}
              </button>
            ))}
          </div>
        )}
        {q.type === 'tf' && (
          <div className="options tf">
            <button className={'option' + (answers[q.id] === true ? ' selected' : '')} onClick={() => setAns(q.id, true)}>صح ✔</button>
            <button className={'option' + (answers[q.id] === false ? ' selected' : '')} onClick={() => setAns(q.id, false)}>غلط ✘</button>
          </div>
        )}
        {q.type === 'output' && (
          <label className="field">
            <span>اكتب الـ output بالظبط زي ما هيطلع (كل print في سطر)</span>
            <textarea dir="ltr" className="mono out-input" rows={Math.max(2, (answers[q.id] || '').split('\n').length)} value={answers[q.id] || ''}
              onChange={(e) => setAns(q.id, e.target.value)} placeholder="..." spellCheck={false} autoCapitalize="off" autoCorrect="off" />
          </label>
        )}
        {q.type === 'code' && (
          <div className="stack sm">
            <CodeEditor value={answers[q.id] ?? q.starter ?? ''} onChange={(v) => setAns(q.id, v)} />
            <div className="tests-preview" dir="ltr">
              <div className="small muted" dir="rtl">التيستات اللي هيتصحح عليها:</div>
              {q.tests.map((t, i) => <div key={i} className="mono small"><span className="tk-fn">{t.call.split('\n').join('; ')}</span> <span className="muted">→</span> {t.expected}</div>)}
            </div>
            <div className="row gap wrap">
              <button className="btn primary" disabled={running} onClick={() => runTests(q)}><Icon name="play" size={16} />{running ? 'بيشغّل… (أول مرة بتاخد شوية)' : 'شغّل التيستات'}</button>
              <button className="btn ghost sm" onClick={() => setAns(q.id, q.starter || '')}>رجّع الكود الأصلي</button>
            </div>
            <TestResults result={res} code={answers[q.id] ?? q.starter ?? ""} explain />
          </div>
        )}
      </div>

      <div className="runner-nav">
        <button className="btn" disabled={idx === 0} onClick={() => goTo(idx - 1)}><Icon name="back" size={16} />السابق</button>
        <div className="grow" />
        {idx < qs.length - 1
          ? <button className="btn primary" onClick={() => goTo(idx + 1)}>التالي<Icon name="next" size={16} /></button>
          : <button className="btn success" onClick={() => setConfirm(true)}><Icon name="check" size={16} />سلّم الاختبار</button>}
      </div>

      <Modal open={gridOpen} onClose={() => setGridOpen(false)} title="كل الأسئلة"
        actions={<button className="btn success" onClick={() => { setGridOpen(false); setConfirm(true); }}>سلّم الاختبار</button>}>
        <div className="q-grid">
          {qs.map((x, i) => (
            <button key={x.id} className={'q-cell' + (i === idx ? ' current' : '') + (isAnswered(x, answers[x.id], codeRes[x.id]) ? ' answered' : '')} onClick={() => goTo(i)}>{n(i + 1)}</button>
          ))}
        </div>
        <div className="small muted legend"><span className="q-cell answered mini" /> متجاوب <span className="q-cell mini" /> لسه</div>
      </Modal>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="تسليم الاختبار؟"
        actions={<><button className="btn" onClick={() => setConfirm(false)}>راجع تاني</button><button className="btn success" onClick={() => submit(false)}>أيوه سلّم</button></>}>
        {unanswered > 0
          ? <p>لسه فيه <b className="text-warn">{n(unanswered)} سؤال</b> ماجاوبتش عليهم. متأكد إنك عايز تسلّم؟</p>
          : <p>جاوبت على كل الأسئلة 👏 بعد التسليم مش هتقدر تعدّل.</p>}
      </Modal>
    </div>
  );
}

function TaskView({ exam, sub, sid, profile }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const due = dueLabel(exam.dueAt);
  const done = sub?.status === 'submitted';
  const finish = async () => {
    setBusy(true);
    try {
      await setDoc('submissions/' + sid, { examId: exam.id, uid: profile.id, kind: 'task', status: 'submitted', note: note.slice(0, 2000), startedAt: Date.now(), submittedAt: Date.now(), serverSubmittedAt: serverNow(), lastActivity: Date.now() });
    } catch (e) { setBusy(false); alert('مقدرناش نسجّل: ' + (e.code || e.message)); return; }
    await notifyCoach({ title: `📌 ${profile.name} خلّص التاسك`, message: `«${exam.title}»${note ? ' — ' + note.slice(0, 120) : ''}`, click: appLink('sub/' + sid), tags: ['pushpin'] });
    setBusy(false);
  };
  return (
    <div className="stack">
      <a className="back" href="#/"><Icon name="back" size={16} />رجوع</a>
      <div className="card">
        <Badge tone="info">تاسك</Badge>
        <h1>{exam.title}</h1>
        <div className={'small text-' + due.tone}>{due.text}</div>
        <div className="task-body"><Rich text={exam.description} /></div>
      </div>
      {done ? (
        <div className="card">
          <div className="card-title">✅ خلّصته {fmtDateTime(sub.submittedAt)}</div>
          {sub.note && <p>{sub.note}</p>}
          <div className="small">{sub.approved ? <span className="text-success">✅ الكوتش اعتمد التاسك (+٢٠ نقطة)</span> : <span className="muted">⏳ مستني الكوتش يعتمده عشان تاخد النقط</span>}</div>
          {sub.feedback && <div className="feedback"><b>💬 ملاحظات الكوتش:</b><p>{sub.feedback}</p></div>}
        </div>
      ) : (
        <div className="card form">
          <label className="field"><span>عايز تقول حاجة للكوتش؟ (لينك، ملاحظة، سؤال…)</span>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button className="btn success lg block" disabled={busy} onClick={finish}><Icon name="check" />خلّصت التاسك</button>
        </div>
      )}
    </div>
  );
}
