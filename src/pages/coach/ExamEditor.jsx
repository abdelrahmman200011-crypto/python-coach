import { useEffect, useState } from 'react';
import { getDoc, setDoc, deleteDoc, newId } from '../../backend/index.js';
import { useCollection, go } from '../../lib/hooks.js';
import { Badge, Modal, Spinner, useToast, Rich } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import CodeEditor from '../../components/CodeEditor.jsx';
import { TestResults } from '../../components/Question.jsx';
import { TYPE_LABEL, isAssigned } from '../../lib/grading.js';
import { students } from '../../lib/coach.js';
import { dueLabel, fromLocalInput, toLocalInput, n } from '../../lib/time.js';
import { notifyStudents as notifyAll } from '../../lib/publish.js';
import { runCode } from '../../lib/runner.js';
import { saveExam, loadExamFull } from '../../lib/examStore.js';

const blank = (type) => {
  const id = 'q' + newId(6);
  if (type === 'mcq') return [{ id, type, topic: '', text: '', options: ['', '', '', ''], points: 1 }, 0];
  if (type === 'tf') return [{ id, type, topic: '', text: '', points: 1 }, true];
  if (type === 'output') return [{ id, type, topic: '', text: 'إيه اللي هيتطبع لما الكود ده يشتغل؟', code: 'print("Hello")', points: 2 }, 'Hello'];
  return [{ id, type: 'code', topic: '', text: 'اكتب دالة …', starter: 'def solve(x):\n    # write your code here\n    pass\n', tests: [{ call: 'solve(1)', expected: '1' }], points: 5 }, undefined];
};

const atHour = (daysAhead, h = 23, m = 0) => { const d = new Date(); d.setDate(d.getDate() + daysAhead); d.setHours(h, m, 0, 0); return d.getTime(); };

export default function ExamEditor({ id: initialId, kind = 'exam' }) {
  const [id, setId] = useState(initialId || null);
  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState({});
  const [solutions, setSolutions] = useState({});
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [confirmPub, setConfirmPub] = useState(false);
  const users = useCollection('users');
  const toast = useToast();

  useEffect(() => {
    if (!initialId) {
      setExam({ title: '', description: '', kind, questions: [], timeLimitMin: kind === 'exam' ? 60 : 0, assignTo: 'all', dueAt: atHour(0), published: false });
      return;
    }
    (async () => {
      const e = await loadExamFull(initialId);
      const k = await getDoc('keys/' + initialId);
      setExam(e); setAnswers(k?.answers || {}); setSolutions(k?.solutions || {});
    })();
  }, [initialId, kind]);

  if (!exam || !users) return <Spinner />;
  const team = students(users);
  const isTask = exam.kind === 'task';
  const set = (patch) => setExam((e) => ({ ...e, ...patch }));
  const setQ = (i, patch) => setExam((e) => ({ ...e, questions: e.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) }));

  const addQ = (type) => {
    const [q, k] = blank(type);
    setExam((e) => ({ ...e, questions: [...e.questions, q] }));
    if (k !== undefined) setAnswers((a) => ({ ...a, [q.id]: k }));
    setOpen(q.id);
  };
  const removeQ = (i) => setExam((e) => ({ ...e, questions: e.questions.filter((_, j) => j !== i) }));
  const moveQ = (i, d) => setExam((e) => {
    const qs = [...e.questions]; const j = i + d;
    if (j < 0 || j >= qs.length) return e;
    [qs[i], qs[j]] = [qs[j], qs[i]];
    return { ...e, questions: qs };
  });

  const problems = () => {
    const p = [];
    if (!exam.title.trim()) p.push('اكتب عنوان');
    if (!isTask && exam.questions.length === 0) p.push('ضيف سؤال واحد على الأقل');
    exam.questions.forEach((q, i) => {
      const k = answers[q.id];
      if (!q.text?.trim()) p.push(`سؤال ${i + 1}: مفيش نص`);
      if (q.type === 'mcq' && (q.options.some((o) => !o.trim()) || k == null)) p.push(`سؤال ${i + 1}: كمّل الاختيارات وحدد الإجابة الصح`);
      if (q.type === 'output' && !String(k ?? '').trim()) p.push(`سؤال ${i + 1}: اكتب الـ output الصح`);
      if (q.type === 'code' && (!q.tests?.length || q.tests.some((t) => !t.call.trim() || !t.expected.trim()))) p.push(`سؤال ${i + 1}: كمّل التيستات`);
    });
    if (exam.assignTo !== 'all' && !exam.assignTo.length) p.push('اختار مين يحل');
    return p;
  };

  const save = async (extra = {}) => {
    const eid = id || newId();
    const keep = new Set(exam.questions.map((q) => q.id));
    const cleanA = Object.fromEntries(Object.entries(answers).filter(([k]) => keep.has(k)));
    const cleanS = Object.fromEntries(Object.entries(solutions).filter(([k]) => keep.has(k)));
    const data = { ...exam, ...extra, updatedAt: Date.now(), createdAt: exam.createdAt || Date.now() };
    delete data.id;
    await saveExam(eid, data, { answers: cleanA, solutions: cleanS });
    setExam(data);
    if (!id) { setId(eid); window.history.replaceState(null, '', '#/exams/' + eid + '/edit'); }
    return eid;
  };

  const onSave = async () => {
    setBusy(true);
    try { await save(); toast('اتحفظ ✓', 'success'); } catch (e) { toast('حصلت مشكلة: ' + e.message, 'danger'); }
    setBusy(false);
  };

  const notifyStudents = (eid, opts = {}) => notifyAll(exam, eid, users, opts);

  const publish = async () => {
    setConfirmPub(false); setBusy(true);
    try {
      const eid = await save({ published: true, publishedAt: exam.publishedAt || Date.now() });
      const r = await notifyStudents(eid);
      toast(`اتنشر 🚀 — اتبعت إشعار لـ ${n(r.sent)} من ${n(r.total)}`, 'success', 6000);
      go('exams/' + eid);
    } catch (e) { toast('حصلت مشكلة: ' + e.message, 'danger'); }
    setBusy(false);
  };

  const remindNow = async () => {
    setBusy(true);
    const r = await notifyStudents(id, { onlyPending: true, reminder: true });
    toast(`اتبعت تذكير لـ ${n(r.sent)} طالب`, 'success');
    setBusy(false);
  };

  const remove = async () => {
    await deleteDoc('exams/' + id); await deleteDoc('keys/' + id); await deleteDoc('questions/' + id);
    for (const u of team) await deleteDoc('submissions/' + id + '_' + u.id).catch(() => {});
    toast('اتمسح', 'info'); go('exams');
  };

  const probs = problems();
  const totalPts = exam.questions.reduce((a, q) => a + (q.points || 0), 0);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <a className="back" href="#/exams"><Icon name="back" size={16} />الاختبارات</a>
          <h1>{id ? 'تعديل' : 'إنشاء'} {isTask ? 'تاسك' : 'اختبار'}</h1>
        </div>
        <div className="row gap wrap">
          <button className="btn" disabled={busy} onClick={onSave}>حفظ</button>
          {exam.published
            ? <button className="btn" disabled={busy} onClick={remindNow}><Icon name="bell" size={16} />تذكير للي ماحلّوش</button>
            : <button className="btn primary" disabled={busy || probs.length > 0} onClick={() => setConfirmPub(true)}><Icon name="send" size={16} />انشر وابعت إشعار</button>}
        </div>
      </div>

      {probs.length > 0 && !exam.published && (
        <div className="alert warn small">قبل النشر: {probs.slice(0, 4).join(' · ')}{probs.length > 4 ? ` · و${n(probs.length - 4)} كمان` : ''}</div>
      )}

      <section className="card form">
        <label className="field">
          <span>العنوان</span>
          <input value={exam.title} onChange={(e) => set({ title: e.target.value })} placeholder={isTask ? 'مثلاً: حل 10 مسائل على الـ Loops' : 'مثلاً: اختبار الأسبوع الأول'} />
        </label>
        <label className="field">
          <span>{isTask ? 'تفاصيل التاسك' : 'وصف / تعليمات'}</span>
          <textarea rows={isTask ? 6 : 3} value={exam.description} onChange={(e) => set({ description: e.target.value })} placeholder="اكتب اللي محتاج يعرفه… تقدر تستخدم `code` و **bold**" />
        </label>
        <div className="grid-3">
          <label className="field">
            <span>آخر ميعاد</span>
            <input type="datetime-local" value={toLocalInput(exam.dueAt)} onChange={(e) => set({ dueAt: fromLocalInput(e.target.value) })} />
            <div className="chips">
              <button className="chip" onClick={() => set({ dueAt: atHour(0) })}>النهارده ١١ م</button>
              <button className="chip" onClick={() => set({ dueAt: atHour(1) })}>بكرة</button>
              <button className="chip" onClick={() => set({ dueAt: atHour(3) })}>بعد ٣ أيام</button>
            </div>
          </label>
          {!isTask && (
            <label className="field">
              <span>الوقت المسموح (دقايق) — ٠ = مفتوح</span>
              <input type="number" min="0" value={exam.timeLimitMin || 0} onChange={(e) => set({ timeLimitMin: Number(e.target.value) || 0 })} />
            </label>
          )}
          <div className="field">
            <span>مين يحل؟</span>
            <div className="chips">
              <button className={'chip' + (exam.assignTo === 'all' ? ' on' : '')} onClick={() => set({ assignTo: 'all' })}>كل التيم</button>
              <button className={'chip' + (exam.assignTo !== 'all' ? ' on' : '')} onClick={() => set({ assignTo: exam.assignTo === 'all' ? [] : exam.assignTo })}>ناس معينة</button>
            </div>
            {exam.assignTo !== 'all' && (
              <div className="chips">
                {team.length === 0 && <span className="small muted">مفيش طلاب لسه</span>}
                {team.map((u) => {
                  const on = exam.assignTo.includes(u.id);
                  return <button key={u.id} className={'chip' + (on ? ' on' : '')} onClick={() => set({ assignTo: on ? exam.assignTo.filter((x) => x !== u.id) : [...exam.assignTo, u.id] })}>{u.name}</button>;
                })}
              </div>
            )}
          </div>
        </div>
        <label className="check">
          <input type="checkbox" checked={!exam.noRemind} onChange={(e) => set({ noRemind: !e.target.checked })} />
          <span>تذكير تلقائي للي ما سلّموش بس: لما يفضل يوم، ولما يفضل ٣ ساعات</span>
        </label>
      </section>

      {!isTask && (
        <section className="stack">
          <div className="row between wrap gap">
            <h2>الأسئلة <span className="muted">({n(exam.questions.length)} سؤال · {n(totalPts)} درجة)</span></h2>
            <div className="row gap wrap">
              {Object.entries(TYPE_LABEL).map(([t, l]) => <button key={t} className="btn sm" onClick={() => addQ(t)}><Icon name="plus" size={14} />{l}</button>)}
            </div>
          </div>
          {exam.questions.map((q, i) => (
            <QEdit key={q.id} q={q} i={i} open={open === q.id} onToggle={() => setOpen(open === q.id ? null : q.id)}
              keyVal={answers[q.id]} solution={solutions[q.id]}
              onChange={(p) => setQ(i, p)} onKey={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
              onSolution={(v) => setSolutions((s) => ({ ...s, [q.id]: v }))}
              onRemove={() => removeQ(i)} onMove={(d) => moveQ(i, d)} />
          ))}
        </section>
      )}

      {id && (
        <div className="danger-zone">
          <button className="btn danger ghost sm" onClick={() => setConfirmDel(true)}><Icon name="trash" size={16} />امسح {isTask ? 'التاسك' : 'الاختبار'}</button>
        </div>
      )}

      <datalist id="topics">
        {['المتغيرات وأنواع البيانات', 'العمليات الحسابية والمنطقية', 'النصوص Strings', 'القوائم Lists و Tuples', 'القواميس Dict و Sets', 'الشروط', 'التكرار Loops', 'الدوال Functions', 'الكلاسات Classes', 'الوراثة Inheritance'].map((t) => <option key={t} value={t} />)}
      </datalist>
       <Modal open={confirmDel} onClose={() => setConfirmDel(false)} title="متأكد؟"
        actions={<><button className="btn" onClick={() => setConfirmDel(false)}>لأ</button><button className="btn danger" onClick={remove}>أيوه امسح</button></>}>
        هيتمسح «{exam.title}» وكل إجابات الطلاب عليه. مش هتقدر ترجّعه.
      </Modal>
      <Modal open={confirmPub} onClose={() => setConfirmPub(false)} title="نشر وإرسال إشعار"
        actions={<><button className="btn" onClick={() => setConfirmPub(false)}>استنى</button><button className="btn primary" onClick={publish}>انشر 🚀</button></>}>
        هيوصل إشعار على موبايل {exam.assignTo === 'all' ? `كل التيم (${n(team.length)})` : `${n(exam.assignTo.length)} طالب`} إن فيه {isTask ? 'تاسك' : 'اختبار'} جديد — {dueLabel(exam.dueAt).text}.
      </Modal>
    </div>
  );
}

function QEdit({ q, i, open, onToggle, keyVal, solution, onChange, onKey, onSolution, onRemove, onMove }) {
  const [testRes, setTestRes] = useState(null);
  const [running, setRunning] = useState(false);

  const runSolution = async () => {
    setRunning(true);
    setTestRes(await runCode(solution || '', q.tests));
    setRunning(false);
  };
  const computeOutput = async () => {
    setRunning(true);
    const r = await runCode(q.code || '', []);
    if (r.error) setTestRes(r); else { onKey(r.stdout.replace(/\s+$/, '')); setTestRes(null); }
    setRunning(false);
  };

  return (
    <div className={'card q-edit' + (open ? ' open' : '')}>
      <div className="q-edit-head" onClick={onToggle}>
        <span className="q-num">{n(i + 1)}</span>
        <Badge tone="primary">{TYPE_LABEL[q.type]}</Badge>
        <div className="grow ellipsis"><Rich text={(q.text || '').split('\n')[0]} /></div>
        <span className="small muted">{n(q.points)} د</span>
        <div className="row" onClick={(e) => e.stopPropagation()}>
          <button className="icon-btn" title="لفوق" onClick={() => onMove(-1)}>▲</button>
          <button className="icon-btn" title="لتحت" onClick={() => onMove(1)}>▼</button>
          <button className="icon-btn danger" title="مسح" onClick={onRemove}><Icon name="trash" size={16} /></button>
        </div>
      </div>
      {open && (
        <div className="q-edit-body form">
          <div className="grid-3">
            <label className="field"><span>الموضوع</span>
              <input list="topics" value={q.topic || ''} onChange={(e) => onChange({ topic: e.target.value })} placeholder="مثلاً: الدوال Functions" />
            </label>
            <label className="field"><span>الدرجة</span>
              <input type="number" min="0" step="0.5" value={q.points} onChange={(e) => onChange({ points: Number(e.target.value) || 0 })} />
            </label>
          </div>
          <label className="field"><span>السؤال</span>
            <textarea rows={2} value={q.text} onChange={(e) => onChange({ text: e.target.value })} />
          </label>

          {(q.type !== 'code') && (
            <label className="field"><span>كود يظهر مع السؤال {q.type === 'output' ? '' : '(اختياري)'}</span>
              <textarea dir="ltr" className="mono" rows={Math.max(3, (q.code || '').split('\n').length)} value={q.code || ''} onChange={(e) => onChange({ code: e.target.value || undefined })} />
            </label>
          )}

          {q.type === 'mcq' && (
            <div className="field"><span>الاختيارات (دوس على الدايرة عشان تحدد الصح)</span>
              {q.options.map((o, j) => (
                <div key={j} className="row gap opt-edit">
                  <input type="radio" name={'k' + q.id} checked={keyVal === j} onChange={() => onKey(j)} />
                  {q.mono
                    ? <textarea dir="ltr" className="grow mono" rows={Math.max(1, o.split('\n').length)} value={o} onChange={(e) => onChange({ options: q.options.map((x, k) => (k === j ? e.target.value : x)) })} placeholder={`اختيار ${j + 1}`} />
                    : <input dir="auto" className="grow" value={o} onChange={(e) => onChange({ options: q.options.map((x, k) => (k === j ? e.target.value : x)) })} placeholder={`اختيار ${j + 1}`} />}
                  {q.options.length > 2 && <button className="icon-btn" onClick={() => { onChange({ options: q.options.filter((_, k) => k !== j) }); if (keyVal === j) onKey(0); else if (keyVal > j) onKey(keyVal - 1); }}>✕</button>}
                </div>
              ))}
              <div className="row gap wrap">
                {q.options.length < 6 && <button className="btn sm ghost" onClick={() => onChange({ options: [...q.options, ''] })}>+ اختيار</button>}
                <label className="check small"><input type="checkbox" checked={!!q.mono} onChange={(e) => onChange({ mono: e.target.checked })} />الاختيارات كود</label>
              </div>
            </div>
          )}
          {q.type === 'tf' && (
            <div className="field"><span>الإجابة الصح</span>
              <div className="chips">
                <button className={'chip' + (keyVal === true ? ' on' : '')} onClick={() => onKey(true)}>صح ✔</button>
                <button className={'chip' + (keyVal === false ? ' on' : '')} onClick={() => onKey(false)}>غلط ✘</button>
              </div>
            </div>
          )}
          {q.type === 'output' && (
            <div className="field"><span>الـ output الصح</span>
              <textarea dir="ltr" className="mono" rows={2} value={keyVal ?? ''} onChange={(e) => onKey(e.target.value)} />
              <button className="btn sm" disabled={running} onClick={computeOutput}><Icon name="play" size={14} />{running ? 'بيشغّل…' : 'احسبه أوتوماتيك من الكود'}</button>
            </div>
          )}
          {q.type === 'code' && (
            <>
              <div className="field"><span>الكود المبدئي اللي هيظهر للطالب</span>
                <CodeEditor value={q.starter} onChange={(v) => onChange({ starter: v })} />
              </div>
              <div className="field"><span>التيستات — كل تيست: تعبير بايثون ← القيمة المتوقعة</span>
                {q.tests.map((t, j) => (
                  <div key={j} className="row gap test-edit" dir="ltr">
                    <textarea className="mono grow" rows={Math.max(1, t.call.split('\n').length)} value={t.call} placeholder='solve(2)'
                      onChange={(e) => onChange({ tests: q.tests.map((x, k) => (k === j ? { ...x, call: e.target.value } : x)) })} />
                    <span className="muted">==</span>
                    <input className="mono" value={t.expected} placeholder="4"
                      onChange={(e) => onChange({ tests: q.tests.map((x, k) => (k === j ? { ...x, expected: e.target.value } : x)) })} />
                    <button className="icon-btn" onClick={() => onChange({ tests: q.tests.filter((_, k) => k !== j) })}>✕</button>
                  </div>
                ))}
                <button className="btn sm ghost" onClick={() => onChange({ tests: [...q.tests, { call: '', expected: '' }] })}>+ تيست</button>
                <div className="small muted">💡 النصوص بين علامات تنصيص: <code dir="ltr">"A"</code> · ممكن التيست يبقى كذا سطر وآخر سطر هو اللي بيتقارن.</div>
              </div>
              <div className="field"><span>الحل النموذجي (بيظهر للطالب بعد التسليم)</span>
                <CodeEditor value={solution || ''} onChange={onSolution} />
                <button className="btn sm" disabled={running || !solution} onClick={runSolution}><Icon name="play" size={14} />{running ? 'بيشغّل…' : 'جرّب الحل على التيستات'}</button>
              </div>
            </>
          )}
          {testRes && <TestResults result={testRes} />}
        </div>
      )}
   </div>
  );
}
