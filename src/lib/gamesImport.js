// استيراد «تحديات تايكو» و«غرف الهروب» من رد الـ AI + التحقق منها بـ Python
import { runCode } from './runner.js';
import { repairQuotes, locateError } from './importExam.js';

// الـ AI ساعات بيحط ```json أو كلام قبل/بعد — بناخد من أول { لآخر }
export function parseLooseJson(text) {
  const t = String(text || '').replace(/```(?:json)?/gi, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('مش لاقيين JSON في الرد — اتأكد إنك نسخت رد الـ AI كله');
  const body = t.slice(a, b + 1);
  try { return JSON.parse(body); } catch (e) {
    // علامات تنصيص " من غير \ قبلها (أشهر غلطة للـ AI) ← نصلّحها ونجرّب تاني
    for (const balanced of [true, false]) {
      try { return JSON.parse(repairQuotes(body, balanced).text); } catch { /* نكمّل */ }
    }
    throw new Error('الـ JSON فيه غلطة: ' + (locateError(body, e) || e.message));
  }
}

const str = (v, max = 4000) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, max);
const code = (v) => str(v, 6000).replace(/\r/g, '');
function cleanTests(tests) {
  return (Array.isArray(tests) ? tests : []).slice(0, 8)
    .map((t) => ({ call: str(t?.call, 300).trim(), expected: str(t?.expected, 300).trim() }))
    .filter((t) => t.call && t.expected);
}

// ───── التحديات ─────
export function normalizeChallenge(c, i) {
  const errs = [];
  const out = {
    title: str(c?.title, 80).trim(), level: Math.min(4, Math.max(1, Math.round(Number(c?.level) || 1))),
    tyko: str(c?.tyko, 200).trim(), hint: str(c?.hint, 300).trim(), lesson: str(c?.lesson, 300).trim(),
    code: code(c?.code), fixed: code(c?.fixed), tests: cleanTests(c?.tests),
  };
  if (!out.title) errs.push('مالوش اسم');
  if (!out.code.trim()) errs.push('مفيش كود بايظ');
  if (!out.fixed.trim()) errs.push('مفيش حل');
  if (!out.tests.length) errs.push('مفيش تيستات');
  return { item: out, errs: errs.map((e) => `تحدي ${i + 1}${out.title ? ` «${out.title}»` : ''}: ${e}`) };
}

// الكود البايظ لازم يوقع، والحل لازم يعدّي
export async function verifyFix(item) {
  const broken = await runCode(item.code, item.tests, 6000);
  const fixed = await runCode(item.fixed, item.tests, 6000);
  const problems = [];
  if (broken.passed >= broken.total) problems.push('الكود البايظ بيعدّي كل التيستات (مفيهوش باج فعلاً)');
  if (fixed.passed < fixed.total) {
    const bad = fixed.tests.find((t) => !t.passed);
    problems.push(`الحل مش بيعدّي: ${bad ? `${bad.call} → ${bad.got ?? bad.error} (المفروض ${bad.expected})` : fixed.error || ''}`);
  }
  return { ok: !problems.length, problems, broken, fixed };
}

// ───── الغرف ─────
export function normalizeRoom(r, i) {
  const errs = [];
  const name = str(r?.title, 80).trim();
  const where = `غرفة ${i + 1}${name ? ` «${name}»` : ''}`;
  const locks = (Array.isArray(r?.locks) ? r.locks : []).slice(0, 8).map((l, j) => {
    const type = l?.type === 'fix' ? 'fix' : 'output';
    const digit = Number(l?.digit);
    const lock = { id: 'k' + (j + 1), name: str(l?.name, 40).trim() || `قفل ${j + 1}`, type, digit: Number.isInteger(digit) && digit >= 0 && digit <= 9 ? digit : null, code: code(l?.code) };
    if (type === 'output') lock.answer = str(l?.answer, 300);
    else Object.assign(lock, { text: str(l?.text, 300).trim(), tests: cleanTests(l?.tests), fixed: code(l?.fixed) });
    if (lock.digit == null) errs.push(`${where}: القفل «${lock.name}» الـ digit بتاعه لازم رقم من 0 لـ 9`);
    if (!lock.code.trim()) errs.push(`${where}: القفل «${lock.name}» مفيهوش كود`);
    if (type === 'fix' && (!lock.tests.length || !lock.fixed.trim())) errs.push(`${where}: القفل «${lock.name}» ناقصه تيستات أو حل`);
    return lock;
  });
  if (!name) errs.push(`${where}: مالهاش اسم`);
  if (locks.length < 2) errs.push(`${where}: لازم فيها قفلين على الأقل`);
  return {
    item: { title: name, emoji: str(r?.emoji, 8).trim() || '🚪', intro: str(r?.intro, 400).trim(), locks },
    errs,
  };
}

// أقفال الـ output: بايثون بيحسب الناتج الصح (ولو الـ AI غلطان بنصلّحه). أقفال الـ fix: زي التحديات
export async function verifyRoom(room) {
  const problems = [], fixes = [];
  const locks = [];
  for (const l of room.locks) {
    if (l.type === 'output') {
      const r = await runCode(l.code, [], 6000);
      if (r.error) { problems.push(`القفل «${l.name}»: الكود بيضرب error (${r.error})`); locks.push(l); continue; }
      const real = (r.stdout || '').replace(/\s+$/, '');
      if (!real) { problems.push(`القفل «${l.name}»: الكود مش بيطبع حاجة`); locks.push(l); continue; }
      if (real !== l.answer.replace(/\s+$/, '')) fixes.push(`القفل «${l.name}»: الناتج الصح ${JSON.stringify(real)} مش ${JSON.stringify(l.answer)}`);
      locks.push({ ...l, answer: real });
    } else {
      const v = await verifyFix(l);
      v.problems.forEach((p) => problems.push(`القفل «${l.name}»: ${p}`));
      locks.push(l);
    }
  }
  return { ok: !problems.length, problems, fixes, room: { ...room, locks } };
}
