// ✨ «فيه نسخة جديدة» — لما نرفع تحديث، الـ service worker الجديد بياخد التحكم ونقول للطالب يحدّث (من غير ما نقطع عليه حاجة)
import { useEffect, useState } from 'react';

export default function UpdateBar() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const on = () => setReady(true);
    window.addEventListener('pc-update', on);
    return () => window.removeEventListener('pc-update', on);
  }, []);
  if (!ready) return null;
  return (
    <div className="update-bar" role="status">
      <span>✨ فيه نسخة جديدة من أكاديمية تايكو</span>
      <button className="btn primary sm" onClick={() => window.location.reload()}>حدّث دلوقتي</button>
      <button className="icon-btn" aria-label="بعدين" onClick={() => setReady(false)}>✕</button>
    </div>
  );
}
