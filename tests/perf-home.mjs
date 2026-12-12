// قياس سرعة صفحة الطالب الرئيسية على موبايل ضعيف (CPU أبطأ ×RATE)
// تشغيل: المحاكي + npm run dev:emulator ، وبعد e2e-exam.mjs (عشان يبقى عند الطالب اختبار متسلّم)
//   node tests/perf-home.mjs [rate]    (PROFILE=1 للدوال الأتقل · LITE=1 من غير blur للمقارنة)
import { chromium } from 'playwright-core';

const BASE = 'http://localhost:5180/';
const RATE = Number(process.argv[2] || 6);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.addInitScript(() => {
  window.__long = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true });
});
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(async () => {
  const m = await import('/node_modules/.vite/deps/firebase_auth.js');
  const cred = m.GoogleAuthProvider.credential(JSON.stringify({ sub: 'student-e2e', email: 'ahmed.e2e@example.com', email_verified: true, name: 'Ahmed' }));
  await m.signInWithCredential(m.getAuth(), cred);
});
await page.waitForSelector('.hero', { timeout: 30000 });
if (process.env.LITE) await page.addStyleTag({ content: '*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important} body{background-attachment:scroll!important} .tyko.float{animation:none!important}' });
await page.waitForTimeout(2000);

const cdp = await ctx.newCDPSession(page);
await cdp.send('Performance.enable');
await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
await page.evaluate(() => { window.__long = []; });
await cdp.send('Profiler.enable'); await cdp.send('Profiler.start');
const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));

// يقعد على الصفحة ويعمل سكرول فوق وتحت
for (let i = 0; i < 10; i++) {
  await page.mouse.wheel(0, i % 2 ? -600 : 600);
  await page.waitForTimeout(1500);
}
const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
const d = (k) => +(m1[k] - m0[k]).toFixed(2);
const prof = (await cdp.send('Profiler.stop')).profile;
if (process.env.PROFILE) { const self = {}; const dt = prof.timeDeltas; const byId = Object.fromEntries(prof.nodes.map((n) => [n.id, n])); prof.samples.forEach((id, i) => { const f = byId[id].callFrame; const k = (f.functionName || '(anon)') + ' ' + f.url.split('/').pop() + ':' + f.lineNumber; self[k] = (self[k] || 0) + (dt[i] || 0); }); console.log(Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => Math.round(v / 1000) + 'ms ' + k).join('\n')); }
const long = await page.evaluate(() => window.__long);
console.log({
  cpuSlowdown: RATE, seconds: d('Timestamp'),
  scriptS: d('ScriptDuration'), styleS: d('RecalcStyleDuration'), layoutS: d('LayoutDuration'), taskS: d('TaskDuration'),
  longTasks: long.length, longestMs: Math.max(0, ...long),
});
await browser.close();
