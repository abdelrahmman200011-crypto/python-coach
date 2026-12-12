// تحويل رد الـ AI (JSON) لاختبار جوه التطبيق + التحقق من الإجابات بـ Python
import { runCode } from './runner.js';
import { looseOut } from './grading.js';

const POINTS = { mcq: 1, tf: 1, output: 2, code: 5 };
const TYPE_ALIASES = {
  mcq: 'mcq', choice: 'mcq', multiple: 'mcq', multiple_choice: 'mcq', 'اختيار': 'mcq',
  tf: 'tf', true_false: 'tf', truefalse: 'tf', boolean: 'tf', 'صح وغلط': 'tf',
  output: 'output', predict: 'output', predict_output: 'output',
  code: 'code', coding: 'code', write_code: 'code',
};

// يطلّع كل الـ JSON objects اللي في النص (حتى لو فيه ```json أو كلام زيادة أو كذا جزء)
function extractObjects(text) {
  const out = [];
  let depth = 0, start = -1, inStr = false, esc = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') { if (depth === 0) start = i; depth++; }
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0 && start >= 0) { out.push(text.slice(start, i + 1)); start = -1; }
      if (depth < 0) depth = 0;
    }
  }
  return out;
}

// 🩹 الـ AI ساعات بيكتب " جوه النص من غير \ قبلها (زي ""b"" أو "["a", "b"]") ← الـ JSON كله يبوظ.
// بنعدّي على النص: أي " جوه نص، لو بعدها مش , أو ] أو } أو : (أو الأقواس اللي قبلها في النص لسه مقفلتش) ← تبقى جزء من النص (\")
// balanced=false: محاولة تانية من غير شرط الأقواس (لو النص نفسه فيه قوس مفتوح عادي)
export function repairQuotes(src, balanced = true) {
  let out = '', inStr = false, esc = false, depth = 0, fixed = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (!inStr) { out += c; if (c === '"') { inStr = true; depth = 0; } continue; }
    if (esc) { esc = false; out += c; continue; }
    if (c === '\\') { esc = true; out += c; continue; }
    if (c === '\n') { out += '\\n'; continue; } // سطر جديد حقيقي جوه النص
    if (c === '"') {
      let j = i + 1;
      while (j < src.length && /[ \t\r\n]/.test(src[j])) j++;
      const ends = j >= src.length || ',]}:'.includes(src[j]);
      if (ends && (!balanced || depth <= 0)) { inStr = false; out += c; } else { out += '\\"'; fixed++; }
      continue;
    }
    if ('[{('.includes(c)) depth++;
    else if (']})'.includes(c)) depth--;
    out += c;
  }
  return { text: out, fixed };
}

// مكان الغلطة في الـ JSON ← رقم السؤال التقريبي + الحتة اللي فيها المشكلة (عشان الكوتش يعرف يصلّح فين)
export function locateError(src, err) {
  const m = /position (\d+)/.exec(err.message) || [];
  let pos = Number(m[1]);
  if (!Number.isFinite(pos)) {
    const lc = /line (\d+) column (\d+)/.exec(err.message);
    if (!lc) return '';
    const lines = src.split('\n');
    pos = lines.slice(0, Number(lc[1]) - 1).reduce((s, l) => s + l.length + 1, 0) + Number(lc[2]) - 1;
  }
  const qn = (src.slice(0, pos).match(/"type"\s*:/g) || []).length;
  const snip = src.slice(Math.max(0, pos - 45), pos + 25).replace(/\s+/g, ' ').trim();
  return (qn ? `سؤال ${qn} تقريباً — ` : '') + 'المشكلة هنا: «' + snip + '»';
}

const pyLiteral = (v) => {
  if (typeof v === 'string') return v;
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (v === null) return 'None';
  return JSON.stringify(v);
};

function parseTF(v) {
  if (typeof v === 'boolean') return v;
  const s = String(v ?? '').trim().toLowerCase();
  if (['true', 'صح', 'صحيح', 't', '1', 'yes'].includes(s)) return true;
  if (['false', 'غلط', 'خطأ', 'خطا', 'f', '0', 'no'].includes(s)) return false;
  return null;
}

function parseMCQ(answer, options) {
  if (typeof answer === 'number' && Number.isInteger(answer)) return answer;
  const s = String(answer ?? '').trim();
  if (/^\d+$/.test(s)) return Number(s);
  const letters = ['a', 'b', 'c', 'd', 'e', 'f'];
  const ar = ['أ', 'ب', 'ج', 'د', 'ه', 'و'];
  if (letters.includes(s.toLowerCase())) return letters.indexOf(s.toLowerCase());
  if (ar.includes(s)) return ar.indexOf(s);
  const byText = options.findIndex((o) => o.trim() === s);
  return byText >= 0 ? byText : null;
}

/** @returns {{exam, key, solutions, errors: string[], warnings: string[]}} */
export function parseExamText(text) {
  const errors = [], warnings = [];
  const parts = [], chunkErrors = [];
  for (const chunk of extractObjects(text || '')) {
    try { parts.push(JSON.parse(chunk)); } catch (e) { if (chunk.length > 40) chunkErrors.push(e.message.slice(0, 90)); }
  }
  // فيه جزء بايظ ← نجرّب نصلّح علامات التنصيص اللي من غير \ (من أول { أو [ لآخر } أو ])
  if (!parts.length || chunkErrors.length) {
    const a = Math.min(...['{', '['].map((ch) => text.indexOf(ch)).filter((x) => x >= 0));
    const b = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
    const body = Number.isFinite(a) && b > a ? text.slice(a, b + 1) : '';
    for (const balanced of [true, false]) {
      if (!body) break;
      const r = repairQuotes(body, balanced);
      try {
        const v = JSON.parse(r.text);
        parts.length = 0; chunkErrors.length = 0;
        parts.push(v);
        if (r.fixed) warnings.push(`🩹 الملف كان فيه ${r.fixed} علامة تنصيص في مكان غلط، وصلّحناها لوحدنا. بص بصّة سريعة على الاختيارات اللي فيها علامات تنصيص قبل ما تنشر.`);
        break;
      } catch { /* نجرّب الطريقة التانية */ }
    }
    // لسه بايظ ← نقول للكوتش فين بالظبط (في النص اللي هو لزقه)
    if (!parts.length && body) {
      let where = '';
      try { JSON.parse(body); } catch (e) { where = locateError(body, e); }
      if (where) chunkErrors.unshift(where);
    }
  }
  if (!parts.length) {
    return { exam: null, errors: chunkErrors.length ? ['الـ JSON فيه غلطة (غالباً الرد اتقطع أو فيه علامة تنصيص ناقصة): ' + chunkErrors[0]] : ['مالقيتش JSON في النص. اتأكد إنك نسخت رد الـ AI كله.'], warnings };
  }
  if (chunkErrors.length) warnings.push(`فيه ${chunkErrors.length} جزء مش سليم واتجاهل — لو الرد اتقطع اطلب من الـ AI يكمّل`);

  const meta = parts.find((p) => !Array.isArray(p) && (p.title || p.description)) || {};
  const rawQs = parts.flatMap((p) => (Array.isArray(p) ? p : Array.isArray(p.questions) ? p.questions : p.type ? [p] : []));
  if (!rawQs.length) return { exam: null, errors: ['مالقيتش أسئلة (questions) في الملف.'], warnings };

  const questions = [], key = {}, solutions = {};
  rawQs.forEach((r, i) => {
    const n = i + 1;
    const type = TYPE_ALIASES[String(r.type || '').toLowerCase().trim()];
    if (!type) { errors.push(`سؤال ${n}: نوع مش معروف "${r.type}"`); return; }
    const text = String(r.text || r.question || '').trim();
    if (!text) { errors.push(`سؤال ${n}: مفيش نص للسؤال`); return; }
    const id = 'q' + String(n).padStart(2, '0');
    const q = { id, type, topic: String(r.topic || 'عام').trim(), text, points: Number(r.points) > 0 ? Number(r.points) : POINTS[type] };
    if (r.code && type !== 'code') q.code = String(r.code).replace(/\s+$/, '');

    if (type === 'mcq') {
      const options = (r.options || r.choices || []).map((o) => String(o));
      if (options.length < 2) { errors.push(`سؤال ${n}: محتاج اختيارين على الأقل`); return; }
      const a = parseMCQ(r.answer ?? r.correct, options);
      if (a == null || a < 0 || a >= options.length) { errors.push(`سؤال ${n}: الإجابة الصح مش واضحة ("${r.answer}")`); return; }
      q.options = options; key[id] = a;
      if (r.mono || options.some((o) => o.includes('\n'))) q.mono = true;
    } else if (type === 'tf') {
      const a = parseTF(r.answer ?? r.correct);
      if (a == null) { errors.push(`سؤال ${n}: إجابة صح/غلط مش واضحة ("${r.answer}")`); return; }
      key[id] = a;
    } else if (type === 'output') {
      if (!q.code) { errors.push(`سؤال ${n}: سؤال output من غير كود`); return; }
      key[id] = String(r.answer ?? r.output ?? '');
    } else {
      const tests = (r.tests || []).map((t) => ({ call: String(t.call ?? t.input ?? ''), expected: pyLiteral(t.expected ?? t.output) }))
        .filter((t) => t.call.trim() && t.expected.trim());
      if (!tests.length) { errors.push(`سؤال ${n}: سؤال كود من غير تيستات`); return; }
      q.tests = tests;
      q.starter = String(r.starter || '# write your code here\n').replace(/\s+$/, '') + '\n';
      if (r.solution) solutions[id] = String(r.solution).replace(/\s+$/, '') + '\n';
      else warnings.push(`سؤال ${n}: مفيش حل نموذجي — مش هنقدر نتأكد من التيستات`);
    }
    questions.push(q);
  });

  const exam = {
    title: String(meta.title || 'اختبار جديد').trim(),
    description: String(meta.description || meta.instructions || '').trim(),
    timeLimitMin: Number(meta.timeLimitMin ?? meta.time ?? 60) || 0,
    questions,
  };
  return { exam, key, solutions, errors, warnings };
}

/**
 * بيشغّل أسئلة الـ output والحلول النموذجية على Python:
 * - output: لو إجابة الـ AI غلط، بنصلّحها بالـ output الحقيقي
 * - code: بنتأكد إن الحل النموذجي بيعدّي التيستات
 */
export async function verifyWithPython(parsed, onProgress) {
  const { exam, key, solutions } = parsed;
  const fixed = [], broken = [];
  const todo = exam.questions.filter((q) => q.type === 'output' || (q.type === 'code' && solutions[q.id]));
  for (let i = 0; i < todo.length; i++) {
    const q = todo[i];
    const n = exam.questions.indexOf(q) + 1;
    onProgress?.(i + 1, todo.length);
    if (q.type === 'output') {
      const r = await runCode(q.code, [], 5000);
      if (r.error) { broken.push(`سؤال ${n} (output): الكود نفسه فيه مشكلة — ${r.error}`); continue; }
      const real = r.stdout.replace(/\s+$/, '');
      if (looseOut(real) !== looseOut(key[q.id])) { fixed.push({ n, was: key[q.id], now: real }); key[q.id] = real; }
    } else {
      const r = await runCode(solutions[q.id], q.tests, 6000);
      if (r.error || r.passed !== r.total) {
        const bad = r.tests.filter((t) => !t.passed).map((t) => t.call.split('\n').at(-1)).slice(0, 2).join('، ');
        broken.push(`سؤال ${n} (كود): الحل النموذجي عدّى ${r.passed}/${r.total}${r.error ? ' — ' + r.error : bad ? ' — اتأكد من: ' + bad : ''}`);
      }
    }
  }
  return { fixed, broken };
}
