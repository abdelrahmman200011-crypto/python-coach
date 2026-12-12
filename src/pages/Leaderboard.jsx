import { useMemo, useState } from 'react';
import { useGames, SECRETS, gameBadges, useAllRooms } from '../lib/games.js';
import { fxPrefs, setFxPrefs, sfx, buzz } from '../lib/delight.js';
import { useCollection } from '../lib/hooks.js';
import { useStudentData } from '../lib/studentData.js';
import { computeStats, POINTS } from '../lib/stats.js';
import { Avatar, Badge, Empty, Spinner, Stat } from '../components/ui.jsx';
import Tyko from '../components/Tyko.jsx';
import Icon from '../components/Icon.jsx';
import InstallApp from '../components/InstallApp.jsx';
import { n } from '../lib/time.js';

export function LeaderboardList({ meId, compact }) {
  const rows = useCollection('leaderboard');
  if (!rows) return <Spinner />;
  const sorted = [...rows].sort((a, b) => b.points - a.points || b.streak - a.streak);
  if (!sorted.length) return <Empty mood="thinking" title="لسه مفيش نقط">أول ما حد يسلّم اختبار أو يسمع حلقة هيظهر هنا.</Empty>;
  const medal = ['🥇', '🥈', '🥉'];
  return (
    <div className="list leaderboard">
      {sorted.slice(0, compact ? 5 : undefined).map((r, i) => (
        <div key={r.id} className={'list-row static lb-row' + (r.id === meId ? ' me' : '')}>
          <span className="lb-rank">{medal[i] || n(i + 1)}</span>
          <Avatar name={r.name} photo={r.photo} size={38} />
          <div className="grow"><b>{r.name}{r.id === meId ? ' (إنت)' : ''}</b>
            <div className="small muted">🔥 {n(r.streak || 0)} يوم · 🏅 {n(r.badges || 0)} شارة{r.avg != null ? ` · متوسط ${n(r.avg)}٪` : ''}</div>
          </div>
          <Badge tone="primary">{n(r.points)} نقطة</Badge>
        </div>
      ))}
    </div>
  );
}

export default function Leaderboard({ profile, coach }) {
  return (
    <div className="stack narrow">
      <div className="page-head"><div className="row gap"><Tyko mood="cool" size={66} float />
        <div><h1>🏆 الترتيب</h1><p className="muted">مين الأكتر التزام ونقط في التيم.</p></div></div></div>
      <section className="card"><LeaderboardList meId={coach ? null : profile.id} /></section>
      <div className="card small muted">
        <b>النقط بتيجي منين؟</b> الاختبار = نسبتك المئوية فيه (لحد ١٠٠) · التاسك اللي الكوتش اعتمده = {n(POINTS.taskDone)} · حلقة بودكاست سمعتها كاملة = {n(POINTS.episodeDone)}.
        <br />أيام الالتزام: أي يوم سلّمت فيه اختبار، أو اتعتمدلك تاسك، أو خلّصت حلقة.
        <br />🔒 الترتيب بيتحسب عند الكوتش بس من البيانات الموثوقة، فمحدش يقدر يزوّد نقطه.
      </div>
    </div>
  );
}

// صفحة "أنا" للطالب
function GameBadges({ uid }) {
  const games = useGames(uid);
  const rooms = useAllRooms();
  if (games === undefined || !rooms) return null;
  const list = gameBadges(games, rooms);
  const got = list.filter((b) => b.earned).length;
  return (
    <section className="card">
      <div className="card-title">🎮 شارات الألعاب ({n(got)}/{n(list.length)})</div>
      <div className="badges">
        {list.map((b) => (
          <div key={b.id} className={'badge-card' + (b.earned ? ' earned game' : '')} title={b.desc}>
            <Tyko mood={b.earned ? b.mood : 'thinking'} size={58} />
            <b>{b.title}</b><small>{b.desc}</small>
          </div>
        ))}
      </div>
      {got === 0 && <a className="btn ghost sm" href="#/practice/daily">ابدأ بتحدي النهارده 📅</a>}
    </section>
  );
}

function SecretBadges({ uid }) {
  const games = useGames(uid);
  if (!games) return null;
  const got = SECRETS.filter((s) => games.secrets?.[s.id]);
  if (!got.length) return null; // مخفية لحد ما يلاقي أول سر
  return (
    <section className="card">
      <div className="card-title">🤫 شارات سرية ({n(got.length)}/{n(SECRETS.length)})</div>
      <div className="badges">
        {SECRETS.map((s) => games.secrets?.[s.id]
          ? <div key={s.id} className="badge-card earned secret" title={s.desc}><Tyko mood={s.mood} size={58} /><b>{s.title}</b><small>{s.desc}</small></div>
          : <div key={s.id} className="badge-card" title="سر لسه ما اكتشفتهوش"><Tyko mood="thinking" size={58} /><b>؟؟؟</b><small>جرّب حاجات في ملعب بايثون 👀</small></div>)}
      </div>
    </section>
  );
}

function FxSettings() {
  const [p, setP] = useState(fxPrefs);
  const toggle = (k) => { const next = { ...p, [k]: !p[k] }; setP(next); setFxPrefs(next); if (next.sound) sfx('ok'); if (k === 'vibrate' && next.vibrate) buzz('ok'); };
  return (
    <section className="card">
      <div className="card-title">🎛️ الأصوات والاهتزاز</div>
      <div className="row gap wrap">
        <label className="check"><input type="checkbox" checked={p.sound} onChange={() => toggle('sound')} /><span>أصوات تايكو</span></label>
        <label className="check"><input type="checkbox" checked={p.vibrate} onChange={() => toggle('vibrate')} /><span>اهتزاز مع الإجابة الصح</span></label>
      </div>
    </section>
  );
}

export function Me({ profile }) {
  const d = useStudentData(profile);
  const s = useMemo(() => (d ? computeStats(d) : null), [d]);
  if (!s) return <Spinner />;
  const earned = s.badges.filter((b) => b.earned).length;
  return (
    <div className="stack">
      <div className="card me-hero">
        <Tyko mood={s.activeToday ? 'laughing' : s.streak ? 'wink' : 'thinking'} size={96} float />
        <div className="grow">
          <h1>{profile.name}</h1>
          <div className="streak-line">{s.streak ? <>🔥 <b>{n(s.streak)}</b> {s.streak === 1 ? 'يوم' : 'أيام'} التزام ورا بعض</> : 'ابدأ النهارده سلسلة التزام جديدة 💪'}</div>
          {!s.activeToday && s.streak > 0 && <div className="small text-warn">اعمل حاجة النهارده عشان السلسلة ماتقطعش!</div>}
        </div>
        <div className="hero-stat"><b>{n(s.points)}</b><span>نقطة</span></div>
      </div>

      <div className="stats">
        <Stat icon="📝" label="اختبارات" value={n(s.exams)} sub={s.avg != null ? `متوسط ${n(s.avg)}٪` : null} />
        <Stat icon="📌" label="تاسكات" value={n(s.tasks)} />
        <Stat icon="🎧" label="حلقات خلّصتها" value={n(s.episodes)} />
        <Stat icon="📒" label="أخطاء اتقنتها" value={n(s.mastered)} />
      </div>

      <section className="card">
        <div className="card-title">الشارات ({n(earned)}/{n(s.badges.length)})</div>
        <div className="badges">
          {s.badges.map((b) => (
            <div key={b.id} className={'badge-card' + (b.earned ? ' earned' : '')} title={b.desc}>
              <Tyko mood={b.earned ? b.mood : 'thinking'} size={58} />
              <b>{b.title}</b><small>{b.desc}</small>
            </div>
          ))}
        </div>
      </section>

      <GameBadges uid={profile.id} />
      <SecretBadges uid={profile.id} />
      <InstallApp />
      <FxSettings />

      <section className="card">
        <div className="card-title">الترتيب</div>
        <LeaderboardList meId={profile.id} compact />
        <a className="btn ghost sm" href="#/leaderboard">الترتيب كامل</a>
      </section>

      <div className="row gap wrap">
        <a className="btn" href="#/results"><Icon name="chart" size={16} />نتايجي</a>
        <a className="btn" href="#/notify"><Icon name="bell" size={16} />الإشعارات</a>
        <a className="btn primary" href="#/certificate">🎓 شهادتي</a>
      </div>
    </div>
  );
}
