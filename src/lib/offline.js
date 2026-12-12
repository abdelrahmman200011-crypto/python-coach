// وضع «من غير نت»: ملعب بايثون بس اللي بيشتغل، وباقي التطبيق محتاج نت (امتحانات، تسليم، ترتيب…).
import { useEffect, useState } from 'react';

export const PY_VER = '0.29.5';
const PROFILE_KEY = 'pc-profile';

export function useOnline() {
  const [on, setOn] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOn(true), down = () => setOn(false);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return on;
}

// آخر حساب فتح على الجهاز ده — الاسم والدور بس، عشان نعرف نفتح الملعب من غير نت
export function rememberProfile(p) {
  try { const v = JSON.stringify({ id: p.id, name: p.name, role: p.role, photo: p.photo || null }); localStorage.setItem(PROFILE_KEY, v); localStorage.setItem(PROFILE_KEY + ':' + p.id, v); } catch { /* مش مهم */ }
}
export function cachedProfile(uid) {
  try { const p = JSON.parse(localStorage.getItem(PROFILE_KEY + ':' + uid) || localStorage.getItem(PROFILE_KEY) || 'null'); return p && p.id === uid ? p : null; } catch { return null; }
}

// نطلب من الـ service worker ينزّل بايثون في الخلفية (مرة واحدة، وهو على النت)
export function warmPython() {
  const sw = navigator.serviceWorker?.controller;
  const c = navigator.connection;
  // مش على نت بطيء أو «توفير البيانات» (١٣ ميجا) — والملعب نفسه بينزّله لما يتفتح
  if (!sw || !navigator.onLine || c?.saveData || /(^|-)2g$|^3g$/.test(c?.effectiveType || '')) return;
  sw.postMessage('warm-python');
}

// هل بايثون متحفظ على الجهاز؟ (يعني الملعب هيشتغل من غير نت)
export async function pythonSavedOffline() {
  try {
    if (!('caches' in window)) return false;
    // الـ ٥ ملفات كلهم، وبـ keys() (اللي بيشوف الملفات اللي خلصت تنزيل بس)
    const have = (await (await caches.open('pyodide-' + PY_VER)).keys()).map((r) => new URL(r.url).pathname);
    return ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'].every((f) => have.includes(`/pyodide/${PY_VER}/${f}`));
  } catch { return false; }
}
