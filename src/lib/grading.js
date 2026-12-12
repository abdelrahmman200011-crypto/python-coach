export const TYPE_LABEL = {
  mcq: 'اختيار من متعدد',
  tf: 'صح ولا غلط',
  output: 'توقّع الـ Output',
  code: 'اكتب كود',
};

export function normalizeOut(s) {
  if (s == null) return '';
  const lines = String(s).replace(/\r\n/g, '\n').split('\n').map((l) => l.replace(/\s+$/, ''));
  while (lines.length && lines.at(-1) === '') lines.pop();
  while (lines.length && lines[0] === '') lines.shift();
  return lines.join('\n');
}

// مقارنة متسامحة لكيبورد الموبايل: المسافات الزيادة، المسافة بعد , و :، والعلامات المايلة “ ’
export function looseOut(s) {
  return normalizeOut(s)
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .split('\n')
    .map((l) => l.trim().replace(/\s+/g, ' ').replace(/\s*([,:])\s*/g, '$1').replace(/([[({])\s+/g, '$1').replace(/\s+([\])}])/g, '$1'))
    .join('\n');
}

export const isAnswered =(q, ans, codeRes) => {
  if (q.type === 'code') return !!(ans && ans.trim() && ans.trim() !== (q.starter || '').trim()) || !!codeRes;
  if (q.type === 'output') return !!(ans && String(ans).trim());
  return ans !== undefined && ans !== null && ans !== '';
};

/** status: correct | wrong | partial | unanswered | pending (لسه مفيش مفتاح) */
export function gradeQuestion(q, key, sub) {
  const ans = sub?.answers?.[q.id];
  const max = q.points ?? 1;
  if (q.type === 'code') {
    // لو الكوتش اتحقق من الكود بنفسه، نتيجته هي اللي بتتحسب (مش اللي بعتها موبايل الطالب)
    const r = sub?.verifiedAt ? sub?.verifiedCodeResults?.[q.id] : sub?.codeResults?.[q.id];
    if (!r || !r.total) return { earned: 0, max, status: isAnswered(q, ans) ? 'wrong' : 'unanswered' };
    const earned = Math.round((max * r.passed / r.total) * 100) / 100;
    return { earned, max, status: r.passed === r.total ? 'correct' : r.passed > 0 ? 'partial' : 'wrong' };
  }
  if (!isAnswered(q, ans)) return { earned: 0, max, status: 'unanswered' };
  if (!key || !(q.id in key)) return { earned: 0, max, status: 'pending' };
  const k = key[q.id];
  const ok = q.type === 'output' ? looseOut(ans) === looseOut(k) : ans === k;
  return { earned: ok ? max : 0, max, status: ok ? 'correct' : 'wrong' };
}

export function gradeSubmission(exam, keyDoc, sub) {
  const key = keyDoc?.answers;
  const perQ = {};
  const byTopic = {};
  let earned = 0, max = 0, correct = 0, answered = 0;
  for (const q of exam?.questions || []) {
    const g = gradeQuestion(q, key, sub);
    perQ[q.id] = g;
    earned += g.earned; max += g.max;
    if (g.status === 'correct') correct++;
    if (g.status !== 'unanswered') answered++;
    const t = q.topic || 'عام';
    byTopic[t] = byTopic[t] || { earned: 0, max: 0 };
    byTopic[t].earned += g.earned; byTopic[t].max += g.max;
  }
  const pct = max ? Math.round((earned / max) * 100) : 0;
  return { earned: Math.round(earned * 10) / 10, max, pct, perQ, byTopic, correct, answered, total: exam?.questions?.length || 0 };
}

export function scoreTone(pct) {
  if (pct >= 85) return 'success';
  if (pct >= 65) return 'info';
  if (pct >= 50) return 'warn';
  return 'danger';
}

export function scoreWord(pct) {
  if (pct >= 90) return 'ممتاز 🔥';
  if (pct >= 75) return 'جامد جداً 👏';
  if (pct >= 60) return 'كويس 👍';
  if (pct >= 50) return 'محتاج مراجعة';
  return 'محتاج نذاكر تاني';
}

export const isAssigned = (exam, uid) => exam.assignTo === 'all' || (Array.isArray(exam.assignTo) && exam.assignTo.includes(uid));
