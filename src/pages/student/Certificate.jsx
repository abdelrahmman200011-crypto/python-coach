// 🎓 شهادة إتمام أكاديمية تايكو — بالإنجليزي، بألوان المنصة (أسود + نيون)
// بتتطبع أو تتحفظ PDF من المتصفح (window.print). الطالب لازم يكتب اسمه بالإنجليزي الأول.
import { useEffect, useMemo, useState } from 'react';
import { useDoc, useCollection } from '../../lib/hooks.js';
import { pushNotify, appLink } from '../../lib/notify.js';
import { updateDoc, setDoc, getDoc } from '../../backend/index.js';
import { useStudentData } from '../../lib/studentData.js';
import { computeStats } from '../../lib/stats.js';
import { useGames, gameBadges, useAllBugs, useAllRooms } from '../../lib/games.js';
import { Spinner, Avatar, useToast } from '../../components/ui.jsx';
import { Logo, Seal, Watermark } from '../../components/Brand.jsx';

// خط Sora — بنحمّله في صفحة الشهادة بس
const FONTS = 'https://fonts.googleapis.com/css2?family=Sora:wght@300;400;600;800&display=swap';
function useCertFonts() {
  useEffect(() => {
    if (document.getElementById('cert-fonts')) return;
    const l = document.createElement('link');
    l.id = 'cert-fonts'; l.rel = 'stylesheet'; l.href = FONTS;
    document.head.appendChild(l);
  }, []);
}

// اسم إنجليزي: حروف ومسافات و . ' - بس
export const EN_NAME = /^[A-Za-z][A-Za-z .'-]{1,58}[A-Za-z.]$/;
// كيبوردات الموبايل (خصوصاً العربي) بتدخّل حروف مخفية (علامات اتجاه، مسافة خاصة، ’ بدل ') — بننضّفها قبل الفحص
export const cleanName = (s) => String(s || '')
  .normalize('NFKC')
  .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u061C\u00AD]/g, '')
  .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
  .replace(/[\u2018\u2019\u02BC`\u00B4]/g, "'")
  .replace(/[\u2010-\u2015]/g, '-')
  .trim().replace(/\s+/g, ' ');
// رسالة مفهومة بالظبط إيه الغلط (بدل رسالة عامة)
export function nameProblem(name, done) {
  if (!name) return '';
  if (/[\u0600-\u06FF]/.test(name)) return 'إنت كاتب بالعربي — حوّل الكيبورد للإنجليزي واكتب اسمك (مثلاً: Sara Ahmed).';
  if (/\d/.test(name)) return 'شيل الأرقام من الاسم.';
  const bad = [...new Set([...name].filter((c) => !/[A-Za-z .'-]/.test(c)))];
  if (bad.length) return `الحروف دي مش مسموحة في الاسم: ${bad.map((c) => '«' + c + '»').join(' ')}`;
  if (!done) return ''; // لسه بيكتب — مانزعجوش
  if (name.length < 3) return 'الاسم قصير أوي — اكتب اسمك كامل.';
  if (!EN_NAME.test(name)) return 'الاسم لازم يبدأ وينتهي بحرف إنجليزي.';
  return '';
}

const grade = (avg) => (avg == null ? null : avg >= 90 ? 'Excellent' : avg >= 80 ? 'Very Good' : avg >= 65 ? 'Good' : 'Pass');
const fmt = (x) => Number(x || 0).toLocaleString('en-US');
// رقم شهادة ثابت لكل طالب (من الـ uid) — TYA-2026-4F7K2Q
function certNo(uid, year) {
  let h = 2166136261;
  for (const c of uid) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return `TYA-${year}-${h.toString(36).toUpperCase().padStart(6, '0').slice(0, 6)}`;
}

// الشهادة نفسها (تصميم A — داكن نيون). كل المقاسات بـ cqw عشان تتظبط على أي عرض وفي الطباعة
export function CertificateView({ name, instructor, grade: g, stats, date, no }) {
  return (
    <div className="cert-scroll">
      <div className="certificate" dir="ltr" lang="en">
        <Watermark />
        <div className="cert-frame" /><div className="cert-frame2" />
        <span className="cert-brk tl">{'{'}</span><span className="cert-brk tr">{'}'}</span>
        <span className="cert-brk bl">{'{'}</span><span className="cert-brk br">{'}'}</span>
        <div className="cert-no">CERTIFICATE ID · {no}</div>
        <div className="cert-content">
          <Logo size={46} className="cert-logo" />
          <div className="cert-eyebrow">CERTIFICATE OF COMPLETION</div>
          <h1 className="cert-title">PYTHON PROGRAMMING</h1>
          <div className="cert-sub">This is to certify that</div>
          <div className="cert-name">{name}</div>
          <div className="cert-line" />
          <p className="cert-body">
            has successfully completed the <b>Python Programming</b> hands-on training program at Tyko Academy,
            passing its exams, coding tasks and challenges{g ? <> with an overall grade of <b>{g}</b></> : null}.
          </p>
          <div className="cert-stats">
            {stats.map(([l, v]) => <div key={l} className="cert-stat"><b>{v}</b><span>{l}</span></div>)}
          </div>
          <div className="cert-foot">
            <div className="cert-sig"><div className="v">{instructor}</div><div className="l" /><small>Lead Instructor</small></div>
            <Seal size={122} className="cert-seal" />
            <div className="cert-sig"><div className="v">{date}</div><div className="l" /><small>Date of Issue</small></div>
          </div>
        </div>
      </div>
    </div>
  );
}

// فورم الاسم بالإنجليزي (للطالب، ولاسم الكوتش في التوقيع)
function EnNameForm({ initial = '', title, hint, onSave, saveLabel = 'احفظ', confirmMsg }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false); // خرج من الخانة أو داس حفظ
  const name = cleanName(v);
  const ok = EN_NAME.test(name);
  const problem = nameProblem(name, done);
  const save = async (e) => {
    e.preventDefault(); setDone(true); if (!ok) return;
    if (confirmMsg && !window.confirm(confirmMsg(name))) return;
    setBusy(true); try { await onSave(name); } finally { setBusy(false); } };
  return (
    <form className="card stack sm cert-name-form" onSubmit={save}>
      <b>{title}</b>
      <p className="small muted" style={{ margin: 0 }}>{hint}</p>
      <input dir="ltr" lang="en" autoComplete="name" maxLength={60} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => setDone(true)} autoCapitalize="words" autoCorrect="off" spellCheck={false} placeholder="Sara Ahmed" aria-label="الاسم بالإنجليزي" />
      {problem && <span className="small" role="alert" style={{ color: 'var(--danger)' }}>{problem}</span>}
      {ok && name !== v && <span className="small muted" dir="ltr">✓ {name}</span>}
      <div className="row gap"><button className="btn primary" disabled={busy}>{busy ? 'لحظة…' : saveLabel}</button></div>
    </form>
  );
}

// الطالب كتب اسمه غلط ← يبعت طلب للكوتش
function NameRequest({ me, onClose }) {
  const toast = useToast();
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    const note = v.trim();
    if (!note) return;
    setBusy(true);
    try {
      await updateDoc('users/' + me.id, { nameEnReq: note.slice(0, 300) });
      const app = await getDoc('settings/app').catch(() => null);
      await pushNotify(app?.coachTopic, {
        title: `✋ ${me.name || 'طالب'} عاوز يعدّل اسمه في الشهادة`,
        message: note.slice(0, 140), click: appLink('certificate'), tags: ['pencil2'],
      }).catch(() => {});
      toast('الطلب وصل للكوتش ✓', 'success'); onClose();
    } catch (err) { toast('مقدرناش نبعت: ' + err.message, 'danger'); }
    setBusy(false);
  };
  return (
    <form className="card stack sm cert-name-form no-print" onSubmit={send}>
      <b>✋ طلب تعديل الاسم</b>
      <p className="small muted" style={{ margin: 0 }}>الاسم بيتكتب مرة واحدة بس. اكتب للكوتش إيه الغلط والاسم الصح، ولما يوافق هتقدر تعدّله مرة.</p>
      <textarea rows={3} maxLength={300} value={v} onChange={(e) => setV(e.target.value)} placeholder="مثلاً: كتبت Sara Ahmd والصح Sara Ahmed" />
      <div className="row gap">
        <button className="btn primary" disabled={busy || !v.trim()}>{busy ? 'لحظة…' : 'ابعت للكوتش'}</button>
        <button type="button" className="btn ghost" onClick={onClose}>إلغاء</button>
      </div>
    </form>
  );
}

const today = () => new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

export default function Certificate({ profile }) {
  useCertFonts();
  const toast = useToast();
  const [savedName, setSavedName] = useState(null);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const me = useDoc('users/' + profile.id); // live: عشان موافقة الكوتش تظهر على طول
  const d = useStudentData(profile);
  const s = useMemo(() => (d ? computeStats(d) : null), [d]);
  const games = useGames(profile.id);
  const app = useDoc('settings/app');
  const BUGS = useAllBugs();
  const ROOMS = useAllRooms();
  if (!s || games === undefined || app === undefined || !BUGS || !ROOMS || me === undefined) return <Spinner />;

  const nameEn = savedName || me?.nameEn || profile.nameEn;
  const unlocked = !!me?.nameEnUnlock;
  const saveName = async (n) => {
    try {
      await updateDoc('users/' + profile.id, { nameEn: n, nameEnUnlock: false, nameEnReq: null });
      setSavedName(n); setEditing(false); toast('اتحفظ ✓', 'success');
    } catch (e) { toast('مقدرناش نحفظ: ' + e.message, 'danger'); }
  };
  const back = <button className="link-btn" onClick={() => window.history.back()}>→ رجوع</button>;

  if (!nameEn || (editing && unlocked)) {
    return (
      <div className="stack">
        <div className="row gap no-print">{back}</div>
        <EnNameForm
          initial={nameEn || ''}
          title="🎓 اكتب اسمك بالإنجليزي"
          hint="الشهادة بالإنجليزي، فاكتب اسمك زي ما عاوزه يظهر عليها بالظبط (مثلاً: Sara Ahmed)."
          saveLabel="طلّع الشهادة"
          confirmMsg={(n) => `اسمك هيتكتب في الشهادة كده:\n\n${n}\n\nمتأكد إنه صح؟ مش هتقدر تغيّره تاني غير بموافقة الكوتش.`}
          onSave={saveName}
        />
      </div>
    );
  }

  const bugs = BUGS.filter((b) => games?.bugs?.[b.id]).length;
  const rooms = ROOMS.filter((r) => games?.escape?.[r.id]?.doneAt).length;
  const badges = s.badges.filter((b) => b.earned).length + gameBadges(games, ROOMS).filter((b) => b.earned).length;
  const stats = [
    ['Exams', fmt(s.exams)],
    s.avg != null && ['Avg Score', fmt(s.avg) + '%'],
    ['Tasks', fmt(s.tasks)],
    ['Challenges', `${bugs}/${BUGS.length}`],
    ['Escape Rooms', `${rooms}/${ROOMS.length}`],
    ['Points', fmt(s.points)],
    ['Badges', fmt(badges)],
  ].filter(Boolean);

  return (
    <div className="stack">
      <div className="row gap wrap no-print">
        {back}
        <div className="grow" />
        {unlocked ? <button className="btn ghost" onClick={() => setEditing(true)}>✏️ عدّل اسمك (الكوتش وافق)</button>
          : me?.nameEnReq ? <span className="badge warn">⏳ طلب تعديل الاسم مستني الكوتش</span>
            : <button className="btn ghost sm" onClick={() => setAsking(true)}>✋ الاسم غلط؟</button>}
        <button className="btn primary" onClick={() => window.print()}>🖨️ اطبعها / احفظها PDF</button>
      </div>
      {asking && <NameRequest me={{ ...profile, ...me }} onClose={() => setAsking(false)} />}
      <p className="small muted no-print">💡 من شاشة الطباعة اختار «Save as PDF»، والاتجاه «Landscape»، وفعّل «Background graphics» عشان الألوان تطلع.</p>
      <CertificateView
        name={nameEn}
        instructor={app?.coachNameEn || 'Tyko Academy'}
        grade={grade(s.avg)}
        stats={stats}
        date={today()}
        no={certNo(profile.id, new Date().getFullYear())}
      />
    </div>
  );
}

// للكوتش: معاينة الشهادة + اسمه بالإنجليزي اللي بيتكتب في التوقيع
function NameRequests() {
  const toast = useToast();
  const users = useCollection('users');
  if (!users) return null;
  const reqs = users.filter((u) => u.nameEnReq);
  const decide = async (u, yes) => {
    try {
      await updateDoc('users/' + u.id, { nameEnUnlock: yes, nameEnReq: null });
      await pushNotify(u.ntfyTopic, yes
        ? { title: '✅ الكوتش وافق تعدّل اسمك في الشهادة', message: 'ادخل على «شهادتي» وعدّل اسمك — مسموحلك مرة واحدة.', click: appLink('certificate'), tags: ['white_check_mark'] }
        : { title: 'طلب تعديل الاسم', message: 'الكوتش شاف طلبك — كلّمه لو محتاج حاجة.', click: appLink('certificate'), tags: ['speech_balloon'] }).catch(() => {});
      toast(yes ? `سمحت لـ ${u.name} يعدّل اسمه مرة ✓` : 'اترفض', 'success');
    } catch (e) { toast('مقدرناش: ' + e.message, 'danger'); }
  };
  return (
    <div className="card stack sm">
      <b>✋ طلبات تعديل الاسم {reqs.length > 0 && <span className="badge warn">{reqs.length}</span>}</b>
      {!reqs.length ? <span className="small muted">مفيش طلبات. الطالب بيكتب اسمه مرة واحدة بس، ولو غلط بيبعتلك طلب هنا.</span> : reqs.map((u) => (
        <div key={u.id} className="row gap wrap name-req">
          <Avatar name={u.name} photo={u.photo} size={36} />
          <div className="grow">
            <b>{u.name}</b> <span className="small muted" dir="ltr">— {u.nameEn || '—'}</span>
            <div className="small">{u.nameEnReq}</div>
          </div>
          <button className="btn primary sm" onClick={() => decide(u, true)}>✅ اسمحله يعدّل</button>
          <button className="btn ghost sm" onClick={() => decide(u, false)}>رفض</button>
        </div>
      ))}
    </div>
  );
}

export function CertificateSettings() {
  useCertFonts();
  const toast = useToast();
  const app = useDoc('settings/app');
  if (app === undefined) return <Spinner />;
  const save = async (n) => {
    try { await setDoc('settings/app', { coachNameEn: n }, true); toast('اتحفظ ✓', 'success'); }
    catch (e) { toast('مقدرناش نحفظ: ' + e.message, 'danger'); }
  };
  return (
    <div className="stack">
      <div className="page-head"><div><h1>🎓 شهادة الأكاديمية</h1><p className="muted">ده شكل الشهادة اللي الطالب بيطلّعها من صفحة «أنا». الأرقام هنا مثال.</p></div></div>
      <NameRequests />
      <EnNameForm
        key={app?.coachNameEn || ''}
        initial={app?.coachNameEn || ''}
        title="✍️ اسمك بالإنجليزي (للتوقيع)"
        hint="ده اللي هيتكتب فوق «Lead Instructor» في كل الشهادات."
        onSave={save}
      />
      <CertificateView
        name="Sara Ahmed"
        instructor={app?.coachNameEn || 'Tyko Academy'}
        grade="Excellent"
        stats={[['Exams', '12'], ['Avg Score', '94%'], ['Tasks', '38'], ['Challenges', '10/12'], ['Escape Rooms', '2/2'], ['Points', '2,450'], ['Badges', '9']]}
        date={today()}
        no="TYA-2026-SAMPLE"
      />
    </div>
  );
}
