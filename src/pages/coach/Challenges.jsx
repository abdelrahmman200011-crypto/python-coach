// 🐞 محرر «تحدّى تايكو» — الكوتش يكتب تحديات جديدة (كود بايظ + تيستات + الحل) وبتنضاف بعد التحديات الأساسية
import { useEffect, useState } from 'react';
import { useCollection, useDoc, go } from '../../lib/hooks.js';
import { setDoc, deleteDoc, newId } from '../../backend/index.js';
import { BUGS } from '../../data/challenges.js';
import { preloadPython, runCode } from '../../lib/runner.js';
import { Badge, Empty, Spinner, useToast } from '../../components/ui.jsx';
import CodeEditor from '../../components/CodeEditor.jsx';
import Icon from '../../components/Icon.jsx';
import Tyko from '../../components/Tyko.jsx';
import ImportGames from '../../components/ImportGames.jsx';
import { n, relTime } from '../../lib/time.js';

// «add(2, 3) => 5» ⇄ { call, expected }
export const testsToText = (tests = []) => tests.map((t) => `${t.call} => ${t.expected}`).join('\n');
export function textToTests(text) {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.lastIndexOf('=>');
    return i < 0 ? { call: l, expected: '' } : { call: l.slice(0, i).trim(), expected: l.slice(i + 2).trim() };
  });
}

export function ChallengesList() {
  const list = useCollection('challenges');
  const [importing, setImporting] = useState(false);
  if (!list) return <Spinner />;
  const sorted = [...list].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>🐞 تحديات تايكو</h1><p className="muted">فيه {n(BUGS.length)} تحديات جاهزة. أي تحدي تكتبه هنا وتنشره بيظهر للطلاب بعدهم في «تحدّى تايكو».</p></div>
        <div className="row gap wrap">
          <button className="btn" onClick={() => setImporting(true)}>🤖 استيراد من الـ AI</button>
          <button className="btn primary" onClick={() => go('challenges/new')}><Icon name="plus" size={16} />تحدي جديد</button>
        </div>
      </div>
      {!sorted.length ? (
        <Empty mood="wink" title="لسه ما كتبتش تحديات">اكتب كود فيه باج، والتيستات اللي لازم تعدّي، والحل — وتايكو هيتأكد إن كله مظبوط قبل ما تنشره.</Empty>
      ) : (
        <div className="stack sm">
          {sorted.map((c, i) => (
            <button key={c.id} className="card share-row" onClick={() => go('challenges/' + c.id)}>
              <span className="game-num">{n(BUGS.length + i + 1)}</span>
              <div className="grow"><b>{c.title}</b> <span className="small muted">· {'⭐'.repeat(c.level || 1)} · {relTime(c.createdAt)}</span></div>
              {c.published ? <Badge tone="success">منشور</Badge> : <Badge tone="muted">مسودة</Badge>}
            </button>
          ))}
        </div>
      )}
      <ImportGames kind="challenges" open={importing} onClose={() => setImporting(false)} />
    </div>
  );
}

const EMPTY = {
  title: '', level: 1, tyko: '', hint: '', lesson: '', published: false,
  code: 'def add(a, b):\n    return a - b\n',
  fixed: 'def add(a, b):\n    return a + b\n',
  testsText: 'add(2, 3) => 5\nadd(10, -4) => 6',
};

export function ChallengeEditor({ id }) {
  const isNew = id === 'new';
  const doc = useDoc(isNew ? null : 'challenges/' + id);
  const [f, setF] = useState(null);
  const [check, setCheck] = useState(null); // { ok, broken, fixed }
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { preloadPython().catch(() => {}); }, []);
  useEffect(() => {
    if (isNew) setF(EMPTY);
    else if (doc) setF({ ...EMPTY, ...doc, testsText: testsToText(doc.tests) });
  }, [doc, isNew]);
  if (!isNew && doc === null) return <Empty title="التحدي ده مش موجود" />;
  if (!f) return <Spinner />;
  const set = (k) => (v) => { setF({ ...f, [k]: v?.target ? v.target.value : v }); setCheck(null); };
  const tests = textToTests(f.testsText);
  const badTests = tests.filter((t) => !t.call || !t.expected);

  const verify = async () => {
    setBusy(true);
    const broken = await runCode(f.code, tests, 6000);
    const fixed = await runCode(f.fixed, tests, 6000);
    const ok = tests.length > 0 && !badTests.length && broken.passed < broken.total && fixed.passed === fixed.total;
    setCheck({ ok, broken, fixed });
    setBusy(false);
    return ok;
  };
  const save = async (publish) => {
    if (!f.title.trim()) return toast('اكتب اسم للتحدي', 'danger');
    if (publish && !(check?.ok || (await verify()))) return toast('لازم الكود البايظ يوقع والحل يعدّي قبل النشر', 'danger');
    const cid = isNew ? newId(12) : id;
    setBusy(true);
    try {
      await setDoc('challenges/' + cid, {
        title: f.title.trim().slice(0, 80), level: Number(f.level) || 1,
        tyko: f.tyko.trim(), hint: f.hint.trim(), lesson: f.lesson.trim(),
        code: f.code, fixed: f.fixed, tests, published: !!publish,
        createdAt: doc?.createdAt || Date.now(), updatedAt: Date.now(),
      });
      toast(publish ? 'اتنشر للطلاب ✓' : 'اتحفظ كمسودة ✓', 'success');
      if (isNew) go('challenges/' + cid);
    } catch (e) { toast('مقدرناش نحفظ: ' + e.message, 'danger'); }
    setBusy(false);
  };
  const remove = async () => { if (!window.confirm('تمسح التحدي ده؟ اللي حلّوه هيفضل محسوب لهم.')) return; await deleteDoc('challenges/' + id); go('challenges'); };

  return (
    <div className="stack">
      <button className="link-btn" onClick={() => go('challenges')}>→ كل التحديات</button>
      <h1>{isNew ? 'تحدي جديد 🐞' : f.title || 'تحدي'}{!isNew && (doc?.published ? <Badge tone="success">منشور</Badge> : <Badge tone="muted">مسودة</Badge>)}</h1>
      <div className="grid-2">
        <label className="field"><span>اسم التحدي</span><input value={f.title} onChange={set('title')} maxLength={80} placeholder="مثلاً: آلة الجمع" /></label>
        <label className="field"><span>الصعوبة</span>
          <select value={f.level} onChange={set('level')}>{[1, 2, 3, 4].map((l) => <option key={l} value={l}>{'⭐'.repeat(l)}</option>)}</select>
        </label>
      </div>
      <label className="field"><span>تايكو بيقول إيه؟ (القصة)</span><input value={f.tyko} onChange={set('tyko')} maxLength={200} placeholder="عملت دالة بتجمع رقمين… بس النتيجة طالعة غريبة 🤔" /></label>
      <div className="field"><span>🐞 الكود البايظ (اللي الطالب هيصلّحه)</span><CodeEditor value={f.code} onChange={set('code')} /></div>
      <label className="field"><span>✅ التيستات — سطر لكل تيست: <code dir="ltr">call =&gt; expected</code></span>
        <textarea className="mono" rows={4} value={f.testsText} onChange={set('testsText')} dir="ltr" spellCheck={false} />
      </label>
      {badTests.length > 0 && <div className="small text-danger">فيه تيست ناقص « =&gt; النتيجة»</div>}
      <div className="field"><span>💡 الحل الصح</span><CodeEditor value={f.fixed} onChange={set('fixed')} /></div>
      <div className="grid-2">
        <label className="field"><span>التلميح</span><input value={f.hint} onChange={set('hint')} maxLength={300} /></label>
        <label className="field"><span>الدرس (بيظهر بعد الحل)</span><input value={f.lesson} onChange={set('lesson')} maxLength={300} /></label>
      </div>

      <div className="row gap wrap">
        <button className="btn ghost" disabled={busy} onClick={verify}>🧪 اختبر التحدي</button>
        <button className="btn ghost" disabled={busy} onClick={() => save(false)}>احفظ مسودة</button>
        <button className="btn primary" disabled={busy} onClick={() => save(true)}><Icon name="send" size={16} />{doc?.published ? 'احفظ (منشور)' : 'انشر للطلاب'}</button>
        {!isNew && <button className="btn ghost sm" onClick={remove} aria-label="امسح"><Icon name="trash" size={16} /></button>}
      </div>
      {check && (
        <div className={'card row gap ' + (check.ok ? 'check-ok' : 'check-bad')}>
          <Tyko mood={check.ok ? 'laughing' : 'sad'} size={48} />
          <div className="grow small">
            <div>{check.broken.passed < check.broken.total ? '✅' : '❌'} الكود البايظ: عدّى {n(check.broken.passed)} من {n(check.broken.total)} تيست {check.broken.passed < check.broken.total ? '(كويس — لازم يوقع)' : '— لازم يوقع في تيست واحد على الأقل!'}</div>
            <div>{check.fixed.passed === check.fixed.total ? '✅' : '❌'} الحل: عدّى {n(check.fixed.passed)} من {n(check.fixed.total)} {check.fixed.error ? <bdi dir="ltr">({check.fixed.error})</bdi> : ''}</div>
            {check.fixed.tests.filter((t) => !t.passed).map((t) => <div key={t.call} dir="ltr" className="mono">✗ {t.call} → {t.got ?? t.error} (expected {t.expected})</div>)}
          </div>
        </div>
      )}
    </div>
  );
}
