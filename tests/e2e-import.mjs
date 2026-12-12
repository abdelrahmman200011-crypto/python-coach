// بيتأكد إن استيراد الاختبارات والتحديات بيستحمل أشهر غلطة للـ AI: علامات تنصيص " من غير \ قبلها
// تشغيل: npm run dev:emulator (أو dev) ، وبعدين node tests/e2e-import.mjs
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const broken = fs.readFileSync(new URL('./fixtures-broken-quotes-exam.json', import.meta.url), 'utf8');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('http://localhost:5180/', { waitUntil: 'domcontentloaded', timeout: 90000 });
const r = await page.evaluate(async (broken) => {
  const { parseExamText } = await import('/src/lib/importExam.js');
  const { parseLooseJson } = await import('/src/lib/gamesImport.js');
  const p = parseExamText(broken);
  const q = (n) => p.exam.questions[n - 1];
  const out = {
    count: p.exam?.questions.length, errors: p.errors, warn: p.warnings.join(' | '),
    q11: q(11).options[0], q16: q(16).options[1], q20: q(20).options[1], q97: q(97).text, key16: p.key[q(16).id],
  };
  // ملف سليم ← من غير أي تحذير تصليح
  const ok = parseExamText(JSON.stringify({ title: 't', questions: [{ type: 'tf', text: 'x "y"', answer: true }] }));
  out.cleanWarn = ok.warnings.length;
  // بايظ ومش قابل للتصليح ← رقم السؤال في الرسالة
  out.badMsg = parseExamText(broken.replace('"options": ["7", "10", "24", "4"],', '"options": ["7", "10", "24", "4"]')).errors[0];
  // التحديات
  out.game = parseLooseJson('```json\n{"items": [{"title": "t", "code": "print("hi")", "options": [""a"", "[\'x\', "y"]"]}]}\n```').items[0];
  try { parseLooseJson('{"items": [1, 2'); } catch (e) { out.gameErr = e.message; }
  return out;
}, broken);
console.log(r);

const checks = [
  ['الـ ١٠٠ سؤال دخلوا', r.count === 100 && !r.errors.length],
  ['تحذير إن فيه تصليح', /فيه \d+ علامة تنصيص في مكان غلط/.test(r.warn)],
  ['سؤال 11: الاختيار "b"', r.q11 === '"b"'],
  ['سؤال 16: ["a", "b"] اختيار واحد', r.q16 === '["a", "b"]' && r.key16 === 1],
  ['سؤال 20: الديكشنري المتداخل', r.q20 === '{"user": {"score": 95}}["user"]["score"]'],
  ['سؤال 97: "يساوي" جوه النص', r.q97 === 'المعامل != معناه "يساوي" عكس ==.'],
  ['ملف سليم مفيهوش تحذير', r.cleanWarn === 0],
  ['غلطة تانية ← رقم السؤال', /سؤال 10 تقريباً/.test(r.badMsg || '')],
  ['التحديات: الكود والاختيارات اتصلّحوا', r.game?.code === 'print("hi")' && r.game?.options?.[1] === `['x', "y"]`],
  ['التحديات: رد مقطوع ← رسالة واضحة', /الـ JSON فيه غلطة|نسخت رد الـ AI كله/.test(r.gameErr || '')],
];
let bad = 0;
for (const [name, ok] of checks) { if (!ok) bad++; console.log(`${ok ? '✔' : '✖'} ${name}`); }
await browser.close();
console.log(bad ? `${bad} FAILED` : 'ALL IMPORT CHECKS PASSED');
process.exit(bad ? 1 : 0);
