// 🧯 سجل الأخطاء: أي error يحصل عند طالب على موبايله بيتسجّل في errors/ والكوتش يشوفه في «سجل الأخطاء»
// بنفلتر الدوشة (النت، الإضافات، ResizeObserver…) وبنبعت ٥ بالكتير في كل جلسة ومن غير تكرار.
import { setDoc, newId } from '../backend/index.js';

let who = null;
export const setErrorUser = (p) => { who = p ? { uid: p.id, name: p.name || '' } : null; };

const sent = new Set();
const NOISE = /ResizeObserver|Script error|NetworkError|Failed to fetch|Load failed|network|offline|unavailable|ChunkLoadError|dynamically imported module|Loading chunk|AbortError|The user aborted|cancelled|NotAllowedError|play\(\) request|QuotaExceeded/i;
const build = () => (document.querySelector('script[src*="/assets/index-"]')?.getAttribute('src') || '').replace(/^.*index-|\.js$/g, '') || 'dev';

export function logError(err, kind = 'error', extra = '', { force = false } = {}) {
  try {
    if (!who || sent.size >= 5) return;
    const msg = String(err?.message || err || 'unknown').slice(0, 300);
    const stack = String(err?.stack || '').slice(0, 1800);
    if (!force && NOISE.test(msg)) return;
    // من إضافة في المتصفح مش من الكود بتاعنا
    if (!force && stack && !stack.includes(location.origin) && !stack.includes('/src/') && !stack.includes('/assets/')) return;
    const key = msg.slice(0, 120);
    if (sent.has(key)) return;
    sent.add(key);
    setDoc('errors/' + newId(16), {
      uid: who.uid, name: who.name.slice(0, 80), kind: String(kind).slice(0, 20), msg, stack,
      extra: String(extra || '').slice(0, 1000), route: (location.hash || '#/').slice(0, 120),
      ua: navigator.userAgent.slice(0, 200), build: build().slice(0, 40), at: Date.now(),
    }).catch(() => {});
  } catch { /* السجل نفسه مايوقعش التطبيق أبداً */ }
}

export function installErrorLog() {
  window.addEventListener('error', (e) => logError(e.error || e.message, 'error'));
  window.addEventListener('unhandledrejection', (e) => logError(e.reason, 'promise'));
}
