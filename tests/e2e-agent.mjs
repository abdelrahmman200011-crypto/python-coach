// تجربة «مساعد الأسئلة» من الأول للآخر على المحاكي — بـ Gemini مزيّف (page.route) وإشعارات مزيّفة
// تشغيل: المحاكي + npm run dev:emulator ، وبعدين node tests/e2e-agent.mjs
import { chromium } from 'playwright-core';

const BASE = 'http://localhost:5180/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const log = (...a) => console.log('•', ...a);
const errors = [], pushes = [], prompts = [];

const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
await ctx.addInitScript(() => { try { localStorage.setItem('pc-whatsnew', '2026-12-tyko-academy'); } catch {} }); // «إيه الجديد» مايغطيش الصفحة
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });

// ntfy مزيّف (مانبعتش إشعارات حقيقية)
await page.route('https://ntfy.sh/**', async (r) => { pushes.push(JSON.parse(r.request().postData() || '{}')); await r.fulfill({ status: 200, body: '{}' }); });

// Gemini مزيّف
let qn = 0;
const reply = (text, extra = {}) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP', ...extra }] }) });
await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
  const req = route.request();
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  const cors = { 'access-control-allow-origin': '*' };
  if (req.headers()['x-goog-api-key'] !== 'AIzaFAKEKEYFORTESTING1234') return route.fulfill({ status: 400, headers: cors, body: JSON.stringify({ error: { message: 'API key not valid' } }) });
  if (req.url().includes('/models?')) return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ models: [
    { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-flash-tts', supportedGenerationMethods: ['generateContent'] },
  ] }) });
  const body = JSON.parse(req.postData());
  const prompt = body.contents[0].parts[0].text;
  prompts.push({ url: req.url(), tools: !!body.tools, json: body.generationConfig?.responseMimeType, head: prompt.slice(0, 40) });
  const ok = (t, extra) => route.fulfill({ ...reply(t, extra), headers: cors });

  if (prompt.includes('رد بكلمة واحدة')) return ok('تمام');
  if (prompt.includes('افهم هو عاوز')) return ok(JSON.stringify({ heard: 'عاوز اختبار أنواع بيانات', topic: 'أنواع البيانات في بايثون', lessonId: 'datatypes',
    title: 'اختبار أنواع البيانات', description: 'ركّز', level: 'مبتدئ', minutes: 25, counts: { mcq: 14, tf: 4, output: 2, code: 0 }, notes: '' }));
  if (prompt.includes('ملخص مذاكرة')) {
    if (body.tools) return route.fulfill({ status: 400, headers: cors, body: JSON.stringify({ error: { message: 'Search grounding is not available on the free tier' } }) });
    return ok('ملخص: int, float, str, bool ...');
  }
  if (prompt.includes('عدد الأسئلة المطلوبة في الدفعة')) {
    const c = (re) => Number(prompt.match(re)?.[1] || 0);
    const qs = [];
    for (let i = 0; i < c(/\(mcq\): (\d+)/); i++) { qn++; qs.push({ type: 'mcq', topic: 'أنواع البيانات', text: `سؤال اختيار رقم ${qn}`, options: [`الصح ${qn}`, 'غلط أ', 'غلط ب', 'غلط ج'], answer: 0 }); }
    for (let i = 0; i < c(/\(tf\): (\d+)/); i++) { qn++; qs.push({ type: 'tf', topic: 'bool', text: `سؤال صح وغلط رقم ${qn}`, answer: true }); }
    for (let i = 0; i < c(/\(output\): (\d+)/); i++) { qn++; qs.push({ type: 'output', topic: 'print', text: 'إيه اللي هيتطبع؟', code: `print(${qn} * 2)`, answer: i === 0 ? '999' : String(qn * 2) }); }
    return ok(JSON.stringify({ title: 'x', questions: qs }));
  }
  if (prompt.includes('حل أسئلة بايثون')) {
    const chunk = JSON.parse(prompt.slice(prompt.indexOf('[')));
    const answers = {};
    chunk.forEach((q, i) => { answers[q.id] = q.type === 'tf' ? (i === 1 ? false : true) : q.options.findIndex((o) => o.startsWith('الصح')); });
    return ok(JSON.stringify({ answers }));
  }
  return ok('{}');
});

// دخول الكوتش
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.evaluate(async () => {
  const m = await import('/node_modules/.vite/deps/firebase_auth.js');
  await m.signInWithCredential(m.getAuth(), m.GoogleAuthProvider.credential(JSON.stringify({ sub: 'coach-e2e', email: 'abdoxxstor@gmail.com', email_verified: true, name: 'Coach' })));
});
await page.waitForSelector('text=أهلاً يا كوتش', { timeout: 20000 });
// نبدأ من الصفر (المحاكي فيه بيانات من تجربة قبل كده)
await page.evaluate(async () => {
  const b = await import('/src/backend/index.js');
  await b.deleteDoc('agent/config');
  await b.deleteDoc('agent/state');
});
await page.goto(BASE + '#/agent');
await page.waitForSelector('text=مفتاح Gemini', { timeout: 20000 });

// مفتاح غلط ← رسالة واضحة
await page.fill('input[placeholder="AIza…"]', 'AIzaWRONGKEY000000000000');
await page.getByRole('button', { name: 'جرّب واحفظ' }).click();
await page.waitForSelector('text=المفتاح مش صحيح', { timeout: 15000 });
log('wrong key → clear message');

await page.fill('input[placeholder="AIza…"]', 'AIzaFAKEKEYFORTESTING1234');
await page.getByRole('button', { name: 'جرّب واحفظ' }).click();
await page.waitForSelector('text=اقتراح النهارده', { timeout: 20000 });
log('key saved; suggestion card:', (await page.locator('.card', { hasText: 'اقتراح النهارده' }).innerText()).replace(/\n/g, ' | '));

// الطلب
await page.fill('textarea', 'اعمل ٢٠ سؤال عن أنواع البيانات');
await page.getByRole('button', { name: 'ابعت' }).click();
await page.waitForSelector('text=فهمت كده', { timeout: 20000 });
log('spec understood');
await page.getByRole('button', { name: /ابدأ \(/ }).click();
await page.waitForSelector('text=خلص!', { timeout: 120000 }).catch(async () => {
  console.log('STUCK. page:', (await page.locator('main').innerText()).slice(0, 1500));
  console.log('calls:', JSON.stringify(prompts.map((p) => p.head.slice(0, 25))), 'errors:', errors);
  await browser.close(); process.exit(1);
});
const res = await page.locator('.card', { hasText: 'خلص!' }).innerText();
log('result:', res.replace(/\n/g, ' | '));

// المسودة اتعملت والطلاب مايشوفوهاش
await page.getByRole('button', { name: 'راجع الأسئلة وانشر' }).click();
await page.waitForURL(/#\/exams\/\w+\/edit/, { timeout: 15000 });
await page.waitForSelector('text=انشر', { timeout: 15000 });
const examId = page.url().split('/').at(-2);
const check = await page.evaluate(async (id) => {
  const b = await import('/src/backend/index.js');
  const meta = await b.getDoc('exams/' + id);
  const key = await b.getDoc('keys/' + id);
  const qs = (await b.getDoc('questions/' + id)).questions;
  const pos = [0, 0, 0, 0]; qs.filter((q) => q.type === 'mcq').forEach((q) => { pos[key.answers[q.id]]++; if (!q.options[key.answers[q.id]].startsWith('الصح')) pos.push('MISMATCH ' + q.id); });
  const out = qs.filter((q) => q.type === 'output').map((q) => [q.code, key.answers[q.id]]);
  const st = await b.getDoc('agent/state');
  return { published: meta.published, source: meta.source, count: qs.length, ids: new Set(qs.map((q) => q.id)).size, mcqAnswerPositions: pos, outputs: out, lessonsDone: st?.done };
}, examId);
log('draft check:', JSON.stringify(check));
log('gemini calls:', JSON.stringify(prompts.map((p) => `${p.head.slice(0, 18)}${p.tools ? '+search' : ''}${p.json ? '+json' : ''}`)));
log('model used:', prompts.find((p) => p.url.includes(':generateContent'))?.url.match(/models\/([^:]+)/)?.[1]);
log('pushes:', JSON.stringify(pushes.map((p) => p.title + (p.delay ? ' @' + new Date(+p.delay * 1000).toLocaleString() : ''))));
const real = errors.filter((e) => !/Failed to load resource|favicon/i.test(e));
console.log('\nerrors:', real.length ? real : 'none');
await browser.close();
