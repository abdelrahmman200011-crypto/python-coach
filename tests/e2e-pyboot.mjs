// بيتأكد إن تحميل بايثون بيستحمل النت الضعيف: لو ملف فشل مرة أو اتنين، بيحاول تاني ويشتغل
// ولو فشل على طول بيطلع رسالة واضحة بسرعة (مش يعلّق) ومن غير ما يوقع التطبيق.
// تشغيل: npm run dev:emulator (أو dev) ، وبعدين node tests/e2e-pyboot.mjs
import { chromium } from 'playwright-core';

const BASE = process.argv[2] || 'http://localhost:5180/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
let ok = true;
const check = (name, cond, info = '') => { console.log((cond ? '✔ ' : '✖ ') + name, info); if (!cond) ok = false; };

async function scenario(failTimes) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  let failed = 0;
  // ملف الـ wasm (أكبر ملف) بيفشل أول failTimes مرات — زي النت اللي بيقطع على الموبايل
  await ctx.route('**/pyodide.asm.wasm', (route) => (failed++ < failTimes ? route.abort('connectionreset') : route.continue()));
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const t0 = Date.now();
  const r = await page.evaluate(async () => {
    const { runCode } = await import('/src/lib/runner.js');
    return runCode('print(6 * 7)', [], 6000);
  });
  const ms = Date.now() - t0;
  await ctx.close();
  return { r, ms, failed: Math.min(failed, failTimes) };
}

const a = await scenario(1);
check('wasm fails once → retries and runs', a.r.stdout === '42\n', `(${a.ms}ms)`);
const b = await scenario(2);
check('wasm fails twice → still runs on 3rd try', b.r.stdout === '42\n', `(${b.ms}ms)`);
const c = await scenario(99);
check('wasm always fails → clear message, no hang', /مقدرناش نجهّز بايثون/.test(c.r.error || '') && c.ms < 30000, `(${c.ms}ms) ${String(c.r.error).slice(0, 140)}`);

await browser.close();
process.exit(ok ? 0 : 1);
