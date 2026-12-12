import { useExamsFull } from '../../lib/examStore.js';
import { useCollection, useDoc, useNow } from '../../lib/hooks.js';
import { Avatar, Badge, Empty, Spinner, Stat, TopicBars } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { isOnline, studentStats } from '../../lib/coach.js';
import { scoreTone } from '../../lib/grading.js';
import { dueLabel, fmtDateTime, n, relTime } from '../../lib/time.js';
import { shownStreak, dayKey } from '../../lib/review.js';
import { gameBadges, useAllBugs, useAllRooms, SECRETS } from '../../lib/games.js';
import { dailyStreak } from '../../data/daily.js';

export default function StudentDetail({ uid }) {
  const u = useDoc('users/' + uid);
  const exams = useExamsFull();
  const subs = useCollection('submissions', [['uid', '==', uid]]);
  const keys = useCollection('keys');
  const now = useNow(10000);
  const mastery = useDoc('mastery/' + uid);
  const games = useDoc('games/' + uid);
  if (u === undefined || !exams || !subs || !keys || mastery === undefined) return <Spinner />;
  if (!u) return <div className="card">مش موجود</div>;
  const st = studentStats(uid, exams, subs, keys);
  const weak = Object.entries(st.byTopic).map(([t, v]) => [t, Math.round((v.earned / v.max) * 100)]).sort((a, b) => a[1] - b[1]).slice(0, 3);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <a className="back" href="#/team"><Icon name="back" size={16} />التيم</a>
          <div className="row gap">
            <Avatar name={u.name} photo={u.photo} size={56} online={isOnline(u, now)} />
            <div><h1>{u.name}</h1><div className="small muted">{u.email} · {isOnline(u, now) ? 'أونلاين' : 'آخر ظهور ' + relTime(u.lastSeen, now)}</div></div>
          </div>
        </div>
      </div>

      <div className="stats">
        <Stat icon="🎯" label="متوسط الدرجات" value={st.avg == null ? '—' : n(st.avg) + '٪'} />
        <Stat icon="✅" label="خلّص" value={`${n(st.done)}/${n(st.assigned)}`} />
        <Stat icon="⏳" label="مستني" value={n(st.pending.length)} tone={st.pending.length ? 'warn' : ''} />
        <Stat icon={u.notifySetup ? '🔔' : '🔕'} label="الإشعارات" value={u.notifySetup ? 'شغالة' : 'مش متفعلة'} />
        <Stat icon="🔁" label="أيام مراجعة ورا بعض" value={n(shownStreak(mastery?.review))}
          sub={mastery?.review?.lastDay ? `آخر مراجعة ${mastery.review.lastDay === dayKey() ? 'النهارده' : mastery.review.lastDay}` : 'لسه ما راجعش'} />
      </div>

      <GamesProgress games={games} />

      <div className="grid-2">
        <section className="card">
          <div className="card-title">نقط القوة والضعف</div>
          <TopicBars byTopic={st.byTopic} />
          {weak.length > 0 && <div className="alert info small">محتاج يراجع: {weak.map(([t]) => t).join('، ')}</div>}
        </section>
        <section className="card">
          <div className="card-title">السجل</div>
          {subs.length === 0 && st.pending.length === 0 && <Empty icon="📭" title="مفيش حاجة لسه" />}
          <div className="list">
            {st.pending.map((e) => (
              <a key={e.id} className="list-row" href={'#/exams/' + e.id}>
                <div className="act-icon prog">…</div>
                <div className="grow"><b>{e.title}</b><div className="small muted">{dueLabel(e.dueAt, now).text}</div></div>
                <Badge tone="warn">مستني</Badge>
              </a>
            ))}
            {st.scores.sort((a, b) => b.sub.submittedAt - a.sub.submittedAt).map(({ sub, exam, g }) => (
              <a key={sub.id} className="list-row" href={'#/sub/' + sub.id}>
                <div className="act-icon done">✓</div>
                <div className="grow"><b>{exam.title}</b><div className="small muted">{fmtDateTime(sub.submittedAt)}</div></div>
                <Badge tone={scoreTone(g.pct)}>{n(g.pct)}٪</Badge>
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

// 🎮 تقدّمه في الألعاب (شخصي ومالوش نقط — بس بيوريك مين بيتمرّن)
const mmss = (ms) => { const s = Math.round((ms || 0) / 1000); return `${n(Math.floor(s / 60))}:${String(s % 60).padStart(2, '0')}`; };
function GamesProgress({ games }) {
  const bugs = useAllBugs();
  const ROOMS = useAllRooms();
  if (games === undefined || !bugs || !ROOMS) return null;
  const solved = games?.bugs || {};
  const esc = games?.escape || {};
  const daily = games?.daily;
  const badges = gameBadges(games, ROOMS);
  const secrets = SECRETS.filter((s) => games?.secrets?.[s.id]);
  const last = Math.max(0, ...Object.values(solved), ...Object.values(daily?.done || {}), ...ROOMS.map((r) => esc[r.id]?.doneAt || 0));
  return (
    <section className="card">
      <div className="card-title">🎮 الألعاب والتدريب {last ? <span className="small muted">· آخر نشاط {relTime(last)}</span> : null}</div>
      {!games ? <div className="small muted">لسه ما لعبش أي لعبة.</div> : (
        <div className="stack sm">
          <div className="stats">
            <Stat icon="🐞" label="تحدّى تايكو" value={`${n(bugs.filter((b) => solved[b.id]).length)}/${n(bugs.length)}`} />
            <Stat icon="🚪" label="غرفة الهروب" value={`${n(ROOMS.filter((r) => esc[r.id]?.doneAt).length)}/${n(ROOMS.length)}`}
              sub={ROOMS.filter((r) => esc[r.id]?.doneAt).map((r) => `${r.emoji} ${mmss(esc[r.id].best ?? esc[r.id].ms)}`).join(' · ') || null} />
            <Stat icon="🔥" label="تحدي اليوم" value={n(dailyStreak(daily))} sub={daily ? `أحسن سلسلة ${n(daily.best || 0)} · حل ${n(Object.keys(daily.done || {}).length)} يوم` : 'لسه ما بدأش'} />
            <Stat icon="🏅" label="شارات الألعاب" value={`${n(badges.filter((b) => b.earned).length)}/${n(badges.length)}`} sub={secrets.length ? `🤫 ${n(secrets.length)} سر` : null} />
          </div>
          <div className="chips">
            {bugs.map((b) => <span key={b.id} className={'chip' + (solved[b.id] ? ' on' : '')} title={solved[b.id] ? 'اتحل ' + relTime(solved[b.id]) : 'لسه'}>{solved[b.id] ? '✓' : '·'} {b.title}</span>)}
          </div>
        </div>
      )}
    </section>
  );
}
