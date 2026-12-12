import { useState } from 'react';
import { useCollection, go, useNow } from '../../lib/hooks.js';
import { setDoc, newId } from '../../backend/index.js';
import { Badge, Empty, Progress, Spinner, useToast } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { students } from '../../lib/coach.js';
import { isAssigned } from '../../lib/grading.js';
import { dueLabel, n } from '../../lib/time.js';
import pythonExam from '../../data/python-exam.json';
import ImportExam from '../../components/ImportExam.jsx';
import { saveExam } from '../../lib/examStore.js';

export default function ExamsList() {
  const exams = useCollection('exams');
  const subs = useCollection('submissions');
  const users = useCollection('users');
  const toast = useToast();
  const now = useNow(30000);
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  if (!exams || !subs || !users) return <Spinner />;
  const team = students(users);

  const importPython = async () => {
    setBusy(true);
    const id = newId();
    const { key, solutions, ...rest } = pythonExam;
    await saveExam(id, {
      ...rest, kind: 'exam', published: false, assignTo: 'all', dueAt: null,
      createdAt: Date.now(), updatedAt: Date.now(),
    }, { answers: key, solutions });
    toast('اتضاف الاختبار كمسودة — حدد الميعاد وانشره', 'success');
    setBusy(false);
    go('exams/' + id + '/edit');
  };

  const sorted = [...exams].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>الاختبارات والتاسكات</h1><p className="muted">اعمل اختبار جديد أو استخدم اختبار البايثون الجاهز.</p></div>
        <div className="row gap wrap">
          <button className="btn primary" onClick={() => go('exams/new/exam')}><Icon name="plus" />اختبار جديد</button>
          <button className="btn" onClick={() => go('exams/new/task')}><Icon name="task" />تاسك جديد</button>
          <button className="btn ai-btn" onClick={() => setImportOpen(true)}>✨ استيراد من AI</button>
        </div>
      </div>

      <div className="card import-card">
        <div className="import-icon">🐍</div>
        <div className="grow">
          <b>اختبار بايثون الشامل — ٥٠ سؤال جاهزين</b>
          <div className="small muted">من الأساسيات لحد الكلاسات والوراثة. فيه ٨ أسئلة كود بتتصحح أوتوماتيك، وكل الإجابات متجربة على Python.</div>
        </div>
        <button className="btn primary" disabled={busy} onClick={importPython}><Icon name="download" />{busy ? '…' : 'ضيفه'}</button>
      </div>

      <ImportExam open={importOpen} onClose={() => setImportOpen(false)} />

      {sorted.length === 0 && <Empty icon="📝" title="مفيش اختبارات لسه">ابدأ بإضافة الاختبار الجاهز أو اعمل واحد جديد.</Empty>}

      <div className="cards">
        {sorted.map((e) => {
          const assigned = team.filter((u) => isAssigned(e, u.id));
          const done = subs.filter((s) => s.examId === e.id && s.status === 'submitted').length;
          const prog = subs.filter((s) => s.examId === e.id && s.status === 'in_progress').length;
          const due = dueLabel(e.dueAt, now);
          return (
            <div key={e.id} className="card exam-card">
              <div className="row gap wrap">
                <Badge tone={e.kind === 'task' ? 'info' : 'primary'}>{e.kind === 'task' ? 'تاسك' : 'اختبار'}</Badge>
                {e.published ? <Badge tone="success">منشور</Badge> : <Badge>مسودة</Badge>}
                {prog > 0 && <Badge tone="success" pulse>{n(prog)} بيحل دلوقتي</Badge>}
              </div>
              <h3>{e.title || 'من غير عنوان'}</h3>
              <div className="small muted">
                {e.kind !== 'task' && <>{n(e.questionCount ?? e.questions?.length ?? 0)} سؤال · </>}
                {e.timeLimitMin ? <>{n(e.timeLimitMin)} دقيقة · </> : null}
                <span className={'text-' + due.tone}>{due.text}</span>
              </div>
              {e.published && (
                <>
                  <div className="small">سلّم {n(done)} من {n(assigned.length)}</div>
                  <Progress value={done} max={assigned.length || 1} tone="success" thin />
                </>
              )}
              <div className="row gap">
                {e.published && <button className="btn sm primary" onClick={() => go('exams/' + e.id)}><Icon name="chart" size={16} />النتايج</button>}
                <button className="btn sm" onClick={() => go('exams/' + e.id + '/edit')}><Icon name="edit" size={16} />تعديل</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
