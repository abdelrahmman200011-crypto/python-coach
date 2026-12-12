// تشغيل كود Python جوه المتصفح (Pyodide) في Web Worker مع timeout
// التحميل: بنحاول ٣ مرات، ولو أول مرة فشلت وإحنا على النت بنمسح نسخة بايثون المتخزّنة (لو باظت) وننزّلها تاني.
// ولو فشل خالص بنبعت السبب الحقيقي لـ «سجل الأخطاء» عند الكوتش.
import { logError } from './errorLog.js';

const PY_CACHE = 'pyodide-0.29.5';
// 📱 الموبايلات الضعيفة (٢–٤ جيجا رام / معالج بطيء): وقت أطول للتحميل والتشغيل، وذاكرة أقل لبايثون
const MEM = navigator.deviceMemory || 4;
const CORES = navigator.hardwareConcurrency || 4;
export const LOW_END = MEM <= 4 || CORES <= 4;
const SLOW = MEM <= 2 || CORES <= 2 ? 2.5 : LOW_END ? 2 : 1; // الكود بياخد وقت أطول على المعالج الضعيف — مانقولش «loop مش بيخلص» غلط
const BOOT_TIMEOUT = LOW_END ? 150000 : 90000;
// ذاكرة بايثون (wasm) بتكبر ومبتصغرش — لو عدّت الحد بنعيد تشغيله عشان الموبايل مايقفلش التطبيق
const HEAP_LIMIT = (MEM <= 2 ? 96 : LOW_END ? 160 : 320) * 1048576;
let worker = null;
let ready = null;
let seq = 0;
let lastUse = 0;
const pending = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function bootOnce() {
  return new Promise((resolve, reject) => {
    let w;
    try { w = new Worker(import.meta.env.BASE_URL + 'py-worker.js'); } catch (e) { reject(e); return; }
    const fail = (err) => { clearTimeout(t); w.terminate(); reject(err); };
    const t = setTimeout(() => fail(new Error(`timeout: بايثون أخد أكتر من ${BOOT_TIMEOUT / 1000} ثانية عشان يحمّل`)), BOOT_TIMEOUT);
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'ready') { clearTimeout(t); resolve(w); return; }
      if (m.type === 'boot-error') { const err = new Error(m.error); if (m.stack) err.stack = m.stack; fail(err); }
    };
    w.onerror = (ev) => { ev.preventDefault?.(); fail(new Error('worker: ' + (ev.message || 'الملف ما اتحمّلش'))); };
  });
}

function attach(w) {
  w.onmessage = (e) => {
    const m = e.data;
    const p = pending.get(m.id);
    if (p) { clearTimeout(p.timer); pending.delete(m.id); p.resolve(m.result); }
    lastUse = Date.now();
    if (m.heap > HEAP_LIMIT && !pending.size) { reset(); setTimeout(() => preloadPython().catch(() => {}), 300); }
  };
  // لو الـ worker وقع وهو بيشغّل (ذاكرة مثلاً) ← نقفل الطلبات المعلّقة ونبدأ واحد جديد المرة الجاية
  w.onerror = (ev) => {
    ev.preventDefault?.();
    for (const [id, p] of pending) { clearTimeout(p.timer); p.resolve(p.fail('بايثون وقف فجأة 😕 دوس «شغّل» تاني')); pending.delete(id); }
    reset();
  };
}

function reset() {
  try { worker?.terminate(); } catch { /* */ }
  worker = null;
  ready = null;
}

// بعد فشلين: لو النت شغال فعلاً (نجيب ملف صغير من السيرفر مش من الكاش) ← يبقى النسخة المتخزّنة على الجهاز باظت، نمسحها
// ولو مفيش نت حقيقي مش بنمسح حاجة (عشان مانبوّظش الشغل من غير نت)
async function dropBrokenCache() {
  if (!('caches' in window) || !navigator.onLine) return;
  try {
    const r = await fetch(`/pyodide/0.29.5/pyodide-lock.json?check=${Date.now()}`, { cache: 'no-store' });
    if (r.ok) await caches.delete(PY_CACHE);
  } catch { /* مفيش نت فعلاً */ }
}

function boot() {
  ready = (async () => {
    let last;
    for (let i = 0; i < 3; i++) {
      try {
        worker = await bootOnce();
        attach(worker);
        lastUse = Date.now();
        return;
      } catch (e) {
        // نفس الغلط بالظبط مرتين (حتى بعد ما نزّلنا من جديد) ← مفيش فايدة نستنى أكتر، نقول للطالب على طول
        // (أخطاء النت لأ — النت الضعيف يستاهل محاولة كمان)
        const net = /fetch|network|timeout|connection|ERR_/i.test(String(e.message));
        if (!net && last && String(last.message) === String(e.message)) { last = e; break; }
        last = e;
        // أول فشل: لو النسخة المتخزّنة على الجهاز باظت نمسحها (بس لو النت شغال فعلاً) وننزّل من جديد
        if (i === 0) await dropBrokenCache();
        await sleep(500 * (i + 1));
      }
    }
    logError(last, 'python', 'online=' + navigator.onLine + ' mem=' + (navigator.deviceMemory || '?'), { force: true });
    throw last;
  })();
  ready.catch(() => { worker = null; ready = null; });
}

export function preloadPython() {
  if (!ready) boot();
  return ready;
}

// opts (للملعب بس): { stdin: [سطور], files: {'helpers.py': '...'}, trace: true }
export async function runCode(code, tests, timeoutMs = 6000, opts = undefined) {
  try {
    await preloadPython();
  } catch (e) {
    return failAll(tests, navigator.onLine
      ? 'مقدرناش نجهّز بايثون على جهازك 😕 دوس «شغّل» تاني — ولو اتكررت، تفاصيل المشكلة وصلت للكوتش. (' + String(e?.message || e).slice(0, 90) + ')'
      : 'إنت من غير نت، وبايثون لسه ما اتحفظش على جهازك 📴 افتح الملعب مرة وإنت على النت، وبعد كده هيشتغل من غير نت');
  }
  const id = ++seq;
  lastUse = Date.now();
  timeoutMs = Math.round(timeoutMs * SLOW);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reset();
      preloadPython().catch(() => {});
      resolve(failAll(tests, '⏱️ الكود أخد وقت أطول من المسموح — غالباً فيه loop مش بيخلص'));
    }, timeoutMs);
    pending.set(id, { resolve, timer, fail: (msg) => failAll(tests, msg) });
    worker.postMessage({ id, code, tests, opts });
  });
}

function failAll(tests, error) {
  return {
    error, stdout: '', passed: 0, total: tests.length,
    tests: tests.map((t) => ({ call: t.call, expected: t.expected, passed: false, got: null, error: null })),
  };
}

// نسخة مختصرة تتحفظ في قاعدة البيانات
export const compactResult = (r) => ({
  passed: r.passed, total: r.total, error: r.error || null,
  stdout: (r.stdout || '').slice(-1500),
  tests: r.tests.map((t) => ({ call: t.call, expected: t.expected, passed: t.passed, got: t.got ?? null, error: t.error ?? null })),
  at: Date.now(),
});

// 📱 على الموبايل الضعيف: لو التطبيق راح في الخلفية أكتر من دقيقة نقفل بايثون (بيوفّر ~١٠٠ ميجا أو أكتر)
// عشان أندرويد مايقفلش التطبيق كله ويضيّع شغل الطالب — ولما يرجع بنجهّزه تاني لوحده
if (LOW_END && typeof document !== 'undefined') {
  let hiddenAt = 0;
  let released = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (released) { released = false; preloadPython().catch(() => {}); }
  });
  setInterval(() => {
    if (!worker || pending.size) return;
    const idle = Date.now() - Math.max(lastUse, hiddenAt);
    if (document.hidden && Date.now() - hiddenAt > 60000) { reset(); released = true; }
    else if (!document.hidden && idle > 15 * 60000) reset(); // ربع ساعة من غير ما حد يشغّل كود
  }, 30000);
}
