import { useEffect, useState, useSyncExternalStore } from 'react';
import { watchCollection, watchDoc } from '../backend/index.js';

export function useDoc(path) {
  const [data, setData] = useState(undefined);
  useEffect(() => {
    if (!path) { setData(null); return; }
    setData(undefined);
    return watchDoc(path, setData);
  }, [path]);
  return data;
}

export function useCollection(coll, filters) {
  const [data, setData] = useState(undefined);
  const key = JSON.stringify(filters || null);
  useEffect(() => {
    if (!coll) { setData([]); return; }
    setData(undefined);
    return watchCollection(coll, filters, setData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coll, key]);
  return data;
}

// ساعة بتتحدث كل فترة عشان "أونلاين" و العدادات
export function useNow(interval = 15000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}

// ── hash router ──
const subscribe = (cb) => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb); };
const getHash = () => { const h = window.location.hash.replace(/^#\/?/, ''); try { return decodeURIComponent(h); } catch { return h; } };
export function useRoute() {
  const hash = useSyncExternalStore(subscribe, getHash);
  return hash.split('?')[0].split('/').filter(Boolean);
}
export const go = (path) => { window.location.hash = '#/' + path.replace(/^\//, ''); window.scrollTo(0, 0); };
