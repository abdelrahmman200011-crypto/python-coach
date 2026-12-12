// الاختبار بيتخزن في مكانين عشان الأمان:
//   exams/{id}      → بيانات عامة (العنوان، الوقت، عدد الأسئلة) — الطالب يشوفها
//   questions/{id}  → الأسئلة نفسها — الطالب مايقدرش يقراها غير بعد ما يدوس «ابدأ»
//   keys/{id}       → الإجابات الصح — الطالب مايقدرش يقراها غير بعد التسليم
import { useEffect, useMemo, useState } from 'react';
import { getDoc, setDoc } from '../backend/index.js';
import { useCollection, useDoc } from './hooks.js';

export function examMeta(full) {
  const { id, questions = [], ...meta } = full;
  const typeCounts = questions.reduce((a, q) => ({ ...a, [q.type]: (a[q.type] || 0) + 1 }), {});
  return {
    ...meta,
    questionCount: questions.length,
    totalPoints: questions.reduce((a, q) => a + (q.points || 0), 0),
    typeCounts,
    hasCode: questions.some((q) => q.type === 'code'),
  };
}

/** بيحفظ الاختبار في الأماكن التلاتة (الأسئلة والمفتاح الأول، وبعدين البيانات العامة) */
export async function saveExam(id, full, key) {
  if (key) await setDoc('keys/' + id, key);
  await setDoc('questions/' + id, { questions: full.questions || [] });
  const meta = examMeta(full);
  await setDoc('exams/' + id, meta);
  return meta;
}

/** نسخة كاملة للكوتش (بيانات + أسئلة) */
export async function loadExamFull(id) {
  const [meta, q] = await Promise.all([getDoc('exams/' + id), getDoc('questions/' + id)]);
  if (!meta) return null;
  return { ...meta, questions: q?.questions || meta.questions || [] };
}

/** بيقرا مستند وبيحاول تاني لو اترفض (السيرفر لسه ماسجّلش إن الطالب بدأ/سلّم) */
export async function fetchDocWithRetry(path, tries = 15) {
  for (let i = 0; i < tries; i++) {
    const d = await getDoc(path);
    if (d) return d;
    await new Promise((r) => setTimeout(r, Math.min(500 + i * 400, 3000)));
  }
  return null;
}

/** اختبار واحد بالأسئلة. الطالب: الأسئلة بتتقري بس لو canReadQuestions = true (يعني بدأ) */
export function useExam(id, canReadQuestions = true) {
  const meta = useDoc(id ? 'exams/' + id : null);
  const [q, setQ] = useState(undefined);
  const legacy = Array.isArray(meta?.questions);
  useEffect(() => {
    setQ(undefined);
    if (!id || !canReadQuestions || meta === undefined || !meta || legacy) return;
    let alive = true;
    fetchDocWithRetry('questions/' + id).then((d) => alive && setQ(d));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, canReadQuestions, meta === undefined, !!meta, legacy, meta?.updatedAt]);
  return useMemo(() => {
    if (meta === undefined) return undefined;
    if (!meta) return null;
    if (!canReadQuestions) return { ...meta, questions: null };
    if (legacy) return meta;
    if (q === undefined) return undefined;
    return { ...meta, questions: q?.questions || [] };
  }, [meta, q, canReadQuestions, legacy]);
}

/** كل الاختبارات بالأسئلة (للكوتش بس) */
export function useExamsFull() {
  const metas = useCollection('exams');
  const qs = useCollection('questions');
  return useMemo(() => {
    if (!metas || !qs) return undefined;
    return metas.map((m) => ({ ...m, questions: qs.find((x) => x.id === m.id)?.questions || m.questions || [] }));
  }, [metas, qs]);
}

/** للطالب: بيجيب أسئلة الاختبارات اللي بدأها أو سلّمها بس */
export function useQuestionsFor(examIds) {
  const [map, setMap] = useState(null);
  const sig = [...new Set(examIds || [])].sort().join(',');
  useEffect(() => {
    if (examIds === undefined) return;
    if (!sig) { setMap({}); return; }
    let alive = true;
    Promise.all(sig.split(',').map(async (id) => [id, (await fetchDocWithRetry('questions/' + id, 4))?.questions || null]))
      .then((r) => alive && setMap(Object.fromEntries(r)));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, examIds === undefined]);
  return map;
}

/**
 * مفتاح الإجابات بعد التسليم — بيحاول كذا مرة.
 * السبب: أول ما الطالب يسلّم، الموبايل بيعتبره سلّم قبل ما السيرفر يسجّل،
 * فالسيرفر بيرفض أول طلب للإجابات. لازم نستنى ونحاول تاني (ماينفعش نعتبر الإجابات غلط).
 * @returns undefined وهو بيحمّل · null لو فشل خالص · المفتاح لو نجح
 */
export async function fetchKeyWithRetry(examId, tries = 20) {
  for (let i = 0; i < tries; i++) {
    const k = await getDoc('keys/' + examId);
    if (k) return k;
    await new Promise((r) => setTimeout(r, Math.min(600 + i * 400, 3000)));
  }
  return null;
}
export function useAnswerKey(examId, enabled) {
  const [key, setKey] = useState(undefined);
  useEffect(() => {
    setKey(undefined);
    if (!examId || !enabled) return;
    let alive = true;
    fetchKeyWithRetry(examId).then((k) => alive && setKey(k));
    return () => { alive = false; };
  }, [examId, enabled]);
  return key;
}

/** نقل الاختبارات القديمة (اللي أسئلتها جوه exams) للشكل الجديد — بيشتغل عند الكوتش */
export async function migrateOldExams(exams) {
  let moved = 0;
  for (const e of exams || []) {
    if (!Array.isArray(e.questions)) continue;
    await saveExam(e.id, e, null);
    moved++;
  }
  return moved;
}
