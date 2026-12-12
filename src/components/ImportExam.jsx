import { useMemo, useState } from 'react';
import { setDoc, newId } from '../backend/index.js';
import { go } from '../lib/hooks.js';
import { Badge, useToast } from './ui.jsx';
import Icon from './Icon.jsx';
import Tyko from './Tyko.jsx';
import { AI_PROMPT } from '../data/aiPrompt.js';
import { parseExamText, verifyWithPython } from '../lib/importExam.js';
import { TYPE_LABEL } from '../lib/grading.js';
import { preloadPython } from '../lib/runner.js';
import { n } from '../lib/time.js';
import { saveExam } from '../lib/examStore.js';

export default function ImportExam({ open, onClose }) {
  const [tab, setTab] = useState('prompt');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(null);
  const [report, setReport] = useState(null);
  const toast = useToast();
  const parsed = useMemo(() => (text.trim() ? parseExamText(text) : null), [text]);

  if (!open) return null;

  const copyPrompt = async () => { await navigator.clipboard.writeText(AI_PROMPT); toast('اتنسخ البرومبت ✓ — املا الأقواس وابعته للـ AI', 'success', 5000); };
  const downloadPrompt = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([AI_PROMPT], { type: 'text/plain;charset=utf-8' }));
    a.download = 'برومبت-اسئلة-بايثون.txt';
    a.click();
  };
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setText(await f.text()); setReport(null);
    e.target.value = '';
  };

  const doImport = async () => {
    if (!parsed?.exam?.questions.length) return;
    // نسخة عشان التصحيح ميغيّرش الـ preview
    const p = { ...parsed, key: { ...parsed.key }, solutions: { ...parsed.solutions } };
    let rep = { fixed: [], broken: [] };
    const needsPy = p.exam.questions.some((q) => q.type === 'output' || q.type === 'code');
    if (needsPy) {
      setBusy('بنحمّل Python…');
      try {
        await preloadPython();
        rep = await verifyWithPython(p, (i, t) => setBusy(`بنتأكد من الإجابات بـ Python… ${n(i)}/${n(t)}`));
      } catch { rep.broken.push('مقدرناش نحمّل Python للتحقق — الأسئلة اتضافت من غير تحقق'); }
    }
    setBusy('بنحفظ…');
    const id = newId();
    await saveExam(id, {
      ...p.exam, kind: 'exam', published: false, assignTo: 'all', dueAt: null,
      createdAt: Date.now(), updatedAt: Date.now(), source: 'ai-import',
    }, { answers: p.key, solutions: p.solutions });
    setBusy(null);
    setReport({ ...rep, id, count: p.exam.questions.length });
  };

  const counts = parsed?.exam ? parsed.exam.questions.reduce((a, q) => ({ ...a, [q.type]: (a[q.type] || 0) + 1 }), {}) : {};
  const close = () => { setText(''); setReport(null); setBusy(null); setTab('prompt'); onClose(); };

  return (
    <div className="modal-back" onClick={busy ? undefined : close}>
      <div className="modal wide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="row gap">
          <Tyko mood={report ? (report.broken.length ? 'thinking' : 'happy') : 'cool'} size={56} />
          <div className="grow"><h3>استيراد أسئلة من الـ AI</h3><div className="small muted">ChatGPT · Gemini · Claude · أي أداة</div></div>
          {!busy && <button className="icon-btn" onClick={close}>✕</button>}
        </div>

        {report ? (
          <div className="stack sm" style={{ marginTop: 14 }}>
            <div className="alert info">✅ اتضاف الاختبار كمسودة — {n(report.count)} سؤال. حدد الميعاد وانشره.</div>
            {report.fixed.length > 0 && (
              <div className="alert warn small">
                <b>صلّحنا {n(report.fixed.length)} إجابة output كان الـ AI غلطان فيها:</b>
                {report.fixed.map((f) => <div key={f.n} dir="auto">سؤال {n(f.n)}: <code dir="ltr">{f.was || '—'}</code> ← <code dir="ltr">{f.now}</code></div>)}
              </div>
            )}
            {report.broken.length > 0 && (
              <div className="alert danger small">
                <b>راجع الأسئلة دي بإيدك في صفحة التعديل:</b>
                {report.broken.map((b, i) => <div key={i}>{b}</div>)}
              </div>
            )}
            {!report.fixed.length && !report.broken.length && <div className="small muted">كل الإجابات اتأكدنا منها بـ Python ومفيش أي غلطة 👌</div>}
            <button className="btn primary" onClick={() => { const id = report.id; close(); go('exams/' + id + '/edit'); }}><Icon name="edit" size={16} />افتح الاختبار</button>
          </div>
        ) : (
          <>
            <div className="chips" style={{ margin: '14px 0' }}>
              <button className={'chip' + (tab === 'prompt' ? ' on' : '')} onClick={() => setTab('prompt')}>١. البرومبت</button>
              <button className={'chip' + (tab === 'import' ? ' on' : '')} onClick={() => setTab('import')}>٢. ارفع / الصق الرد</button>
            </div>

            {tab === 'prompt' && (
              <div className="stack sm">
                <div className="small muted">انسخ البرومبت ده، واملا اللي بين الأقواس [ ] (العنوان، المواضيع، وعدد كل نوع)، وابعته للـ AI. بعدها انسخ رده كله أو احفظه ملف، وارجع للخطوة ٢.</div>
                <pre className="prompt-box">{AI_PROMPT}</pre>
                <div className="row gap wrap">
                  <button className="btn primary" onClick={copyPrompt}><Icon name="copy" size={16} />انسخ البرومبت</button>
                  <button className="btn" onClick={downloadPrompt}><Icon name="download" size={16} />نزّله ملف</button>
                  <button className="btn ghost" onClick={() => setTab('import')}>الخطوة الجاية ←</button>
                </div>
              </div>
            )}

            {tab === 'import' && (
              <div className="stack sm">
                <label className="btn file-btn">
                  <Icon name="download" size={16} />ارفع ملف (.json أو .txt)
                  <input type="file" accept=".json,.txt,application/json,text/plain" onChange={onFile} hidden />
                </label>
                <textarea className="mono" dir="ltr" rows={8} value={text} onChange={(e) => { setText(e.target.value); setReport(null); }}
                  placeholder='... أو الصق رد الـ AI هنا  { "title": ..., "questions": [ ... ] }' />

                {parsed && !parsed.exam && <div className="alert danger small">{parsed.errors.join(' · ')}</div>}
                {parsed?.exam && (
                  <div className="card preview-card">
                    <b>{parsed.exam.title}</b>
                    {parsed.exam.description && <div className="small muted">{parsed.exam.description}</div>}
                    <div className="chips" style={{ marginTop: 8 }}>
                      <Badge tone="primary">{n(parsed.exam.questions.length)} سؤال</Badge>
                      {Object.entries(counts).map(([t, c]) => <Badge key={t}>{TYPE_LABEL[t]}: {n(c)}</Badge>)}
                      <Badge>{parsed.exam.timeLimitMin ? n(parsed.exam.timeLimitMin) + ' دقيقة' : 'وقت مفتوح'}</Badge>
                    </div>
                    {parsed.errors.length > 0 && <div className="alert warn small"><b>{n(parsed.errors.length)} سؤال هيتشال لأن فيهم مشكلة:</b>{parsed.errors.slice(0, 6).map((e, i) => <div key={i}>{e}</div>)}</div>}
                    {parsed.warnings.filter((w) => w.startsWith('🩹')).map((w) => <div key={w} className="alert warn small">{w}</div>)}
                    {parsed.warnings.some((w) => !w.startsWith('🩹')) && <div className="small muted">{parsed.warnings.filter((w) => !w.startsWith('🩹')).slice(0, 4).join(' · ')}</div>}
                  </div>
                )}
                <button className="btn primary lg" disabled={!parsed?.exam?.questions.length || !!busy} onClick={doImport}>
                  {busy || <><Icon name="check" />اتأكد بـ Python وضيف الاختبار</>}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
