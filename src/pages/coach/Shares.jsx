// 📤 الأكواد اللي الطلاب بعتوها — الكوتش يشوفها ويشغّلها ويرد
import { useEffect, useState } from 'react';
import { useCollection, useDoc, go } from '../../lib/hooks.js';
import { updateDoc, deleteDoc } from '../../backend/index.js';
import { replyShare, stashForPlayground, confirmReplace } from '../../lib/shares.js';
import { Avatar, Badge, Empty, Spinner, useToast } from '../../components/ui.jsx';
import CodeEditor from '../../components/CodeEditor.jsx';
import ErrorExplain from '../../components/ErrorExplain.jsx';
import Icon from '../../components/Icon.jsx';
import { relTime } from '../../lib/time.js';

export function SharesList() {
  const shares = useCollection('shares');
  if (!shares) return <Spinner />;
  const list = [...shares].sort((a, b) => b.at - a.at);
  const fresh = list.filter((s) => !s.seen).length;
  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>📤 أكواد الطلاب</h1><p className="muted">أي طالب يدوس «ابعت للكوتش» في الملعب، الكود بيوصل هنا وبيجيلك إشعار.</p></div>
        {fresh > 0 && <Badge tone="warn" pulse>{fresh} جديد</Badge>}
      </div>
      {!list.length ? (
        <Empty mood="thinking" title="لسه محدش بعت كود">لما طالب يحتار في كود، هيبعته من الملعب ويظهر هنا.</Empty>
      ) : (
        <div className="stack sm">
          {list.map((s) => (
            <button key={s.id} className={'card share-row' + (s.seen ? '' : ' unseen')} onClick={() => go('shares/' + s.id)}>
              <Avatar name={s.name} size={36} />
              <div className="grow">
                <b>{s.name}</b> <span className="small muted">· {relTime(s.at)}</span>
                <div className="small muted ellipsis">{s.note || (s.files?.['main.py'] || '').split('\n')[0]}</div>
              </div>
              {s.error && <Badge tone="danger">فيه error</Badge>}
              {s.reply ? <Badge tone="success">اترد عليه</Badge> : !s.seen && <Badge tone="warn">جديد</Badge>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ShareView({ id }) {
  const s = useDoc('shares/' + id);
  const student = useDoc(s?.uid ? 'users/' + s.uid : null);
  const [file, setFile] = useState('main.py');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { if (s && !s.seen) updateDoc('shares/' + id, { seen: true }).catch(console.warn); }, [s, id]);
  useEffect(() => { if (s?.reply) setReply(s.reply); }, [s?.reply]);
  if (s === undefined) return <Spinner />;
  if (!s) return <Empty title="الكود ده مش موجود">يمكن اتمسح.</Empty>;
  const files = s.files || {};
  const names = ['main.py', ...Object.keys(files).filter((k) => k !== 'main.py').sort()];

  const send = async () => {
    if (!reply.trim()) return;
    setBusy(true);
    try { await replyShare(s, student, reply); toast('الرد اتبعت ✓', 'success'); } catch (e) { toast('مقدرناش نبعت: ' + e.message, 'danger'); }
    setBusy(false);
  };
  const openHere = () => { if (!confirmReplace()) return; stashForPlayground(files, s.stdin); go('practice/play'); };
  const remove = async () => { if (!window.confirm('تمسح الكود ده؟')) return; await deleteDoc('shares/' + id); go('shares'); };

  return (
    <div className="stack">
      <button className="link-btn" onClick={() => go('shares')}>→ كل الأكواد</button>
      <div className="row gap">
        <Avatar name={s.name} photo={student?.photo} size={44} />
        <div className="grow"><h2 style={{ margin: 0 }}>{s.name}</h2><span className="small muted">{relTime(s.at)}</span></div>
        <button className="btn ghost sm" onClick={remove} aria-label="امسح"><Icon name="trash" size={16} /></button>
      </div>
      {s.note && <div className="card share-note">💭 {s.note}</div>}
      {names.length > 1 && (
        <div className="pg-tabs" dir="ltr">
          {names.map((f) => <div key={f} className={'pg-tab' + (f === file ? ' on' : '')}><button onClick={() => setFile(f)}>🐍 {f}</button></div>)}
        </div>
      )}
      <CodeEditor value={files[file] ?? ''} readOnly />
      {s.stdin && <div className="small"><b>⌨️ المدخلات:</b><pre className="step-out" dir="ltr">{s.stdin}</pre></div>}
      {s.error && <ErrorExplain error={s.error} code={files['main.py']} />}
      <div className="row gap wrap">
        <button className="btn ghost" onClick={openHere}><Icon name="play" size={16} />افتحه في ملعبي وشغّله</button>
      </div>
      <div className="card stack sm">
        <label htmlFor="share-reply"><b>💬 ردّك</b> <span className="small muted">— هيوصله إشعار ويلاقيه تحت الملعب</span></label>
        <textarea id="share-reply" rows={4} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="مثلاً: المشكلة في سطر ٣، الـ loop محتاجة range(1, n + 1) 👌" maxLength={2000} />
        <div className="row gap">
          <button className="btn primary" disabled={busy || !reply.trim() || reply.trim() === s.reply} onClick={send}><Icon name="send" size={16} />{s.reply ? 'عدّل الرد' : 'ابعت الرد'}</button>
          {s.replyAt && <span className="small muted">اترد {relTime(s.replyAt)}{s.replySeen ? ' · شافه ✓' : ''}</span>}
        </div>
      </div>
    </div>
  );
}
