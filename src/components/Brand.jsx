// 🎓 هوية أكاديمية تايكو (Tyko Academy) — نفس ألوان المنصة: أسود + أخضر نيون + تيل
// اللوجو (تايكو + TYKO / ACADEMY)، الختم النيون، والمونوجرام {•‿•} اللي بيتعمل منه العلامة المائية.
import { useId } from 'react';

export const BRAND = { bg: '#0B0B0F', lime: '#7CFF4F', teal: '#19C6A3', eye: '#2FF5D0', text: '#eef3ee' };

// تايكو ثابت (من غير حركة ولا صوت) — للّوجو والشهادة والختم. مرسوم في مربع 200×200
export function TykoMark({ x = 0, y = 0, size = 200 }) {
  const gid = useId().replace(/:/g, '');
  const k = size / 200;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <defs>
        <linearGradient id={'h' + gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b1f27" /><stop offset="1" stopColor="#0b0b0f" /></linearGradient>
      </defs>
      <path d="M44 74 L30 18 L80 48 Z" fill="#0b0b0f" stroke={BRAND.teal} strokeWidth="5" strokeLinejoin="round" />
      <path d="M48 62 L41 34 L66 49 Z" fill={BRAND.teal} opacity=".35" />
      <path d="M156 74 L170 18 L120 48 Z" fill="#0b0b0f" stroke={BRAND.teal} strokeWidth="5" strokeLinejoin="round" />
      <path d="M152 62 L159 34 L134 49 Z" fill={BRAND.teal} opacity=".35" />
      <path d="M100 14 C128 22 172 52 176 112 C179 160 146 190 100 190 C54 190 21 160 24 112 C28 52 72 22 100 14 Z" fill={`url(#h${gid})`} stroke={BRAND.lime} strokeWidth="5" strokeLinejoin="round" />
      <path d="M100 58 C138 58 160 86 160 120 C160 154 134 174 100 174 C66 174 40 154 40 120 C40 86 62 58 100 58 Z" fill="#050608" />
      <ellipse cx="76" cy="116" rx="13" ry="17" fill={BRAND.eye} />
      <ellipse cx="76" cy="116" rx="7" ry="10" fill="#06302a" />
      <circle cx="80.5" cy="109" r="3" fill="#eafffa" />
      <path d="M112 108 L134 116 L112 124" stroke={BRAND.eye} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M91 147 Q100 155 109 147" stroke={BRAND.eye} strokeWidth="4" fill="none" strokeLinecap="round" />
    </g>
  );
}

export function TykoIcon({ size = 48, className = 'ty-glow' }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true"><TykoMark /></svg>;
}

// اللوجو الرسمي (رقم ١): تايكو + TYKO / ACADEMY
export function Logo({ size = 46, sub, className = '' }) {
  return (
    <div className={'ty-logo ' + className} dir="ltr" style={{ '--ty-s': size + 'px' }}>
      <TykoIcon size={size} />
      <div className="ty-word">
        <b>TYKO</b>
        <small>ACADEMY</small>
        {sub && <em dir="rtl">{sub}</em>}
      </div>
    </div>
  );
}

// الختم النيون اللي بيتختم بيه على الشهادة
export function Seal({ size = 120, className = '' }) {
  const id = 'ty-arc' + useId().replace(/:/g, '');
  return (
    <svg className={'ty-glow ' + className} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      <defs><path id={id} d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" fill="none" /></defs>
      <circle cx="100" cy="100" r="96" fill={BRAND.bg} stroke={BRAND.lime} strokeWidth="3" />
      <circle cx="100" cy="100" r="88" fill="none" stroke={BRAND.teal} strokeWidth="1" strokeDasharray="3 5" />
      <circle cx="100" cy="100" r="56" fill="none" stroke={BRAND.lime} strokeOpacity=".5" strokeWidth="1.5" />
      <text fontFamily="'JetBrains Mono', monospace" fontWeight="600" fontSize="13.5" fill={BRAND.lime} letterSpacing="3.6">
        <textPath href={'#' + id}>TYKO ACADEMY • VERIFIED • 2026 •</textPath>
      </text>
      <TykoMark x={58} y={56} size={84} />
    </svg>
  );
}

// المونوجرام {•‿•}: أقواس الكود + ودان ووش تايكو
function MonogramShape({ color }) {
  return (
    <g fill={color}>
      <text x="14" y="140" fontSize="140" fontFamily="'JetBrains Mono', monospace">{'{'}</text>
      <text x="112" y="140" fontSize="140" fontFamily="'JetBrains Mono', monospace">{'}'}</text>
      <path d="M80 64 L72 38 L96 52 Z" /><path d="M120 64 L128 38 L104 52 Z" />
      <ellipse cx="88" cy="98" rx="9" ry="13" /><ellipse cx="112" cy="98" rx="9" ry="13" />
      <path d="M91 124 Q100 131 109 124" stroke={color} strokeWidth="4" fill="none" strokeLinecap="round" />
    </g>
  );
}
export function Monogram({ size = 120, color = BRAND.lime }) {
  return <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden="true"><MonogramShape color={color} /></svg>;
}

// العلامة المائية: مونوجرام متكرر مايل + واحد كبير في النص
export function Watermark({ opacity = 0.05, big = 0.05, color = BRAND.lime }) {
  const id = 'ty-wm' + useId().replace(/:/g, '');
  return (
    <svg className="ty-watermark" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1000 707" aria-hidden="true">
      <defs>
        <pattern id={id} width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
          <g transform="translate(30 30) scale(.3)"><MonogramShape color={color} /></g>
        </pattern>
      </defs>
      <rect width="1000" height="707" fill={`url(#${id})`} opacity={opacity} />
      <g transform="translate(330 150) scale(1.7)" opacity={big}><MonogramShape color={color} /></g>
    </svg>
  );
}
