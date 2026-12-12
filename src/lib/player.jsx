// مشغّل البودكاست: واحد للتطبيق كله، بيكمّل والموبايل مقفول، وبيحفظ مكان ما وقفت
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getDoc, setDoc, serverNow } from '../backend/index.js';

const Ctx = createContext(null);
export const usePlayer = () => useContext(Ctx);
export const RATES = [1, 1.25, 1.5, 1.75, 2, 0.75];
export const audioUrl = (ep) => import.meta.env.BASE_URL + 'podcasts/' + encodeURIComponent(ep.file);

export function PlayerProvider({ uid, children }) {
  const audio = useRef(null);
  const epRef = useRef(null);
  // listened = الثواني اللي اتسمعت فعلاً (التقديم مابيتحسبش) — قواعد الأمان بتتأكد إنها منطقية
  const listened = useRef(0);
  const lastT = useRef(0);
  const [ep, setEp] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [rate, setRateState] = useState(() => Number(localStorage.getItem('pc-rate')) || 1);

  const save = useCallback(async (ended = false) => {
    const a = audio.current, e = epRef.current;
    const duration = e?.duration || a?.duration;
    if (!uid || !a || !e || !duration || !isFinite(duration)) return;
    const heard = Math.min(duration, Math.round(listened.current * 10) / 10);
    const data = {
      episodeId: e.id, uid, position: ended ? 0 : Math.min(duration, a.currentTime), duration,
      listened: heard, updatedAt: Date.now(), serverUpdatedAt: serverNow(),
    };
    if (!e._completed && heard >= duration * 0.9) {
      e._completed = true;
      Object.assign(data, { completed: true, completedAt: Date.now(), serverCompletedAt: serverNow() });
    }
    try { await setDoc('listens/' + e.id + '_' + uid, data, true); } catch (err) { console.warn('listen save', err.code || err); }
  }, [uid]);

  useEffect(() => {
    const a = new Audio();
    a.preload = 'metadata';
    audio.current = a;
    const on = (ev, fn) => a.addEventListener(ev, fn);
    on('timeupdate', () => {
      setTime(a.currentTime);
      const d = a.currentTime - lastT.current;
      if (!a.paused && d > 0 && d < 3) listened.current += d; // بس الاستماع الطبيعي
      lastT.current = a.currentTime;
    });
    on('seeked', () => { lastT.current = a.currentTime; });
    on('durationchange', () => setDur(a.duration || 0));
    on('play', () => setPlaying(true));
    on('pause', () => { setPlaying(false); save(); });
    on('ended', () => { setPlaying(false); save(true); });
    return () => { a.pause(); a.src = ''; };
  }, [save]);

  // حفظ كل ١٠ ثواني وهو شغال
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => save(), 10000);
    return () => clearInterval(t);
  }, [playing, save]);

  const setRate = (r) => { setRateState(r); localStorage.setItem('pc-rate', r); if (audio.current) audio.current.playbackRate = r; };

  const play = useCallback(async (episode) => {
    const a = audio.current;
    if (epRef.current?.id === episode.id) { a.paused ? a.play() : a.pause(); return; }
    if (epRef.current) await save();
    epRef.current = { ...episode };
    setEp(episode);
    listened.current = 0;
    lastT.current = 0;
    let start = 0;
    if (uid) {
      const l = await getDoc('listens/' + episode.id + '_' + uid);
      if (l) {
        listened.current = l.listened || 0;
        if (l.completed) epRef.current._completed = true;
        if (l.position && (!l.duration || l.position < l.duration - 5)) start = l.position;
      }
    }
    lastT.current = start;
    a.src = audioUrl(episode);
    a.playbackRate = rate;
    const seek = () => { if (start) a.currentTime = start; a.removeEventListener('loadedmetadata', seek); };
    a.addEventListener('loadedmetadata', seek);
    a.play().catch(() => {});
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: episode.title, artist: 'أكاديمية تايكو', album: 'بودكاست',
        artwork: [{ src: import.meta.env.BASE_URL + 'tyko-icon-512.png', sizes: '512x512', type: 'image/png' }],
      });
      navigator.mediaSession.setActionHandler('play', () => a.play());
      navigator.mediaSession.setActionHandler('pause', () => a.pause());
      navigator.mediaSession.setActionHandler('seekbackward', () => { a.currentTime = Math.max(0, a.currentTime - 15); });
      navigator.mediaSession.setActionHandler('seekforward', () => { a.currentTime = Math.min(a.duration || 0, a.currentTime + 15); });
      try { navigator.mediaSession.setActionHandler('seekto', (d) => { a.currentTime = d.seekTime; }); } catch { /* old browsers */ }
    }
  }, [rate, save, uid]);

  const seek = (t) => { const a = audio.current; if (a) a.currentTime = Math.max(0, Math.min(a.duration || 0, t)); };
  const skip = (s) => seek((audio.current?.currentTime || 0) + s);
  const close = () => { save(); audio.current?.pause(); epRef.current = null; setEp(null); };

  return (
    <Ctx.Provider value={{ ep, playing, time, dur, rate, play, seek, skip, setRate, close }}>
      {children}
    </Ctx.Provider>
  );
}

export const fmtClock = (s) => {
  if (!s || !isFinite(s)) return '0:00';
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = (x) => String(x).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(sec)}` : `${m}:${p(sec)}`;
};

export function MiniPlayer() {
  const p = usePlayer();
  if (!p?.ep) return null;
  const pct = p.dur ? (p.time / p.dur) * 100 : 0;
  const nextRate = RATES[(RATES.indexOf(p.rate) + 1) % RATES.length];
  return (
    <div className="mini-player">
      <input type="range" className="mini-seek" min="0" max={p.dur || 0} step="1" value={p.time} onChange={(e) => p.seek(Number(e.target.value))}
        style={{ '--pct': pct + '%' }} aria-label="التقديم" />
      <div className="mini-row">
        <a className="mini-info" href="#/podcast">
          <span className="mini-art">🎧</span>
          <span className="grow ellipsis"><b>{p.ep.title}</b><small dir="ltr">{fmtClock(p.time)} / {fmtClock(p.dur)}</small></span>
        </a>
        <button className="icon-btn" onClick={() => p.skip(-15)} title="رجوع ١٥ ثانية">↺15</button>
        <button className="play-btn" onClick={() => p.play(p.ep)} title={p.playing ? 'إيقاف' : 'تشغيل'}>{p.playing ? '❚❚' : '▶'}</button>
        <button className="icon-btn" onClick={() => p.skip(15)} title="قدّام ١٥ ثانية">15↻</button>
        <button className="rate-btn" onClick={() => p.setRate(nextRate)} title="السرعة">{p.rate}x</button>
        <button className="icon-btn" onClick={p.close} title="قفل">✕</button>
      </div>
    </div>
  );
}
