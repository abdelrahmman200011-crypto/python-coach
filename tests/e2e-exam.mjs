// تجربة كاملة على المحاكي بقواعد الأمان الحقيقية:
// الكوتش يضيف الاختبار وينشره ← الطالب يمتحن ويسلّم ← النتيجة لازم تطلع صح (مش ٠٪)
// تشغيل: المحاكي شغال + npm run dev:emulator ، وبعدين node tests/e2e-exam.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = 'http://localhost:5180/';
const exam = JSON.parse(fs.readFileSync(new URL('../src/data/python-exam.json', import.meta.url), 'utf8'));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const log = (...a) => console.log('•', ...a);
const errors = [];

async function login(email, name, uid) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('pc-whatsnew', '2026-12-tyko-academy'); } catch {} }); // «إيه الجديد» مايغطيش الصفحة
  const page = await ctx.newPage();
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /permission|PERMISSION|insufficient/i.test(t)) errors.push(`[${name}] ${t.slice(0, 200)}`); });
  page.on('pageerror', (e) => errors.push(`[${name}] pageerror ${e.message}`));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(async ({ email, name, uid }) => {
    const m = await import('/node_modules/.vite/deps/firebase_auth.js');
    const cred = m.GoogleAuthProvider.credential(JSON.stringify({ sub: uid, email, email_verified: true, name }));
    await m.signInWithCredential(m.getAuth(), cred);
  }, { email, name, uid });
  return page;
}
const click = async (page, text) => { await page.getByRole('button', { name: text }).first().click(); };

// ── الكوتش ──
const coach = await login('abdoxxstor@gmail.com', 'Coach', 'coach-e2e');
await coach.waitForSelector('text=أهلاً يا كوتش', { timeout: 20000 });
log('coach logged in');

// الطالب يسجّل الأول عشان يبقى في التيم
const student = await login('ahmed.e2e@example.com', 'Ahmed', 'student-e2e');
await student.waitForSelector('text=مفيش حاجة مطلوبة', { timeout: 20000 }).catch(() => {});
log('student logged in');

await coach.goto(BASE + '#/exams'); await coach.waitForSelector('text=ضيفه');
await click(coach, 'ضيفه');
await coach.waitForSelector('text=انشر وابعت إشعار', { timeout: 20000 });
await click(coach, 'انشر وابعت إشعار');
await click(coach, 'انشر 🚀');
await coach.waitForURL(/#\/exams\/[a-z0-9]+$/, { timeout: 20000 });
const examId = coach.url().split('/').pop();
log('exam published', examId);

// ── الطالب ──
await student.goto(BASE + '#/exam/' + examId);
await student.waitForSelector('text=ابدأ الاختبار', { timeout: 20000 });
const leakedBeforeStart = await student.evaluate(async (id) => {
  const fs = await import('/node_modules/.vite/deps/firebase_firestore.js');
  try { const s = await fs.getDoc(fs.doc(fs.getFirestore(), 'questions/' + id)); return s.exists() ? 'LEAKED' : 'empty'; } catch (e) { return 'blocked'; }
}, examId);
log('questions before start:', leakedBeforeStart);
await click(student, 'ابدأ الاختبار');
await student.waitForSelector('.q-card', { timeout: 20000 });
log('exam started, questions visible');

// يجاوب أول ١٠ صح والباقي سايبه
for (let i = 0; i < 10; i++) {
  const q = exam.questions[i];
  await student.locator('.q-card .option').nth(exam.key[q.id]).click();
  await click(student, 'التالي');
}
await student.waitForTimeout(1500);
await student.getByTitle('كل الأسئلة').click();
await student.locator('.modal').getByRole('button', { name: 'سلّم الاختبار' }).click();
await click(student, 'أيوه سلّم');
await student.waitForURL(/#\/result\//, { timeout: 30000 });
await student.waitForSelector('.result-hero', { timeout: 40000 });
const scoreText = await student.locator('.ring-text b').first().innerText();
const firstQ = await student.locator('.q-review').first().evaluate((el) => ({ cls: el.className, right: !!el.querySelector('.option.right'), wrong: !!el.querySelector('.option.wrong') }));
log('result score:', scoreText, '| q1:', JSON.stringify(firstQ));

// محاولة تعديل بعد التسليم لازم تترفض
const tamper = await student.evaluate(async (id) => {
  const fs = await import('/node_modules/.vite/deps/firebase_firestore.js');
  const m = await import('/node_modules/.vite/deps/firebase_auth.js');
  const uid = m.getAuth().currentUser.uid;
  try { await fs.updateDoc(fs.doc(fs.getFirestore(), 'submissions/' + id + '_' + uid), { answers: {} }); return 'ALLOWED'; } catch (e) { return 'blocked'; }
}, examId);
log('edit after submit:', tamper);

// الترتيب بيتحسب عند الكوتش
await coach.goto(BASE + '#/leaderboard');
await coach.waitForTimeout(6000);
log('leaderboard (coach):', (await coach.locator('.leaderboard').innerText().catch(() => '—')).replace(/\n/g, ' | '));
await student.goto(BASE + '#/me');
await student.waitForSelector('.me-hero', { timeout: 20000 });
log('student points:', (await student.locator('.me-hero .hero-stat b').innerText()));

const real = errors.filter((e) => !/Failed to load resource|favicon|ntfy/i.test(e));
console.log('\nerrors:', real.length ? real : 'none');
await browser.close();
