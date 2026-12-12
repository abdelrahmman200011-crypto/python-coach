import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { n } from '../lib/time.js';
import { scoreTone } from '../lib/grading.js';
import Tyko from './Tyko.jsx';

// تحميل: من غير label ← هيكل الصفحة باهت (skeleton) زي التطبيقات الكبيرة. بـ label ← تايكو بيفكّر
export function Spinner({ label }) {
  if (!label) {
    return (
      <div className="skel-page" aria-busy="true" aria-label="بيحمّل">
        <div className="skel skel-title" />
        <div className="skel skel-card" />
        <div className="skel-row"><div className="skel skel-box" /><div className="skel skel-box" /></div>
        <div className="skel skel-card short" />
      </div>
    );
  }
  return (
    <div className="spinner-wrap">
      <Tyko mood="thinking" size={74} float />
      <div className="muted">{label}</div>
    </div>
  );
}

export function Avatar({ name, photo, size = 40, online }) {
  const initials = (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
  let h = 0; for (const c of name || '') h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.4, background: photo ? undefined : `linear-gradient(135deg, hsl(${h} 70% 55%), hsl(${(h + 40) % 360} 70% 45%))` }}>
      {photo ? <img src={photo} alt="" referrerPolicy="no-referrer" /> : initials}
      {online !== undefined && <span className={'dot ' + (online ? 'on' : 'off')} />}
    </div>
  );
}

export const Badge = ({ tone = 'muted', children, pulse }) => <span className={`badge ${tone}${pulse ? ' pulse' : ''}`}>{children}</span>;

export function Progress({ value, max = 100, tone = 'primary', thin }) {
  const pct = max ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return <div className={'progress' + (thin ? ' thin' : '')}><div className={'bar ' + tone} style={{ width: pct + '%' }} /></div>;
}

export function ScoreRing({ pct, size = 120, label }) {
  const r = 52, c = 2 * Math.PI * r;
  const tone = scoreTone(pct);
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} className="ring-bg" />
        <circle cx="60" cy="60" r={r} className={'ring-fg ' + tone} strokeDasharray={c} strokeDashoffset={c - (c * pct) / 100} />
      </svg>
      <div className="ring-text">
        <b>{n(pct)}٪</b>
        {label && <small>{label}</small>}
      </div>
    </div>
  );
}

export function TopicBars({ byTopic }) {
  const rows = Object.entries(byTopic || {}).filter(([, v]) => v.max > 0);
  if (!rows.length) return <div className="muted">مفيش بيانات لسه</div>;
  return (
    <div className="topic-bars">
      {rows.map(([t, v]) => {
        const pct = Math.round((v.earned / v.max) * 100);
        return (
          <div key={t} className="topic-row">
            <div className="topic-name">{t}</div>
            <Progress value={pct} tone={scoreTone(pct)} />
            <div className="topic-pct">{n(pct)}٪</div>
          </div>
        );
      })}
    </div>
  );
}

export function Empty({ icon, mood = 'thinking', title, children }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Tyko mood={mood} size={84} />{icon && <span className="empty-emoji">{icon}</span>}</div>
      <h3>{title}</h3>
      {children && <div className="muted">{children}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, actions }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {title && <h3>{title}</h3>}
        <div className="modal-body">{children}</div>
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}

// ── Toasts ──
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, tone = 'info', ms = 4500) => {
    const id = Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), ms);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts">
        {items.map((t) => <div key={t.id} className={'toast ' + t.tone}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

// ── Python highlighting (خفيفة) ──
const KW = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
const BI = new Set('print len range int float str bool list dict set tuple type sum min max sorted isinstance super input round abs enumerate zip map filter self'.split(' '));
const TOKEN = /(#[^\n]*)|([fbr]?"(?:\\.|[^"\\\n])*"|[fbr]?'(?:\\.|[^'\\\n])*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|(\s+)|(.)/g;
export function highlight(code) {
  const out = [];
  let m, i = 0;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(code))) {
    const [t, com, s, num, id] = m;
    let cls = null;
    if (com) cls = 'tk-com';
    else if (s) cls = 'tk-str';
    else if (num) cls = 'tk-num';
    else if (id) cls = KW.has(id) ? 'tk-kw' : BI.has(id) ? 'tk-bi' : (code[TOKEN.lastIndex] === '(' ? 'tk-fn' : null);
    out.push(cls ? <span key={i++} className={cls}>{t}</span> : t);
  }
  return out;
}

export function CodeBlock({ code, className = '' }) {
  return <pre className={'code ' + className} dir="ltr"><code>{highlight(code || '')}</code></pre>;
}

// نص فيه `code` و **bold** وسطور
export function Rich({ text }) {
  if (!text) return null;
  return (
    <>
      {String(text).split('\n').map((line, li) => (
        <span key={li} className="rich-line">
          {line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) => {
            if (part.startsWith('`') && part.endsWith('`') && part.length > 1) return <code key={i} className="inline" dir="ltr">{part.slice(1, -1)}</code>;
            if (part.startsWith('**') && part.endsWith('**')) return <b key={i}>{part.slice(2, -2)}</b>;
            return part;
          })}
        </span>
      ))}
    </>
  );
}

export function Stat({ icon, label, value, sub, tone }) {
  return (
    <div className={'stat ' + (tone || '')}>
      <div className="stat-icon">{icon}</div>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

// شاشة الفتح: لوجو تايكو بالنيون + شريط تحميل
export function Splash({ label }) {
  return (
    <div className="splash" role="status">
      <svg className="ty-glow splash-tyko" viewBox="0 0 200 200" width="96" height="96" aria-hidden="true">
        <path d="M44 74 L30 18 L80 48 Z" fill="#0b0b0f" stroke="#19C6A3" strokeWidth="5" strokeLinejoin="round" />
        <path d="M156 74 L170 18 L120 48 Z" fill="#0b0b0f" stroke="#19C6A3" strokeWidth="5" strokeLinejoin="round" />
        <path d="M100 14 C128 22 172 52 176 112 C179 160 146 190 100 190 C54 190 21 160 24 112 C28 52 72 22 100 14 Z" fill="#14171e" stroke="#7CFF4F" strokeWidth="5" />
        <path d="M100 58 C138 58 160 86 160 120 C160 154 134 174 100 174 C66 174 40 154 40 120 C40 86 62 58 100 58 Z" fill="#050608" />
        <ellipse cx="76" cy="116" rx="13" ry="17" fill="#2FF5D0" />
        <path d="M112 108 L134 116 L112 124" stroke="#2FF5D0" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M91 147 Q100 155 109 147" stroke="#2FF5D0" strokeWidth="4" fill="none" strokeLinecap="round" />
      </svg>
      <div className="ty-logo" dir="ltr" style={{ '--ty-s': '56px' }}><div className="ty-word" style={{ alignItems: 'center' }}><b>TYKO</b><small>ACADEMY</small></div></div>
      <i className="splash-bar" />
      {label && <div className="muted small">{label}</div>}
    </div>
  );
}
