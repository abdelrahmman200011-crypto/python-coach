// البوستات: الكوتش بينزّل صور + كلام، والتيم بيتفرج ويعمل لايك
import { useRef, useState } from 'react';
import { useCollection, useDoc, useNow } from '../lib/hooks.js';
import { setDoc, deleteDoc, newId } from '../backend/index.js';
import { Avatar, Empty, Modal, Spinner, useToast, Rich } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import Tyko from '../components/Tyko.jsx';
import { notifyTeam } from '../lib/notify-all.js';
import { appLink } from '../lib/notify.js';
import { n, relTime } from '../lib/time.js';

const MAX_IMAGES = 6;
const MAX_CHARS = 900_000; // أقل من حد Firestore (1MB للمستند)

// بيصغّر الصورة لحد ما تبقى أقل من ~900KB
async function compress(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
  for (const max of [1440, 1200, 1000, 800, 640]) {
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0B0B0F'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [0.85, 0.75, 0.65, 0.55]) {
      const data = c.toDataURL('image/jpeg', q);
      if (data.length < MAX_CHARS) return { data, w: c.width, h: c.height };
    }
  }
  throw new Error('الصورة كبيرة جداً');
}

export default function Feed({ profile, coach }) {
  const posts = useCollection('posts');
  const likes = useCollection('likes');
  const users = useCollection(coach ? 'users' : null);
  const now = useNow(60000);
  if (!posts || !likes) return <Spinner />;
  const sorted = [...posts].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="stack feed">
      <div className="page-head">
        <div className="row gap">
          <Tyko mood="wink" size={66} float />
          <div><h1>📸 البوستات</h1><p className="muted">{coach ? 'نزّل صور ومحتوى للتيم — هما بيشوفوها ويعملوا لايك.' : 'آخر حاجات نزّلها الكوتش.'}</p></div>
        </div>
      </div>
      {coach && users && <Composer profile={profile} users={users} />}
      {sorted.length === 0 && <Empty mood="thinking" title="لسه مفيش بوستات">{coach ? 'اكتب أول بوست من فوق.' : 'أول ما الكوتش ينزّل حاجة هتظهر هنا.'}</Empty>}
      {sorted.map((p) => <Post key={p.id} post={p} likes={likes.filter((l) => l.postId === p.id)} profile={profile} coach={coach} now={now} />)}
    </div>
  );
}

function Composer({ profile, users }) {
  const [caption, setCaption] = useState('');
  const [imgs, setImgs] = useState([]);
  const [busy, setBusy] = useState(null);
  const fileRef = useRef(null);
  const toast = useToast();

  const pick = async (e) => {
    const files = [...(e.target.files || [])].slice(0, MAX_IMAGES - imgs.length);
    e.target.value = '';
    setBusy('بنجهّز الصور…');
    const out = [];
    for (const f of files) { try { out.push(await compress(f)); } catch (err) { toast(`${f.name}: ${err.message}`, 'danger'); } }
    setImgs((x) => [...x, ...out]);
    setBusy(null);
  };

  const post = async () => {
    setBusy('بننشر…');
    try {
      const id = newId();
      for (let i = 0; i < imgs.length; i++) await setDoc(`postImages/${id}_${i}`, { postId: id, ...imgs[i] });
      await setDoc('posts/' + id, {
        caption: caption.trim(), imageCount: imgs.length, ratio: imgs[0] ? imgs[0].w / imgs[0].h : null,
        authorName: profile.name, authorPhoto: profile.photo || null, createdAt: Date.now(),
      });
      const r = await notifyTeam(users, { title: '📸 بوست جديد من الكوتش', message: caption.trim().slice(0, 140) || 'نزل صور جديدة — ادخل شوفها', click: appLink('feed'), tags: ['camera'], priority: 3 });
      toast(`اتنشر ✓ — اتبعت إشعار لـ ${n(r.sent)}`, 'success');
      setCaption(''); setImgs([]);
    } catch (e) { toast('حصلت مشكلة: ' + e.message, 'danger'); }
    setBusy(null);
  };

  return (
    <div className="card composer">
      <div className="row gap">
        <Avatar name={profile.name} photo={profile.photo} size={40} />
        <textarea className="grow" rows={2} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="اكتب حاجة للتيم… (تقدر تستخدم `code` و **bold**)" />
      </div>
      {imgs.length > 0 && (
        <div className="compose-thumbs">
          {imgs.map((im, i) => (
            <div key={i} className="thumb"><img src={im.data} alt="" /><button className="icon-btn" onClick={() => setImgs((x) => x.filter((_, j) => j !== i))}>✕</button></div>
          ))}
        </div>
      )}
      <div className="row gap wrap">
        <button className="btn" disabled={!!busy || imgs.length >= MAX_IMAGES} onClick={() => fileRef.current.click()}>🖼️ صور ({n(imgs.length)}/{n(MAX_IMAGES)})</button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={pick} />
        <div className="grow" />
        <button className="btn primary" disabled={!!busy || (!caption.trim() && !imgs.length)} onClick={post}><Icon name="send" size={16} />{busy || 'انشر'}</button>
      </div>
    </div>
  );
}

function Post({ post, likes, profile, coach, now }) {
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(null);
  const [showLikes, setShowLikes] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const liked = likes.some((l) => l.uid === profile.id);
  const likeId = post.id + '_' + profile.id;
  const toggle = () => (liked ? deleteDoc('likes/' + likeId) : setDoc('likes/' + likeId, { postId: post.id, uid: profile.id, name: profile.name, at: Date.now() }));
  const remove = async () => {
    for (let i = 0; i < post.imageCount; i++) await deleteDoc(`postImages/${post.id}_${i}`);
    for (const l of likes) await deleteDoc('likes/' + l.id);
    await deleteDoc('posts/' + post.id);
  };
  const onScroll = (e) => { const el = e.currentTarget; setIdx(Math.round(Math.abs(el.scrollLeft) / el.clientWidth)); };

  return (
    <article className="card post">
      <header className="row gap">
        <Avatar name={post.authorName} photo={post.authorPhoto} size={40} />
        <div className="grow"><b>{post.authorName}</b><div className="small muted">{relTime(post.createdAt, now)}</div></div>
        {coach && <button className="icon-btn danger" onClick={() => setConfirmDel(true)} title="مسح"><Icon name="trash" size={16} /></button>}
      </header>
      {post.caption && <div className="post-caption"><Rich text={post.caption} /></div>}
      {post.imageCount > 0 && (
        <div className="post-media">
          <div className="carousel" onScroll={onScroll} style={{ aspectRatio: post.ratio ? Math.max(0.8, Math.min(1.9, post.ratio)) : '1' }}>
            {Array.from({ length: post.imageCount }, (_, i) => <PostImage key={i} id={`${post.id}_${i}`} onOpen={setZoom} onLike={() => !liked && toggle()} />)}
          </div>
          {post.imageCount > 1 && <div className="dots">{Array.from({ length: post.imageCount }, (_, i) => <span key={i} className={i === idx ? 'on' : ''} />)}</div>}
        </div>
      )}
      <footer className="row gap">
        <button className={'like-btn' + (liked ? ' on' : '')} onClick={toggle}>{liked ? '💚' : '🤍'} <span>{n(likes.length)}</span></button>
        {coach && likes.length > 0 && <button className="btn sm ghost" onClick={() => setShowLikes(true)}>مين عمل لايك؟</button>}
      </footer>
      <Modal open={!!zoom} onClose={() => setZoom(null)}>{zoom && <img className="zoom-img" src={zoom} alt="" />}</Modal>
      <Modal open={showLikes} onClose={() => setShowLikes(false)} title="💚 اللايكات">
        {likes.map((l) => <div key={l.id} className="list-row static"><b>{l.name}</b><span className="small muted">{relTime(l.at)}</span></div>)}
      </Modal>
      <Modal open={confirmDel} onClose={() => setConfirmDel(false)} title="تمسح البوست؟"
        actions={<><button className="btn" onClick={() => setConfirmDel(false)}>لأ</button><button className="btn danger" onClick={remove}>امسح</button></>}>
        البوست وصوره ولايكاته هيتمسحوا.
      </Modal>
    </article>
  );
}

function PostImage({ id, onOpen, onLike }) {
  const img = useDoc('postImages/' + id);
  const last = useRef(0);
  const tap = () => {
    // دوسة واحدة = تكبير، دوستين = لايك
    const t = Date.now();
    if (t - last.current < 300) { last.current = 0; onLike(); return; }
    last.current = t;
    setTimeout(() => { if (last.current === t && img?.data) onOpen(img.data); }, 300);
  };
  return <div className="slide" onClick={tap}>{img?.data ? <img src={img.data} alt="" loading="lazy" /> : <div className="img-skel" />}</div>;
}
