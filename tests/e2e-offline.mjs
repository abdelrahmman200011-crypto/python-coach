// بيتأكد إن ملعب بايثون بيشتغل من غير نت على نسخة البناء الحقيقية (service worker + Pyodide متخزّن)
// تشغيل:
//   1) firebase emulators شغالين (auth + firestore)
//   2) npm run build -- --mode emulator   (بيعمل dist + sw.js)
//   3) node tools/serve-dist.mjs 5190
//   4) node tests/e2e-offline.mjs
import { chromium } from 'playwright-core';

const BASE = process.argv[2] || 'http://localhost:5190/';
const log = (...a) => console.log('·', ...a);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
await ctx.addInitScript(() => { try { localStorage.setItem('pc-whatsnew', '2026-12-tyko-academy'); } catch {} }); // «إيه الجديد» مايغطيش الصفحة
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

// 1) دخول (على النت) من شاشة الإيميوليتر
await page.goto(BASE, { waitUntil: 'load' });
const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: /جوجل|Google/ }).click()]);
await popup.waitForLoadState();
const add = popup.getByText(/Add new account/i);
if (await add.count()) {
  await add.click();
  await popup.getByText(/Auto-generate user information/i).click().catch(() => {});
  await popup.getByRole('button', { name: /Sign in with Google\.com/i }).click();
}
await page.waitForFunction(() => [...document.querySelectorAll('.bottom-nav, .sidebar')].some((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0), null, { timeout: 30000 }); // أي واحد ظاهر (الموبايل: الشريط اللي تحت)
log('signed in');

// 2) نستنى الـ service worker يمسك الصفحة ويحفظ التطبيق + بايثون
await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 30000 }).catch(async () => { await page.reload(); });
await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 30000 });
await page.evaluate(() => navigator.serviceWorker.controller.postMessage('warm-python'));
// (waitForFunction مابيستناش دالة async — كان بيعدّي على طول قبل ما التنزيل يخلص) ← نستنى بإيدينا
for (let t = 0; ; t++) {
  const done = await page.evaluate(async () => {
    const have = (await (await caches.open('pyodide-0.29.5')).keys()).map((r) => new URL(r.url).pathname);
    return ['pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide.asm.js', 'pyodide.js', 'pyodide-lock.json'].every((f) => have.includes(`/pyodide/0.29.5/${f}`));
  });
  if (done) break;
  if (t > 90) throw new Error('بايثون ما اتحفظش في ٣ دقايق');
  await page.waitForTimeout(2000);
}
log('python cached for offline');
// اتأكد إنه ما زارش الملعب لسه وهو أونلاين (عشان الاختبار يبقى حقيقي)
log('url before offline:', page.url());

// 3) نقطع النت خالص ونعمل reload
await ctx.setOffline(true);
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('.offline-bar', { timeout: 30000 });
log('offline bar:', (await page.locator('.offline-bar').innerText()).slice(0, 60));

// 4) الملعب: نكتب كود ونشغّله
await page.goto(BASE + '#/practice/play');
await page.waitForSelector('.cm-content', { timeout: 20000 });
await page.locator('.cm-content').click();
await page.keyboard.press('Control+A');
await page.keyboard.type('nums = [3, 1, 2]\nprint(sorted(nums), sum(nums))');
await page.getByRole('button', { name: /^شغّل$/ }).click();
await page.waitForFunction(() => /\[1, 2, 3\] 6/.test(document.querySelector('.console pre')?.textContent || ''), null, { timeout: 90000 })
  .catch(async (e) => { console.log('playground shows:', await page.locator('.console').first().innerText().catch(() => '-'), '| keys:', await page.evaluate(async () => (await (await caches.open('pyodide-0.29.5')).keys()).map((r) => r.url.split('/').pop()).join(','))); throw e; });
log('offline output:', (await page.locator('.console pre').first().innerText()).trim());

// 5) صفحة محتاجة نت ← رسالة واضحة مش spinner
await page.goto(BASE + '#/results');
await page.waitForSelector('text=الصفحة دي محتاجة نت', { timeout: 10000 });
log('results page shows needs-internet ✓');

// 6) من غير نت وبايثون مش متحفظ ← لازم رسالة واضحة بسرعة (قبل كده كان بيعلّق للأبد)
await page.evaluate(() => caches.delete('pyodide-0.29.5'));
await page.goto(BASE + '#/practice/play');
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('.cm-content', { timeout: 20000 });
const t0 = Date.now();
await page.getByRole('button', { name: /^شغّل$/ }).click();
await page.waitForFunction(() => /من غير نت|مقدرناش/.test(document.querySelector('.console')?.textContent || ''), null, { timeout: 30000 });
log('missing python → clear message in', Date.now() - t0, 'ms:', (await page.locator('.console').first().innerText()).replace(/\s+/g, ' ').slice(0, 120));

await ctx.setOffline(false);
await browser.close();
if (errors.length) { console.log('page errors:', errors); process.exit(1); }
console.log('✔ ملعب بايثون شغال من غير نت');
