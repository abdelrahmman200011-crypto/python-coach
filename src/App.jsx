import { Suspense, useEffect, useRef, useState } from 'react';
import { lazyRetry } from './lib/lazy.js';
import { onAuth, ensureProfile, signOut, updateDoc, isCoachEmail } from './backend/index.js';
import { useDoc, useRoute, go, useCollection } from './lib/hooks.js';
import { useOnline, rememberProfile, cachedProfile, warmPython } from './lib/offline.js';
import WhatsNew from './components/WhatsNew.jsx';
import { DEMO_MODE } from './config.js';
import { Logo } from './components/Brand.jsx';
import UpdateBar from './components/UpdateBar.jsx';
import { setErrorUser } from './lib/errorLog.js';
import AccountMenu from './components/AccountMenu.jsx';
import { rememberAccount, slotOf, switchTo } from './lib/accounts.js';
import { Avatar, Spinner, Splash, useToast } from './components/ui.jsx';
import Icon from './components/Icon.jsx';
import Tyko from './components/Tyko.jsx';
import Login from './pages/Login.jsx';
import StudentHome from './pages/student/Home.jsx';
import NotifySettings from './pages/NotifySettings.jsx';
import Leaderboard, { Me } from './pages/Leaderboard.jsx';
import { PlayerProvider, MiniPlayer } from './lib/player.jsx';

// ── صفحات بتتحمّل وقت ما تتفتح (code splitting) — الـ service worker بيحفظها كلها للأوفلاين ──
const CoachDashboard = lazyRetry(() => import('./pages/coach/Dashboard.jsx'));
// التدريب (الملعب + الألعاب) تقيل — بيتحمّل لما يتفتح بس (والـ service worker حافظه للأوفلاين)
const Practice = lazyRetry(() => import('./pages/student/Practice.jsx'));
const ExamsList = lazyRetry(() => import('./pages/coach/ExamsList.jsx'));
const ExamEditor = lazyRetry(() => import('./pages/coach/ExamEditor.jsx'));
const ExamResults = lazyRetry(() => import('./pages/coach/ExamResults.jsx'));
const SubmissionView = lazyRetry(() => import('./pages/coach/SubmissionView.jsx'));
const Team = lazyRetry(() => import('./pages/coach/Team.jsx'));
const StudentDetail = lazyRetry(() => import('./pages/coach/StudentDetail.jsx'));
const TakeExam = lazyRetry(() => import('./pages/student/TakeExam.jsx'));
const Result = lazyRetry(() => import('./pages/student/Result.jsx'));
const MyResults = lazyRetry(() => import('./pages/student/MyResults.jsx'));
const Podcast = lazyRetry(() => import('./pages/Podcast.jsx'));
const Feed = lazyRetry(() => import('./pages/Feed.jsx'));
const Certificate = lazyRetry(() => import('./pages/student/Certificate.jsx'));
const RoomsList = lazyRetry(() => import('./pages/coach/Rooms.jsx').then((m) => ({ default: m.RoomsList })));
const RoomEditor = lazyRetry(() => import('./pages/coach/Rooms.jsx').then((m) => ({ default: m.RoomEditor })));
const ErrorsLog = lazyRetry(() => import('./pages/coach/Errors.jsx'));
const CertificateSettings = lazyRetry(() => import('./pages/student/Certificate.jsx').then((m) => ({ default: m.CertificateSettings })));
const Agent = lazyRetry(() => import('./pages/coach/Agent.jsx'));
const Skills = lazyRetry(() => import('./pages/coach/Skills.jsx'));
const CoachBackground = lazyRetry(() => import('./components/CoachBackground.jsx'));
const SharesList = lazyRetry(() => import('./pages/coach/Shares.jsx').then((m) => ({ default: m.SharesList })));
const ShareView = lazyRetry(() => import('./pages/coach/Shares.jsx').then((m) => ({ default: m.ShareView })));
const ChallengesList = lazyRetry(() => import('./pages/coach/Challenges.jsx').then((m) => ({ default: m.ChallengesList })));
const ChallengeEditor = lazyRetry(() => import('./pages/coach/Challenges.jsx').then((m) => ({ default: m.ChallengeEditor })));

export default function App() {
  const [user, setUser] = useState(undefined);
  const [ready, setReady] = useState(false);
  useEffect(() => onAuth((u) => {
    // نفس الحساب متسجّل في خانة تانية على الجهاز ← نرجع لها بدل التكرار
    const other = u && slotOf(u.uid);
    if (other) { signOut().finally(() => switchTo(other)); return; }
    setUser(u);
  }), []);
  useEffect(() => {
    setReady(false);
    if (!user) return;
    ensureProfile(user).then(() => setReady(true)).catch((e) => { console.error(e); setReady(true); });
  }, [user?.uid]);
  const profile = useDoc(user && ready ? 'users/' + user.uid : null);
  const online = useOnline();
  // لو الحساب ما وصلش في ٦ ثواني (نت ضعيف) نفتح وضع «من غير نت»
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!user || profile) return;
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, [user?.uid, !!profile]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (profile) rememberProfile(profile); }, [profile?.id, profile?.name, profile?.role, profile?.photo]); // eslint-disable-line react-hooks/exhaustive-deps
  // بعد ما التطبيق يفتح وهو على النت: نحفظ بايثون على الجهاز في الخلفية عشان الملعب يشتغل أوفلاين
  // بعد ما التطبيق يفتح ويهدى (١٥ ثانية) — عشان التنزيل مايبطّأش فتح الصفحات
  useEffect(() => { if (!profile) return; const t = setTimeout(() => (window.requestIdleCallback || setTimeout)(warmPython), 15000); return () => clearTimeout(t); }, [profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // نبض "أونلاين"
  useEffect(() => {
    if (!user || !ready) return;
    const beat = () => { if (document.visibilityState === 'visible') updateDoc('users/' + user.uid, { lastSeen: Date.now() }).catch(() => {}); };
    const t = setInterval(beat, 25000);
    document.addEventListener('visibilitychange', beat);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', beat); };
  }, [user?.uid, ready]);

  if (user === undefined) return <Splash />;
  if (!user) return <Login />;
  // من غير نت: آخر حساب فتح على الجهاز ده، والملعب بس اللي شغال
  const fallback = !profile && (!online || slow) ? cachedProfile(user.uid) : null;
  if (!profile && !fallback) return <Splash label={online ? null : 'مفيش نت… افتح التطبيق مرة وإنت على النت الأول'} />;
  const me = profile || fallback;
  const offline = !profile;

  const coach = me.role === 'coach' && isCoachEmail(user.email);
  if (profile) rememberAccount(profile, coach);
  return <PlayerProvider uid={coach || offline ? null : me.id}><Shell user={user} profile={me} coach={coach} offline={offline} online={online} /></PlayerProvider>;
}

function Shell({ user, profile, coach, offline = false, online = true }) {
  const route = useRoute();
  useEffect(() => { setErrorUser(profile); }, [profile]);
  const [r0, r1, r2] = route;
  const exam = r0 === 'exam' || r0 === 'sub';
  let page;

  if (offline) {
    // وضع «من غير نت»: الرئيسية والتدريب بيفتحوا على الملعب، والباقي محتاج نت
    page = !r0 || r0 === 'practice' ? <Practice profile={profile} coach={coach} offline /> : <NeedsNet />;
  } else if (coach) {
    if (!r0) page = <CoachDashboard />;
    else if (r0 === 'exams' && !r1) page = <ExamsList />;
    else if (r0 === 'exams' && r1 === 'new') page = <ExamEditor kind={r2 || 'exam'} />;
    else if (r0 === 'exams' && r2 === 'edit') page = <ExamEditor id={r1} />;
    else if (r0 === 'exams') page = <ExamResults id={r1} />;
    else if (r0 === 'sub') page = <SubmissionView sid={r1} />;
    else if (r0 === 'team' && r1) page = <StudentDetail uid={r1} />;
    else if (r0 === 'team') page = <Team />;
    else if (r0 === 'notify') page = <NotifySettings profile={profile} coach />;
    else if (r0 === 'podcast') page = <Podcast profile={profile} coach />;
    else if (r0 === 'feed') page = <Feed profile={profile} coach />;
    else if (r0 === 'leaderboard') page = <Leaderboard profile={profile} coach />;
    else if (r0 === 'agent') page = <Agent profile={profile} />;
    else if (r0 === 'skills') page = <Skills />;
    else if (r0 === 'practice') page = <Practice profile={profile} coach />;
    else if (r0 === 'shares' && r1) page = <ShareView id={r1} />;
    else if (r0 === 'shares') page = <SharesList />;
    else if (r0 === 'challenges' && r1) page = <ChallengeEditor id={r1} />;
    else if (r0 === 'challenges') page = <ChallengesList />;
    else if (r0 === 'rooms' && r1) page = <RoomEditor id={r1} />;
    else if (r0 === 'rooms') page = <RoomsList />;
    else if (r0 === 'certificate') page = <CertificateSettings />;
    else if (r0 === 'errors') page = <ErrorsLog />;
    else page = <CoachDashboard />;
  } else {
    if (!r0) page = <StudentHome profile={profile} />;
    else if (r0 === 'exam') page = <TakeExam id={r1} profile={profile} />;
    else if (r0 === 'result') page = <Result id={r1} profile={profile} />;
    else if (r0 === 'results') page = <MyResults profile={profile} />;
    else if (r0 === 'notify') page = <NotifySettings profile={profile} />;
    else if (r0 === 'podcast') page = <Podcast profile={profile} />;
    else if (r0 === 'feed') page = <Feed profile={profile} />;
    else if (r0 === 'practice') page = <Practice profile={profile} />;
    else if (r0 === 'me') page = <Me profile={profile} />;
    else if (r0 === 'certificate') page = <Certificate profile={profile} />;
    else if (r0 === 'leaderboard') page = <Leaderboard profile={profile} />;
    else page = <StudentHome profile={profile} />;
  }

  // [المسار، الأيقونة، الاسم، يظهر تحت في الموبايل؟]
  const nav = coach
    ? [['', 'home', 'الرئيسية', 1], ['exams', 'exams', 'الاختبارات', 1], ['agent', 'bot', 'المساعد', 1], ['feed', 'image', 'البوستات', 1], ['team', 'users', 'التيم', 1], ['skills', 'grid', 'خريطة المهارات'], ['practice', 'code', 'التدريب'], ['shares', 'send', 'أكواد الطلاب'], ['challenges', 'task', 'تحديات تايكو'], ['rooms', 'door', 'غرف الهروب'], ['certificate', 'award', 'الشهادة'], ['errors', 'alert', 'سجل الأخطاء'], ['podcast', 'headphones', 'البودكاست'], ['leaderboard', 'trophy', 'الترتيب'], ['notify', 'bell', 'الإشعارات']]
    : [['', 'home', 'مهامي', 1], ['podcast', 'headphones', 'بودكاست', 1], ['feed', 'image', 'البوستات', 1], ['practice', 'code', 'تدريب', 1], ['me', 'user', 'أنا', 1], ['results', 'chart', 'نتايجي'], ['leaderboard', 'trophy', 'الترتيب'], ['notify', 'bell', 'الإشعارات']];
  // الموبايل: أول ٤ تحت، والباقي في «المزيد»
  const [more, setMore] = useState(false);
  const shown = nav.filter((x) => x[3]).slice(0, 4).map((x) => x[0]);
  const moreItems = nav.filter((x) => !shown.includes(x[0]));
  const moreActive = moreItems.some(([p]) => r0 === p && p !== '');
  const active = (p) => (p === '' ? !r0 : r0 === p || (p === 'exams' && r0 === 'sub') || (p === 'me' && ['results', 'result', 'leaderboard', 'notify', 'certificate'].includes(r0)));
  const hideNav = !coach && r0 === 'exam';

  return (
    <div className={'shell' + (hideNav ? ' focus' : '')}>
      {coach && <>{!offline && <CoachLiveToasts />}<Suspense fallback={null}><CoachBackground /></Suspense></>}
      <aside className="sidebar">
        <div className="brand" onClick={() => go('')}>
          <Logo size={46} sub={coach ? 'لوحة الكوتش' : 'مساحة التدريب'} />
        </div>
        <nav>
          {nav.map(([p, ic, label]) => (
            <a key={p} href={'#/' + p} className={active(p) ? 'active' : ''}><Icon name={ic} />{label}</a>
          ))}
        </nav>
        <div className="side-user">
          <AccountMenu profile={profile} coach={coach} side />
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="brand" onClick={() => go('')}>
            <Logo size={32} />
          </div>
          <div className="grow" />
          {DEMO_MODE && <span className="badge warn">وضع تجريبي</span>}
          {coach && <a className="icon-btn" href="#/skills" title="خريطة المهارات"><Icon name="grid" /></a>}
          {coach && <a className="icon-btn" href="#/podcast" title="البودكاست"><Icon name="headphones" /></a>}
          {coach && <a className="icon-btn" href="#/leaderboard" title="الترتيب"><Icon name="trophy" /></a>}
          <a className="icon-btn" href="#/notify" title="الإشعارات"><Icon name="bell" /></a>
          <AccountMenu profile={profile} coach={coach} />
        </header>
        {DEMO_MODE && <div className="demo-bar">وضع تجريبي — البيانات محفوظة على المتصفح ده بس. حط إعدادات Firebase في <code>src/config.js</code> عشان يشتغل أونلاين.</div>}
        {offline && <div className="offline-bar">📴 {online ? 'مش قادرين نوصل للسيرفر دلوقتي' : 'إنت من غير نت'} — ملعب بايثون شغال عادي، وباقي الأقسام هترجع أول ما النت يرجع.</div>}
        <div className={'page' + (exam ? ' wide' : '')} key={route.join('/')}><Suspense fallback={<Spinner />}>{page}</Suspense></div>
      </main>

      {!hideNav && !offline && <WhatsNew coach={coach} />}
      {!hideNav && <MiniPlayer />}
      {!hideNav && <UpdateBar />}
      {!hideNav && (
        <nav className="bottom-nav">
          {nav.filter((x) => x[3]).slice(0, 4).map(([p, ic, label]) => (
            <a key={p} href={'#/' + p} className={active(p) ? 'active' : ''} onClick={() => setMore(false)}><Icon name={ic} size={22} /><span>{label}</span></a>
          ))}
          <button className={'more-btn' + (more || moreActive ? ' active' : '')} onClick={() => setMore(!more)} aria-expanded={more}><Icon name="more" size={22} /><span>المزيد</span></button>
        </nav>
      )}
      {!hideNav && more && (
        <div className="more-sheet-back" onClick={() => setMore(false)}>
          <div className="more-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="more-grab" />
            <div className="more-grid">
              {moreItems.map(([p, ic, label]) => (
                <a key={p} href={'#/' + p} className={active(p) ? 'active' : ''} onClick={() => setMore(false)}><Icon name={ic} size={22} /><span>{label}</span></a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NeedsNet() {
  return (
    <div className="card review-done">
      <Tyko mood="thinking" size={90} float />
      <h2>الصفحة دي محتاجة نت 📴</h2>
      <p className="muted">الاختبارات والنتايج والبوستات بتيجي من السيرفر. بس ملعب بايثون شغال من غير نت عادي.</p>
      <a className="btn primary" href="#/practice/play">🐍 افتح ملعب بايثون</a>
    </div>
  );
}

// تنبيهات لحظية للكوتش: حد بدأ / سلّم
function CoachLiveToasts() {
  const subs = useCollection('submissions');
  const users = useCollection('users');
  const exams = useCollection('exams');
  const prev = useRef(null);
  const toast = useToast();
  useEffect(() => {
    if (!subs || !users || !exams) return;
    const map = Object.fromEntries(subs.map((s) => [s.id, s.status]));
    if (prev.current) {
      for (const s of subs) {
        const before = prev.current[s.id];
        const name = users.find((u) => u.id === s.uid)?.name || 'طالب';
        const title = exams.find((e) => e.id === s.examId)?.title || '';
        if (!before && s.status === 'in_progress') toast(`🚀 ${name} بدأ «${title}»`, 'info');
        if (before !== 'submitted' && s.status === 'submitted') toast(`✅ ${name} سلّم «${title}»`, 'success', 7000);
      }
    }
    prev.current = map;
  }, [subs, users, exams, toast]);
  return null;
}
