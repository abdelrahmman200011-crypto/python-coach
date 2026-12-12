// خريطة مهارات التيم: الطلاب × المواضيع، كل خانة لونها حسب مستوى الطالب في الموضوع.
// الأعمدة مترتبة من الأضعف للأقوى عشان أول حاجة تشوفها هي اللي محتاجة شغل.
import { useState } from 'react';
import { useExamsFull } from '../../lib/examStore.js';
import { useCollection, go } from '../../lib/hooks.js';
import { Avatar, Badge, Empty, Spinner } from '../../components/ui.jsx';
import Tyko from '../../components/Tyko.jsx';
import { students, studentStats } from '../../lib/coach.js';
import { scoreTone } from '../../lib/grading.js';
import { n } from '../../lib/time.js';

const MIN_Q = 2; // أقل عدد أسئلة في الموضوع عشان الرقم يبقى له معنى

export function skillsMatrix(team, exams, subs, keys) {
  const rows = team.map((u) => ({ u, byTopic: studentStats(u.id, exams, subs, keys).byTopic }));
  const agg = {};
  for (const r of rows) for (const [t, v] of Object.entries(r.byTopic)) {
    agg[t] = agg[t] || { earned: 0, max: 0, students: 0 };
    agg[t].earned += v.earned; agg[t].max += v.max; agg[t].students++;
  }
  const topics = Object.entries(agg).filter(([, v]) => v.max >= MIN_Q)
    .map(([t, v]) => ({ topic: t, pct: Math.round((v.earned / v.max) * 100), students: v.students }))
    .sort((a, b) => a.pct - b.pct);
  const cell = (r, t) => {
    const v = r.byTopic[t];
    return v && v.max > 0 ? { pct: Math.round((v.earned / v.max) * 100), max: v.max } : null;
  };
  return { rows, topics, cell };
}

export default function Skills() {
  const users = useCollection('users');
  const exams = useExamsFull();
  const subs = useCollection('submissions');
  const keys = useCollection('keys');
  const [focus, setFocus] = useState(null);
  if (!users || !exams || !subs || !keys) return <Spinner />;

  const team = students(users);
  const { rows, topics, cell } = skillsMatrix(team, exams, subs, keys);
  const sorted = [...rows].sort((a, b) => avgOf(a, topics, cell) - avgOf(b, topics, cell));
  const f = focus && topics.find((t) => t.topic === focus);

  const prepare = (topic) => {
    try { sessionStorage.setItem('agent-draft', `اعمل اختبار مراجعة ١٥ سؤال عن ${topic}، ركّز على الأخطاء الشائعة`); } catch { /* مش مهم */ }
    go('agent');
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div className="row gap">
          <Tyko mood="thinking" size={66} float />
          <div><h1>🗺️ خريطة المهارات</h1><p className="muted">مستوى كل طالب في كل موضوع — الأضعف على اليمين.</p></div>
        </div>
      </div>

      {(!topics.length || !rows.length) && <Empty mood="thinking" title="لسه مفيش بيانات كفاية">أول ما التيم يسلّم اختبارات، المواضيع والمستويات هتظهر هنا.</Empty>}

      {topics.length > 0 && rows.length > 0 && (
        <>
          <section className="card">
            <div className="card-title">التيم كله</div>
            <div className="chips">
              {topics.map((t) => (
                <button key={t.topic} className={'chip skill-chip ' + scoreTone(t.pct) + (focus === t.topic ? ' on' : '')} onClick={() => setFocus(focus === t.topic ? null : t.topic)}>
                  {t.topic} · {n(t.pct)}٪
                </button>
              ))}
            </div>
            {f && (
              <div className="alert info small skill-focus">
                <div><b>{f.topic}</b> — متوسط التيم {n(f.pct)}٪.{' '}
                  {(() => {
                    const weakOnes = rows.map((r) => [r.u, cell(r, f.topic)]).filter(([, c]) => c && c.pct < 60).sort((a, b) => a[1].pct - b[1].pct);
                    return weakOnes.length ? <>محتاجين يراجعوه: {weakOnes.map(([u, c]) => `${u.name.split(' ')[0]} (${n(c.pct)}٪)`).join('، ')}</> : 'مفيش حد تحت ٦٠٪ 👌';
                  })()}
                </div>
                <button className="btn sm primary" onClick={() => prepare(f.topic)}>🤖 جهّز اختبار مراجعة عليه</button>
              </div>
            )}
          </section>

          <section className="card skills-card">
            <div className="skills-scroll">
              <table className="skills">
                <thead>
                  <tr>
                    <th className="skills-name">الطالب</th>
                    {topics.map((t) => <th key={t.topic} className={focus === t.topic ? 'on' : ''} onClick={() => setFocus(focus === t.topic ? null : t.topic)} title={`${t.topic} — متوسط التيم ${t.pct}٪`}><span>{t.topic}</span></th>)}
                    <th>المتوسط</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((r) => {
                    const avg = avgOf(r, topics, cell);
                    return (
                      <tr key={r.u.id}>
                        <th className="skills-name"><a href={'#/team/' + r.u.id}><Avatar name={r.u.name} photo={r.u.photo} size={26} /><span>{r.u.name.split(' ')[0]}</span></a></th>
                        {topics.map((t) => {
                          const c = cell(r, t.topic);
                          return <td key={t.topic} className={'skill-cell ' + (c ? scoreTone(c.pct) : 'none') + (focus === t.topic ? ' on' : '')} title={c ? `${r.u.name} — ${t.topic}: ${c.pct}٪` : 'ما اتسألش فيه'}>{c ? n(c.pct) : '·'}</td>;
                        })}
                        <td>{Number.isFinite(avg) ? <Badge tone={scoreTone(avg)}>{n(avg)}٪</Badge> : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="skills-legend small muted">
              <span><i className="skill-cell danger" /> أقل من ٥٠٪</span>
              <span><i className="skill-cell warn" /> ٥٠–٦٤٪</span>
              <span><i className="skill-cell info" /> ٦٥–٨٤٪</span>
              <span><i className="skill-cell success" /> ٨٥٪+</span>
              <span>· = ما اتسألش فيه</span>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function avgOf(r, topics, cell) {
  const cs = topics.map((t) => cell(r, t.topic)).filter(Boolean);
  return cs.length ? Math.round(cs.reduce((a, c) => a + c.pct, 0) / cs.length) : Infinity;
}
