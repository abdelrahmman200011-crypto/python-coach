import { useEffect, useState } from 'react';
import { useCollection, useNow } from '../lib/hooks.js';
import { setDoc, deleteDoc, newId } from '../backend/index.js';
import { usePlayer, audioUrl, fmtClock } from '../lib/player.jsx';
import { Avatar, Badge, Empty, Modal, Progress, Spinner, useToast, Rich } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import Tyko from '../components/Tyko.jsx';
import { students } from '../lib/coach.js';
import { notifyTeam } from '../lib/notify-all.js';
import { appLink } from '../lib/notify.js';
import { n, relTime } from '../lib/time.js';

export default function Podcast({ profile, coach }) {
  const episodes = useCollection('episodes');
  const listens = useCollection('listens', coach ? null : [['uid', '==', profile.id]]);
  const users = useCollection(coach ? 'users' : null);
  const player = usePlayer();
  const now = useNow(60000);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(null);
  const [del, setDel] = useState(null);
  const toast = useToast();
  if (!episodes || !listens || (coach && !users)) return <Spinner />;

  const team = coach ? students(users) : [];
  const sorted = [...episodes].sort((a, b) => b.publishedAt - a.publishedAt);
  const mine = (id) => listens.find((l) => l.episodeId === id && l.uid === profile.id);
  const doneCount = sorted.filter((e) => mine(e.id)?.completed).length;

  const remove = async () => {
    await deleteDoc('episodes/' + del.id);
    toast('الحلقة اتشالت من التطبيق (الملف لسه في فولدر podcasts)', 'info');
    setDel(null);
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div className="row gap">
          <Tyko mood="happy" size={70} float />
          <div>
            <h1>🎧 البودكاست</h1>
            <p className="muted">{coach ? 'حلقات صوتية للتيم يسمعوها وهما ماشيين.' : `اسمع وانت رايح مشوار — خلّصت ${n(doneCount)} من ${n(sorted.length)} حلقة`}</p>
          </div>
        </div>
        {coach && <button className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" />حلقة جديدة</button>}
      </div>

      {sorted.length === 0 && <Empty mood="thinking" title="لسه مفيش حلقات">{coach ? 'دوس «حلقة جديدة» عشان تضيف أول حلقة.' : 'أول ما الكوتش ينزّل حلقة هيوصلك إشعار.'}</Empty>}

      <div className="stack sm">
        {sorted.map((e, i) => {
          const l = mine(e.id);
          const dur = e.duration || l?.duration || 0;
          const pct = dur ? Math.min(100, ((l?.listened || 0) / dur) * 100) : 0;
          const isCur = player?.ep?.id === e.id;
          const eps = coach ? listens.filter((x) => x.episodeId === e.id) : [];
          const doneBy = eps.filter((x) => x.completed).length;
          return (
            <div key={e.id} className={'card episode' + (isCur ? ' current' : '')}>
              <div className="episode-row">
                <div className="ep-art"><span>{n(sorted.length - i)}</span></div>
                <div className="grow">
                  <div className="row gap wrap">
                    <b className="ep-title">{e.title}</b>
                    {e.publishedAt && now - e.publishedAt < 3 * 86400000 && <Badge tone="info">جديد</Badge>}
                    {!coach && l?.completed && <Badge tone="success">✓ سمعتها</Badge>}
                  </div>
                  <div className="small muted">
                    {dur ? fmtClock(dur) : '—'}{e.topic ? ` · ${e.topic}` : ''} · {relTime(e.publishedAt, now)}
                    {coach && <> · 🎧 خلّصها {n(doneBy)} من {n(team.length)}</>}
                  </div>
                  {!coach && pct > 0 && <Progress value={pct} thin tone={l?.completed ? 'success' : 'primary'} />}
                </div>
                <button className={'play-btn lg' + (isCur && player.playing ? ' on' : '')} onClick={() => player.play(e)}>
                  {isCur && player.playing ? '❚❚' : '▶'}
                </button>
              </div>
              {e.description && <div className="ep-desc"><Rich text={e.description} /></div>}
              {coach && (
                <div className="row gap wrap">
                  <button className="btn sm ghost" onClick={() => setOpen(open === e.id ? null : e.id)}>{open === e.id ? 'إخفاء' : 'مين سمعها؟'}</button>
                  <button className="btn sm ghost danger" onClick={() => setDel(e)}><Icon name="trash" size={14} />شيل</button>
                </div>
              )}
              {coach && open === e.id && (
                <div className="list">
                  {team.map((u) => {
                    const x = eps.find((y) => y.uid === u.id);
                    const p = x?.duration ? Math.min(100, Math.round(((x.listened || 0) / x.duration) * 100)) : 0;
                    return (
                      <div key={u.id} className="list-row static">
                        <Avatar name={u.name} photo={u.photo} size={32} />
                        <div className="grow"><b>{u.name}</b><Progress value={p} thin tone={x?.completed ? 'success' : 'primary'} /></div>
                        <Badge tone={x?.completed ? 'success' : x ? 'info' : 'muted'}>{x?.completed ? 'خلّصها ✓' : x ? `${n(p)}٪` : 'لسه'}</Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {coach && <NewEpisode open={adding} onClose={() => setAdding(false)} episodes={episodes} users={users} />}
      <Modal open={!!del} onClose={() => setDel(null)} title="تشيل الحلقة؟"
        actions={<><button className="btn" onClick={() => setDel(null)}>لأ</button><button className="btn danger" onClick={remove}>شيلها</button></>}>
        «{del?.title}» هتختفي من التطبيق.
      </Modal>
    </div>
  );
}

function NewEpisode({ open, onClose, episodes, users }) {
  const [files, setFiles] = useState(null);
  const [form, setForm] = useState({ file: '', title: '', description: '', topic: '' });
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    fetch(import.meta.env.BASE_URL + 'podcasts/manifest.json?t=' + Date.now()).then((r) => r.json()).then((m) => setFiles(m.files || [])).catch(() => setFiles([]));
  }, [open]);
  if (!open) return null;

  const used = new Set(episodes.map((e) => e.file));
  const available = (files || []).filter((f) => !used.has(f.file));
  const set = (p) => setForm((f) => ({ ...f, ...p }));

  const publish = async () => {
    setBusy(true);
    const duration = await new Promise((res) => {
      const a = new Audio(); a.preload = 'metadata';
      a.onloadedmetadata = () => res(a.duration || 0); a.onerror = () => res(0);
      a.src = audioUrl({ file: form.file });
      setTimeout(() => res(0), 8000);
    });
    if (!duration) { toast('مقدرناش نقرا مدة الملف — اتأكد إنه ملف صوت سليم (mp3/m4a)', 'danger'); setBusy(false); return; }
    const id = newId();
    await setDoc('episodes/' + id, { ...form, duration: Math.round(duration), publishedAt: Date.now() });
    const r = await notifyTeam(users, { title: '🎧 حلقة بودكاست جديدة', message: form.title, click: appLink('podcast'), tags: ['headphones'], priority: 4 });
    toast(`نزلت الحلقة ✓ — اتبعت إشعار لـ ${n(r.sent)}`, 'success');
    setBusy(false); setForm({ file: '', title: '', description: '', topic: '' }); onClose();
  };

  return (
    <Modal open onClose={busy ? undefined : onClose} title="🎧 حلقة جديدة"
      actions={<><button className="btn" onClick={onClose} disabled={busy}>إلغاء</button>
        <button className="btn primary" disabled={busy || !form.file || !form.title.trim()} onClick={publish}><Icon name="send" size={16} />{busy ? 'لحظة…' : 'انشر وابعت إشعار'}</button></>}>
      <div className="form">
        <div className="field">
          <span>الملف الصوتي</span>
          {files === null && <Spinner />}
          {files && available.length === 0 && (
            <div className="alert info small">
              مفيش ملفات جديدة. حط ملف الـ mp3 في الفولدر ده على جهازك:<br />
              <code dir="ltr">E:\python-coach\public\podcasts</code><br />
              وبعدين شغّل <code dir="ltr">npm run deploy</code> (أو ابعتهولي وأنا أرفعه)، وارجع هنا.
            </div>
          )}
          {available.length > 0 && (
            <select value={form.file} onChange={(e) => set({ file: e.target.value, title: form.title || e.target.value.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ') })}>
              <option value="">اختار ملف…</option>
              {available.map((f) => <option key={f.file} value={f.file}>{f.file} ({(f.size / 1048576).toFixed(1)} MB)</option>)}
            </select>
          )}
        </div>
        <label className="field"><span>عنوان الحلقة</span><input value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="مثلاً: الحلقة ١ — يعني إيه Loop؟" /></label>
        <label className="field"><span>الموضوع (اختياري)</span><input value={form.topic} onChange={(e) => set({ topic: e.target.value })} placeholder="Loops" /></label>
        <label className="field"><span>وصف (اختياري)</span><textarea rows={3} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="هنتكلم في الحلقة دي عن…" /></label>
      </div>
    </Modal>
  );
}
