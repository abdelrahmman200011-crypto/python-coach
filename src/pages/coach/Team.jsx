import { useExamsFull } from '../../lib/examStore.js';
import { useCollection, useNow } from '../../lib/hooks.js';
import { Avatar, Badge, Empty, Spinner, useToast } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { isOnline, students, studentStats } from '../../lib/coach.js';
import { scoreTone } from '../../lib/grading.js';
import { n, relTime } from '../../lib/time.js';
import { APP_NAME } from '../../config.js';

export default function Team() {
  const users = useCollection('users');
  const exams = useExamsFull();
  const subs = useCollection('submissions');
  const keys = useCollection('keys');
  const now = useNow(10000);
  const toast = useToast();
  if (!users || !exams || !subs || !keys) return <Spinner />;
  const team = students(users);
  const link = window.location.origin + window.location.pathname;
  const invite = `أهلاً 👋 ده لينك تطبيق «${APP_NAME}» اللي هنتدرب عليه:\n${link}\n\n١) افتحه من كروم وادخل بحساب جوجل\n٢) من قايمة كروم اختار "Add to Home screen" عشان يبقى تطبيق\n٣) ادخل على صفحة الإشعارات وفعّلها عشان يوصلك كل اختبار جديد`;

  const copy = async () => { await navigator.clipboard.writeText(invite); toast('اتنسخت الرسالة ✓', 'success'); };

  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>التيم</h1><p className="muted">أي حد يدخل بحساب جوجل من اللينك بيتضاف هنا كطالب.</p></div>
      </div>

      <section className="card invite">
        <div className="card-title">ضيف حد للتيم</div>
        <pre className="invite-text">{invite}</pre>
        <div className="row gap wrap">
          <button className="btn primary" onClick={copy}><Icon name="copy" size={16} />انسخ الرسالة</button>
          <a className="btn" href={'https://wa.me/?text=' + encodeURIComponent(invite)} target="_blank" rel="noreferrer">ابعتها واتساب</a>
        </div>
      </section>

      {team.length === 0 && <Empty icon="👥" title="لسه مفيش حد">ابعت الرسالة اللي فوق لصاحبك.</Empty>}
      <div className="cards">
        {team.map((u) => {
          const st = studentStats(u.id, exams, subs, keys);
          return (
            <a key={u.id} className="card student-card" href={'#/team/' + u.id}>
              <div className="row gap">
                <Avatar name={u.name} photo={u.photo} size={52} online={isOnline(u, now)} />
                <div className="grow">
                  <h3>{u.name}</h3>
                  <div className="small muted">{isOnline(u, now) ? '🟢 أونلاين دلوقتي' : 'آخر ظهور ' + relTime(u.lastSeen, now)}</div>
                </div>
                {st.avg != null && <Badge tone={scoreTone(st.avg)}>{n(st.avg)}٪</Badge>}
              </div>
              <div className="row gap wrap small">
                <span>✅ خلّص {n(st.done)}/{n(st.assigned)}</span>
                {st.pending.length > 0 && <span className="text-warn">⏳ {n(st.pending.length)} مستني</span>}
                <span>{u.notifySetup ? '🔔 الإشعارات شغالة' : '🔕 لسه مافعّلش الإشعارات'}</span>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
