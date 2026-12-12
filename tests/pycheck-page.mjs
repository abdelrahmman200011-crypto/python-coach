// بيشغّل صفحة فحص بايثون (/pycheck.html) زي موبايل، بعد ما الـ service worker يشتغل — ويطبع النتيجة
// تشغيل: node tools/serve-dist.mjs 5190 (بعد npm run build) ، وبعدين node tests/pycheck-page.mjs [url]
import { chromium } from 'playwright-core';

const BASE = process.argv[2] || 'http://localhost:5190/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 30000 }).catch(() => page.reload());
await page.goto(BASE + 'pycheck.html', { waitUntil: 'load' });
await page.click('#go');
await page.waitForSelector('#share:not([hidden])', { timeout: 900000 });
const rows = await page.$$eval('.test', (els) => els.map((e) => `${e.querySelector('.st').textContent} ${e.querySelector('b').textContent} (${e.querySelector('.ms').textContent}) → ${e.querySelector('.res').textContent}`));
console.log((await page.$eval('#info', (e) => e.innerText)).replace(/\n/g, ' | '));
console.log(rows.join('\n'));
console.log('page errors:', errs.length ? errs : 'none');
await browser.close();
