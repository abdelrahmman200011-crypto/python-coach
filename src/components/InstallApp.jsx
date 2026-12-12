// 📲 «نزّل التطبيق» — زرار تثبيت على أندرويد/كروم، وشرح بالخطوات على آيفون
import { useState, useSyncExternalStore } from 'react';
import Tyko from './Tyko.jsx';

// لازم نمسك الحدث بدري (أول ما الصفحة تفتح) — عشان كده الكود ده بيشتغل وقت الـ import
let deferred = null;
const subs = new Set();
const emit = () => subs.forEach((f) => f());
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; emit(); });
}
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
const getPrompt = () => deferred;

const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const OFF = 'pc-install-off';

// compact: كارت صغير يتقفل (للرئيسية). من غيره: يفضل ظاهر (لصفحة «أنا»)
export default function InstallApp({ compact = false }) {
  const prompt = useSyncExternalStore(subscribe, getPrompt);
  const [off, setOff] = useState(() => compact && localStorage.getItem(OFF) === '1');
  const [iosHelp, setIosHelp] = useState(false);
  const [done, setDone] = useState(false);
  if (off || done || standalone()) return null;
  const ios = isIOS();
  if (!prompt && !ios) return null; // المتصفح مش بيدعم التثبيت أو التطبيق متثبت خلاص

  const install = async () => {
    if (prompt) {
      prompt.prompt();
      const { outcome } = await prompt.userChoice.catch(() => ({}));
      deferred = null; emit();
      if (outcome === 'accepted') setDone(true);
    } else setIosHelp(!iosHelp);
  };
  const close = () => { localStorage.setItem(OFF, '1'); setOff(true); };

  return (
    <div className={'card install-card' + (compact ? ' compact' : '')}>
      <div className="row gap">
        <Tyko mood="happy" size={compact ? 44 : 56} />
        <div className="grow">
          <b>📲 نزّل أكاديمية تايكو على موبايلك</b>
          <div className="small muted">يفتح زي أي تطبيق من الشاشة الرئيسية، أسرع، والملعب يشتغل من غير نت.</div>
        </div>
        {compact && <button className="icon-btn" onClick={close} aria-label="مش دلوقتي">✕</button>}
      </div>
      <button className="btn primary" onClick={install}>{prompt ? 'نزّل التطبيق' : 'إزاي أنزّله؟'}</button>
      {iosHelp && (
        <ol className="small install-steps">
          <li>افتح الموقع من <b>Safari</b></li>
          <li>دوس على زرار المشاركة <span aria-hidden>⬆️</span> تحت</li>
          <li>اختار <b dir="ltr">Add to Home Screen</b> (إضافة إلى الشاشة الرئيسية)</li>
          <li>دوس <b dir="ltr">Add</b> — وخلاص 🎉</li>
        </ol>
      )}
    </div>
  );
}
