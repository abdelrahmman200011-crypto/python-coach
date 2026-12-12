// 🚪 محرر «غرف الهروب» — الكوتش يعمل أوض جديدة (أو يستوردها من الـ AI) وبتظهر للطلاب بعد الأوض الأساسية
import { useEffect, useState } from 'react';
import { useCollection, useDoc, go } from '../../lib/hooks.js';
import { setDoc, deleteDoc, newId } from '../../backend/index.js';
import { ROOMS } from '../../data/challenges.js';
import { preloadPython } from '../../lib/runner.js';
import { verifyRoom } from '../../lib/gamesImport.js';
import { testsToText, textToTests } from './Challenges.jsx';
import { Badge, Empty, Spinner, useToast } from '../../components/ui.jsx';
import CodeEditor from '../../components/CodeEditor.jsx';
import ImportGames from '../../components/ImportGames.jsx';
import Icon from '../../components/Icon.jsx';
import Tyko from '../../components/Tyko.jsx';
import { n, relTime } from '../../lib/time.js';

export function RoomsList() {
  const list = useCollection('rooms');
  const [importing, setImporting] = useState(false);
  if (!list) return <Spinner />;
  const sorted = [...list].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>🚪 غرف الهروب</h1><p className="muted">فيه {n(ROOMS.length)} أوض جاهزة. أي أوضة تعملها هنا وتنشرها بتظهر للطلاب بعدهم بالترتيب.</p></div>
        <div className="row gap wrap">
          <button className="btn" onClick={() => setImporting(true)}>🤖 استيراد من الـ AI</button>
          <button className="btn primary" onClick={() => go('rooms/new')}><Icon name="plus" size={16} />أوضة جديدة</button>
        </div>
      </div>
      {!sorted.length ? (
        <Empty mood="surprised" title="لسه ما عملتش أوض">اعمل أوضة بإيدك، أو خد البرومبت من «استيراد من الـ AI» واطلب منه مثلاً أوضتين، والصق الرد هنا.</Empty>
      ) : (
        <div className="stack sm">
          {sorted.map((r, i) => (
            <button key={r.id} className="card share-row" onClick={() => go('rooms/' + r.id)}>
              <span className="room-emoji">{r.emoji || '🚪'}</span>
              <div className="grow"><b>{n(ROOMS.length + i + 1)}. {r.title}</b> <span className="small muted">· {n(r.locks?.length || 0)} أقفال · {relTime(r.createdAt)}</span></div>
              {r.published ? <Badge tone="success">منشورة</Badge> : <Badge tone="muted">مسودة</Badge>}
            </button>
          ))}
        </div>
      )}
      <ImportGames kind="rooms" open={importing} onClose={() => setImporting(false)} />
    </div>
  );
}

const newLock = (i, type = 'output') => (type === 'output'
  ? { id: 'k' + Date.now().toString(36) + i, name: '', type, digit: 0, code: 'x = 2\nprint(x * 3)', answer: '' }
  : { id: 'k' + Date.now().toString(36) + i, name: '', type, digit: 0, text: '', code: 'def f(n):\n    return n - 1\n', testsText: 'f(2) => 3', fixed: 'def f(n):\n    return n + 1\n' });
const EMPTY = { title: '', emoji: '🚪', intro: '', published: false, locks: [{ ...newLock(1), name: 'الدرج' }, { ...newLock(2, 'fix'), name: 'الخزنة' }] };

export function RoomEditor({ id }) {
  const isNew = id === 'new';
  const doc = useDoc(isNew ? null : 'rooms/' + id);
  const [f, setF] = useState(null);
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { preloadPython().catch(() => {}); }, []);
  useEffect(() => {
    if (isNew) setF(EMPTY);
    else if (doc) setF({ ...EMPTY, ...doc, locks: (doc.locks || []).map((l) => (l.type === 'fix' ? { ...l, testsText: testsToText(l.tests) } : l)) });
  }, [doc, isNew]);
  if (!isNew && doc === null) return <Empty title="الأوضة دي مش موجودة" />;
  if (!f) return <Spinner />;

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setCheck(null); };
  const setLock = (i, patch) => { setF({ ...f, locks: f.locks.map((l, j) => (j === i ? { ...l, ...patch } : l)) }); setCheck(null); };
  const moveLock = (i, d) => { const ls = [...f.locks]; const j = i + d; if (j < 0 || j >= ls.length) return; [ls[i], ls[j]] = [ls[j], ls[i]]; setF({ ...f, locks: ls }); };
  const clean = () => ({
    title: f.title.trim().slice(0, 80), emoji: (f.emoji || '🚪').trim().slice(0, 8), intro: f.intro.trim().slice(0, 400),
    locks: f.locks.map((l) => {
      const base = { id: l.id, name: (l.name || '').trim().slice(0, 40) || 'قفل', type: l.type, digit: Math.min(9, Math.max(0, Math.round(Number(l.digit) || 0))), code: l.code };
      return l.type === 'fix' ? { ...base, text: (l.text || '').trim().slice(0, 300), tests: textToTests(l.testsText || ''), fixed: l.fixed } : { ...base, answer: l.answer || '' };
    }),
  });
  const verify = async () => {
    setBusy(true);
    const v = await verifyRoom(clean());
    // الناتج الصح بيتكتب لوحده في أقفال الـ output
    setF((x) => ({ ...x, locks: x.locks.map((l, i) => (l.type === 'output' ? { ...l, answer: v.room.locks[i].answer } : l)) }));
    setCheck(v); setBusy(false);
    return v;
  };
  const save = async (publish) => {
    if (!f.title.trim()) return toast('اكتب اسم للأوضة', 'danger');
    if (f.locks.length < 2) return toast('الأوضة محتاجة قفلين على الأقل', 'danger');
    let data = clean();
    if (publish) {
      const v = await verify();
      if (!v.ok) return toast('صلّح المشاكل اللي تحت قبل النشر', 'danger');
      data = v.room;
    }
    const rid = isNew ? newId(12) : id;
    setBusy(true);
    try {
      await setDoc('rooms/' + rid, { ...data, published: !!publish, createdAt: doc?.createdAt || Date.now(), updatedAt: Date.now() });
      toast(publish ? 'الأوضة اتنشرت للطلاب ✓' : 'اتحفظت كمسودة ✓', 'success');
      if (isNew) go('rooms/' + rid);
    } catch (e) { toast('مقدرناش نحفظ: ' + e.message, 'danger'); }
    setBusy(false);
  };
  const remove = async () => { if (!window.confirm('تمسح الأوضة دي؟')) return; await deleteDoc('rooms/' + id); go('rooms'); };
  const code = f.locks.map((l) => Math.min(9, Math.max(0, Math.round(Number(l.digit) || 0)))).join('');

  return (
    <div className="stack">
      <button className="link-btn" onClick={() => go('rooms')}>→ كل الأوض</button>
      <h1>{isNew ? 'أوضة جديدة 🚪' : `${f.emoji} ${f.title || 'أوضة'}`}{!isNew && (doc?.published ? <Badge tone="success">منشورة</Badge> : <Badge tone="muted">مسودة</Badge>)}</h1>
      <div className="grid-2">
        <label className="field"><span>اسم الأوضة</span><input value={f.title} onChange={set('title')} maxLength={80} placeholder="مثلاً: مكتبة الدوال" /></label>
        <label className="field"><span>إيموجي</span><input value={f.emoji} onChange={set('emoji')} maxLength={8} /></label>
      </div>
      <label className="field"><span>القصة (ليه الطالب محبوس؟)</span><textarea rows={2} value={f.intro} onChange={set('intro')} maxLength={400} placeholder="تايكو قفل عليك المكتبة بالغلط 😬 الباب محتاج كود من ٤ أرقام…" /></label>
      <div className="small muted">🔑 كود الباب (أرقام الأقفال بالترتيب): <b dir="ltr" className="mono">{code}</b></div>

      {f.locks.map((l, i) => (
        <div key={l.id} className="card stack sm">
          <div className="row gap wrap">
            <b>🔒 قفل {n(i + 1)}</b>
            <div className="grow" />
            <button className="btn ghost sm" disabled={i === 0} onClick={() => moveLock(i, -1)} aria-label="لفوق">↑</button>
            <button className="btn ghost sm" disabled={i === f.locks.length - 1} onClick={() => moveLock(i, 1)} aria-label="لتحت">↓</button>
            <button className="btn ghost sm" onClick={() => setF({ ...f, locks: f.locks.filter((_, j) => j !== i) })} aria-label="امسح القفل"><Icon name="trash" size={14} /></button>
          </div>
          <div className="grid-2">
            <label className="field"><span>اسم القفل</span><input value={l.name} onChange={(e) => setLock(i, { name: e.target.value })} maxLength={40} placeholder="الدرج / الخزنة / الكمبيوتر" /></label>
            <div className="grid-2">
              <label className="field"><span>النوع</span>
                <select value={l.type} onChange={(e) => setLock(i, { ...newLock(i, e.target.value), id: l.id, name: l.name, digit: l.digit })}>
                  <option value="output">توقّع الناتج</option><option value="fix">صلّح الكود</option>
                </select>
              </label>
              <label className="field"><span>الرقم اللي بيدّيه</span>
                <select value={l.digit} onChange={(e) => setLock(i, { digit: Number(e.target.value) })}>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <option key={d} value={d}>{d}</option>)}</select>
              </label>
            </div>
          </div>
          {l.type === 'fix' && <label className="field"><span>وصف المشكلة</span><input value={l.text} onChange={(e) => setLock(i, { text: e.target.value })} maxLength={300} /></label>}
          <div className="field"><span>{l.type === 'fix' ? '🐞 الكود البايظ' : 'الكود (الطالب يتوقّع هيطبع إيه)'}</span><CodeEditor value={l.code} onChange={(v) => setLock(i, { code: v })} /></div>
          {l.type === 'output'
            ? <div className="small">الناتج الصح: {l.answer ? <code dir="ltr">{l.answer}</code> : <span className="muted">دوس «🧪 اختبر الأوضة» وبايثون هيحسبه</span>}</div>
            : <>
              <label className="field"><span>✅ التيستات — <code dir="ltr">call =&gt; expected</code></span><textarea className="mono" rows={3} dir="ltr" value={l.testsText} onChange={(e) => setLock(i, { testsText: e.target.value })} spellCheck={false} /></label>
              <div className="field"><span>💡 الحل</span><CodeEditor value={l.fixed} onChange={(v) => setLock(i, { fixed: v })} /></div>
            </>}
        </div>
      ))}
      <div className="row gap wrap">
        <button className="btn ghost" onClick={() => setF({ ...f, locks: [...f.locks, newLock(f.locks.length + 1)] })}><Icon name="plus" size={14} />قفل «توقّع الناتج»</button>
        <button className="btn ghost" onClick={() => setF({ ...f, locks: [...f.locks, newLock(f.locks.length + 1, 'fix')] })}><Icon name="plus" size={14} />قفل «صلّح الكود»</button>
      </div>

      <div className="row gap wrap">
        <button className="btn ghost" disabled={busy} onClick={verify}>🧪 اختبر الأوضة</button>
        <button className="btn ghost" disabled={busy} onClick={() => save(false)}>احفظ مسودة</button>
        <button className="btn primary" disabled={busy} onClick={() => save(true)}><Icon name="send" size={16} />{doc?.published ? 'احفظ (منشورة)' : 'انشر للطلاب'}</button>
        {!isNew && <button className="btn ghost sm" onClick={remove} aria-label="امسح الأوضة"><Icon name="trash" size={16} /></button>}
      </div>
      {check && (
        <div className={'card row gap ' + (check.ok ? 'check-ok' : 'check-bad')}>
          <Tyko mood={check.ok ? 'laughing' : 'sad'} size={48} />
          <div className="grow small">
            {check.ok ? <div>✅ كل الأقفال اشتغلت مع بايثون — الأوضة جاهزة للنشر.</div> : check.problems.map((p, i) => <div key={i}>❌ {p}</div>)}
            {check.fixes.map((p, i) => <div key={'f' + i}>✏️ {p} (اتصلّح)</div>)}
          </div>
        </div>
      )}
    </div>
  );
}
