import { useState } from 'react';
import { Badge, CodeBlock, Rich } from './ui.jsx';
import { TYPE_LABEL } from '../lib/grading.js';
import { fmtDuration, n } from '../lib/time.js';
import ErrorExplain from './ErrorExplain.jsx';

const STATUS = {
  correct: { icon: '✅', tone: 'success', text: 'صح' },
  wrong: { icon: '❌', tone: 'danger', text: 'غلط' },
  partial: { icon: '🟡', tone: 'warn', text: 'جزئي' },
  unanswered: { icon: '⚪', tone: 'muted', text: 'ماتجاوبش' },
  pending: { icon: '⏳', tone: 'muted', text: 'مستني التصحيح' },
};

export function TestResults({ result, code, explain = false }) {
  if (!result) return null;
  // تايكو بيشرح أول error (لو الكود كله وقع، أو لو تيست وقع بـ error)
  const firstErr = result.error || (result.tests || []).find((t) => !t.passed && t.error)?.error;
  return (
    <>
      {explain && firstErr && <ErrorExplain error={firstErr} code={result.error ? code : ''} compact />}
      <TestList result={result} />
    </>
  );
}

function TestList({ result }) {
  return (
    <div className="tests">
      <div className="tests-head">
        <b>نتيجة التيستات: {n(result.passed)} / {n(result.total)}</b>
        {result.passed === result.total && result.total > 0 && <Badge tone="success">كله تمام 🎉</Badge>}
      </div>
      {result.error && <pre className="err" dir="ltr">{result.error}</pre>}
      <div className="tests-list" dir="ltr">
        {(result.tests || []).map((t, i) => (
          <div key={i} className={'test ' + (t.passed ? 'ok' : 'bad')}>
            <span className="test-icon">{t.passed ? '✓' : '✗'}</span>
            <code className="test-call">{t.call.split('\n').join('; ')}</code>
            <span className="test-arrow">→</span>
            <span className="test-exp">expected <code>{t.expected}</code></span>
            {!t.passed && (t.error || t.got != null) && (
              <span className="test-got">{t.error ? <>error <code>{t.error}</code></> : <>got <code>{t.got}</code></>}</span>
            )}
          </div>
        ))}
      </div>
      {result.stdout && (
        <details className="stdout">
          <summary>الـ output اللي اتطبع (print)</summary>
          <pre dir="ltr">{result.stdout}</pre>
        </details>
      )}
    </div>
  );
}

export function QuestionHeader({ q, index, total }) {
  return (
    <div className="q-head">
      <span className="q-num">سؤال {n(index + 1)}{total ? ` من ${n(total)}` : ''}</span>
      <Badge tone="primary">{TYPE_LABEL[q.type]}</Badge>
      {q.topic && <Badge>{q.topic}</Badge>}
      <span className="q-points">{n(q.points ?? 1)} {q.points === 1 ? 'درجة' : 'درجات'}</span>
    </div>
  );
}

/** عرض سؤال بعد التصحيح (للكوتش وللطالب) */
export function QuestionReview({ q, index, sub, keyVal, solution, grade, children }) {
  const [showSol, setShowSol] = useState(false);
  const ans = sub?.answers?.[q.id];
  const st = STATUS[grade?.status || 'pending'];
  const time = sub?.timePerQ?.[q.id];
  return (
    <div className={'card q-review ' + (grade?.status || '')}>
      <div className="q-review-top">
        <QuestionHeader q={q} index={index} />
        <div className="q-review-meta">
          {time != null && <span className="muted small">⏱ {fmtDuration(time)}</span>}
          <Badge tone={st.tone}>{st.icon} {st.text} · {n(grade?.earned ?? 0)}/{n(grade?.max ?? q.points)}</Badge>
        </div>
      </div>
      <div className="q-text"><Rich text={q.text} /></div>
      {q.code && <CodeBlock code={q.code} />}

      {q.type === 'mcq' && (
        <div className="options review">
          {q.options.map((o, i) => {
            const known = keyVal !== undefined && keyVal !== null; // لو التصحيح لسه ماوصلش مانلوّنش حاجة أحمر
            const chosen = ans === i, right = known && keyVal === i;
            return (
              <div key={i} className={'option' + (right ? ' right' : '') + (known && chosen && !right ? ' wrong' : '') + (chosen ? ' chosen' : '')}>
                <span className="opt-letter">{'أبجد'[i]}</span>
                {q.mono ? <pre className="opt-code" dir="ltr">{o}</pre> : <span dir="auto">{o}</span>}
                {chosen && <span className="opt-tag">{right ? 'إجابته ✓' : 'إجابته'}</span>}
                {!chosen && right && <span className="opt-tag">الصح</span>}
              </div>
            );
          })}
        </div>
      )}
      {q.type === 'tf' && (
        <div className="options review tf">
          {[true, false].map((v) => (
            <div key={String(v)} className={'option' + (keyVal === v ? ' right' : '') + (ans === v && keyVal !== v ? ' wrong' : '') + (ans === v ? ' chosen' : '')}>
              {v ? 'صح ✔' : 'غلط ✘'} {ans === v && <span className="opt-tag">إجابته</span>}
            </div>
          ))}
        </div>
      )}
      {q.type === 'output' && (
        <div className="out-compare">
          <div><div className="small muted">إجابته</div><pre dir="ltr" className={'out ' + (grade?.status === 'correct' ? 'ok' : 'bad')}>{ans || '—'}</pre></div>
          {keyVal != null && <div><div className="small muted">الـ output الصح</div><pre dir="ltr" className="out ok">{keyVal}</pre></div>}
        </div>
      )}
      {q.type === 'code' && (
        <>
          <div className="small muted">الكود بتاعه</div>
          <CodeBlock code={ans || q.starter || ''} />
          {sub?.verifiedAt && <div className="small text-success">🔒 النتيجة دي اتحسبت عند الكوتش (موثوقة)</div>}
          <TestResults result={sub?.verifiedAt ? sub?.verifiedCodeResults?.[q.id] : sub?.codeResults?.[q.id]} code={ans || q.starter || ""} explain />
          {solution && (
            <div>
              <button className="btn ghost sm" onClick={() => setShowSol(!showSol)}>{showSol ? 'إخفاء' : 'عرض'} الحل النموذجي</button>
              {showSol && <CodeBlock code={solution} />}
            </div>
          )}
        </>
      )}
      {children}
    </div>
  );
}
