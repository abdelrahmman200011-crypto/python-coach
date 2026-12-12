// 🤖 مساعد الأسئلة — الكوتش يكتب أو يسجّل طلبه، والمساعد يجهّز الاختبار ويستنى مراجعته
import { useEffect, useRef, useState } from 'react';
import { setDoc, updateDoc } from '../../backend/index.js';
import { useCollection, useDoc, go } from '../../lib/hooks.js';
import { Badge, Spinner, useToast } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import Tyko from '../../components/Tyko.jsx';
import { testKey, pickModel } from '../../lib/gemini.js';
import { parseRequest, runJob, teamWeakTopics, suggestion, total, TYPES } from '../../lib/agent.js';
import { publishDraft, dueAtDaysAhead } from '../../lib/publish.js';
import { pushNotify } from '../../lib/notify.js';
import { useExamsFull } from '../../lib/examStore.js';
import { CURRICULUM } from '../../data/curriculum.js';
import { TYPE_LABEL } from '../../lib/grading.js';
import { n, relTime, dueLabel } from '../../lib/time.js';

export default function Agent({ profile }) {
  const cfg = useDoc('agent/config');
  const state = useDoc('agent/state');
  if (cfg === undefined || state === undefined) return <Spinner />;
  if (!cfg?.key) return <Setup />;
  return <AgentHome cfg={cfg} state={state || {}} profile={profile} />;
}

// ── أول مرة: مفتاح Gemini ──
function Setup({ onDone }) {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setBusy(true); setErr('');
    try {
      const model = await testKey(key.trim());
      await setDoc('agent/config', { key: key.trim(), model, search: true, morningOn: true, morningHour: 9, autoPublish: false, autoDueDays: 2, updatedAt: Date.now() }, true);
      onDone?.();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className="stack narrow">
      <div className="hero card"><Tyko mood="cool" size={84} float />
        <div className="grow"><h1>مساعد الأسئلة 🤖</h1><p className="muted">بيجهّزلك الاختبارات لوحده: تقوله (كتابة أو صوت) «اعمل ٥٠ سؤال عن أنواع البيانات»، يذاكر الموضوع ويكتب الأسئلة ويتأكد منها بـ Python، ويبعتلك تراجعها قبل ما تتنشر.</p></div>
      </div>
      <div className="card stack sm">
        <div className="card-title">خطوة واحدة: مفتاح Gemini (مجاني)</div>
        <ol className="small" style={{ margin: 0, paddingInlineStart: 20 }}>
          <li>افتح <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a> بحساب جوجل بتاعك.</li>
          <li>دوس <b>Create API key</b> وانسخ المفتاح (بيبدأ بـ AIza…).</li>
          <li>الصقه هنا ودوس «جرّب واحفظ».</li>
        </ol>
        <input dir="ltr" className="mono" placeholder="AIza…" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
        {err && <div className="alert danger small">{err}</div>}
        <button className="btn primary" disabled={busy || key.trim().length < 20} onClick={save}>{busy ? 'بنجرّب المفتاح…' : <><Icon name="check" size={16} />جرّب واحفظ</>}</button>
        <div className="small muted">🔒 المفتاح بيتحفظ في حسابك إنت بس — قواعد الأمان بتمنع أي طالب يشوفه. ومش بنبعت لـ Gemini أي أسماء أو بيانات للطلاب، بس المواضيع.</div>
      </div>
    </div>
  );
}

function AgentHome({ cfg, state, profile }) {
  const exams = useExamsFull();
  const subs = useCollection('submissions');
  const keys = useCollection('keys');
  const users = useCollection('users');
  const jobs = useCollection('agentJobs');
  const toast = useToast();
  // نص جاهز جاي من خريطة المهارات («جهّز اختبار مراجعة عليه»)
  const [text, setText] = useState(() => {
    try { const t = sessionStorage.getItem('agent-draft') || ''; sessionStorage.removeItem('agent-draft'); return t; } catch { return ''; }
  });
  const [spec, setSpec] = useState(null);
  const [phase, setPhase] = useState('idle'); // idle | understanding | spec | running | done
  const [log, setLog] = useState([]);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const rec = useRecorder();

  if (!exams || !subs || !keys || !users || !jobs) return <Spinner />;
  const weak = teamWeakTopics(exams, subs, keys);
  const sug = suggestion(state, weak);
  const ai = { key: cfg.key, model: cfg.model, search: cfg.search !== false };
  const busy = phase === 'understanding' || phase === 'running';

  const understand = async (audio) => {
    setErr(''); setPhase('understanding');
    try {
      setSpec(await parseRequest(ai, { text: text.trim(), audio }));
      setPhase('spec');
    } catch (e) { setErr(e.message); setPhase('idle'); }
  };

  const start = async () => {
    setErr(''); setPhase('running'); setLog([]);
    const lock = await navigator.wakeLock?.request('screen').catch(() => null);
    try {
      const r = await runJob(ai, spec, { onStep: (_, all) => setLog(all), coachTopic: profile.ntfyTopic, notify: pushNotify });
      if (spec.lessonId && !(state.done || []).includes(spec.lessonId)) {
        await setDoc('agent/state', { done: [...(state.done || []), spec.lessonId] }, true);
      }
      // نشر تلقائي: بس لو الإعداد شغال ومفيش ولا سؤال محتاج مراجعة
      if (cfg.autoPublish && r.clean) {
        const due = dueAtDaysAhead(Number(cfg.autoDueDays ?? 2));
        const sent = await publishDraft(r.examId, users, due);
        await updateDoc('agentJobs/' + r.jobId, { status: 'published', dueAt: due });
        r.autoPublished = { due, ...sent };
      }
      setResult(r); setPhase('done'); setText('');
    } catch (e) { setErr(e.message); setPhase('spec'); }
    lock?.release?.().catch(() => {});
  };

  const fromSuggestion = () => {
    const l = sug.lesson;
    setText(l ? `اعمل اختبار عن «${l.title}»: ${l.topics}. ٢٠ سؤال اختيار من متعدد و١٠ صح وغلط و٥ توقع الناتج.`
      : `اعمل اختبار مراجعة شامل على ${weak.slice(0, 3).map((w) => w.topic).join(' و') || 'كل المنهج'} — ٣٠ سؤال متنوع.`);
    setPhase('idle'); setSpec(null);
  };

  return (
    <div className="stack narrow">
      <div className="hero card"><Tyko mood={busy ? 'thinking' : phase === 'done' ? 'happy' : 'cool'} size={84} float />
        <div className="grow"><h1>مساعد الأسئلة 🤖</h1><p className="muted">قوله عاوز إيه — كتابة أو صوت — وهو يجهّز الاختبار ويبعتلك تراجعه.</p></div>
        <button className="icon-btn" title="الإعدادات" onClick={() => setShowSettings((x) => !x)}><Icon name="edit" /></button>
      </div>

      {showSettings && <Settings cfg={cfg} state={state} />}

      {/* اقتراح النهارده */}
      <div className="card stack sm">
        <div className="card-title">☀️ اقتراح النهارده</div>
        {sug.lesson ? <div><b>{sug.lesson.title}</b><div className="small muted">{sug.lesson.topics}</div></div> : <b>خلّصتوا المنهج كله 🎉 وقت مراجعة</b>}
        {sug.weak.length > 0 && (
          <div className="small">التيم محتاج مراجعة في: {sug.weak.map((w) => <Badge key={w.topic} tone="danger">{w.topic} {n(w.pct)}٪</Badge>)}</div>
        )}
        <div className="row gap wrap">
          <button className="btn primary sm" disabled={busy} onClick={fromSuggestion}><Icon name="plus" size={16} />جهّز عليه اختبار</button>
          {sug.lesson && <button className="btn sm ghost" onClick={() => setDoc('agent/state', { done: [...(state.done || []), sug.lesson.id] }, true)}>الدرس ده خلص ← اللي بعده</button>}
        </div>
      </div>

      {/* الطلب */}
      {(phase === 'idle' || phase === 'understanding') && (
        <div className="card stack sm">
          <div className="card-title">🗣️ قولّي عاوز إيه</div>
          <textarea rows={3} value={text} disabled={busy} onChange={(e) => setText(e.target.value)}
            placeholder="مثلاً: ابحث عن أنواع البيانات واعمل ٥٠ سؤال: ٣٠ اختياري و١٠ صح وغلط و١٠ توقع الناتج" />
          {err && <div className="alert danger small">{err}</div>}
          <div className="row gap wrap">
            <button className="btn primary" disabled={busy || !text.trim()} onClick={() => understand(null)}>
              {phase === 'understanding' ? 'بيفهم طلبك…' : <><Icon name="send" size={16} />ابعت</>}
            </button>
            {rec.supported && (
              rec.recording
                ? <button className="btn danger" onClick={async () => understand(await rec.stop())}>⏹ وقّف وابعت ({n(rec.seconds)} ث)</button>
                : <button className="btn" disabled={busy} onClick={() => rec.start().catch((e) => setErr(e.message))}>🎙️ سجّل رسالة صوتية</button>
            )}
          </div>
        </div>
      )}

      {/* المواصفات قبل البدء */}
      {phase === 'spec' && spec && <SpecCard spec={spec} setSpec={setSpec} err={err} onStart={start} onBack={() => { setPhase('idle'); setErr(''); }} />}

      {phase === 'running' && (
        <div className="card stack sm">
          <div className="row gap"><Spinner /><b>شغال على «{spec.title}»…</b></div>
          <div className="small muted">سيب الصفحة دي مفتوحة لحد ما يخلص (دقيقة لـ ٥ دقايق حسب العدد). هيوصلك إشعار لما يخلص.</div>
          <div className="agent-log">{log.map((l, i) => <div key={i} className={i === log.length - 1 ? '' : 'muted'}>{i === log.length - 1 ? '⏳' : '✓'} {l}</div>)}</div>
        </div>
      )}

      {phase === 'done' && result && <ResultCard r={result} onNew={() => { setPhase('idle'); setResult(null); setSpec(null); }} />}

      {/* اللي اتعمل قبل كده */}
      {jobs.length > 0 && (
        <section className="stack sm">
          <h2>📜 اللي جهّزه قبل كده</h2>
          {[...jobs].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8).map((j) => {
            const ex = exams.find((e) => e.id === j.examId);
            const published = ex?.published;
            return (
              <a key={j.id} className="card exam-item" href={ex ? '#/exams/' + j.examId + (published ? '' : '/edit') : undefined}>
                <div className="exam-item-icon">🤖</div>
                <div className="grow">
                  <b>{j.title}</b>
                  <div className="small muted">{n(j.questionCount)} سؤال · {relTime(j.createdAt)}{!ex ? ' · اتمسح' : ''}</div>
                </div>
                {published ? <Badge tone="success">منشور</Badge> : ex ? <Badge tone={(j.flagged?.length || j.broken?.length) ? 'warn' : 'info'}>مستني مراجعتك</Badge> : null}
              </a>
            );
          })}
        </section>
      )}
    </div>
  );
}

function SpecCard({ spec, setSpec, err, onStart, onBack }) {
  const set = (p) => setSpec((s) => ({ ...s, ...p }));
  const setCount = (t, v) => setSpec((s) => ({ ...s, counts: { ...s.counts, [t]: Math.max(0, Math.min(60, Number(v) || 0)) } }));
  const tot = total(spec);
  return (
    <div className="card stack sm">
      <div className="card-title">✅ فهمت كده — عدّل لو عاوز</div>
      {spec.heard && <div className="small muted">«{spec.heard}»</div>}
      <label className="small">العنوان<input value={spec.title || ''} onChange={(e) => set({ title: e.target.value })} /></label>
      <label className="small">الموضوع<textarea rows={2} value={spec.topic || ''} onChange={(e) => set({ topic: e.target.value })} /></label>
      <div className="grid-2">
        {TYPES.map((t) => (
          <label key={t} className="small">{TYPE_LABEL[t]}<input type="number" min="0" max="60" value={spec.counts[t]} onChange={(e) => setCount(t, e.target.value)} /></label>
        ))}
      </div>
      <div className="grid-2">
        <label className="small">الوقت (دقيقة)<input type="number" min="0" value={spec.minutes} onChange={(e) => set({ minutes: Number(e.target.value) || 0 })} /></label>
        <label className="small">المستوى
          <select value={spec.level || 'مبتدئ'} onChange={(e) => set({ level: e.target.value })}>{['مبتدئ', 'متوسط', 'متقدم'].map((l) => <option key={l}>{l}</option>)}</select>
        </label>
      </div>
      {spec.notes && <div className="small">📝 {spec.notes}</div>}
      {err && <div className="alert danger small">{err}</div>}
      <div className="row gap wrap">
        <button className="btn primary" disabled={!tot || tot > 120 || !spec.title?.trim()} onClick={onStart}><Icon name="play" size={16} />ابدأ ({n(tot)} سؤال)</button>
        <button className="btn ghost" onClick={onBack}>رجوع</button>
      </div>
    </div>
  );
}

function ResultCard({ r, onNew }) {
  const rep = r.report;
  return (
    <div className="card stack sm">
      <div className="card-title">🎉 خلص!</div>
      <b>{rep.title}</b>
      <div className="chips">
        <Badge tone="primary">{n(rep.questionCount)} سؤال</Badge>
        {Object.entries(rep.counts).map(([t, c]) => <Badge key={t}>{TYPE_LABEL[t]}: {n(c)}</Badge>)}
      </div>
      {rep.searchNote && <div className="small muted">🔎 {rep.searchNote}</div>}
      {rep.searched && <div className="small muted">🔎 دوّر على النت واعتمد عليه</div>}
      {rep.fixed.length > 0 && <div className="alert info small">صلّح {n(rep.fixed.length)} إجابة output بعد ما شغّل الكود على Python.</div>}
      {rep.broken.length > 0 && <div className="alert danger small"><b>أسئلة كود محتاجة تعديل:</b>{rep.broken.map((b, i) => <div key={i}>{b}</div>)}</div>}
      {rep.flagged.length > 0 && (
        <div className="alert warn small"><b>⚠️ {n(rep.flagged.length)} سؤال لما حلّهم تاني جاب إجابة مختلفة — بص عليهم:</b>
          {rep.flagged.map((f) => <div key={f.id}>سؤال {n(f.n)}: {f.text}</div>)}
        </div>
      )}
      {!rep.broken.length && !rep.flagged.length && <div className="small muted">كل الأسئلة اتأكد منها ومفيش أي اختلاف 👌</div>}
      {r.autoPublished
        ? <div className="alert info small">🚀 اتنشر تلقائياً — {dueLabel(r.autoPublished.due).text} · اتبعت إشعار لـ {n(r.autoPublished.sent)} من {n(r.autoPublished.total)}</div>
        : <button className="btn primary" onClick={() => go('exams/' + r.examId + '/edit')}><Icon name="edit" size={16} />راجع الأسئلة وانشر</button>}
      <button className="btn ghost" onClick={onNew}>طلب جديد</button>
    </div>
  );
}

function Settings({ cfg, state }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const save = (p) => setDoc('agent/config', { ...p, updatedAt: Date.now() }, true).then(() => toast('اتحفظ ✓', 'success'));
  return (
    <div className="card stack sm">
      <div className="card-title">⚙️ إعدادات المساعد</div>
      <label className="row gap"><input type="checkbox" checked={cfg.morningOn !== false} onChange={(e) => save({ morningOn: e.target.checked })} />
        <span className="grow">إشعار اقتراح الصبح الساعة</span>
        <select value={cfg.morningHour ?? 9} onChange={(e) => save({ morningHour: Number(e.target.value) })} style={{ width: 90 }}>
          {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{h}:00</option>)}
        </select>
      </label>
      <label className="row gap"><input type="checkbox" checked={!!cfg.autoPublish} onChange={(e) => save({ autoPublish: e.target.checked })} />
        <span className="grow">انشر تلقائياً من غير ما أراجع <span className="muted small">(بس لو كل الأسئلة اتأكد منها)</span> — الميعاد بعد</span>
        <select value={cfg.autoDueDays ?? 2} onChange={(e) => save({ autoDueDays: Number(e.target.value) })} style={{ width: 90 }}>
          {[1, 2, 3, 5, 7].map((d) => <option key={d} value={d}>{n(d)} يوم</option>)}
        </select>
      </label>
      <label className="row gap"><input type="checkbox" checked={cfg.search !== false} onChange={(e) => save({ search: e.target.checked })} />
        <span className="grow">يدوّر على النت قبل ما يكتب <span className="muted small">(لو الباقة مش بتسمح بيكمّل من غيره)</span></span></label>
      <div className="small muted">الموديل: <code dir="ltr">{cfg.model}</code>
        <button className="btn sm ghost" disabled={busy} onClick={async () => { setBusy(true); try { await save({ model: await pickModel(cfg.key) }); } catch (e) { toast(e.message, 'danger'); } setBusy(false); }}>حدّث لأحدث موديل</button>
      </div>
      <div className="small muted">المنهج: خلّصتوا {n((state.done || []).length)} من {n(CURRICULUM.length)} درس
        {(state.done || []).length > 0 && <button className="btn sm ghost" onClick={() => setDoc('agent/state', { done: (state.done || []).slice(0, -1) }, true)}>رجّع آخر درس</button>}
      </div>
      <button className="btn sm danger ghost" onClick={() => { if (confirm('تمسح مفتاح Gemini؟')) setDoc('agent/config', { key: null }, true); }}>امسح المفتاح</button>
    </div>
  );
}

// تسجيل صوت → base64 (Gemini بيفهم العامية المصرية من الصوت مباشرة)
function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const r = useRef(null);
  const supported = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);
  useEffect(() => () => r.current?.stream.getTracks().forEach((t) => t.stop()), []);

  const start = async () => {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { throw new Error('المايك مقفول — اسمح للموقع يستخدم المايك من إعدادات المتصفح'); }
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.start();
    r.current = { mr, stream, chunks };
    setSeconds(0); setRecording(true);
  };
  const stop = () => new Promise((resolve) => {
    const { mr, stream, chunks } = r.current;
    mr.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      setRecording(false);
      resolve({ data: btoa(bin), mime: (mr.mimeType || 'audio/webm').split(';')[0] });
    };
    mr.stop();
  });
  return { supported, recording, seconds, start, stop };
}
