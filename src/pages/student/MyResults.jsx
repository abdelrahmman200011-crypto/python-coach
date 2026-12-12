import { useStudentData } from '../../lib/studentData.js';
import { Badge, Empty, Spinner, TopicBars } from '../../components/ui.jsx';
import { gradeSubmission, scoreTone } from '../../lib/grading.js';
import { fmtDateTime, n } from '../../lib/time.js';

export default function MyResults({ profile }) {
  const d = useStudentData(profile);
  if (!d) return <Spinner />;
  const { exams, subs, keys } = d;
  const rows = subs.filter((s) => s.status === 'submitted')
    .map((s) => ({ s, e: exams.find((e) => e.id === s.examId) }))
    .filter((r) => r.e && r.e.kind !== 'task')
    .map((r) => ({ ...r, g: gradeSubmission(r.e, keys[r.e.id], r.s) }))
    .sort((a, b) => b.s.submittedAt - a.s.submittedAt);
  const byTopic = {};
  for (const r of rows) for (const [t, v] of Object.entries(r.g.byTopic)) {
    byTopic[t] = byTopic[t] || { earned: 0, max: 0 }; byTopic[t].earned += v.earned; byTopic[t].max += v.max;
  }
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.g.pct, 0) / rows.length) : null;

  return (
    <div className="stack">
      <div className="page-head"><div><h1>نتايجي</h1>{avg != null && <p className="muted">متوسطك {n(avg)}٪ في {n(rows.length)} اختبار</p>}</div></div>
      {rows.length === 0 && <Empty icon="📊" title="لسه مفيش نتايج">أول ما تسلّم اختبار هتلاقي نتيجته هنا.</Empty>}
      {rows.length > 0 && (
        <section className="card">
          <div className="card-title">مستواك العام</div>
          <TopicBars byTopic={byTopic} />
        </section>
      )}
      <div className="list">
        {rows.map(({ s, e, g }) => (
          <a key={s.id} className="card list-row" href={'#/result/' + e.id}>
            <div className="grow"><b>{e.title}</b><div className="small muted">{fmtDateTime(s.submittedAt)}{s.feedback ? ' · 💬 فيه ملاحظات' : ''}</div></div>
            <Badge tone={scoreTone(g.pct)}>{n(g.pct)}٪</Badge>
          </a>
        ))}
      </div>
    </div>
  );
}
