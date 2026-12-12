// بيتأكد إن محتوى «تحدّى تايكو» و«غرفة الهروب» سليم على Pyodide الحقيقي:
// الكود البايظ بيوقع، الحل بيعدّي، وإجابات «توقّع الناتج» صح.
// تشغيل: npm run dev (أو dev:emulator)، وبعدين node tests/e2e-games.mjs
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('http://localhost:5180/', { waitUntil: 'domcontentloaded', timeout: 90000 });
const out = await page.evaluate(async () => {
  const { runCode, preloadPython } = await import('/src/lib/runner.js');
  const { BUGS, ROOMS } = await import('/src/data/challenges.js');
  const { looseOut } = await import('/src/lib/grading.js');
  await preloadPython();
  const bad = [];
  const fixes = [...BUGS, ...ROOMS.flatMap((r) => r.locks.filter((l) => l.type === 'fix'))];
  for (const b of fixes) {
    const broken = await runCode(b.code, b.tests, 6000);
    const ok = await runCode(b.fixed, b.tests, 6000);
    if (broken.passed === broken.total) bad.push(`${b.id}: الكود البايظ بيعدّي`);
    if (ok.passed !== ok.total) bad.push(`${b.id}: الحل مش بيعدّي ${ok.error || ''}`);
  }
  for (const r of ROOMS) for (const l of r.locks.filter((x) => x.type === 'output')) {
    const o = await runCode(l.code, [], 6000);
    if (looseOut(o.stdout) !== looseOut(l.answer)) bad.push(`${l.id}: الناتج ${JSON.stringify(o.stdout)}`);
  }
  return { checked: fixes.length, bad };
});
console.log(out.bad.length ? out.bad.join('\n') : `✔ ${out.checked} تحديات + كل الأقفال سليمة`);
await browser.close();
process.exit(out.bad.length ? 1 : 0);
