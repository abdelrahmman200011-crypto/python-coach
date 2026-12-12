// كل بيانات الطالب في مكان واحد: الاختبارات، حلوله، المفاتيح (بعد التسليم)، البودكاست، الأخطاء
import { useEffect, useState } from 'react';
import { useCollection, useDoc } from './hooks.js';
import { getDoc } from '../backend/index.js';
import { gradeSubmission, isAssigned } from './grading.js';
import { useQuestionsFor, fetchKeyWithRetry } from './examStore.js';

export function useStudentData(profile) {
  const uid = profile.id;
  const exams = useCollection('exams', [['published', '==', true]]);
  const subs = useCollection('submissions', [['uid', '==', uid]]);
  const listens = useCollection('listens', [['uid', '==', uid]]);
  const episodes = useCollection('episodes');
  const mastery = useDoc('mastery/' + uid);
  const [keys, setKeys] = useState(null);

  const doneIds = (subs || []).filter((s) => s.status === 'submitted').map((s) => s.examId).sort().join(',');
  useEffect(() => {
    if (subs === undefined) return;
    if (!doneIds) { setKeys({}); return; }
    let alive = true;
    Promise.all(doneIds.split(',').map(async (id) => [id, await fetchKeyWithRetry(id, 8)]))
      .then((r) => alive && setKeys(Object.fromEntries(r)));
    return () => { alive = false; };
  }, [doneIds, subs === undefined]);

  // الأسئلة بتتقري بس للاختبارات اللي بدأها (قواعد الأمان)
  const questions = useQuestionsFor(subs === undefined ? undefined : subs.map((s) => s.examId));
  const ready = exams && subs && listens && episodes && mastery !== undefined && keys && questions;
  if (!ready) return null;
  const full = exams.filter((e) => isAssigned(e, uid)).map((e) => ({ ...e, questions: questions[e.id] || e.questions || [] }));
  return { uid, exams: full, subs, listens, episodes, mastery: mastery?.items || {}, reviewMeta: mastery?.review || {}, keys };
}

export const mistakeKey = (examId, qid) => `${examId}__${qid}`;

/** كل الأسئلة اللي غلط فيها (ماعدا أسئلة الكود) */
export function collectMistakes(d) {
  const out = [];
  for (const s of d.subs) {
    if (s.status !== 'submitted') continue;
    const exam = d.exams.find((e) => e.id === s.examId);
    const key = d.keys[s.examId];
    if (!exam || exam.kind === 'task' || !key) continue;
    const g = gradeSubmission(exam, key, s);
    exam.questions.forEach((q, i) => {
      if (q.type === 'code') return;
      const st = g.perQ[q.id]?.status;
      if (st === 'wrong' || st === 'unanswered' || st === 'partial') {
        const k = mistakeKey(exam.id, q.id);
        out.push({ k, q, n: i + 1, exam, answer: key.answers?.[q.id], yours: s.answers?.[q.id], m: d.mastery[k] || {} });
      }
    });
  }
  return out;
}
