// 🧯 سجل الأخطاء — اللي حصل عند الطلاب على أجهزتهم، متجمّع حسب الرسالة
import { useState } from 'react';
import { useCollection } from '../../lib/hooks.js';
import { deleteDoc } from '../../backend/index.js';
import { Badge, Empty, Spinner, useToast } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { n, relTime } from '../../lib/time.js';

const device = (ua = '') => (/iPhone|iPad/.test(ua) ? '📱 iPhone' : /Android/.test(ua) ? '📱 Android' : /Windows/.test(ua) ? '💻 Windows' : /Mac/.test(ua) ? '💻 Mac' : '🖥️');

export default function ErrorsLog() {
  const list = useCollection('errors');
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  if (!list) return <Spinner />;
  const groups = Object.values(list.reduce((g, e) => {
    const k = e.msg;
    (g[k] ||= { msg: k, items: [] }).items.push(e);
    return g;
  }, {})).map((g) => ({ ...g, items: g.items.sort((a, b) => b.at - a.at) })).sort((a, b) => b.items[0].at - a.items[0].at);

  const clear = async (items) => {
    if (!window.confirm(`تمسح ${items.length} سجل؟`)) return;
    setBusy(true);
    try { await Promise.all(items.map((e) => deleteDoc('errors/' + e.id))); toast('اتمسح ✓', 'success'); } catch (e) { toast('مقدرناش نمسح: ' + e.message, 'danger'); }
    setBusy(false);
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>🧯 سجل الأخطاء</h1><p className="muted">أي مشكلة تحصل عند طالب على جهازه بتتسجّل هنا لوحدها، عشان نعرفها ونصلّحها قبل ما حد يشتكي.</p></div>
        {list.length > 0 && <button className="btn ghost" disabled={busy} onClick={() => clear(list)}><Icon name="trash" size={16} />امسح الكل</button>}
      </div>
      {!groups.length ? (
        <Empty mood="happy" title="مفيش أخطاء 🎉">التطبيق شغال عند الكل من غير مشاكل.</Empty>
      ) : groups.map((g) => {
        const last = g.items[0];
        const people = [...new Set(g.items.map((e) => e.name))];
        const on = open === g.msg;
        return (
          <div key={g.msg} className="card stack sm err-group">
            <button className="err-head" onClick={() => setOpen(on ? null : g.msg)}>
              <code dir="ltr" className="err-msg">{g.msg}</code>
              <div className="row gap wrap small muted">
                <Badge tone="danger">{n(g.items.length)} مرة</Badge>
                <span>{people.slice(0, 3).join('، ')}{people.length > 3 ? ` +${n(people.length - 3)}` : ''}</span>
                <span>· آخر مرة {relTime(last.at)}</span>
                <span>· {device(last.ua)}</span>
                <span dir="ltr">· {last.route}</span>
              </div>
            </button>
            {on && (
              <>
                {g.items.slice(0, 5).map((e) => (
                  <div key={e.id} className="small err-item">
                    <b>{e.name}</b> · {relTime(e.at)} · {device(e.ua)} · <span dir="ltr">{e.route}</span> · {e.kind} · build <span dir="ltr">{e.build}</span>
                    {(e.stack || e.extra) && <pre className="err-stack" dir="ltr">{e.stack}{e.extra ? '\n' + e.extra : ''}</pre>}
                  </div>
                ))}
                <button className="btn ghost sm" disabled={busy} onClick={() => clear(g.items)}>✓ اتصلّحت — امسحها</button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
