// بيتأكد إن ملف اختبار هيدخل التطبيق من غير مشاكل: node tests/check-import.mjs exams/xxx.json
import fs from 'node:fs';
import { parseExamText } from '../src/lib/importExam.js';

const p = parseExamText(fs.readFileSync(process.argv[2], 'utf8'));
if (!p.exam) { console.log('FAILED:', p.errors); process.exit(1); }
const counts = p.exam.questions.reduce((a, q) => ({ ...a, [q.type]: (a[q.type] || 0) + 1 }), {});
const pos = [0, 0, 0, 0];
for (const q of p.exam.questions) if (q.type === 'mcq') pos[p.key[q.id]]++;
console.log({ title: p.exam.title, minutes: p.exam.timeLimitMin, questions: p.exam.questions.length, counts,
  monoOptions: p.exam.questions.filter((q) => q.mono).length, mcqAnswerPositions: pos, errors: p.errors, warnings: p.warnings });
