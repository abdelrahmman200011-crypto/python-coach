// 🤖 استيراد «تحديات تايكو» أو «غرف هروب» من الـ AI: انسخ البرومبت ← ابعته ← الصق الرد ← بايثون يتأكد ← تنضاف
import { useMemo, useState } from 'react';
import { setDoc, newId } from '../backend/index.js';
import { useToast } from './ui.jsx';
import Icon from './Icon.jsx';
import Tyko from './Tyko.jsx';
import { CHALLENGES_PROMPT, ROOMS_PROMPT } from '../data/gamesPrompts.js';
import { parseLooseJson, normalizeChallenge, normalizeRoom, verifyFix, verifyRoom } from '../lib/gamesImport.js';
import { preloadPython } from '../lib/runner.js';
import { n } from '../lib/time.js';

const KINDS = {
  challenges: { coll: 'challenges', key: 'challenges', prompt: CHALLENGES_PROMPT, file: 'برومبت-تحديات-تايكو.txt', title: 'استيراد تحديات تايكو من الـ AI', unit: 'تحدي', norm: normalizeChallenge },
  rooms: { coll: 'rooms', key: 'rooms', prompt: ROOMS_PROMPT, file: 'برومبت-غرف-الهروب.txt', title: 'استيراد غرف هروب من الـ AI', unit: 'غرفة', norm: normalizeRoom },
};

export default function ImportGames({ kind, open, onClose }) {
  const K = KINDS[kind];
  const [tab, setTab] = useState('prompt');
  const [text, setText] = useState('');
  const [publish, setPublish] = useState(true);
  const [busy, setBusy] = useState(null);
  const [report, setReport] = useState(null);
  const toast = useToast();

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    try {
      const j = parseLooseJson(text);
      const arr = Array.isArray(j) ? j : j[K.key] || j.items || (j.title ? [j] : null);
      if (!Array.isArray(arr) || !arr.length) return { error: `مش لاقيين "${K.key}" في الـ JSON` };
      const all = arr.slice(0, 30).map((x, i) => K.norm(x, i));
      return { items: all.filter((x) => !x.errs.length).map((x) => x.item), errs: all.flatMap((x) => x.errs) };
    } catch (e) { return { error: e.message }; }
  }, [text, K]);

  if (!open) return null;
  const copyPrompt = async () => { await navigator.clipboard.writeText(K.prompt); toast('اتنسخ البرومبت ✓ — املا الأقواس وابعته للـ AI', 'success', 5000); };
  const downloadPrompt = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([K.prompt], { type: 'text/plain;charset=utf-8' }));
    a.download = K.file; a.click();
  };
  const onFile = async (e) => { const f = e.target.files?.[0]; if (!f) return; setText(await f.text()); setReport(null); e.target.value = ''; };

  const doImport = async () => {
    const items = parsed?.items || [];
    if (!items.length) return;
    setBusy('بنحمّل Python…');
    try { await preloadPython(); } catch { setBusy(null); toast('مقدرناش نحمّل Python للتحقق — جرّب تاني', 'danger'); return; }
    const rep = { ok: 0, drafts: [], fixes: [] };
    for (let i = 0; i < items.length; i++) {
      setBusy(`بنتأكد بـ Python… ${n(i + 1)}/${n(items.length)}`);
      let item = items[i], v;
      if (kind === 'rooms') { v = await verifyRoom(item); item = v.room; v.fixes.forEach((f) => rep.fixes.push(`${item.title}: ${f}`)); }
      else v = await verifyFix(item);
      const pub = publish && v.ok;
      const t = Date.now() + i; // عشان الترتيب يفضل زي ما الـ AI رتّبهم
      await setDoc(`${K.coll}/${newId(12)}`, { ...item, published: pub, source: 'ai-import', createdAt: t, updatedAt: t });
      if (v.ok) rep.ok++;
      else rep.drafts.push(`${item.title}: ${v.problems.join(' · ')}`);
    }
    setBusy(null);
    setReport({ ...rep, total: items.length });
  };
  const close = () => { setText(''); setReport(null); setBusy(null); setTab('prompt'); onClose(); };

  return (
    <div className="modal-back" onClick={busy ? undefined : close}>
      <div className="modal wide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="row gap">
          <Tyko mood={report ? (report.drafts.length ? 'thinking' : 'happy') : 'cool'} size={56} />
          <div className="grow"><h3>{K.title}</h3><div className="small muted">ChatGPT · Gemini · Claude · أي أداة</div></div>
          {!busy && <button className="icon-btn" onClick={close} aria-label="قفل">✕</button>}
        </div>

        {report ? (
          <div className="stack sm" style={{ marginTop: 14 }}>
            <div className="alert info">✅ اتضاف {n(report.total)} {K.unit} — {n(report.ok)} اتأكدنا منهم بـ Python{publish ? ' واتنشروا للطلاب' : ' (مسودات)'}.</div>
            {report.fixes.length > 0 && <div className="alert warn small"><b>صلّحنا نواتج كان الـ AI غلطان فيها:</b>{report.fixes.map((f, i) => <div key={i}>{f}</div>)}</div>}
            {report.drafts.length > 0 && <div className="alert danger small"><b>دول اتحفظوا مسودة — صلّحهم بإيدك قبل النشر:</b>{report.drafts.map((d, i) => <div key={i}>{d}</div>)}</div>}
            <button className="btn primary" onClick={close}>تمام</button>
          </div>
        ) : (
          <>
            <div className="chips" style={{ margin: '14px 0' }}>
              <button className={'chip' + (tab === 'prompt' ? ' on' : '')} onClick={() => setTab('prompt')}>١. البرومبت</button>
              <button className={'chip' + (tab === 'import' ? ' on' : '')} onClick={() => setTab('import')}>٢. ارفع / الصق الرد</button>
            </div>
            {tab === 'prompt' ? (
              <div className="stack sm">
                <div className="small muted">انسخ البرومبت، واملا اللي بين الأقواس [ ] (العدد والمواضيع والمستوى)، وابعته للـ AI. بعدها انسخ رده كله أو احفظه ملف وارجع للخطوة ٢.</div>
                <pre className="prompt-box">{K.prompt}</pre>
                <div className="row gap wrap">
                  <button className="btn primary" onClick={copyPrompt}><Icon name="copy" size={16} />انسخ البرومبت</button>
                  <button className="btn" onClick={downloadPrompt}><Icon name="download" size={16} />نزّله ملف</button>
                  <button className="btn ghost" onClick={() => setTab('import')}>الخطوة الجاية ←</button>
                </div>
              </div>
            ) : (
              <div className="stack sm">
                <label className="btn file-btn">
                  <Icon name="download" size={16} />ارفع ملف (.json أو .txt)
                  <input type="file" accept=".json,.txt,application/json,text/plain" onChange={onFile} hidden />
                </label>
                <textarea className="mono" dir="ltr" rows={8} value={text} onChange={(e) => { setText(e.target.value); setReport(null); }} placeholder={`... أو الصق رد الـ AI هنا  { "${K.key}": [ ... ] }`} />
                {parsed?.error && <div className="alert danger small">{parsed.error}</div>}
                {parsed?.items && (
                  <div className="card preview-card">
                    <b>لقينا {n(parsed.items.length)} {K.unit} سليمين</b>
                    <div className="small muted">{parsed.items.map((x) => x.title).join(' · ')}</div>
                    {parsed.errs.length > 0 && <div className="alert warn small"><b>{n(parsed.errs.length)} مشكلة (اللي فيه مشكلة مش هيتضاف):</b>{parsed.errs.slice(0, 8).map((e, i) => <div key={i}>{e}</div>)}</div>}
                  </div>
                )}
                <label className="row gap small"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> انشر للطلاب على طول اللي بايثون اتأكد منهم (الباقي يتحفظ مسودة)</label>
                <button className="btn primary lg" disabled={!parsed?.items?.length || !!busy} onClick={doImport}>
                  {busy || <><Icon name="check" />اتأكد بـ Python وضيف {parsed?.items?.length ? n(parsed.items.length) : ''} {K.unit}</>}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
