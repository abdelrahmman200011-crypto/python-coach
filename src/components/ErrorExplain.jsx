// فقاعة تايكو اللي بتشرح الـ error بالمصري
import { useState } from 'react';
import Tyko from './Tyko.jsx';
import { explainError } from '../lib/pyErrors.js';
import { n } from '../lib/time.js';

// الكود الإنجليزي جوه جملة عربي بيتقلب (str() بتبان «)(str»)، فبنعزل كل حتة كود في <bdi dir="ltr">
const CODE_RUN = /([A-Za-z_0-9][\x21-\x7E]*(?: [\x21-\x7E]+)*)/;
function Mixed({ text }) {
  return String(text).split(CODE_RUN).map((part, i) => {
    if (i % 2 === 0) return part;
    const [, run, tail] = part.match(/^(.*?)([.,:;]?)$/);
    return <span key={i}><bdi dir="ltr" className="code-run">{run}</bdi>{tail}</span>;
  });
}

export default function ErrorExplain({ error, code, file = null, compact = false }) {
  const [raw, setRaw] = useState(false);
  const e = explainError(error, code);
  if (!e) return null;
  return (
    <div className={'err-explain' + (compact ? ' compact' : '')}>
      <Tyko mood={e.mood} size={compact ? 44 : 56} />
      <div className="grow">
        <b><Mixed text={e.title} /></b>
        <div className="small"><Mixed text={e.body} /></div>
        {e.lineText != null && (
          <div className="err-line"><span className="small muted">سطر {n(e.line)}{file && <> في <bdi dir="ltr" className="code-run">{file}</bdi></>}:</span><pre dir="ltr">{e.lineText.trim() || '(سطر فاضي)'}</pre></div>
        )}
        {e.fix && <div className="err-fix"><span className="small muted">مثال صح:</span><pre dir="ltr">{e.fix}</pre></div>}
        <button className="link-btn small" onClick={() => setRaw(!raw)}>{raw ? 'اخفي' : 'شوف'} رسالة بايثون الأصلية</button>
        {raw && <pre className="err" dir="ltr">{error}</pre>}
      </div>
    </div>
  );
}
