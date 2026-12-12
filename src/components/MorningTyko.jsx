// 🌞 تحية تايكو الصبح — كارت بيظهر من ٥ لـ ١٢ الضهر، مرة في اليوم، وفيه زرار يسمّعك صوته.
// الصوت مش بيشتغل لوحده (المتصفحات بتمنع ده، ومحدش بيحب موبايله يتكلم فجأة).
import { useEffect, useRef, useState } from 'react';
import Tyko from './Tyko.jsx';
import { todaysMorning } from '../data/morning.js';

const KEY = 'pc-morning';      // آخر يوم اتقفل فيه الكارت
const OFF = 'pc-morning-off';  // الطالب قفل التحية خالص
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* مش مهم */ } };

export default function MorningTyko() {
  const hour = new Date().getHours();
  const [hidden, setHidden] = useState(() => hour < 5 || hour >= 12 || lsGet(OFF) === '1' || lsGet(KEY) === dayKey());
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const audio = useRef(null);
  const g = todaysMorning();
  useEffect(() => () => audio.current?.pause(), []);
  if (hidden) return null;

  const play = () => {
    if (playing) { audio.current?.pause(); return; }
    if (!audio.current) {
      const a = new Audio(g.src);
      a.onplay = () => setPlaying(true);
      a.onpause = a.onended = () => setPlaying(false);
      a.onerror = () => { setPlaying(false); setFailed(true); };
      audio.current = a;
    }
    audio.current.currentTime = 0;
    audio.current.play().catch(() => setFailed(true));
  };
  const close = (forever) => {
    audio.current?.pause();
    lsSet(KEY, dayKey());
    if (forever) lsSet(OFF, '1');
    setHidden(true);
  };

  return (
    <div className="card morning">
      <div className={'morning-tyko' + (playing ? ' talking' : '')}><Tyko mood={playing ? 'happy' : g.mood} size={70} /></div>
      <div className="grow">
        <div className="speech">{g.text}</div>
        <div className="row gap wrap">
          <button className="btn primary sm" onClick={play}>{playing ? '⏸ وقّف' : '🔊 اسمع تايكو'}</button>
          {failed && <span className="small muted">الصوت مش راضي يشتغل دلوقتي 😅</span>}
          <button className="link-btn small" onClick={() => close(true)}>ما تظهرش التحية دي تاني</button>
        </div>
      </div>
      <button className="icon-btn" onClick={() => close(false)} title="قفل لحد بكرة" aria-label="قفل">✕</button>
    </div>
  );
}
