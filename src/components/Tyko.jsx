// Tyko — الماسكوت: هودي أسود، عيون نيون، ودان مثلثات
import { useState } from 'react';
import { sfx, buzz } from '../lib/delight.js';
// moods: normal | happy | wink | thinking | surprised | sad | cool | laughing
const LIME = '#7CFF4F';
const TEAL = '#19C6A3';
const EYE = '#2FF5D0';

function Eyes({ mood }) {
  const L = 76, R = 124, Y = 116;
  const glow = { filter: 'url(#tyko-glow)' };
  const arc = (cx, up = true) => (
    <path d={up ? `M${cx - 13} ${Y + 4} Q${cx} ${Y - 14} ${cx + 13} ${Y + 4}` : `M${cx - 13} ${Y - 4} Q${cx} ${Y + 12} ${cx + 13} ${Y - 4}`}
      stroke={EYE} strokeWidth="7" fill="none" strokeLinecap="round" style={glow} />
  );
  const oval = (cx, ry = 17, rx = 13) => (
    <g style={glow}>
      <ellipse cx={cx} cy={Y} rx={rx} ry={ry} fill={EYE} />
      <ellipse cx={cx} cy={Y} rx={rx * 0.55} ry={ry * 0.6} fill="#06302a" />
      <circle cx={cx + rx * 0.35} cy={Y - ry * 0.4} r="3" fill="#eafffa" />
    </g>
  );
  switch (mood) {
    case 'happy': return <>{arc(L)}{arc(R)}</>;
    case 'laughing': return <>
      <path d={`M${L - 12} ${Y - 8} L${L + 10} ${Y} L${L - 12} ${Y + 8}`} stroke={EYE} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" style={glow} />
      <path d={`M${R + 12} ${Y - 8} L${R - 10} ${Y} L${R + 12} ${Y + 8}`} stroke={EYE} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" style={glow} />
    </>;
    case 'wink': return <>{oval(L)}<path d={`M${R - 12} ${Y - 8} L${R + 10} ${Y} L${R - 12} ${Y + 8}`} stroke={EYE} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" style={glow} /></>;
    case 'surprised': return <>{oval(L, 18, 17)}{oval(R, 18, 17)}</>;
    case 'sad': return <>
      {oval(L, 12)}{oval(R, 12)}
      <path d={`M${L - 14} ${Y - 18} L${L + 10} ${Y - 24}`} stroke={EYE} strokeWidth="4" strokeLinecap="round" style={glow} />
      <path d={`M${R + 14} ${Y - 18} L${R - 10} ${Y - 24}`} stroke={EYE} strokeWidth="4" strokeLinecap="round" style={glow} />
    </>;
    case 'thinking': return <>
      {oval(L, 14)}{oval(R, 14)}
      <rect x={L - 16} y={Y - 20} width="32" height="14" fill="#050608" />
      <rect x={R - 16} y={Y - 20} width="32" height="14" fill="#050608" />
    </>;
    case 'cool': return (
      <g style={glow} fill={LIME}>
        {[0, 1, 2, 3].map((i) => <rect key={'l' + i} x={L - 18 + i * 9} y={Y - 8} width="8" height="8" />)}
        {[0, 1, 2].map((i) => <rect key={'lb' + i} x={L - 14 + i * 9} y={Y + 1} width="8" height="8" opacity={i === 1 ? 0.5 : 1} />)}
        {[0, 1, 2, 3].map((i) => <rect key={'r' + i} x={R - 18 + i * 9} y={Y - 8} width="8" height="8" />)}
        {[0, 1, 2].map((i) => <rect key={'rb' + i} x={R - 14 + i * 9} y={Y + 1} width="8" height="8" opacity={i === 1 ? 0.5 : 1} />)}
        <rect x={L + 18} y={Y - 6} width={R - L - 36} height="4" />
      </g>
    );
    default: return <>{oval(L)}{oval(R)}</>;
  }
}

function Mouth({ mood }) {
  const s = { stroke: EYE, strokeWidth: 4, fill: 'none', strokeLinecap: 'round', filter: 'url(#tyko-glow)' };
  if (mood === 'sad') return <path d="M90 154 Q100 146 110 154" {...s} />;
  if (mood === 'surprised') return <ellipse cx="100" cy="152" rx="5" ry="7" fill={EYE} style={{ filter: 'url(#tyko-glow)' }} />;
  if (mood === 'laughing') return <path d="M86 144 Q100 162 114 144 Z" fill={EYE} style={{ filter: 'url(#tyko-glow)' }} />;
  if (mood === 'thinking') return <path d="M93 151 L108 148" {...s} />;
  if (mood === 'cool') return <path d="M90 148 Q102 156 112 146" {...s} />;
  return <path d="M91 147 Q100 155 109 147" {...s} />;
}

// العيون المفتوحة بس هي اللي بترمش (المبسوط/الغامز/... شكلهم ثابت)
const BLINKS = new Set(['normal', 'surprised', 'sad', 'thinking', undefined]);

export default function Tyko({ mood = 'normal', size = 120, float = false, className = '' }) {
  // كل تايكو بيرمش في وقت مختلف، ولو دوست عليه بينط
  const [blink] = useState(() => ({ animationDelay: `${(Math.random() * 5).toFixed(2)}s`, animationDuration: `${(4 + Math.random() * 3).toFixed(2)}s` }));
  const [boop, setBoop] = useState(false);
  const poke = () => { if (boop) return; setBoop(true); sfx('boop'); buzz('ok'); setTimeout(() => setBoop(false), 650); };
  return (
    <svg className={'tyko' + (float ? ' float' : '') + (boop ? ' boop' : '') + ' ' + className} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true" onClick={poke}>
      <defs>
        <filter id="tyko-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <linearGradient id="tyko-hood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b1f27" />
          <stop offset="1" stopColor="#0b0b0f" />
        </linearGradient>
      </defs>
      {/* ودان مثلثات */}
      <g filter="url(#tyko-glow)">
        <path d="M44 74 L30 18 L80 48 Z" fill="#0b0b0f" stroke={TEAL} strokeWidth="5" strokeLinejoin="round" />
        <path d="M48 62 L41 34 L66 49 Z" fill={TEAL} opacity=".35" />
        <path d="M156 74 L170 18 L120 48 Z" fill="#0b0b0f" stroke={TEAL} strokeWidth="5" strokeLinejoin="round" />
        <path d="M152 62 L159 34 L134 49 Z" fill={TEAL} opacity=".35" />
      </g>
      {/* الهودي */}
      <path d="M100 14 C128 22 172 52 176 112 C179 160 146 190 100 190 C54 190 21 160 24 112 C28 52 72 22 100 14 Z"
        fill="url(#tyko-hood)" stroke={LIME} strokeWidth="5" strokeLinejoin="round" filter="url(#tyko-glow)" />
      {/* الوش */}
      <path d="M100 58 C138 58 160 86 160 120 C160 154 134 174 100 174 C66 174 40 154 40 120 C40 86 62 58 100 58 Z" fill="#050608" />
      <path d="M100 58 C138 58 160 86 160 120" stroke={LIME} strokeOpacity=".25" strokeWidth="2" fill="none" />
      <g className={BLINKS.has(mood) ? 'tyko-eyes blink' : 'tyko-eyes'} style={BLINKS.has(mood) ? blink : undefined}>
        <Eyes mood={boop ? 'surprised' : mood} />
      </g>
      <Mouth mood={boop ? 'laughing' : mood} />
    </svg>
  );
}

export const moodForScore = (pct) => (pct >= 90 ? 'laughing' : pct >= 75 ? 'happy' : pct >= 60 ? 'wink' : pct >= 50 ? 'thinking' : 'sad');
