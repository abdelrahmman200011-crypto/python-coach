// 🎉 «إيه الجديد» — صفحات ورا بعض، ميزة في كل صفحة. بتظهر مرة واحدة بعد كل تحديث.
import { useEffect, useRef, useState } from 'react';
import Tyko from './Tyko.jsx';
import { go } from '../lib/hooks.js';
import { RELEASE, slidesFor } from '../data/whatsNew.js';
import { n } from '../lib/time.js';

const KEY = 'pc-whatsnew';
const seen = () => { try { return localStorage.getItem(KEY) === RELEASE.id; } catch { return true; } };
const markSeen = () => { try { localStorage.setItem(KEY, RELEASE.id); } catch { /* مش مهم */ } };

export default function WhatsNew({ coach = false }) {
  const slides = slidesFor(coach);
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const touch = useRef(null);
  const nextBtn = useRef(null);

  // نستنى ثانية بعد ما الصفحة تفتح عشان ما تظهرش فجأة في وش الطالب
  useEffect(() => { if (seen()) return; const t = setTimeout(() => setOpen(true), 900); return () => clearTimeout(t); }, []);
  useEffect(() => { if (open) nextBtn.current?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      // RTL: السهم الشمال = التالي
      if (e.key === 'ArrowLeft') step(1);
      if (e.key === 'ArrowRight') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  if (!open || !slides.length) return null;

  const s = slides[i];
  const last = i === slides.length - 1;
  function close() { markSeen(); setOpen(false); }
  function step(d) { const j = i + d; if (j < 0 || j >= slides.length) return; setDir(d); setI(j); }
  const tryIt = () => { close(); if (s.to != null) go(s.to); };

  return (
    <div className="wn-backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="wn" role="dialog" aria-modal="true" aria-labelledby="wn-title" style={{ '--wn': s.color }}
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touch.current == null) return;
          const dx = e.changedTouches[0].clientX - touch.current; touch.current = null;
          if (Math.abs(dx) > 50) step(dx > 0 ? 1 : -1); // RTL: السحب لليمين = التالي
        }}>
        <div className="wn-top">
          <span className="wn-badge">{RELEASE.title}</span>
          <button className="icon-btn" onClick={close} aria-label="قفل">✕</button>
        </div>

        <div className={'wn-slide ' + (dir > 0 ? 'fwd' : 'back')} key={i}>
          <div className="wn-art">
            <div className="wn-glow" />
            <Tyko mood={s.mood} size={110} float />
            <span className="wn-emoji">{s.emoji}</span>
          </div>
          <div className="wn-count">ميزة {n(i + 1)} من {n(slides.length)}</div>
          <h2 id="wn-title">{s.title}</h2>
          <p>{s.body}</p>
          {s.cta && <button className="btn ghost sm wn-try" onClick={tryIt}>{s.cta} ←</button>}
        </div>

        <div className="wn-dots" role="tablist" aria-label="المميزات">
          {slides.map((x, k) => (
            <button key={k} role="tab" aria-selected={k === i} aria-label={x.title} className={'wn-dot' + (k === i ? ' on' : '')} onClick={() => { setDir(k > i ? 1 : -1); setI(k); }} />
          ))}
        </div>

        <div className="wn-actions">
          {i > 0 ? <button className="btn ghost" onClick={() => step(-1)}>→ السابق</button> : <button className="link-btn small" onClick={close}>تخطّي</button>}
          <button ref={nextBtn} className="btn primary" onClick={() => (last ? close() : step(1))}>{last ? 'يلا نبدأ 🚀' : 'التالي ←'}</button>
        </div>
      </div>
    </div>
  );
}
