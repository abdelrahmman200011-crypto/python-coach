import { useState } from 'react';
import { useExam } from '../../lib/examStore.js';
import { similarPairs } from '../../lib/similarity.js';
import { useCollection, useDoc, useNow, go } from '../../lib/hooks.js';
import { Avatar, Badge, CodeBlock, Progress, Spinner, Stat, TopicBars, Rich } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { gradeSubmission, isAssigned, scoreTone, TYPE_LABEL } from '../../lib/grading.js';
import { isOnline, students } from '../../lib/coach.js';
import { dueLabel, fmtDuration, n, relTime, fmtDateTime } from '../../lib/time.js';

export default function ExamResults({ id }) {
  const exam = useExam(id);
  const key = useDoc('keys/' + id);
  const subs = useCollection('submissions', [['examId', '==', id]]);
  const users = useCollection('users');
  const now = useNow(5000);
  if (exam === undefined || key === undefined || !subs || !users) return <Spinner />;
  if (!exam) return <div className="card">الاختبار ده مش موجود. <a href="#/exams">ارجع</a></div>;

  const isTask = exam.kind === 'task';
  const team = students(users).filter((u) => isAssigned(exam, u.id));
  const rows = team.map((u) => {
    const s = subs.find((x) => x.uid === u.id);
    const g = s && !isTask ? gradeSubmission(exam, key, s) : null;
    return { u, s, g };
  });
  const done = rows.filter((r) => r.s?.status === 'submitted');
  const avg = !isTask && done.length ? Math.round(done.reduce((a, r) => a + r.g.pct, 0) / done.length) : null;

  // تحليل الأسئلة
  const qStats = !isTask ? exam.questions.map((q, i) => {
    let right = 0, cnt = 0, time = 0;
    for (const r of done) {
      const st = r.g.perQ[q.id];
      cnt++; if (st.status === 'correct') right++;
      time += r.s.timePerQ?.[q.id] || 0;
    }
    return { q, i, pct: cnt ? Math.round((right / cnt) * 100) : null, avgTime: cnt ? time / cnt : null };
  }) : [];
  const hardest = qStats.filter((x) => x.pct != null).sort((a, b) => a.pct - b.pct).slice(0, 8);
  const byTopic = {};
  if (!isTask) for (const r of done) for (const [t, v] of Object.entries(r.g.byTopic)) {
    byTopic[t] = byTopic[t] || { earned: 0, max: 0 }; byTopic[t].earned += v.earned; byTopic[t].max += v.max;
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <a className="back" href="#/exams"><Icon name="back" size={16} />الاختبارات</a>
          <h1>{exam.title}</h1>
          <div className="small muted">{isTask ? 'تاسك' : `${n(exam.questions.length)} سؤال`} · {dueLabel(exam.dueAt, now).text}</div>
        </div>
        <button className="btn" onClick={() => go('exams/' + id + '/edit')}><Icon name="edit" size={16} />تعديل</button>
      </div>

      <div className="stats">
        <Stat icon="👥" label="مطلوب منهم" value={n(team.length)} />
        <Stat icon="✍️" label="بيحلّوا دلوقتي" value={n(rows.filter((r) => r.s?.status === 'in_progress').length)} />
        <Stat icon="✅" label="سلّموا" value={n(done.length)} />
        {!isTask && <Stat icon="🎯" label="المتوسط" value={avg == null ? '—' : n(avg) + '٪'} />}
      </div>

      {!isTask && <SimilarityCard exam={exam} keyDoc={key} done={done} />}

      <section className="card">
        <div className="card-title">الطلاب</div>
        <div className="list">
          {rows.map(({ u, s, g }) => {
            const answered = Object.keys(s?.answers || {}).length;
            return (
              <a key={u.id} className="list-row" href={s ? '#/sub/' + s.id : undefined}>
                <Avatar name={u.name} photo={u.photo} online={isOnline(u, now)} />
                <div className="grow">
                  <b>{u.name}</b>
                  <div className="small muted">
                    {!s && 'لسه مابدأش'}
                    {s?.status === 'in_progress' && <>بيحل — سؤال {n((s.currentQ || 0) + 1)} · جاوب {n(answered)}/{n(exam.questions?.length || 0)} · نشط {relTime(s.lastActivity, now)}</>}
                    {s?.status === 'submitted' && <>سلّم {relTime(s.submittedAt, now)}{s.startedAt && !isTask ? ` · خد ${fmtDuration(s.submittedAt - s.startedAt)}` : ''}{s.tabSwitches ? ` · خرج من الصفحة ${n(s.tabSwitches)} مرة` : ''}</>}
                  </div>
                  {s?.status === 'in_progress' && !isTask && <Progress value={answered} max={exam.questions.length} thin />}
                </div>
                {s?.status === 'in_progress' && <Badge tone="success" pulse>بيحل</Badge>}
                {s?.status === 'submitted' && g && <Badge tone={scoreTone(g.pct)}>{n(g.earned)}/{n(g.max)} · {n(g.pct)}٪</Badge>}
                {s?.status === 'submitted' && isTask && <Badge tone="success">خلّص ✓</Badge>}
                {!s && <Badge tone={exam.dueAt && exam.dueAt < now ? 'danger' : 'muted'}>{exam.dueAt && exam.dueAt < now ? 'متأخر' : 'مستني'}</Badge>}
              </a>
            );
          })}
          {rows.length === 0 && <div className="muted">مفيش طلاب متعيّنين للاختبار ده.</div>}
        </div>
      </section>

      {!isTask && done.length > 0 && (
        <div className="grid-2">
          <section className="card">
            <div className="card-title">المستوى حسب الموضوع</div>
            <TopicBars byTopic={byTopic} />
          </section>
          <section className="card">
            <div className="card-title">أصعب الأسئلة</div>
            <div className="list">
              {hardest.map(({ q, i, pct, avgTime }) => (
                <div key={q.id} className="list-row static">
                  <span className="q-num">{n(i + 1)}</span>
                  <div className="grow">
                    <div className="q-wrap"><Rich text={q.text.split('\n')[0]} /></div>
                    <div className="small muted">{TYPE_LABEL[q.type]} · متوسط الوقت {fmtDuration(avgTime)}</div>
                  </div>
                  <Badge tone={scoreTone(pct)}>{n(pct)}٪ صح</Badge>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
      {isTask && done.length > 0 && (
        <section className="card">
          <div className="card-title">ملاحظات الطلاب</div>
          {done.map(({ u, s }) => (
            <a key={u.id} className="note" href={'#/sub/' + s.id}><b>{u.name}</b> <span className="small muted">{fmtDateTime(s.submittedAt)}</span> {s.approved ? <Badge tone="success">معتمد ✓</Badge> : <Badge tone="warn">مستني اعتمادك</Badge>}<p>{s.note || '—'}</p></a>
          ))}
        </section>
      )}
    </div>
  );
}

// 🕵️ أكواد متشابهة بشكل مريب في نفس السؤال (حتى لو غيّروا أسماء المتغيرات)
function SimilarityCard({ exam, keyDoc, done }) {
  const [open, setOpen] = useState(null);
  const codeQs = exam.questions.map((q, i) => ({ q, i })).filter(({ q }) => q.type === 'code');
  if (!codeQs.length || done.length < 2) return null;
  const found = codeQs.flatMap(({ q, i }) => similarPairs(
    done.map((r) => ({ who: r.u, sid: r.s.id, code: r.s.answers?.[q.id] || '' })),
    { starter: q.starter || '', model: typeof keyDoc?.answers?.[q.id] === 'string' ? keyDoc.answers[q.id] : '' },
  ).map((p) => ({ ...p, q, i })));
  return (
    <section className="card">
      <div className="card-title">🕵️ تشابه الأكواد {found.length ? <Badge tone="warn">{n(found.length)}</Badge> : null}</div>
      {!found.length ? (
        <div className="small muted">✅ مفيش أكواد متشابهة بشكل مريب في أسئلة الكود ({n(codeQs.length)} سؤال).</div>
      ) : (
        <div className="stack sm">
          <div className="small muted">التشابه محسوب بعد ما بنتجاهل أسماء المتغيرات والمسافات والكومنتات. ده مؤشر بس — بص على الكودين بنفسك قبل ما تحكم.</div>
          {found.map((p, k) => (
            <div key={k} className="sim-row">
              <div className="row gap wrap">
                <Badge tone={p.score >= 0.95 ? 'danger' : 'warn'}>{n(Math.round(p.score * 100))}٪</Badge>
                <span className="grow">سؤال {n(p.i + 1)}: <b>{p.a.who.name}</b> ↔ <b>{p.b.who.name}</b></span>
                <button className="link-btn small" onClick={() => setOpen(open === k ? null : k)}>{open === k ? 'اخفي' : 'قارن الكودين'}</button>
              </div>
              {open === k && (
                <div className="grid-2 sim-compare">
                  <div><a className="small" href={'#/sub/' + p.a.sid}>{p.a.who.name}</a><CodeBlock code={p.a.code} /></div>
                  <div><a className="small" href={'#/sub/' + p.b.sid}>{p.b.who.name}</a><CodeBlock code={p.b.code} /></div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
