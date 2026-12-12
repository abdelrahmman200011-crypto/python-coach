import { useState } from 'react';
import { signInGoogle, signInDemo } from '../backend/index.js';
import { DEMO_MODE } from '../config.js';
import { addingFrom, listAccounts, switchTo } from '../lib/accounts.js';
import { Logo } from '../components/Brand.jsx';
import { CodeBlock } from '../components/ui.jsx';
import Tyko from '../components/Tyko.jsx';

export default function Login() {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const from = addingFrom();
  const back = from && listAccounts().find((a) => a.slot === from);

  const google = async () => {
    setErr(''); setBusy(true);
    try { await signInGoogle(); } catch (e) { setErr('حصلت مشكلة في تسجيل الدخول: ' + (e.code || e.message)); }
    setBusy(false);
  };

  return (
    <div className="login">
      <div className="login-art">
        <Tyko size={190} mood="wink" float /><div className="brush tagline">Code Smarter!</div>
        <CodeBlock code={'class Student:\n    def __init__(self, name):\n        self.name = name\n        self.level = "beginner"\n\n    def practice(self):\n        self.level = "pro"  # 🚀'} />
      </div>
      <div className="login-card card">
        <div className="glow-line" /><Logo size={64} /><h1 className="sr-only">أكاديمية تايكو — Tyko Academy</h1>
        <p className="muted">تاسكات واختبارات بايثون بينك وبين الكوتش بتاعك — تصحيح أوتوماتيك، متابعة لحظية، وإشعارات على الموبايل.</p>

        {!DEMO_MODE && (
          <button className="btn primary lg block" disabled={busy} onClick={google}>
            <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            {busy ? 'لحظة…' : 'ادخل بحساب جوجل'}
          </button>
        )}

        {DEMO_MODE && (
          <div className="demo-login">
            <div className="badge warn">وضع تجريبي</div>
            <label className="field">
              <span>اسمك (للتجربة)</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: أحمد" />
            </label>
            <div className="row gap">
              <button className="btn primary grow" onClick={() => signInDemo('coach', name || 'عبدالرحمن')}>ادخل ككوتش</button>
              <button className="btn grow" onClick={() => signInDemo('student', name || 'أحمد')}>ادخل كطالب</button>
            </div>
            <p className="small muted">💡 افتح تابتين: واحدة ككوتش وواحدة كطالب، وشوف البيانات بتتحدث لحظياً.</p>
          </div>
        )}
        {back && <button className="btn ghost block" onClick={() => switchTo(back.slot)}>↩ ارجع لحساب {back.name}</button>}
        {back && <p className="small muted">💡 اختار حساب جوجل التاني (مثلاً حساب الطالب) — وبعد كده تبدّل بينهم بضغطة من صورتك فوق.</p>}
        {err && <div className="alert danger">{err}</div>}
      </div>
    </div>
  );
}
