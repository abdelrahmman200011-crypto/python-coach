// «مساعد الأسئلة»: بيفهم طلب الكوتش (كتابة أو صوت) ← يذاكر الموضوع ← يكتب الأسئلة على دفعات
// ← يتأكد منها (Python + حل أعمى للاختيارات) ← يحفظها مسودة ← يبعت إشعار للكوتش يراجع.
import { generate } from './gemini.js';
import { parseExamText, verifyWithPython } from './importExam.js';
import { preloadPython } from './runner.js';
import { saveExam } from './examStore.js';
import { setDoc, newId } from '../backend/index.js';
import { gradeSubmission } from './grading.js';
import { AI_PROMPT } from '../data/aiPrompt.js';
import { CURRICULUM } from '../data/curriculum.js';

export const TYPES = ['mcq', 'tf', 'output', 'code'];
const BATCH = 10;
const RULES = AI_PROMPT.slice(AI_PROMPT.indexOf('رجّع **JSON بس**'));

// ── نقط ضعف التيم (من نتايج الاختبارات) ──
export function teamWeakTopics(exams, subs, keys) {
  const agg = {};
  for (const s of subs || []) {
    if (s.status !== 'submitted') continue;
    const exam = exams?.find((e) => e.id === s.examId);
    if (!exam || exam.kind === 'task') continue;
    const g = gradeSubmission(exam, keys?.find((k) => k.id === s.examId), s);
    for (const [t, v] of Object.entries(g.byTopic || {})) {
      agg[t] = agg[t] || { earned: 0, max: 0 };
      agg[t].earned += v.earned; agg[t].max += v.max;
    }
  }
  return Object.entries(agg).filter(([, v]) => v.max >= 3)
    .map(([topic, v]) => ({ topic, pct: Math.round((v.earned / v.max) * 100) }))
    .sort((a, b) => a.pct - b.pct);
}

export const nextLesson = (state) => CURRICULUM.find((l) => !(state?.done || []).includes(l.id)) || null;

export function suggestion(state, weak) {
  const lesson = nextLesson(state);
  const w = (weak || []).filter((x) => x.pct < 70).slice(0, 2);
  return {
    lesson, weak: w,
    text: (lesson ? `الدرس الجاي: «${lesson.title}» (${lesson.topics})` : 'خلّصتوا المنهج كله 🎉 — وقت مراجعة شاملة')
      + (w.length ? ` · التيم محتاج مراجعة في: ${w.map((x) => `${x.topic} (${x.pct}٪)`).join('، ')}` : ''),
  };
}

// ── ١. فهم الطلب ──
export async function parseRequest(cfg, { text, audio }) {
  const lessons = CURRICULUM.map((l) => `${l.id}: ${l.title} — ${l.topics}`).join('\n');
  const prompt = `أنت مساعد لكوتش بيدرّس بايثون لتيم مبتدئين. الكوتش ${audio ? 'بعتلك رسالة صوتية (بالعامية المصرية)' : 'كتبلك الطلب ده'}:
${text ? `«${text}»` : ''}

افهم هو عاوز اختبار عن إيه وكام سؤال من كل نوع. الأنواع: mcq (اختيار من متعدد)، tf (صح وغلط)، output (توقع الناتج)، code (اكتب كود).
لو قال عدد إجمالي من غير تفاصيل، وزّعه بشكل معقول على الأنواع اللي ذكرها. لو ماقالش عدد خالص: 20 سؤال.
لو ذكر درس من المنهج ده حط الـ id بتاعه في lessonId:
${lessons}

رجّع JSON بس بالشكل ده:
{"heard": "اللي فهمته من كلامه بالعامية في سطر", "topic": "الموضوع بالتفصيل", "lessonId": "id أو null",
 "title": "عنوان الاختبار", "description": "تعليمات قصيرة للطالب بالعامية", "level": "مبتدئ|متوسط|متقدم",
 "minutes": 30, "counts": {"mcq": 0, "tf": 0, "output": 0, "code": 0}, "notes": "أي طلبات زيادة قالها"}`;
  const r = await generate({ key: cfg.key, model: cfg.model, prompt, json: true, audio, maxTokens: 4000 });
  const spec = JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1));
  spec.counts = Object.fromEntries(TYPES.map((t) => [t, Math.max(0, Math.min(60, Number(spec.counts?.[t]) || 0))]));
  if (!TYPES.some((t) => spec.counts[t])) spec.counts.mcq = 20;
  spec.minutes = Number(spec.minutes) || Math.ceil(total(spec) * 1.2);
  return spec;
}
export const total = (spec) => TYPES.reduce((a, t) => a + (spec.counts?.[t] || 0), 0);

// ── ٢. التوليد ──
function batches(counts) {
  const list = TYPES.flatMap((t) => Array(counts[t] || 0).fill(t));
  const out = [];
  for (let i = 0; i < list.length; i += BATCH) {
    const c = {};
    for (const t of list.slice(i, i + BATCH)) c[t] = (c[t] || 0) + 1;
    out.push(c);
  }
  return out;
}

const TYPE_AR = { mcq: 'اختيار من متعدد (mcq)', tf: 'صح وغلط (tf)', output: 'توقّع الـ output (output)', code: 'اكتب كود (code)' };

/** بيوزّع مكان الإجابة الصح في الاختيارات بالتساوي (الـ AI بيحب يحطها في نفس المكان) */
function balanceMCQ(exam, key) {
  const fixedOrder = /كل (ما سبق|اللي فات|الإجابات)|ولا (واحد|حاجة)|لا شيء|all of|none of|both/i;
  let slot = Math.floor(Math.random() * 4);
  for (const q of exam.questions) {
    if (q.type !== 'mcq' || q.options.length !== 4 || q.options.some((o) => fixedOrder.test(o))) continue;
    const right = q.options[key[q.id]];
    const others = q.options.filter((_, i) => i !== key[q.id]).sort(() => Math.random() - 0.5);
    const target = slot++ % 4;
    others.splice(target, 0, right);
    q.options = others; key[q.id] = target;
  }
}

/** حل أعمى: Gemini بيحل أسئلة الاختيار والصح/غلط من غير ما يشوف الإجابة — أي اختلاف بيتعلّم للمراجعة */
async function blindCheck(cfg, exam, key, onStep) {
  const qs = exam.questions.filter((q) => q.type === 'mcq' || q.type === 'tf');
  const flagged = [];
  for (let i = 0; i < qs.length; i += 25) {
    onStep(`بيحل الأسئلة بنفسه عشان يتأكد منها… ${Math.min(i + 25, qs.length)}/${qs.length}`);
    const chunk = qs.slice(i, i + 25).map((q) => ({ id: q.id, type: q.type, text: q.text, code: q.code || undefined, options: q.options }));
    const r = await generate({ key: cfg.key, model: cfg.model, json: true, maxTokens: 8000,
      prompt: `حل أسئلة بايثون دي بدقة. mcq: رقم الاختيار الصح (من 0). tf: true أو false.
رجّع JSON بس: {"answers": {"<id>": <الإجابة>}}\n\n${JSON.stringify(chunk)}` });
    let ans = {};
    try { ans = JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)).answers || {}; } catch { /* نتجاهل */ }
    for (const q of qs.slice(i, i + 25)) {
      const a = ans[q.id];
      if (a === undefined) continue;
      const same = q.type === 'tf' ? String(a).toLowerCase() === String(key[q.id]) : Number(a) === key[q.id];
      if (!same) flagged.push({ n: exam.questions.indexOf(q) + 1, id: q.id, text: q.text.slice(0, 120) });
    }
  }
  return flagged;
}

/**
 * التوليد الكامل. cfg = {key, model, search}
 * @returns {Promise<{examId, report}>}
 */
export async function runJob(cfg, spec, { onStep, coachTopic, notify }) {
  const jobId = newId();
  const log = [];
  const step = (s) => { log.push(s); onStep?.(s, [...log]); };

  // أ) مذاكرة الموضوع (بحث على النت لو متاح)
  step('بيذاكر الموضوع' + (cfg.search ? ' ويدوّر على النت…' : '…'));
  const researchPrompt = `أنا كوتش في أكاديمية تايكو لتعليم بايثون. هعمل اختبار للتيم عن: ${spec.topic} (مستوى ${spec.level || 'مبتدئ'}).
${spec.notes ? 'ملاحظات الكوتش: ' + spec.notes + '\n' : ''}اكتب ملخص مذاكرة مركّز (بالعربي، والكود بالإنجليزي): أهم النقط، القواعد، الأخطاء الشائعة عند المبتدئين، والحالات الخادعة اللي تنفع أسئلة. بايثون 3 بس.`;
  let notes = '', searched = false, searchNote = null;
  try {
    const r = await generate({ key: cfg.key, model: cfg.model, prompt: researchPrompt, search: cfg.search, maxTokens: 6000 });
    notes = r.text; searched = r.searched;
  } catch (e) {
    if (!cfg.search) throw e;
    searchNote = 'البحث على النت مش متاح للمفتاح ده (الباقة المجانية) — اشتغل من معلوماته';
    step(searchNote);
    notes = (await generate({ key: cfg.key, model: cfg.model, prompt: researchPrompt, maxTokens: 6000 })).text;
  }

  // ب) الأسئلة على دفعات
  const plan = batches(spec.counts);
  const raws = [];
  const seen = [];
  for (let i = 0; i < plan.length; i++) {
    step(`بيكتب الأسئلة… دفعة ${i + 1} من ${plan.length}`);
    const want = Object.entries(plan[i]).map(([t, c]) => `   - ${TYPE_AR[t]}: ${c}`).join('\n');
    const prompt = `أنت مدرس بايثون محترف. اعمل أسئلة اختبار بالمواصفات دي:
• عنوان الاختبار: ${spec.title}
• الموضوع: ${spec.topic}
• المستوى: ${spec.level || 'مبتدئ'}
• عدد الأسئلة المطلوبة في الدفعة دي بالظبط:
${want}
${spec.notes ? '• طلبات الكوتش: ' + spec.notes + '\n' : ''}
ملخص المذاكرة (اعتمد عليه، ونوّع الأفكار):
${notes.slice(0, 6000)}
${seen.length ? '\nأسئلة اتعملت قبل كده — ماتكررهاش ولا تعمل حاجة شبهها:\n' + seen.map((t) => '- ' + t).join('\n') : ''}

${RULES}`;
    const r = await generate({ key: cfg.key, model: cfg.model, prompt, json: true, maxTokens: 16000 });
    raws.push(r.text);
    const p = parseExamText(r.text);
    (p.exam?.questions || []).forEach((q) => seen.push(q.text.slice(0, 90)));
  }

  // ج) تجميع (مرة واحدة عشان أرقام الأسئلة ماتتكررش)
  const parsed = parseExamText(raws.join('\n'));
  if (!parsed.exam?.questions.length) throw new Error('الـ AI مارجّعش أسئلة سليمة: ' + (parsed.errors[0] || ''));
  // شيل المكرر
  const uniq = new Set();
  parsed.exam.questions = parsed.exam.questions.filter((q) => { const k = (q.text + (q.code || '')).replace(/\s+/g, ''); if (uniq.has(k)) return false; uniq.add(k); return true; });
  balanceMCQ(parsed.exam, parsed.key);

  // د) التأكد
  let py = { fixed: [], broken: [] };
  if (parsed.exam.questions.some((q) => q.type === 'output' || q.type === 'code')) {
    step('بيشغّل الأكواد على Python ويتأكد من الإجابات…');
    try { await preloadPython(); py = await verifyWithPython(parsed, (a, b) => step(`Python… ${a}/${b}`)); }
    catch { py.broken.push('مقدرناش نحمّل Python للتحقق'); }
  }
  let flagged = [];
  try { flagged = await blindCheck(cfg, parsed.exam, parsed.key, step); } catch (e) { step('الحل الأعمى ماكملش: ' + e.message); }

  // هـ) الحفظ كمسودة
  step('بيحفظ الاختبار كمسودة…');
  const examId = newId();
  const counts = parsed.exam.questions.reduce((a, q) => ({ ...a, [q.type]: (a[q.type] || 0) + 1 }), {});
  await saveExam(examId, {
    title: spec.title || parsed.exam.title, description: spec.description || parsed.exam.description,
    timeLimitMin: spec.minutes, questions: parsed.exam.questions,
    kind: 'exam', published: false, assignTo: 'all', dueAt: null,
    createdAt: Date.now(), updatedAt: Date.now(), source: 'agent',
  }, { answers: parsed.key, solutions: parsed.solutions });

  const report = {
    examId, title: spec.title, topic: spec.topic, lessonId: spec.lessonId || null, requested: spec.counts, counts,
    questionCount: parsed.exam.questions.length, fixed: py.fixed, broken: py.broken, flagged,
    dropped: parsed.errors, searched, searchNote, model: cfg.model, createdAt: Date.now(), status: 'review',
  };
  await setDoc('agentJobs/' + jobId, report);

  const clean = !py.broken.length && !flagged.length;
  if (notify && coachTopic) {
    await notify(coachTopic, {
      title: clean ? '🤖 الأسئلة جاهزة للمراجعة' : '🤖 الأسئلة جاهزة — فيه حاجات محتاجة عينك',
      message: `«${report.title}» — ${report.questionCount} سؤال${clean ? '، كلها اتأكد منها ✓' : `، ${flagged.length + py.broken.length} سؤال محتاج مراجعة`}`,
      click: window.location.origin + window.location.pathname + '#/agent', tags: ['robot'], priority: 4,
    });
  }
  return { examId, jobId, report, clean };
}
