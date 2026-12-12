// جولة على كل صفحات التطبيق (طالب + كوتش) على موبايل وكمبيوتر:
// مفيش crash، مفيش errors في الـ console، مفيش صفحة بتعرض أوسع من الشاشة، ومفيش صفحة فاضلة «بتحمّل» للأبد.
// تشغيل: المحاكي + npm run dev:emulator ، ويُفضّل بعد e2e-exam.mjs (عشان يبقى فيه اختبار وتسليم)
//   node tests/e2e-smoke.mjs
import { chromium } from 'playwright-core';

const BASE = process.argv[2] || 'http://localhost:5180/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const problems = [];
const NOISE = /ntfy|favicon|fonts\.g|Download the React DevTools|cleardot|ERR_INTERNET|generativelanguage|ResizeObserver/i;

async function login(viewport, email, name, uid) {
  const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
  await ctx.addInitScript(() => { try { localStorage.setItem('pc-whatsnew', '2026-12-tyko-academy'); } catch {} });
  await ctx.route('https://ntfy.sh/**', (r) => r.fulfill({ status: 200, body: '{}' })); // إشعارات مزيّفة
  await ctx.route('https://generativelanguage.googleapis.com/**', (r) => r.fulfill({ status: 400, body: '{}' }));
  const page = await ctx.newPage();
  page.__errs = [];
  page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /PERMISSION|insufficient/i.test(t)) && !NOISE.test(t)) page.__errs.push(t.slice(0, 220)); });
  page.on('pageerror', (e) => page.__errs.push('pageerror ' + e.message.slice(0, 220)));
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(async ({ email, name, uid }) => {
    const m = await import('/node_modules/.vite/deps/firebase_auth.js');
    await m.signInWithCredential(m.getAuth(), m.GoogleAuthProvider.credential(JSON.stringify({ sub: uid, email, email_verified: true, name })));
  }, { email, name, uid });
  await page.waitForFunction(() => document.querySelector('.bottom-nav, .sidebar'), null, { timeout: 30000 });
  return page;
}

async function visit(page, who, route) {
  page.__errs.length = 0;
  await page.goto(BASE + '#/' + route);
  await page.waitForTimeout(2200);
  // لو لسه بتحمّل نستنى شوية كمان
  for (let i = 0; i < 6 && await page.locator('.skel-page, .splash').count(); i++) await page.waitForTimeout(1000);
  const s = await page.evaluate(() => ({
    crash: !!document.querySelector('.crash'),
    loading: !!document.querySelector('.skel-page, .splash'),
    wide: document.documentElement.scrollWidth - window.innerWidth,
    wideEl: (() => { // أول عنصر طالع برّه الشاشة (للتشخيص)
      for (const el of document.querySelectorAll('main *')) { const r = el.getBoundingClientRect(); if (r.width && (r.right > window.innerWidth + 2 || r.left < -2) && getComputedStyle(el).position !== 'fixed') return (el.className || el.tagName).toString().slice(0, 60); }
      return '';
    })(),
    text: (document.querySelector('main')?.innerText || '').slice(0, 50).replace(/\s+/g, ' '),
  }));
  const bad = [];
  if (s.crash) bad.push('CRASH');
  if (s.loading) bad.push('still loading');
  if (s.wide > 2) bad.push(`wider than screen by ${s.wide}px (${s.wideEl})`);
  if (page.__errs.length) bad.push('errors: ' + [...new Set(page.__errs)].slice(0, 3).join(' ‖ '));
  const tag = `[${who}] #/${route}`;
  if (bad.length) { problems.push(`${tag} → ${bad.join(' · ')}`); console.log('✖', tag, '→', bad.join(' · ')); }
  else console.log('✔', tag, '·', s.text);
}

const ids = async (page) => page.evaluate(async () => {
  // لازم نفس نسخة الموديول اللي التطبيق شغال بيها (بالـ ?v=) عشان يبقى نفس الاتصال بالمحاكي
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/deps/firebase_firestore.js')) || '/node_modules/.vite/deps/firebase_firestore.js';
  const fs = await import(url);
  const db = fs.getFirestore();
  const errs = [];
  const list = async (c) => { try { return (await fs.getDocs(fs.collection(db, c))).docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { errs.push(c + ': ' + e.code); return []; } };
  const exams = await list('exams'); const subs = await list('submissions'); const users = await list('users');
  const rooms = await list('rooms'); const chals = await list('challenges'); const shares = await list('shares');
  return {
    exam: exams.find((e) => e.published)?.id, sub: subs.find((s) => s.status === 'submitted' || s.submittedAt)?.id || subs[0]?.id,
    subExam: (subs.find((s) => s.status === 'submitted' || s.submittedAt) || subs[0])?.examId,
    student: users.find((u) => u.role !== 'coach')?.id, room: rooms[0]?.id, chal: chals[0]?.id, share: shares[0]?.id, errs,
  };
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  const dev = viewport.width < 600 ? 'mobile' : 'desktop';
  const coach = await login(viewport, 'abdoxxstor@gmail.com', 'Coach', 'coach-e2e');
  const I = await ids(coach);
  if (dev === 'mobile') console.log('ids:', JSON.stringify(I));
  const coachRoutes = ['', 'exams', 'exams/new', 'exams/new/task', I.exam && `exams/${I.exam}`, I.exam && `exams/${I.exam}/edit`, I.sub && `sub/${I.sub}`,
    'team', I.student && `team/${I.student}`, 'notify', 'podcast', 'feed', 'leaderboard', 'agent', 'skills',
    'practice', 'practice/play', 'practice/bugs', 'practice/escape', 'shares', I.share && `shares/${I.share}`, 'challenges', I.chal && `challenges/${I.chal}`,
    'rooms', 'rooms/new', I.room && `rooms/${I.room}`, 'certificate', 'errors'].filter(Boolean);
  for (const r of coachRoutes) await visit(coach, 'coach/' + dev, r);
  await coach.context().close();

  const st = await login(viewport, 'ahmed.e2e@example.com', 'Ahmed', 'student-e2e');
  const studentRoutes = ['', I.subExam && `result/${I.subExam}`, 'results', 'notify', 'podcast', 'feed',
    'practice', 'practice/daily', 'practice/review', 'practice/mistakes', 'practice/play', 'practice/bugs', 'practice/escape', 'practice/escape/lab',
    'me', 'certificate', 'leaderboard'].filter(Boolean);
  for (const r of studentRoutes) await visit(st, 'student/' + dev, r);
  await st.context().close();
}

await browser.close();
console.log(problems.length ? `\n${problems.length} problem(s):\n` + problems.join('\n') : '\nALL PAGES OK');
process.exit(problems.length ? 1 : 0);
