import { useState } from 'react';
import { updateDoc } from '../backend/index.js';
import { useToast } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import Tyko from '../components/Tyko.jsx';
import { pushNotify, appLink } from '../lib/notify.js';
import { NTFY_SERVER } from '../config.js';

const PLAY = 'https://play.google.com/store/apps/details?id=io.heckel.ntfy';

export default function NotifySettings({ profile, coach }) {
  const toast = useToast();
  const [sent, setSent] = useState(false);
  const topic = profile.ntfyTopic;
  const server = NTFY_SERVER.replace(/^https?:\/\//, '');

  const copy = async () => { await navigator.clipboard.writeText(topic); toast('اتنسخ اسم القناة ✓', 'success'); };
  const test = async () => {
    const ok = await pushNotify(topic, {
      title: '🎉 الإشعارات شغالة!', message: coach ? 'هيوصلك إشعار لما حد يبدأ أو يسلّم اختبار.' : 'هيوصلك إشعار أول ما الكوتش ينزّل اختبار أو تاسك جديد.',
      click: appLink(''), tags: ['tada'],
    });
    setSent(true);
    toast(ok ? 'اتبعت إشعار تجربة — بص على الموبايل 📱' : 'مقدرناش نبعت — اتأكد من النت', ok ? 'success' : 'danger');
  };
  const confirm = async () => { await updateDoc('users/' + profile.id, { notifySetup: true }); toast('تمام 👌', 'success'); };

  return (
    <div className="stack narrow">
      <div className="page-head"><div className="row gap"><Tyko mood="surprised" size={72} float /><div><h1>🔔 الإشعارات على الموبايل</h1>
        <p className="muted">{coach ? 'عشان يوصلك إشعار لحظة ما حد من التيم يبدأ أو يسلّم.' : 'عشان يوصلك إشعار أول ما ينزل اختبار مطلوب منك، وتذكير قبل الميعاد.'}</p></div></div></div>

      <ol className="steps">
        <li className="card">
          <div className="step-num">١</div>
          <div className="grow">
            <b>نزّل تطبيق ntfy (مجاني)</b>
            <div className="small muted">ده التطبيق اللي بيستقبل الإشعارات. خفيف ومن غير إعلانات ولا حساب.</div>
            <a className="btn sm" href={PLAY} target="_blank" rel="noreferrer"><Icon name="download" size={16} />Google Play</a>
          </div>
        </li>
        <li className="card">
          <div className="step-num">٢</div>
          <div className="grow">
            <b>اشترك في القناة بتاعتك</b>
            <div className="small muted">افتح ntfy ← دوس ➕ ← الصق اسم القناة ده ← Subscribe</div>
            <div className="topic-box" dir="ltr"><code>{topic}</code><button className="btn sm" onClick={copy}><Icon name="copy" size={14} />نسخ</button></div>
            <a className="small" href={`ntfy://${server}/${topic}`}>أو دوس هنا لو ntfy متسطب عندك عشان يشترك لوحده</a>
            <div className="small muted">⚠️ متديش اسم القناة ده لحد — أي حد معاه الاسم يقدر يشوف الإشعارات.</div>
          </div>
        </li>
        <li className="card">
          <div className="step-num">٣</div>
          <div className="grow">
            <b>جرّب</b>
            <div className="row gap wrap">
              <button className="btn primary" onClick={test}><Icon name="send" size={16} />ابعتلي إشعار تجربة</button>
              {sent && !profile.notifySetup && <button className="btn success" onClick={confirm}><Icon name="check" size={16} />وصلني ✓</button>}
              {profile.notifySetup && <span className="badge success">✓ متفعّلة</span>}
            </div>
          </div>
        </li>
      </ol>

      <div className="card small muted">
        💡 لو الإشعار مش بيوصل: افتح إعدادات الموبايل ← Apps ← ntfy ← Battery ← اختار <b>Unrestricted</b> عشان أندرويد مايقفلوش.
        وكمان ضيف التطبيق ده للشاشة الرئيسية من قايمة كروم (⋮ ← Add to Home screen).
      </div>
    </div>
  );
}
