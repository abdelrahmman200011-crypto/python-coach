// 👥 أكتر من حساب على نفس الجهاز (زي الكوتش + حساب طالب)
// كل حساب ليه «خانة» (slot) = نسخة Firebase باسم مختلف، وكل نسخة بتفتكر تسجيل دخولها لوحدها.
// فالتبديل = نغيّر الخانة ونعيد تحميل الصفحة — من غير ما نسجّل دخول بجوجل تاني.
const LIST = 'tyko-accounts';
const SLOT = 'tyko-slot';
const BACK = 'tyko-add-from';

const read = () => { try { return JSON.parse(localStorage.getItem(LIST) || '[]'); } catch { return []; } };
const write = (l) => { try { localStorage.setItem(LIST, JSON.stringify(l)); } catch { /* مش مهم */ } };

export const currentSlot = () => { try { return localStorage.getItem(SLOT) || 'main'; } catch { return 'main'; } };
export const listAccounts = () => read();

// بنسجّل الحساب اللي فاتح دلوقتي في الخانة دي
export function rememberAccount(p, coach) {
  const slot = currentSlot();
  const list = read();
  const old = list.find((a) => a.slot === slot);
  const rec = { slot, uid: p.id, name: p.name || '', photo: p.photo || null, coach: !!coach, at: old?.uid === p.id ? old.at : Date.now() };
  if (old && JSON.stringify(old) === JSON.stringify(rec)) return; // مفيش جديد
  write([...list.filter((a) => a.slot !== slot && a.uid !== p.id), rec]);
  try { localStorage.removeItem(BACK); } catch { /* */ }
}

// لو الحساب ده متسجّل أصلاً في خانة تانية ← نرجع لها (بدل ما يبقى مكرر)
export const slotOf = (uid) => read().find((a) => a.uid === uid && a.slot !== currentSlot())?.slot || null;

export function switchTo(slot) {
  try { localStorage.setItem(SLOT, slot); } catch { /* */ }
  location.hash = '#/';
  location.reload();
}

export function addAccount() {
  try { localStorage.setItem(BACK, currentSlot()); } catch { /* */ }
  switchTo('s' + Date.now().toString(36));
}

// لو بدأ يضيف حساب وغيّر رأيه ← يرجع للحساب اللي كان فيه
export const addingFrom = () => { try { return localStorage.getItem(BACK); } catch { return null; } };

// بعد الخروج من حساب: نشيله من القايمة ونروح لأي حساب تاني متسجّل
export function forgetCurrent() {
  const slot = currentSlot();
  const rest = read().filter((a) => a.slot !== slot);
  write(rest);
  return rest.sort((a, b) => b.at - a.at)[0]?.slot || null;
}
