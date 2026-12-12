import { useExamsFull } from '../../lib/examStore.js';
import { useCollection, useNow, go } from '../../lib/hooks.js';
import { Avatar, Badge, Empty, Progress, Spinner, Stat } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import Tyko from '../../components/Tyko.jsx';
import { isOnline, students, studentStats } from '../../lib/coach.js';
import { gradeSubmission, scoreTone } from '../../lib/grading.js';
import { clock, n, relTime, isSameDay } from '../../lib/time.js';
import { followUps, nudgeMessage } from '../../lib/followup.js';
import { pushNotify, appLink } from '../../lib/notify.js';
import { setDoc } from '../../backend/index.js';
import { useState } from 'react';
import { useToast } from '../../components/ui.jsx';
import { notifyTeam } from '../../lib/notify-all.js';
import { RELEASE } from '../../data/whatsNew.js';
import { weeklyReport } from '../../lib/weekly.js';

// ── 📣 بلّغ التيم بالتحديث الجديد (بيظهر لحد ما الكوتش يبعته أو يقفله) ──
const SENT_KEY = 'pc-update-notified';
function UpdateNotifyCard({ users }) {
  const [state, setState] = useState(() => { try { return localStorage.getItem(SENT_KEY) === RELEASE.id ? 'done' : 'idle'; } catch { return 'idle'; } });
  const toast = useToast();
  if (state === 'done') return null;
  const count = students(users).filter((u) => u.ntfyTopic).length;
  const finish = () => { try { localStorage.setItem(SENT_KEY, RELEASE.id); } catch { /* مش مهم */ } setState('done'); };
  const send = async () => {
    setState('sending');
    try {
      const r = await notifyTeam(users, { ...RELEASE.notify, click: appLink(''), tags: ['tada'], priority: 4 });
      toast(`📣 اتبعت إشعار التحديث لـ ${n(r.sent)} من ${n(r.total)}`, 'success', 7000);
      finish();
    } catch (e) { toast('حصلت مشكلة: ' + e.message, 'danger'); setState('idle'); }
  };
  return (
    <div className="card update-cta">
      <div className="big-emoji">📣</div>
      <div className="grow">
        <b>بلّغ التيم بالتحديث الجديد</b>
        <div className="small muted">هيوصل إشعار على موبايل كل طالب مفعّل الإشعارات ({n(count)}). ولما يفتحوا التطبيق هتظهرلهم صفحات «إيه الجديد».</div>
        <div className="speech small" style={{ marginTop: 8 }}><b>{RELEASE.notify.title}</b><br />{RELEASE.notify.message}</div>
        <div className="row gap wrap" style={{ marginTop: 10 }}>
          {state === 'confirm' ? (
            <>
              <button className="btn primary sm" onClick={send}>أيوه ابعت لـ {n(count)} طالب</button>
              <button className="btn ghost sm" onClick={() => setState('idle')}>لأ</button>
            </>
          ) : (
            <>
              <button className="btn primary sm" disabled={state === 'sending' || !count} onClick={() => setState('confirm')}>{state === 'sending' ? 'بيبعت…' : '📣 ابعت الإشعار'}</button>
              <button className="link-btn small" onClick={finish}>مش عاوز أبعت</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── 📊 التقرير الأسبوعي: رسالة شخصية لكل طالب ──
const WEEKLY_KEY = 'pc-weekly-sent';
function WeeklyReportCard({ team, exams, subs, keys }) {
  const games = useCollection('games');
  const [state, setState] = useState('idle'); // idle | preview | sending
  const [peek, setPeek] = useState(0);
  const toast = useToast();
  const last = Number(localStorage.getItem(WEEKLY_KEY) || 0);
  if (!games) return null;
  const targets = team.filter((u) => u.ntfyTopic);
  const reports = targets.map((u) => ({ u, r: weeklyReport(u, { exams, subs, keys, games }) }));
  const send = async () => {
    setState('sending');
    let sent = 0;
    for (const { u, r } of reports) {
      if (await pushNotify(u.ntfyTopic, { title: r.title, message: r.message, click: appLink(''), tags: ['bar_chart'], priority: 3 })) sent++;
    }
    localStorage.setItem(WEEKLY_KEY, String(Date.now()));
    toast(`📊 اتبعت التقرير لـ ${n(sent)} من ${n(reports.length)}`, 'success', 7000);
    setState('idle');
  };
  const cur = reports[peek % Math.max(1, reports.length)];
  return (
    <div className="card update-cta">
      <div className="big-emoji">📊</div>
      <div className="grow">
        <b>التقرير الأسبوعي</b>
        <div className="small muted">كل طالب بيوصله إشعار فيه ملخص أسبوعه هو بس: اختباراته ومتوسطه، تحدي اليوم، الباجز، واللي لسه مطلوب منه. {last ? `آخر مرة اتبعت ${relTime(last)}.` : ''}</div>
        {state === 'preview' && cur && (
          <div className="speech small" style={{ marginTop: 8, whiteSpace: 'pre-line' }}>
            <div className="row gap"><b className="grow">لـ {cur.u.name}:</b>{reports.length > 1 && <button className="link-btn small" onClick={() => setPeek(peek + 1)}>اللي بعده ←</button>}</div>
            <b>{cur.r.title}</b><br />{cur.r.message}
          </div>
        )}
        <div className="row gap wrap" style={{ marginTop: 10 }}>
          {state === 'preview' ? (
            <>
              <button className="btn primary sm" onClick={send}>أيوه ابعت لـ {n(reports.length)} طالب</button>
              <button className="btn ghost sm" onClick={() => setState('idle')}>لأ</button>
            </>
          ) : (
            <button className="btn primary sm" disabled={state === 'sending' || !reports.length} onClick={() => setState('preview')}>{state === 'sending' ? 'بيبعت…' : '👀 شوف وابعت التقرير'}</button>
          )}
          {!reports.length && <span className="small muted">مفيش طلاب مفعّلين الإشعارات</span>}
        </div>
      </div>
    </div>
  );
}

// ── مين محتاج متابعة النهارده ──
function FollowUpPanel({ team, exams, subs, keys, now }) {
  const marks = useCollection('followups'); // {nudgedAt, handledAt} لكل طالب — للكوتش بس
  const [busy, setBusy] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const toast = useToast();
  if (!marks) return null;
  const markOf = (uid) => marks.find((m) => m.id === uid) || {};
  const all = followUps(team, exams, subs, keys, now);
  const list = all.filter((f) => !(markOf(f.u.id).handledAt && isSameDay(markOf(f.u.id).handledAt, now)));
  const handled = all.length - list.length;

  const nudge = async (f) => {
    setBusy(f.u.id);
    const m = nudgeMessage(f);
    const ok = await pushNotify(f.u.ntfyTopic, { title: m.title, message: m.message, click: appLink(m.path), tags: ['wave'], priority: 4 });
    if (ok) await setDoc('followups/' + f.u.id, { nudgedAt: Date.now() }, true).catch(console.warn);
    toast(ok ? `اتبعت لـ ${f.u.name} 👍` : 'الإشعار ما اتبعتش — اتأكد إن عنده الإشعارات متفعلة', ok ? 'success' : 'warn');
    setBusy(null);
  };
  const done = (f) => setDoc('followups/' + f.u.id, { handledAt: Date.now() }, true).catch(console.warn);

  if (!team.length) return null;
  const shown = showAll ? list : list.slice(0, 5);
  return (
    <section className="card followup-card">
      <div className="card-title">🧭 محتاجين متابعة النهارده {list.length > 0 && <Badge tone="warn">{n(list.length)}</Badge>}</div>
      {list.length === 0 && (
        <div className="muted small">{handled ? `اتعاملت مع الكل النهارده (${n(handled)}) 👌` : 'كله تمام — مفيش حد متأخر أو مختفي 🎉'}</div>
      )}
      <div className="list">
        {shown.map((f) => {
          const mk = markOf(f.u.id);
          return (
            <div key={f.u.id} className="followup-row">
              <a className="row gap grow" href={'#/team/' + f.u.id} style={{ color: 'inherit', minWidth: 0 }}>
                <Avatar name={f.u.name} photo={f.u.photo} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <b>{f.u.name}</b>
                  <div className="followup-reasons">
                    {f.reasons.map((r) => <Badge key={r.kind} tone={r.tone}>{r.text}</Badge>)}
                  </div>
                  <div className="small muted">
                    {f.weak && <>أضعف موضوع: {f.weak[0]} ({n(f.weak[1])}٪)</>}
                    {mk.nudgedAt && <>{f.weak ? ' · ' : ''}آخر تذكير {relTime(mk.nudgedAt, now)}</>}
                  </div>
                </div>
              </a>
              <div className="followup-actions">
                <button className="btn sm primary" disabled={busy === f.u.id || !f.u.ntfyTopic} onClick={() => nudge(f)} title="يبعتله إشعار مناسب للسبب">
                  <Icon name="send" size={15} />{busy === f.u.id ? '…' : 'فكّره'}
                </button>
                <button className="btn sm ghost" onClick={() => done(f)} title="يختفي من القايمة لحد بكرة">تمام ✓</button>
              </div>
            </div>
          );
        })}
      </div>
      {list.length > 5 && <button className="btn ghost sm" onClick={() => setShowAll(!showAll)}>{showAll ? 'أقل' : `اعرض الكل (${n(list.length)})`}</button>}
    </section>
  );
}

export default function CoachDashboard() {
  const users = useCollection('users');
  const exams = useExamsFull();
  const subs = useCollection('submissions');
  const keys = useCollection('keys');
  const now = useNow(5000);
  if (!users || !exams || !subs || !keys) return <Spinner />;

  const team = students(users);
  const online = team.filter((u) => isOnline(u, now));
  const live = subs.filter((s) => s.status === 'in_progress');
  const examById = Object.fromEntries(exams.map((e) => [e.id, e]));
  const userById = Object.fromEntries(users.map((u) => [u.id, u]));

  const graded = subs.filter((s) => s.status === 'submitted' && examById[s.examId]?.kind !== 'task')
    .map((s) => ({ s, g: gradeSubmission(examById[s.examId], keys.find((k) => k.id === s.examId), s) }));
  const avg = graded.length ? Math.round(graded.reduce((a, b) => a + b.g.pct, 0) / graded.length) : null;

  const activity = [...subs]
    .sort((a, b) => (b.submittedAt || b.lastActivity || b.startedAt || 0) - (a.submittedAt || a.lastActivity || a.startedAt || 0))
    .slice(0, 8);

  return (
    <div className="stack">
      <div className="page-head">
        <div className="row gap">
          <Tyko mood="cool" size={70} float />
          <div>
          <h1>أهلاً يا كوتش 👋</h1>
          <p className="muted">كل حاجة بتحصل مع التيم بتظهر هنا لحظة بلحظة.</p>
          </div>
        </div>
        <button className="btn primary" onClick={() => go('exams/new')}><Icon name="plus" />اختبار جديد</button>
      </div>
      <UpdateNotifyCard users={users} />
      <WeeklyReportCard team={team} exams={exams} subs={subs} keys={keys} />

      <div className="stats">
        <Stat icon="👥" label="أعضاء التيم" value={n(team.length)} />
        <Stat icon="🟢" label="أونلاين دلوقتي" value={n(online.length)} tone={online.length ? 'success' : ''} />
        <Stat icon="📝" label="اختبارات منشورة" value={n(exams.filter((e) => e.published).length)} />
        <Stat icon="🎯" label="متوسط الدرجات" value={avg == null ? '—' : n(avg) + '٪'} />
      </div>

      <FollowUpPanel team={team} exams={exams} subs={subs} keys={keys} now={now} />

      {live.length > 0 && (
        <section className="card live-card">
          <div className="card-title"><span className="live-dot" /> بيحلّوا دلوقتي</div>
          {live.map((s) => {
            const e = examById[s.examId]; const u = userById[s.uid];
            if (!e) return null;
            const answered = Object.keys(s.answers || {}).length;
            const elapsed = now - s.startedAt;
            const active = now - (s.lastActivity || s.startedAt) < 90000;
            return (
              <a key={s.id} className="live-row" href={'#/sub/' + s.id}>
                <Avatar name={u?.name} photo={u?.photo} online={isOnline(u, now)} />
                <div className="grow">
                  <div><b>{u?.name}</b> <span className="muted">في</span> {e.title}</div>
                  <div className="small muted">سؤال {n((s.currentQ || 0) + 1)} من {n(e.questions.length)} · جاوب {n(answered)} · ⏱ {clock(elapsed)}
                    {s.tabSwitches > 0 && <> · <span className="text-warn">خرج من الصفحة {n(s.tabSwitches)} مرة</span></>}
                  </div>
                  <Progress value={answered} max={e.questions.length} thin />
                </div>
                <Badge tone={active ? 'success' : 'muted'} pulse={active}>{active ? 'شغّال' : 'واقف'}</Badge>
              </a>
            );
          })}
        </section>
      )}

      <div className="grid-2">
        <section className="card">
          <div className="card-title">التيم</div>
          {team.length === 0 && <Empty icon="👋" title="لسه مفيش حد في التيم">ابعت لينك التطبيق لصاحبك من صفحة <a href="#/team">التيم</a>.</Empty>}
          <div className="list">
            {team.map((u) => {
              const st = studentStats(u.id, exams, subs, keys);
              return (
                <a key={u.id} className="list-row" href={'#/team/' + u.id}>
                  <Avatar name={u.name} photo={u.photo} online={isOnline(u, now)} />
                  <div className="grow">
                    <b>{u.name}</b>
                    <div className="small muted">{isOnline(u, now) ? 'أونلاين' : 'آخر ظهور ' + relTime(u.lastSeen, now)} · خلّص {n(st.done)}/{n(st.assigned)}</div>
                  </div>
                  {st.avg != null ? <Badge tone={scoreTone(st.avg)}>{n(st.avg)}٪</Badge> : <Badge>—</Badge>}
                  {st.pending.length > 0 && <Badge tone="warn">{n(st.pending.length)} مستني</Badge>}
                </a>
              );
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-title">آخر النشاط</div>
          {activity.length === 0 && <Empty icon="⏳" title="مفيش نشاط لسه">أول ما حد يبدأ اختبار هيظهر هنا.</Empty>}
          <div className="list">
            {activity.map((s) => {
              const e = examById[s.examId]; const u = userById[s.uid];
              if (!e) return null;
              const g = s.status === 'submitted' && e.kind !== 'task' ? graded.find((x) => x.s.id === s.id)?.g : null;
              return (
                <a key={s.id} className="list-row" href={'#/sub/' + s.id}>
                  <div className={'act-icon ' + (s.status === 'submitted' ? 'done' : 'prog')}>{s.status === 'submitted' ? '✓' : '…'}</div>
                  <div className="grow">
                    <div><b>{u?.name}</b> {s.status === 'submitted' ? (e.kind === 'task' ? 'خلّص التاسك' : 'سلّم') : 'بدأ'} <span className="muted">«{e.title}»</span></div>
                    <div className="small muted">{relTime(s.submittedAt || s.lastActivity || s.startedAt, now)}</div>
                  </div>
                  {g && <Badge tone={scoreTone(g.pct)}>{n(g.pct)}٪</Badge>}
                </a>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
