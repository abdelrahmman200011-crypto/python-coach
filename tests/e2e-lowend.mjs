// 📱 بيمثّل موبايل ضعيف (٢ جيجا رام، معالجين، والمعالج أبطأ ٤ مرات) ويتأكد إن بايثون شغال عليه:
// بيحمّل، بيصحّح، بيعيد تشغيل نفسه لو الذاكرة كبرت أوي، ووقت الـ timeout بيطول بدل ما يقول «loop» غلط
// تشغيل: npm run dev:emulator (أو dev) ، وبعدين node tests/e2e-lowend.mjs
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 2 });
  Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 2 });
});
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await page.goto('http://localhost:5180/', { waitUntil: 'domcontentloaded', timeout: 90000 });

const r = await page.evaluate(async () => {
  const { runCode, preloadPython, LOW_END } = await import('/src/lib/runner.js');
  const out = { LOW_END };
  let t = performance.now();
  await preloadPython();
  out.bootMs = Math.round(performance.now() - t);
  const mark = 'import builtins\nbuiltins._pc_mark = getattr(builtins, "_pc_mark", 0) + 1\nprint(builtins._pc_mark)';
  out.mark1 = (await runCode(mark, [])).stdout.trim();
  out.mark2 = (await runCode(mark, [])).stdout.trim();
  // تصحيح عادي بالـ tests
  const g = await runCode('def sq(n):\n    return n * n', [{ call: 'sq(4)', expected: '16' }, { call: 'sq(-3)', expected: '9' }]);
  out.grade = `${g.passed}/${g.total}`;
  // كود بياكل ذاكرة كتير ← لازم يشتغل، وبعده بايثون يتعاد من جديد (العدّاد يرجع ١)
  t = performance.now();
  const big = await runCode('x = [i * i for i in range(4_000_000)]\nprint(len(x))', [], 20000);
  out.big = (big.error || big.stdout.trim()) + ` (${Math.round(performance.now() - t)}ms)`;
  await new Promise((res) => setTimeout(res, 500));
  await preloadPython();
  out.markAfterBig = (await runCode(mark, [])).stdout.trim();
  // loop مش بيخلص: الطبيعي ٢.٥ ثانية، على الموبايل الضعيف بتبقى ×٢.٥
  t = performance.now();
  const loop = await runCode('while True:\n    pass', [], 2500);
  out.loopMs = Math.round(performance.now() - t);
  out.loopErr = loop.error;
  await preloadPython();
  out.afterLoop = (await runCode('print("ok")', [])).stdout.trim();
  // التطبيق في الخلفية أكتر من دقيقة ← بايثون يتقفل (ذاكرة)، ولما يرجع يتجهّز لوحده
  await runCode(mark, []);
  let hidden = true;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise((res) => setTimeout(res, 95000));
  hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  await preloadPython();
  out.markAfterHidden = (await runCode(mark, [])).stdout.trim();
  return out;
});

console.log(r);
const checks = [
  ['يتعرّف إنه موبايل ضعيف', r.LOW_END === true],
  ['بايثون بيحمّل', r.bootMs > 0],
  ['بايثون نفسه بيفضل شغال بين التشغيلات', r.mark1 === '1' && r.mark2 === '2'],
  ['التصحيح شغال', r.grade === '2/2'],
  ['الكود الكبير اشتغل', /^4000000/.test(r.big)],
  ['بايثون اتعاد تشغيله بعد ما الذاكرة كبرت', r.markAfterBig === '1'],
  ['وقت الـ timeout اتمدّ (×٢.٥)', r.loopMs >= 6000 && /وقت أطول/.test(r.loopErr || '')],
  ['بعد الـ loop بايثون رجع يشتغل', r.afterLoop === 'ok'],
  ['في الخلفية بايثون اتقفل ورجع لوحده', r.markAfterHidden === '1'],
];
let bad = 0;
for (const [name, ok] of checks) { if (!ok) bad++; console.log(`${ok ? '✔' : '✖'} ${name}`); }
await browser.close();
console.log(bad ? `${bad} FAILED` : 'ALL LOW-END CHECKS PASSED');
process.exit(bad ? 1 : 0);
