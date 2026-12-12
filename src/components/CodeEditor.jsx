// المحرر (CodeMirror) تقيل — بيتحمّل بس لما صفحة فيها كود تتفتح. الـ service worker بيحفظه للأوفلاين.
import { Suspense } from 'react';
import { lazyRetry } from '../lib/lazy.js';

const Impl = lazyRetry(() => import('./CodeEditorImpl.jsx'));

export default function CodeEditor(props) {
  return (
    <Suspense fallback={<pre className="editor editor-loading" dir="ltr" style={props.minHeight ? { minHeight: props.minHeight } : undefined}>{props.value || ' '}</pre>}>
      <Impl {...props} />
    </Suspense>
  );
}
