const ar = new Intl.NumberFormat('ar-EG');
export const n = (x) => ar.format(x);

export function relTime(ts, now = Date.now()) {
  if (!ts) return '—';
  const diff = Math.round((now - ts) / 1000);
  if (diff < 45) return 'دلوقتي';
  const m = Math.round(diff / 60);
  if (m < 60) return m === 1 ? 'من دقيقة' : m === 2 ? 'من دقيقتين' : `من ${m} دقيقة`;
  const h = Math.round(m / 60);
  if (h < 24) return h === 1 ? 'من ساعة' : h === 2 ? 'من ساعتين' : `من ${h} ساعات`;
  const d = Math.round(h / 24);
  return d === 1 ? 'امبارح' : d === 2 ? 'من يومين' : `من ${d} أيام`;
}

export function fmtDateTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('ar-EG', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
export function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
}

export function fmtDuration(ms) {
  if (ms == null || ms < 0) return '—';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} ث`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} د ${s % 60 ? (s % 60) + ' ث' : ''}`.trim();
  return `${Math.floor(m / 60)} س ${m % 60} د`;
}

export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  const p = (x) => String(x).padStart(2, '0');
  return hh ? `${hh}:${p(mm)}:${p(ss)}` : `${p(mm)}:${p(ss)}`;
}

export const isSameDay = (a, b = Date.now()) => new Date(a).toDateString() === new Date(b).toDateString();

export function dueLabel(due, now = Date.now()) {
  if (!due) return { text: 'من غير ميعاد', tone: 'muted' };
  const diff = due - now;
  if (diff < 0) return { text: 'متأخر — ' + relTime(due, now).replace('من ', 'عدّى من '), tone: 'danger' };
  if (isSameDay(due, now)) return { text: 'مطلوب النهارده لحد ' + fmtTime(due), tone: 'warn' };
  const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
  if (isSameDay(due, tomorrow)) return { text: 'بكرة ' + fmtTime(due), tone: 'info' };
  return { text: fmtDateTime(due), tone: 'info' };
}

// لـ <input type="datetime-local">
export const toLocalInput = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
export const fromLocalInput = (s) => (s ? new Date(s).getTime() : null);
