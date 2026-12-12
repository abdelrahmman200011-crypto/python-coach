// بيفتح النسخة المحلية (بنفس headers الموقع) في Edge مخفي ويتأكد إن الـ CSP مش بيمنع حاجة مهمة
import { chromium } from 'playwright-core';

const URL = process.argv[2] || 'http://localhost:5190/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' || /Content Security Policy|Refused/i.test(m.text())) problems.push(m.text()); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));

const res = await page.goto(URL, { waitUntil: 'networkidle' });
console.log('status', res.status(), '| CSP header:', !!res.headers()['content-security-policy']);
console.log('login page rendered:', await page.locator('text=ادخل بحساب جوجل').count() > 0);
console.log('fonts loaded:', await page.evaluate(() => document.fonts.check('16px "IBM Plex Sans Arabic"')));

// Pyodide جوه Worker تحت نفس الـ CSP
const py = await page.evaluate(() => new Promise((resolve) => {
  const w = new Worker('/py-worker.js');
  const t = setTimeout(() => resolve('timeout'), 60000);
  w.onmessage = (e) => {
    if (e.data.type === 'ready') w.postMessage({ id: 1, code: 'def f(x):\n    return x * 2\nprint("hi")', tests: [{ call: 'f(21)', expected: '42' }] });
    else if (e.data.type === 'boot-error') { clearTimeout(t); resolve('boot-error ' + e.data.error); }
    else if (e.data.id === 1) { clearTimeout(t); resolve(JSON.stringify({ passed: e.data.result.passed, stdout: e.data.result.stdout })); }
  };
  w.onerror = (e) => { clearTimeout(t); resolve('worker error ' + e.message); };
}));
console.log('pyodide under CSP:', py);

// ntfy + Firebase endpoints مسموحين في connect-src
const fetches = await page.evaluate(async () => {
  const out = {};
  for (const [k, u] of Object.entries({ ntfy: 'https://ntfy.sh/v1/health', firestore: 'https://firestore.googleapis.com/' })) {
    try { await fetch(u, { mode: 'no-cors' }); out[k] = 'allowed'; } catch (e) { out[k] = 'BLOCKED ' + e.message; }
  }
  return out;
});
console.log('connect-src:', JSON.stringify(fetches));

// Google sign-in script (popup flow) مسموح يتحمّل
const gapi = await page.evaluate(() => new Promise((r) => { const s = document.createElement('script'); s.src = 'https://apis.google.com/js/api.js'; s.onload = () => r('loaded'); s.onerror = () => r('BLOCKED'); document.head.appendChild(s); }));
console.log('apis.google.com script:', gapi);

console.log('problems:', problems.length ? problems : 'none');
await browser.close();
