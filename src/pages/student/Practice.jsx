import { useEffect, useMemo, useState } from 'react';
import { useRoute, go, useDoc } from '../../lib/hooks.js';
import { afterAnswer, srState, MASTER_BOX, todaysReview, nextReviewStreak, shownStreak, questionsWord, minutesWord, backInWord } from '../../lib/review.js';
import { relTime } from '../../lib/time.js';
import { cheer, celebrate } from '../../lib/delight.js';
import ErrorExplain from '../../components/ErrorExplain.jsx';
import { BugHunt, EscapeRoom, DailyChallenge } from './Games.jsx';
import Playground from './Playground.jsx';
import { setDoc } from '../../backend/index.js';
import { useStudentData, collectMistakes } from '../../lib/studentData.js';
import { Badge, CodeBlock, Empty, Progress, Rich, Spinner } from '../../components/ui.jsx';
import { QuestionHeader } from '../../components/Question.jsx';
import CodeEditor from '../../components/CodeEditor.jsx';
import Icon from '../../components/Icon.jsx';
import Tyko from '../../components/Tyko.jsx';
import { looseOut } from '../../lib/grading.js';
import { n } from '../../lib/time.js';

export default function Practice({ profile, coach = false, offline = false }) {
  // الكوتش مالوش امتحانات، فبيفتح على الملعب على طول — ونفس الكلام لو مفيش نت
  const [r0, routeTab] = useRoute();
  const tab = (r0 === 'practice' && routeTab) || (coach || offline ? 'play' : 'review');
  return (
    <div className="stack">
      <div className="page-head">
        <div className="row gap">
          <Tyko mood={tab === 'play' || tab === 'escape' ? 'cool' : tab === 'bugs' || tab === 'daily' ? 'wink' : 'thinking'} size={66} float />
          <div><h1>💪 تدريب</h1><p className="muted">صلّح أخطاءك، وجرّب أي كود بايثون على الموبايل.</p></div>
        </div>
      </div>
      <div className="chips">
        <button className={'chip' + (tab === 'daily' ? ' on' : '')} onClick={() => go('practice/daily')}>📅 تحدي اليوم</button>
        <button className={'chip' + (tab === 'review' ? ' on' : '')} onClick={() => go('practice/review')}>🔁 مراجعة النهارده</button>
        <button className={'chip' + (tab === 'mistakes' ? ' on' : '')} onClick={() => go('practice/mistakes')}>📒 كشكول الأخطاء</button>
        <button className={'chip' + (tab === 'play' ? ' on' : '')} onClick={() => go('practice/play')}>🐍 ملعب بايثون</button>
        <button className={'chip' + (tab === 'bugs' ? ' on' : '')} onClick={() => go('practice/bugs')}>🐞 تحدّى تايكو</button>
        <button className={'chip' + (tab === 'escape' ? ' on' : '')} onClick={() => go('practice/escape')}>🚪 غرفة الهروب</button>
      </div>
      {offline && tab !== 'play' ? (
        <Empty mood="thinking" title="القسم ده محتاج نت 📴">المراجعة والتحديات بتتحفظ على السيرفر. ملعب بايثون بس اللي شغال من غير نت.</Empty>
      ) : tab === 'play' ? <Playground profile={profile} offline={offline} />
        : tab === 'daily' ? <DailyChallenge profile={profile} />
        : tab === 'bugs' ? <BugHunt profile={profile} />
        : tab === 'escape' ? <EscapeRoom profile={profile} />
        : tab === 'mistakes' ? <Mistakes profile={profile} /> : <Review profile={profile} />}
    </div>
  );
}

// ───────────────── مراجعة النهارده (تكرار متباعد) ─────────────────
function Review({ profile }) {
  const d = useStudentData(profile);
  const reviewDoc = useDoc('mastery/' + profile.id);
  const [session, setSession] = useState(null); // ترتيب ثابت للجلسة
  const [i, setI] = useState(0);
  const [score, setScore] = useState({ ok: 0, total: 0 });
  const all = useMemo(() => (d ? collectMistakes(d) : null), [d]);
  const plan = useMemo(() => (all ? todaysReview(all) : null), [all]);
  useEffect(() => { if (plan && session === null) setSession(plan.today.map((x) => x.k)); }, [plan, session]);
  if (!all || !plan || session === null || reviewDoc === undefined) return <Spinner />;

  const streak = shownStreak(reviewDoc?.review);
  const items = session.map((k) => all.find((x) => x.k === k)).filter(Boolean);
  const finishedSession = items.length > 0 && i >= items.length;

  const answered = async (ok) => {
    const s = { ok: score.ok + (ok ? 1 : 0), total: score.total + 1 };
    setScore(s);
    // آخر سؤال في الجلسة ← يتحسب يوم مراجعة
    if (s.total >= items.length) { setTimeout(() => celebrate('win'), 350); }
    if (s.total >= items.length) await setDoc('mastery/' + profile.id, { uid: profile.id, review: nextReviewStreak(reviewDoc?.review) }, true).catch(console.warn);
  };

  if (!all.length) return <Empty mood="laughing" title="مفيش حاجة تراجعها 🎉">أي سؤال تغلط فيه في اختبار هيدخل المراجعة ويرجعلك على فترات لحد ما تثبّته.</Empty>;

  if (finishedSession || (items.length === 0 && plan.finished)) {
    const s = shownStreak(reviewDoc?.review) || streak;
    return (
      <div className="card review-done">
        <Tyko mood="laughing" size={90} float />
        <h2>خلّصت مراجعة النهارده ✓</h2>
        {score.total > 0 && <p>جاوبت صح {n(score.ok)} من {n(score.total)}</p>}
        <div className="review-streak">🔥 {n(s)} {s === 1 ? 'يوم' : 'أيام'} مراجعة ورا بعض</div>
        <p className="muted small">{plan.dueTotal > items.length ? `فاضل ${n(plan.dueTotal - items.length)} سؤال هيجولك الأيام الجاية.` : 'ارجع بكرة لأسئلة جديدة.'} لو عاوز تتدرب أكتر افتح كشكول الأخطاء.</p>
        <button className="btn ghost" onClick={() => go('practice/mistakes')}>📒 كشكول الأخطاء</button>
      </div>
    );
  }

  if (items.length === 0) {
    const nextDue = Math.min(...all.map((x) => srState(x.m).due));
    return (
      <Empty mood="cool" title="مفيش مراجعة النهارده 😎">
        كل غلطاتك متراجعة. {Number.isFinite(nextDue) && nextDue > Date.now() ? `المراجعة الجاية ${relTime(nextDue)}.` : ''}
      </Empty>
    );
  }

  const cur = items[Math.min(i, items.length - 1)];
  return (
    <div className="stack sm">
      <div className="card review-head">
        <div className="grow">
          <b>🔁 {questionsWord(items.length)} النهارده — حوالي {minutesWord(Math.max(1, Math.round(items.length * 0.6)))}</b>
          <div className="small muted">من غلطاتك القديمة، بيرجعولك على فترات لحد ما يثبتوا في دماغك.</div>
          <Progress value={i} max={items.length} tone="success" />
        </div>
        <div className="review-streak sm" title="أيام مراجعة ورا بعض">🔥 {n(streak)}</div>
      </div>
      <PracticeCard key={cur.k} item={cur} uid={profile.id} pos={i} total={items.length} onNext={() => setI(i + 1)} onAnswered={answered} />
    </div>
  );
}

// ───────────────── كشكول الأخطاء ─────────────────
function Mistakes({ profile }) {
  const d = useStudentData(profile);
  const [show, setShow] = useState('todo');
  const [i, setI] = useState(0);
  const [order, setOrder] = useState(null); // ترتيب ثابت للجلسة عشان الكارت مايختفيش أول ما يتقفل
  const all = useMemo(() => (d ? collectMistakes(d) : null), [d]);
  useEffect(() => {
    if (all && order === null) setOrder(all.filter((x) => (show === 'todo' ? !x.m.mastered : x.m.mastered)).map((x) => x.k));
  }, [all, order, show]);
  if (!all || !order) return <Spinner />;
  const todo = all.filter((x) => !x.m.mastered);
  const mastered = all.filter((x) => x.m.mastered);
  const list = order.map((k) => all.find((x) => x.k === k)).filter(Boolean);
  const next = () => { if (i + 1 >= list.length) { setOrder(null); setI(0); } else setI(i + 1); };

  if (!all.length) return <Empty mood="laughing" title="مفيش أخطاء! 🎉">أي سؤال تغلط فيه في اختبار هيتجمع هنا عشان تتدرب عليه تاني.</Empty>;

  return (
    <div className="stack sm">
      <div className="card mistakes-head">
        <div className="grow">
          <b>اتقنت {n(mastered.length)} من {n(all.length)} غلطة</b>
          <div className="small muted">جاوب صح مرتين ورا بعض والسؤال يتقفل ✓</div>
          <Progress value={mastered.length} max={all.length} tone="success" />
        </div>
      </div>
      <div className="chips">
        <button className={'chip' + (show === 'todo' ? ' on' : '')} onClick={() => { setShow('todo'); setI(0); setOrder(null); }}>لسه ({n(todo.length)})</button>
        <button className={'chip' + (show === 'done' ? ' on' : '')} onClick={() => { setShow('done'); setI(0); setOrder(null); }}>اتقنتها ({n(mastered.length)})</button>
      </div>
      {list.length === 0 && (show === 'todo'
        ? <Empty mood="laughing" title="خلّصت كل أخطاءك 🔥">لما تغلط في اختبار جديد هيظهر هنا.</Empty>
        : <Empty mood="thinking" title="لسه مقفلتش أي سؤال">جاوب صح مرتين ورا بعض.</Empty>)}
      {list.length > 0 && <PracticeCard key={list[Math.min(i, list.length - 1)].k} item={list[Math.min(i, list.length - 1)]} uid={profile.id}
        pos={Math.min(i, list.length - 1)} total={list.length} onNext={next} />}
    </div>
  );
}

function PracticeCard({ item, uid, pos, total, onNext, onAnswered }) {
  const { q } = item;
  const [ans, setAns] = useState(q.type === 'output' ? '' : null);
  const [result, setResult] = useState(null);
  const [m0] = useState(item.m); // الحالة قبل ما يجاوب

  const [after, setAfter] = useState(null);
  const check = async (val = ans) => {
    const ok = q.type === 'output' ? looseOut(val) === looseOut(item.answer) : val === item.answer;
    const next = afterAnswer(m0, ok);
    setResult(ok); setAfter(next); cheer(ok);
    await setDoc('mastery/' + uid, { uid, items: { [item.k]: next } }, true);
    onAnswered?.(ok);
  };
  const choose = (v) => { if (result !== null) return; setAns(v); check(v); };
  const justMastered = !!after?.mastered && srState(m0).box < MASTER_BOX;
  const backIn = after ? Math.round((after.due - Date.now()) / 86400000) : 0;

  return (
    <div className="card q-card">
      <div className="row between wrap gap">
        <span className="small muted">{item.exam.title} · سؤال {n(item.n)}</span>
        <span className="small muted">{n(pos + 1)} / {n(total)}</span>
      </div>
      <QuestionHeader q={q} index={item.n - 1} />
      <div className="q-text"><Rich text={q.text} /></div>
      {q.code && <CodeBlock code={q.code} />}

      {q.type === 'mcq' && (
        <div className="options">
          {q.options.map((o, i) => {
            const cls = result === null ? (ans === i ? ' selected' : '') : i === item.answer ? ' right' : ans === i ? ' wrong' : '';
            return (
              <button key={i} className={'option' + cls} onClick={() => choose(i)}>
                <span className="opt-letter">{'أبجد'[i]}</span>
                {q.mono ? <pre className="opt-code" dir="ltr">{o}</pre> : <span dir="auto">{o}</span>}
              </button>
            );
          })}
        </div>
      )}
      {q.type === 'tf' && (
        <div className="options tf">
          {[true, false].map((v) => (
            <button key={String(v)} className={'option' + (result === null ? '' : v === item.answer ? ' right' : ans === v ? ' wrong' : '')} onClick={() => choose(v)}>{v ? 'صح ✔' : 'غلط ✘'}</button>
          ))}
        </div>
      )}
      {q.type === 'output' && (
        <div className="stack sm">
          <textarea dir="ltr" className="mono out-input" rows={2} value={ans} disabled={result !== null} onChange={(e) => setAns(e.target.value)} placeholder="..." />
          {result === null && <button className="btn primary" disabled={!ans.trim()} onClick={() => check()}>اتأكد</button>}
          {result === false && <div><div className="small muted">الصح:</div><pre className="out ok" dir="ltr">{item.answer}</pre></div>}
        </div>
      )}

      {result !== null && (
        <div className={'practice-result ' + (result ? 'ok' : 'bad')}>
          <Tyko mood={result ? (justMastered ? 'laughing' : 'happy') : 'sad'} size={56} />
          <div className="grow">
            <b>{result ? (justMastered ? 'اتقنته! 🔒' : after?.mastered ? 'لسه فاكره 👏' : 'صح 👏 جاوبه صح مرة كمان وتتقنه') : 'لسه 😅 بص على الإجابة الصح'}</b>
            <div className="small muted">{result ? `هيرجعلك ${backInWord(backIn)} عشان تتأكد إنك فاكره` : 'هيرجعلك بكرة تجربه تاني'}</div>
          </div>
          <button className="btn primary" onClick={onNext}>التالي<Icon name="next" size={16} /></button>
        </div>
      )}
    </div>
  );
}
