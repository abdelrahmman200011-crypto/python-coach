// تفاصيل صغيرة بتفرق: اهتزاز، أصوات (متولّدة بالكود، من غير ملفات)، و confetti.
// الطالب يقدر يقفل الصوت أو الاهتزاز من صفحة «أنا» (متخزن على الجهاز بس).
const PREF_KEY = 'pc-fx';
export function fxPrefs() {
  try { return { sound: true, vibrate: true, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') }; } catch { return { sound: true, vibrate: true }; }
}
export function setFxPrefs(p) { try { localStorage.setItem(PREF_KEY, JSON.stringify({ ...fxPrefs(), ...p })); } catch { /* مش مهم */ } }

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function buzz(kind = 'ok') {
  if (!fxPrefs().vibrate || !navigator.vibrate) return;
  try { navigator.vibrate(kind === 'ok' ? 30 : kind === 'win' ? [40, 60, 40, 60, 90] : [70, 50, 70]); } catch { /* بعض المتصفحات بترفض */ }
}

let ctx = null;
function audio() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
function tone(a, freq, start, dur, type = 'sine', vol = 0.12) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, a.currentTime + start);
  g.gain.setValueAtTime(0.0001, a.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, a.currentTime + start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + start); o.stop(a.currentTime + start + dur + 0.02);
}
const SOUNDS = {
  ok: (a) => { tone(a, 660, 0, 0.12); tone(a, 990, 0.08, 0.18); },
  bad: (a) => { tone(a, 220, 0, 0.18, 'triangle', 0.1); tone(a, 180, 0.12, 0.22, 'triangle', 0.1); },
  win: (a) => [523, 659, 784, 1047].forEach((f, i) => tone(a, f, i * 0.09, 0.25, 'triangle', 0.11)),
  door: (a) => { tone(a, 140, 0, 0.35, 'sawtooth', 0.05); [392, 523, 659, 784].forEach((f, i) => tone(a, f, 0.3 + i * 0.08, 0.3, 'sine', 0.1)); },
  boop: (a) => { tone(a, 880, 0, 0.07, 'square', 0.05); tone(a, 1320, 0.06, 0.09, 'square', 0.04); },
  secret: (a) => [784, 988, 1175, 1568, 1175, 1568].forEach((f, i) => tone(a, f, i * 0.07, 0.16, 'sine', 0.08)),
};
export function sfx(kind) {
  if (!fxPrefs().sound) return;
  try { const a = audio(); if (a) SOUNDS[kind]?.(a); } catch { /* مفيش صوت */ }
}

/** نجاح/فشل في سطر واحد */
export const cheer = (ok) => { sfx(ok ? 'ok' : 'bad'); buzz(ok ? 'ok' : 'bad'); };

export function confetti({ count = 120, duration = 2600 } = {}) {
  if (reduced() || typeof document === 'undefined') return;
  const c = document.createElement('canvas');
  c.className = 'confetti-canvas';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.appendChild(c);
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const colors = ['#7CFF4F', '#19C6A3', '#2FF5D0', '#FFAA52', '#43B9F5', '#ff6b9d'];
  const ps = Array.from({ length: count }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * innerWidth * 0.3, y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 12, vy: -Math.random() * 13 - 4, s: Math.random() * 7 + 4,
    r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3, c: colors[(Math.random() * colors.length) | 0],
  }));
  const t0 = performance.now();
  const frame = (t) => {
    const k = (t - t0) / duration;
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save(); g.globalAlpha = Math.max(0, 1 - k); g.translate(p.x, p.y); g.rotate(p.r);
      g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore();
    }
    if (k < 1) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}

/** احتفال كامل: صوت + اهتزاز + confetti */
export const celebrate = (kind = 'win') => { sfx(kind); buzz('win'); confetti(); };
