// 👥 قايمة الحساب: تبديل سريع بين الحسابات اللي على الجهاز (كوتش ↔ طالب) + إضافة حساب + خروج
import { useEffect, useRef, useState } from 'react';
import { signOut } from '../backend/index.js';
import { listAccounts, currentSlot, switchTo, addAccount, forgetCurrent } from '../lib/accounts.js';
import { Avatar } from './ui.jsx';
import Icon from './Icon.jsx';

export default function AccountMenu({ profile, coach, side = false }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const slot = currentSlot();
  const others = listAccounts().filter((a) => a.slot !== slot);
  const out = async () => {
    if (!window.confirm('تخرج من الحساب ده؟')) return;
    const next = forgetCurrent();
    await signOut().catch(() => {});
    if (next) switchTo(next);
  };

  return (
    <div className={'acct' + (side ? ' side' : '')} ref={box}>
      <button className="acct-btn" onClick={() => setOpen(!open)} aria-expanded={open} title="الحسابات">
        <Avatar name={profile.name} photo={profile.photo} size={side ? 36 : 32} />
        {side && <div className="grow acct-who"><b>{profile.name}</b><small>{coach ? 'كوتش' : 'طالب'}</small></div>}
        {others.length > 0 && <span className="acct-dot" title="عندك حساب تاني على الجهاز ده" />}
      </button>
      {open && (
        <div className="acct-menu" role="menu">
          <div className="acct-row current">
            <Avatar name={profile.name} photo={profile.photo} size={34} />
            <div className="grow"><b>{profile.name}</b><small>{coach ? 'كوتش' : 'طالب'} · الحساب المفتوح</small></div>
            <span className="acct-check">✓</span>
          </div>
          {others.map((a) => (
            <button key={a.slot} className="acct-row" role="menuitem" onClick={() => switchTo(a.slot)}>
              <Avatar name={a.name} photo={a.photo} size={34} />
              <div className="grow"><b>{a.name}</b><small>{a.coach ? 'كوتش' : 'طالب'} · اضغط للتبديل</small></div>
              <Icon name="repeat" size={16} />
            </button>
          ))}
          <button className="acct-row add" role="menuitem" onClick={addAccount}>
            <span className="acct-plus">+</span>
            <div className="grow"><b>ضيف حساب تاني</b><small>هتبدّل بينهم بضغطة من هنا</small></div>
          </button>
          <button className="acct-row danger" role="menuitem" onClick={out}><Icon name="logout" size={18} /><b className="grow">خروج من الحساب ده</b></button>
        </div>
      )}
    </div>
  );
}
