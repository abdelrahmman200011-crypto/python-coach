// lazy() بس بيتحمّل تاني مرة واحدة لو الملف القديم اختفى بعد تحديث (تاب مفتوح من نسخة قديمة)
import { lazy } from 'react';

const KEY = 'pc-chunk-reload';

export function lazyRetry(load) {
  return lazy(() => load().then(
    (m) => { sessionStorage.removeItem(KEY); return m; },
    (err) => {
      const last = Number(sessionStorage.getItem(KEY) || 0);
      if (navigator.onLine && Date.now() - last > 30000) {
        sessionStorage.setItem(KEY, String(Date.now()));
        window.location.reload(); // النسخة الجديدة هتجيب أسماء الملفات الجديدة
        return new Promise(() => {}); // نستنى الـ reload
      }
      throw err;
    },
  ));
}
