// ───────────────── ملعب بايثون: ملفات، مدخلات، رسم بالسلحفاة، خطوة بخطوة ─────────────────
import { useEffect, useMemo, useRef, useState } from 'react';
import { celebrate, sfx } from '../../lib/delight.js';
import { useGames, saveGames } from '../../lib/games.js';
import ErrorExplain from '../../components/ErrorExplain.jsx';
import { parseError } from '../../lib/pyErrors.js';
import { warmPython, pythonSavedOffline } from '../../lib/offline.js';
import CodeEditor from '../../components/CodeEditor.jsx';
import Icon from '../../components/Icon.jsx';
import Tyko from '../../components/Tyko.jsx';
import { preloadPython, runCode } from '../../lib/runner.js';
import { n, relTime } from '../../lib/time.js';
import { useCollection } from '../../lib/hooks.js';
import { updateDoc } from '../../backend/index.js';
import { sendShare, MAX_NOTE, PG_KEY, confirmReplace } from '../../lib/shares.js';
import { Modal, useToast } from '../../components/ui.jsx';

const MAIN = 'main.py';
const FILE_RE = /^[A-Za-z_][A-Za-z0-9_]{0,40}\.py$/;
const MAX_FILES = 8;

// كل مثال: كود main.py، وممكن مدخلات أو ملفات زيادة
export const EXAMPLES = {
  'جدول الضرب': { code: 'for i in range(1, 6):\n    print(f"{i} x 7 = {i * 7}")\n' },
  'دالة': { code: 'def greet(name):\n    return "أهلاً يا " + name\n\nprint(greet("Tyko"))\n' },
  'كلاس': { code: 'class Dog:\n    def __init__(self, name):\n        self.name = name\n\n    def bark(self):\n        return self.name + " says Woof!"\n\nd = Dog("Rex")\nprint(d.bark())\n' },
  'Lists': { code: 'nums = [5, 3, 8, 1]\nnums.sort()\nprint(nums)\nprint(sum(nums), max(nums))\n' },
  '⌨️ input': {
    code: 'name = input("اسمك إيه؟ ")\nage = int(input("عندك كام سنة؟ "))\n\nprint("أهلاً يا", name)\nprint("بعد ٥ سنين هيبقى عندك", age + 5)\n',
    stdin: 'Sara\n16',
  },
  '🐢 رسم': {
    code: 'import turtle\n\nt = turtle.Turtle()\nturtle.bgcolor("#0b1020")\ncolors = ["#7CFF4F", "#43B9F5", "#FFAA52", "#FF5C8A"]\n\nfor i in range(60):\n    t.color(colors[i % 4])\n    t.forward(i * 4)\n    t.left(91)\n\nturtle.done()\n',
  },
  '⭐ نجمة': {
    code: 'from turtle import *\n\nbgcolor("black")\ncolor("gold", "orange")\nbegin_fill()\nfor _ in range(5):\n    forward(200)\n    right(144)\nend_fill()\n\npenup()\ngoto(60, -60)\ncolor("white")\nwrite("Tyko ⭐", font=("Arial", 16))\n',
  },
  '📁 ملفين': {
    code: 'from helpers import area, greet\n\nprint(greet("Tyko"))\nprint("مساحة الدايرة:", area(3))\n',
    files: { 'helpers.py': 'PI = 3.14\n\ndef area(r):\n    return round(PI * r * r, 2)\n\ndef greet(name):\n    return "أهلاً يا " + name + " 👋"\n' },
  },
};

const HI = '(hi|hello|hey|اهلا|أهلا|ازيك|إزيك|سلام|مرحبا|صباح)';
const GREET_TYKO = new RegExp(`${HI}[^\\n]*(tyko|تايكو)|(tyko|تايكو)[^\\n]*${HI}`, 'i');

// سر import this — نسخة مصري من «حكمة بايثون»
const ZEN = [
  'الكود الحلو أحسن من الكود الوحش.',
  'الواضح أحسن من «هو أنا هفهمه بعدين».',
  'البسيط أحسن من المعقّد… والمعقّد أحسن من المتلخبط.',
  'سطر مقروء أحسن من سطر ذكي محدش فاهمه.',
  'الـ error ما بيسكتش… إلا لو إنت سكّته بقصد.',
  'لو شاكك، ما تخمّنش — جرّب وشغّل.',
  'دلوقتي أحسن من مفيش… بس «دلوقتي حالاً من غير تفكير» ساعات أوحش.',
  'لو مش عارف تشرح الكود بتاعك لصاحبك، يبقى الكود محتاج يتبسّط.',
];

function Secret({ id, onClose }) {
  if (id === 'antigravity') return <div className="tyko-fly" onAnimationEnd={onClose}><Tyko mood="laughing" size={90} /></div>;
  return (
    <div className="card secret-card">
      <div className="row gap">
        <Tyko mood={id === 'zen' ? 'cool' : 'laughing'} size={64} />
        <div className="grow">
          <b>{id === 'zen' ? '🤫 لقيت سر بايثون!' : '👋 تايكو بيسلّم عليك!'}</b>
          <div className="small muted">{id === 'zen' ? 'حكمة بايثون… بالمصري' : 'أخيراً حد بيكلّمني 🥹 أنا كمان بحبك يا صاحبي'}</div>
        </div>
        <button className="icon-btn" onClick={onClose} title="قفل">✕</button>
      </div>
      {id === 'zen' && <ol className="zen">{ZEN.map((z) => <li key={z}>{z}</li>)}</ol>}
      <div className="small text-success">🏅 شارة سرية — هتلاقيها في صفحة «أنا»</div>
    </div>
  );
}

// «الملعب متحفظ على جهازك» — يبان بس لما الـ service worker شغال (على الموقع الحقيقي)
function OfflineBadge({ offline }) {
  const [saved, setSaved] = useState(null);
  useEffect(() => {
    if (!navigator.serviceWorker?.controller) return;
    let stop = false;
    warmPython();
    const check = () => pythonSavedOffline().then((ok) => { if (stop) return; setSaved(ok); if (!ok) setTimeout(check, 4000); });
    check();
    return () => { stop = true; };
  }, []);
  if (saved === null) return null;
  return saved
    ? <span className="small text-success">✈️ متحفظ على جهازك — يشتغل من غير نت</span>
    : <span className="small muted">{offline ? '📴 لازم تفتح الملعب مرة وإنت على النت عشان يتحفظ' : '⏳ بيتحفظ على جهازك عشان يشتغل من غير نت…'}</span>;
}

// ───── الملفات (main.py + أي ملفات تانية) ─────
const FKEY = PG_KEY;
function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(FKEY));
    if (s?.files && typeof s.files[MAIN] === 'string') return { files: s.files, active: s.files[s.active] != null ? s.active : MAIN, stdin: s.stdin || '' };
  } catch { /* نبدأ من جديد */ }
  // النسخة القديمة كانت ملف واحد في pc-playground
  return { files: { [MAIN]: localStorage.getItem('pc-playground') || EXAMPLES['جدول الضرب'].code }, active: MAIN, stdin: '' };
}

function FileTabs({ files, active, onPick, onAdd, onRemove }) {
  return (
    <div className="pg-tabs" dir="ltr" role="tablist" aria-label="الملفات">
      {Object.keys(files).map((f) => (
        <div key={f} className={'pg-tab' + (f === active ? ' on' : '')}>
          <button role="tab" aria-selected={f === active} onClick={() => onPick(f)}>🐍 {f}</button>
          {f !== MAIN && <button className="pg-x" onClick={() => onRemove(f)} aria-label={'امسح ' + f} title="امسح الملف">×</button>}
        </div>
      ))}
      {Object.keys(files).length < MAX_FILES && <button className="pg-tab pg-add" onClick={onAdd} title="ملف جديد">+ ملف</button>}
    </div>
  );
}

// ───── 🐢 رسم أوامر turtle على canvas ─────
const SIZE = 420;
function TurtleCanvas({ ops }) {
  const ref = useRef(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = SIZE * dpr; c.height = SIZE * dpr;
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // الخلفية: آخر bgcolor (زي turtle الحقيقي، الخلفية مش بتغطي الرسم)
    const bg = ops.filter((o) => o[0] === 'bg').at(-1)?.[1] || '#ffffff';
    // نصغّر الرسمة لو خارجة برّه المساحة — نقطة (0,0) في النص دايماً
    let m = 1;
    for (const o of ops) {
      if (o[0] === 'line') m = Math.max(m, Math.abs(o[1]), Math.abs(o[2]), Math.abs(o[3]), Math.abs(o[4]));
      else if (o[0] === 'dot' || o[0] === 'text') m = Math.max(m, Math.abs(o[1]), Math.abs(o[2]));
      else if (o[0] === 'fill') for (const [x, y] of o[1]) m = Math.max(m, Math.abs(x), Math.abs(y));
    }
    const k = Math.min(1, (SIZE / 2 - 16) / m);
    const X = (x) => SIZE / 2 + x * k;
    const Y = (y) => SIZE / 2 - y * k; // y لفوق في turtle
    const paintBg = () => { g.fillStyle = bg; g.fillRect(0, 0, SIZE, SIZE); };
    const draw = (o) => {
      const [t] = o;
      if (t === 'line') {
        g.strokeStyle = o[5]; g.lineWidth = Math.max(1, o[6] * Math.max(k, .5)); g.lineCap = 'round';
        g.beginPath(); g.moveTo(X(o[1]), Y(o[2])); g.lineTo(X(o[3]), Y(o[4])); g.stroke();
      } else if (t === 'dot') {
        g.fillStyle = o[4]; g.beginPath(); g.arc(X(o[1]), Y(o[2]), Math.max(1, o[3] * k / 2), 0, Math.PI * 2); g.fill();
      } else if (t === 'fill') {
        g.fillStyle = o[2]; g.beginPath(); o[1].forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.closePath(); g.fill();
      } else if (t === 'text') {
        g.fillStyle = o[4]; g.font = `${Math.max(8, o[5] * Math.max(k, .6))}px system-ui, sans-serif`; g.textBaseline = 'bottom'; g.fillText(o[3], X(o[1]), Y(o[2]));
      } else if (t === 'clear') paintBg();
    };
    paintBg();
    setDone(false);
    // بنرسمها قدامك بالتدريج (~١.٥ ثانية) زي السلحفاة الحقيقية
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const per = reduce ? ops.length : Math.max(1, Math.ceil(ops.length / 90));
    let i = 0, raf = 0;
    const tick = () => {
      const end = Math.min(ops.length, i + per);
      for (; i < end; i++) draw(ops[i]);
      if (i < ops.length) raf = requestAnimationFrame(tick); else setDone(true);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [ops]);

  const save = () => { const a = document.createElement('a'); a.download = 'tyko-drawing.png'; a.href = ref.current.toDataURL('image/png'); a.click(); };
  return (
    <div className="turtle-box">
      <div className="console-head"><span>🐢 Turtle</span>{done && <button className="link-btn small" onClick={save}>⬇️ احفظ الصورة</button>}</div>
      <canvas ref={ref} className="turtle-canvas" style={{ aspectRatio: '1 / 1' }} aria-label="الرسمة" role="img" />
    </div>
  );
}

// ───── 👣 خطوة بخطوة ─────
function StepPlayer({ res, step, setStep, onClose }) {
  const trace = res.trace;
  const [auto, setAuto] = useState(false);
  useEffect(() => {
    if (!auto) return;
    if (step >= trace.length - 1) { setAuto(false); return; }
    const t = setTimeout(() => setStep(step + 1), 650);
    return () => clearTimeout(t);
  }, [auto, step, trace.length, setStep]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('.cm-editor, input, textarea')) return;
      if (e.key === 'ArrowLeft') setStep(Math.min(trace.length - 1, step + 1)); // RTL: الشمال = اللي بعده
      if (e.key === 'ArrowRight') setStep(Math.max(0, step - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  if (!trace.length) return <div className="card small muted">مفيش سطور اتنفذت في main.py 🤔</div>;
  const s = trace[step];
  const prev = trace[step - 1];
  const vars = Object.entries(s.vars);
  const outSoFar = (res.stdoutFull || '').slice(0, s.out);
  const last = step === trace.length - 1;
  return (
    <div className="card step-player">
      <div className="row gap wrap between">
        <b>👣 خطوة {n(step + 1)} من {n(trace.length)}{res.traceCut ? '+' : ''}</b>
        <span className="small muted">هيتنفّذ دلوقتي: سطر {n(s.line)}{s.fn && <> جوه <bdi dir="ltr" className="code-run">{s.fn}()</bdi></>}</span>
        <button className="icon-btn" onClick={onClose} aria-label="اقفل خطوة بخطوة">✕</button>
      </div>
      <div className="row gap step-controls">
        <button className="btn ghost sm" disabled={step === 0} onClick={() => { setAuto(false); setStep(step - 1); }}>→ قبلها</button>
        <button className="btn ghost sm" onClick={() => (last ? setStep(0) : setAuto(!auto))}>{last ? '↺ من الأول' : auto ? '⏸ وقّف' : '▶ شغّل لوحده'}</button>
        <button className="btn primary sm" disabled={last} onClick={() => { setAuto(false); setStep(step + 1); }}>بعدها ←</button>
      </div>
      <input type="range" min={0} max={trace.length - 1} value={step} onChange={(e) => { setAuto(false); setStep(Number(e.target.value)); }} aria-label="الخطوة" dir="ltr" className="grow" />
      <div className="step-grid">
        <div>
          <div className="small muted">المتغيرات {s.fn ? `(جوه ${s.fn})` : ''}</div>
          {vars.length ? (
            <table className="vars" dir="ltr">
              <tbody>
                {vars.map(([k, v]) => {
                  const changed = prev && prev.fn === s.fn && prev.vars[k] !== v;
                  return <tr key={k} className={changed ? 'changed' : ''}><td>{k}</td><td>{v}</td></tr>;
                })}
              </tbody>
            </table>
          ) : <div className="small muted">لسه مفيش متغيرات</div>}
        </div>
        <div>
          <div className="small muted">اللي اتطبع لحد دلوقتي</div>
          <pre className="step-out" dir="ltr">{outSoFar || ' '}</pre>
        </div>
      </div>
      {res.traceCut && <div className="small muted">✂️ عرضنا أول {n(trace.length)} خطوة بس — الكود فيه loop طويلة</div>}
    </div>
  );
}

// ───── 📤 ابعت للكوتش ─────
function SendToCoach({ open, onClose, profile, files, stdin, error }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const send = async () => {
    setBusy(true);
    try {
      await sendShare(profile, { files, stdin, error, note });
      toast('اتبعت للكوتش ✓ هيوصلك إشعار لما يرد', 'success');
      setNote(''); onClose();
    } catch (e) { toast('مقدرناش نبعت 😕 ' + (e.code || e.message), 'danger'); }
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={onClose} title="📤 ابعت الكود للكوتش"
      actions={<>
        <button className="btn ghost" onClick={onClose}>إلغاء</button>
        <button className="btn primary" disabled={busy} onClick={send}><Icon name="send" size={16} />{busy ? 'بيتبعت…' : 'ابعت'}</button>
      </>}>
      <div className="stack sm">
        <div className="small muted">هيتبعت: {Object.keys(files).map((f) => <bdi key={f} dir="ltr" className="code-run" style={{ marginInlineEnd: 6 }}>{f}</bdi>)}{error ? ' + الـ error اللي طلعلك' : ''}</div>
        <label htmlFor="share-note" className="small"><b>عاوز تسأله عن إيه؟</b> (اختياري)</label>
        <textarea id="share-note" rows={3} maxLength={MAX_NOTE} value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً: مش فاهم ليه الناتج طالع غلط في آخر سطر" />
      </div>
    </Modal>
  );
}

function MyShares({ uid, onOpen }) {
  const list = useCollection(uid ? 'shares' : null, [['uid', '==', uid]]);
  if (!list?.length) return null;
  const items = [...list].sort((a, b) => (b.replyAt || b.at) - (a.replyAt || a.at)).slice(0, 5);
  return (
    <details className="card my-shares" open={items.some((s) => s.reply && !s.replySeen)}>
      <summary><b>📬 الأكواد اللي بعتها للكوتش</b> <span className="small muted">({n(list.length)})</span></summary>
      <div className="stack sm">
        {items.map((s) => (
          <div key={s.id} className={'share-item' + (s.reply && !s.replySeen ? ' fresh' : '')}>
            <div className="row gap wrap">
              <span className="small muted grow">{relTime(s.at)} · {s.note || (s.files?.['main.py'] || '').split('\n')[0]}</span>
              <button className="link-btn small" onClick={() => onOpen(s)}>افتحه في الملعب</button>
            </div>
            {s.reply
              ? <div className="share-reply"><Tyko mood="happy" size={28} /><div className="grow"><b className="small">💬 رد الكوتش:</b><div>{s.reply}</div></div>
                  {!s.replySeen && <button className="btn sm ghost" onClick={() => updateDoc('shares/' + s.id, { replySeen: true }).catch(console.warn)}>تمام 👍</button>}</div>
              : <div className="small muted">⏳ لسه مستني رد الكوتش</div>}
          </div>
        ))}
      </div>
    </details>
  );
}

export default function Playground({ profile, offline = false }) {
  const [secret, setSecret] = useState(null); // 'zen' | 'antigravity' | 'hello'
  const games = useGames(profile?.id);
  const init = useMemo(loadState, []);
  const [files, setFiles] = useState(init.files);
  const [active, setActive] = useState(init.active);
  // input() تفاعلي زي VS Code: بنشغّل، ولو البرنامج طلب input نسأل في الـ console ونعيد التشغيل بالإجابات (بنفس الـ seed)
  const sess = useRef({ answers: [], seed: 0, trace: false, files: {} });
  const [typed, setTyped] = useState('');
  const inRef = useRef(null);
  const [res, setRes] = useState(null);
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [sharing, setSharing] = useState(false);
  const canShare = !offline && profile?.role === 'student';
  const code = files[active] ?? '';
  const main = files[MAIN];
  const tracing = !!res?.trace;

  useEffect(() => { preloadPython().catch(() => {}); }, []);
  useEffect(() => {
    const t = setTimeout(() => { try { localStorage.setItem(FKEY, JSON.stringify({ files, active })); } catch { /* مليان */ } }, 400);
    return () => clearTimeout(t);
  }, [files, active]);

  const setCode = (v) => {
    if (v === files[active]) return; // تغيير تاب/قيمة من برّه — مش تعديل من الطالب
    setFiles((f) => ({ ...f, [active]: v }));
    if (tracing) setRes(null); // الكود اتغير — الخطوات القديمة مبقتش صح
  };
  const found = (id) => {
    setSecret(id);
    if (games && !games.secrets?.[id]) { celebrate('secret'); saveGames(profile.id, { secrets: { [id]: Date.now() } }).catch(console.warn); }
    else sfx('secret');
  };
  const loadExample = (ex) => {
    setFiles((f) => ({ ...f, [MAIN]: ex.code, ...(ex.files || {}) }));
    setActive(MAIN);
    setRes(null);
  };
  const addFile = () => {
    const name = (window.prompt('اسم الملف الجديد (إنجليزي، وينتهي بـ .py)', 'helpers.py') || '').trim();
    if (!name) return;
    const f = name.endsWith('.py') ? name : name + '.py';
    if (!FILE_RE.test(f)) return window.alert('الاسم لازم يبقى حروف إنجليزي وأرقام و _ بس، ويبدأ بحرف — زي helpers.py');
    if (files[f] != null) { setActive(f); return; }
    setFiles({ ...files, [f]: `# ${f}\n# استخدمه في main.py كده:  from ${f.slice(0, -3)} import ...\n\ndef hello():\n    return "أهلاً من ${f}"\n` });
    setActive(f);
  };
  const removeFile = (f) => {
    if (!window.confirm(`تمسح ${f}؟`)) return;
    const { [f]: _gone, ...rest } = files;
    setFiles(rest);
    if (active === f) setActive(MAIN);
  };

  const run = async (trace = false) => {
    setSecret(null);
    // import antigravity بيحاول يفتح المتصفح — بدل كده تايكو يطير
    if (/^\s*import\s+antigravity\s*$/m.test(main)) { setRes({ stdout: '🚀 ...', error: null, ms: 0 }); found('antigravity'); return; }
    sess.current = { answers: [], seed: Math.floor(Math.random() * 1e9), trace, files: { ...files } };
    setRes(null);
    await exec();
  };
  // تشغيل (أو إعادة تشغيل بعد ما الطالب يكتب قيمة لـ input)
  const exec = async () => {
    const { answers, seed, trace, files: fs } = sess.current;
    setRunning(true);
    const t0 = performance.now();
    const others = Object.fromEntries(Object.entries(fs).filter(([k]) => k !== MAIN));
    const r = await runCode(fs[MAIN], [], trace ? 15000 : 10000, { stdin: answers, interactive: true, seed, files: others, trace });
    setRunning(false);
    if (r.needInput) {
      setRes({ ...r, trace: null, waiting: true, ms: Math.round(performance.now() - t0), files: fs });
      setTyped('');
      return;
    }
    setRes({ ...r, ms: Math.round(performance.now() - t0), files: fs });
    if (trace) { setStep(0); setActive(MAIN); }
    if (/^\s*import\s+this\s*$/m.test(fs[MAIN])) found('zen');
    else if (!r.error && GREET_TYKO.test(r.stdout || '')) found('hello');
  };
  const answer = (e) => {
    e.preventDefault();
    if (running) return;
    sess.current.answers = [...sess.current.answers, typed];
    // نعرض اللي اتكتب على طول لحد ما إعادة التشغيل تخلص
    setRes((x) => ({ ...x, stdout: (x.stdout || '') + typed + '\n', waiting: false }));
    exec();
  };
  const stop = () => setRes((x) => ({ ...x, waiting: false, stdout: (x.stdout || '') + '\n', stopped: true }));

  // الـ error ممكن يبقى في ملف تاني: «(سطر 2 في helpers.py)»
  const errFile = res?.error ? (parseError(res.error).file || MAIN) : null;
  const errCode = errFile ? (res.files?.[errFile] ?? '') : '';
  const stepLine = tracing && active === MAIN ? res.trace[step]?.line : null;

  return (
    <div className="stack sm">
      <div className="chips">
        {Object.entries(EXAMPLES).map(([k, v]) => <button key={k} className="chip" onClick={() => loadExample(v)}>{k}</button>)}
      </div>
      <FileTabs files={files} active={active} onPick={setActive} onAdd={addFile} onRemove={removeFile} />
      <CodeEditor value={code} onChange={setCode} assist highlight={stepLine} />
      <div className="row gap wrap">
        <button className="btn primary" disabled={running} onClick={() => run(false)}><Icon name="play" size={16} />{running && !res ? 'بيشغّل… (أول مرة بتاخد شوية)' : 'شغّل'}</button>
        <button className="btn ghost" disabled={running} onClick={() => run(true)}>👣 خطوة بخطوة</button>
        <button className="btn ghost sm" onClick={() => { setCode(''); setRes(null); }}>فاضي</button>
        {canShare && <button className="btn ghost sm" onClick={() => setSharing(true)}><Icon name="send" size={14} />ابعت للكوتش</button>}
        <span className="small muted">الكود بيتحفظ لوحده · اكتب <code dir="ltr">for</code> أو <code dir="ltr">def</code> واختار من القايمة</span>
        <OfflineBadge offline={offline} />
      </div>
      {secret && <Secret id={secret} onClose={() => setSecret(null)} />}
      {tracing && <StepPlayer res={res} step={step} setStep={setStep} onClose={() => setRes({ ...res, trace: null })} />}
      {!tracing && (
        <div className="console">
          <div className="console-head"><span>Terminal</span>{res?.waiting ? <button className="link-btn small" onClick={stop}>⏹ وقّف</button> : res && !running && <span className="muted">{n(res.ms)}ms</span>}</div>
          <pre dir="ltr" onClick={() => inRef.current?.focus()}>
            {res ? (res.stdout || (res.waiting || running || res.error ? '' : res.turtle ? '🐢 الرسمة تحت 👇' : '(مفيش حاجة اتطبعت — استخدم print)')) : running ? '' : 'دوس «شغّل» وشوف النتيجة هنا'}
            {res?.waiting && (
              <form className="term-in" onSubmit={answer}>
                <input ref={inRef} autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} dir="auto" spellCheck={false} autoComplete="off" autoCapitalize="off" enterKeyHint="send" aria-label="اكتب القيمة واضغط Enter" />
              </form>
            )}
            {res?.stopped && <span className="term-stopped">⏹ البرنامج اتوقف</span>}
          </pre>
          {res?.waiting && <div className="term-hint">⌨️ البرنامج مستنيك تكتب — اكتب واضغط Enter</div>}
          {res?.error && <pre className="err" dir="ltr">{res.error}</pre>}
        </div>
      )}
      {res?.turtle && !tracing && <TurtleCanvas ops={res.turtle} />}
      {res?.error && <ErrorExplain error={res.error} code={errCode} file={errFile !== MAIN ? errFile : null} />}
      {canShare && <SendToCoach open={sharing} onClose={() => setSharing(false)} profile={profile} files={files} stdin={sess.current.answers.join('\n')} error={res?.error && res.files?.[MAIN] === main ? res.error : null} />}
      {canShare && <MyShares uid={profile.id} onOpen={(s) => { if (!confirmReplace()) return; setFiles({ [MAIN]: '', ...s.files }); setActive(MAIN); setRes(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />}
    </div>
  );
}
