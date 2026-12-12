// تجربة الميزات الجديدة على المحاكي: المتابعة، خريطة المهارات، التذكير الذكي، مراجعة النهارده
// تشغيل: المحاكي (firestore+auth, project python-coach-3c131) + npm run dev:emulator ، وبعدين node tests/e2e-features.mjs
import { chromium } from 'playwright-core';

const BASE = 'http://localhost:5180/';
const FS = 'http://127.0.0.1:8080/v1/projects/python-coach-3c131/databases/(default)/documents/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const log = (...a) => console.log('•', ...a);
const errors = [], pushes = [];
const H = 3600e3, D = 24 * H, now = Date.now();
let failed = false;
const expect = (cond, msg) => { if (!cond) { failed = true; console.log('  ✖ FAIL:', msg); } else console.log('  ✔', msg); };

// كتابة مباشرة في المحاكي (بتعدّي قواعد الأمان) عشان نجهّز بيانات
const val = (v) => v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(val) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
async function seed(path, data) {
  const r = await fetch(FS + path, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: val(data).mapValue.fields }) });
  if (!r.ok) throw new Error(path + ' ' + r.status + ' ' + await r.text());
}
async function wipe() { await fetch('http://127.0.0.1:8080/emulator/v1/projects/python-coach-3c131/databases/(default)/documents', { method: 'DELETE' }); }

async function login(email, name, uid) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('pc-whatsnew', '2026-12-tyko-academy'); } catch {} }); // «إيه الجديد» مايغطيش الصفحة
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${name}] pageerror ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${name}] ${m.text().slice(0, 200)}`); });
  await page.route('https://ntfy.sh/**', async (r) => { pushes.push(JSON.parse(r.request().postData() || '{}')); await r.fulfill({ status: 200, body: '{}' }); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(async ({ email, name, uid }) => {
    const m = await import('/node_modules/.vite/deps/firebase_auth.js');
    await m.signInWithCredential(m.getAuth(), m.GoogleAuthProvider.credential(JSON.stringify({ sub: uid, email, email_verified: true, name })));
  }, { email, name, uid });
  return page;
}
const uidOf = (page) => page.evaluate(async () => (await import('/node_modules/.vite/deps/firebase_auth.js')).getAuth().currentUser.uid);

await wipe();
// الطالب يدخل الأول عشان يتعمله حساب
const student = await login('sara.e2e@example.com', 'Sara Ali', 'sara-e2e');
await student.waitForSelector('text=مفيش حاجة مطلوبة', { timeout: 20000 }).catch(() => {});
const sid = await uidOf(student);

// بيانات: اختبارين قدام (واحد جابت فيه كويس والتاني وقعت ← «درجته نزلت»)، اختبار ميعاده بعد ١٠ ساعات ما سلّمتهوش،
// وطالب «مختفي» من ٩ أيام عنده اختبار متأخر
const qs = (topic) => [1, 2, 3].map((i) => ({ id: 'q' + i, type: 'mcq', topic, text: `${topic} سؤال ${i}`, options: ['صح', 'غلط', 'غلط ٢'], points: 1 }));
const exam = (id, title, topic, extra = {}) => Promise.all([
  seed('exams/' + id, { title, kind: 'exam', published: true, assignTo: 'all', questionCount: 3, timeLimitMin: 0, publishedAt: now - 5 * D, dueAt: now - 2 * D, ...extra }),
  seed('questions/' + id, { questions: qs(topic) }),
  seed('keys/' + id, { answers: { q1: 0, q2: 0, q3: 0 } }),
]);
await exam('fxA', 'اختبار المتغيرات', 'المتغيرات');
await exam('fxB', 'اختبار الـ loops', 'loops');
await exam('fxDue', 'اختبار if', 'if', { dueAt: now + 10 * H, publishedAt: now - 3 * D });
const done = (eid, answers, at) => seed(`submissions/${eid}_${sid}`, { examId: eid, uid: sid, status: 'submitted', startedAt: at - 600000, submittedAt: at, answers, codeResults: {}, timePerQ: {}, tabSwitches: 0, currentQ: 0 });
await done('fxA', { q1: 0, q2: 0, q3: 0 }, now - 3 * D);
await done('fxB', { q1: 1, q2: 1, q3: 0 }, now - D);
await seed('users/ghost1', { name: 'Omar Ghost', email: 'ghost@example.com', role: 'student', ntfyTopic: 'pycoach-ghostghostghost', lastSeen: now - 9 * D, notifySetup: true, createdAt: now - 20 * D });

// ── الكوتش ──
const coach = await login('abdoxxstor@gmail.com', 'Coach', 'coach-e2e');
await coach.waitForSelector('text=أهلاً يا كوتش', { timeout: 20000 });
await coach.waitForSelector('text=محتاجين متابعة النهارده', { timeout: 20000 });
await coach.waitForTimeout(2500);
const card = (await coach.locator('.followup-card').innerText()).replace(/\n/g, ' | ');
log('follow-up card:', card);
expect(/Omar Ghost/.test(card) && /مختفي من ٩ أيام/.test(card), 'ghost listed as missing for 9 days');
expect(/Sara Ali/.test(card) && /درجته نزلت/.test(card), 'Sara listed with dropping score');
expect(/ما سلّمش «اختبار if»/.test(card), 'Sara: due-soon exam flagged');
expect(card.indexOf('Omar') < card.indexOf('Sara'), 'worst case first');

// فكّره ← إشعار مناسب
const before = pushes.length;
await coach.locator('.followup-row', { hasText: 'Sara Ali' }).getByRole('button', { name: /فكّره/ }).click();
await coach.waitForSelector('text=اتبعت لـ Sara Ali', { timeout: 10000 });
const nudge = pushes.slice(before).find((p) => /Sara|سارة/.test(p.title) || p.title?.includes('Sara'));
log('nudge push:', JSON.stringify(nudge && { title: nudge.title, message: nudge.message, click: nudge.click }));
expect(nudge && /الميعاد قرّب|فاضل عليك/.test(nudge.title), 'nudge text matches the reason');

// تمام ← يختفي لحد بكرة
await coach.locator('.followup-row', { hasText: 'Omar Ghost' }).getByRole('button', { name: /تمام/ }).click();
await coach.waitForTimeout(1500);
expect(!(await coach.locator('.followup-card').innerText()).includes('Omar Ghost'), '"تمام" hides the row for today');

// التذكير الذكي (CoachBackground) ← لسارة بس
await coach.waitForTimeout(3000);
const rem = pushes.filter((p) => /فاضل/.test(p.title || ''));
log('reminder pushes:', JSON.stringify(rem.map((p) => ({ title: p.title, topic: p.topic, delay: p.delay ? new Date(+p.delay * 1000).toLocaleTimeString() : 'now' }))));
expect(rem.some((p) => p.title.includes('فاضل أقل من يوم')) && rem.some((p) => p.title.includes('٣ ساعات') && p.delay), 'day reminder now + 3h reminder scheduled');
const recDoc = await coach.evaluate(async () => (await import('/src/backend/index.js')).getDoc('reminders/fxDue'));
log('reminders/fxDue:', JSON.stringify(recDoc));
const remBefore = rem.length;
await coach.reload({ waitUntil: "load" }); await coach.waitForTimeout(4000);
expect(pushes.filter((p) => /فاضل/.test(p.title || '')).length === remBefore, 'no duplicate reminders after reload');

// خريطة المهارات
await coach.goto(BASE + '#/skills');
await coach.waitForSelector('table.skills', { timeout: 15000 });
const heads = await coach.locator('table.skills thead th').allInnerTexts();
const row = (await coach.locator('table.skills tbody tr', { hasText: 'Sara' }).innerText()).replace(/\s+/g, ' ');
log('skills columns:', heads.join(' | '), '| Sara row:', row);
expect(heads[1] === 'loops', 'weakest topic first');
await seed('agent/config', { key: 'AIzaFAKE', model: 'gemini-x', morningOn: false });
await coach.locator('.skill-chip', { hasText: 'loops' }).click();
await coach.getByRole('button', { name: /جهّز اختبار مراجعة/ }).click();
await coach.waitForSelector('textarea', { timeout: 15000 }).catch(() => {});
const draft = await coach.locator('textarea').first().inputValue().catch(() => '');
expect(/loops/.test(draft) && coach.url().includes('#/agent'), 'prepare → agent with draft text (' + draft.slice(0, 40) + ')');

// ── الطالب: مراجعة النهارده ──
await student.goto(BASE, { waitUntil: 'load' });
await student.waitForSelector('.review-cta', { timeout: 20000 });
log('home review card:', (await student.locator('.review-cta').innerText()).replace(/\n/g, ' | '));
await student.locator('.review-cta').click();
await student.waitForSelector('.review-head', { timeout: 20000 });
let total = 0;
log('review header:', (await student.locator('.review-head b').innerText()));
while (await student.locator('.review-head').count()) {
  await student.locator('.q-card .option').first().click(); // الإجابة الصح دايماً الأولى
  await student.waitForSelector('.practice-result', { timeout: 10000 });
  if (!total) log('after answer:', (await student.locator('.practice-result').innerText()).replace(/\n/g, ' | '));
  total++;
  await student.getByRole('button', { name: /التالي/ }).click();
  await student.waitForTimeout(300);
}
log('answered:', total);
await student.waitForSelector('text=خلّصت مراجعة النهارده', { timeout: 15000 });
log('done screen:', (await student.locator('.review-done').innerText()).replace(/\n/g, ' | '));
const m = await student.evaluate(async (uid) => (await import('/src/backend/index.js')).getDoc('mastery/' + uid), sid);
expect(m.review?.streak === 1 && Object.values(m.items).every((x) => x.box === 1 && x.due > Date.now()), 'streak saved, items spaced to tomorrow');
await student.goto(BASE, { waitUntil: 'load' });
await student.waitForSelector('.review-cta.done', { timeout: 20000 });
expect(true, 'home shows review finished');

const real = errors.filter((e) => !/Failed to load resource|favicon/i.test(e));
console.log('\nerrors:', real.length ? real : 'none');
console.log(failed ? '\nSOME CHECKS FAILED' : '\nALL CHECKS PASSED');
await browser.close();
process.exit(failed || real.length ? 1 : 0);
