/* فحص بايثون (صفحة /pycheck.html): بيحمّل Pyodide من مكان معيّن ويبعت كل اللي حصل خطوة بخطوة */
const q = new URLSearchParams(location.search);
const base = q.get('base');
const nosw = q.get('nosw') === '1';
const send = (type, text) => postMessage({ type, text: String(text).slice(0, 2000) });

// كل اللي Pyodide أو كروم بيطبعوه بيوصل للصفحة
for (const k of ['log', 'warn', 'error', 'info']) {
  const orig = console[k];
  console[k] = (...a) => { send('log', k + ': ' + a.map((x) => (x && x.message) || String(x)).join(' ')); orig.apply(console, a); };
}
self.addEventListener('error', (e) => send('log', 'error event: ' + e.message));
self.addEventListener('unhandledrejection', (e) => send('log', 'unhandled: ' + ((e.reason && e.reason.message) || e.reason)));

// nosw=1 ← نعدّي من غير الـ service worker (الـ SW بيسيب أي طلب فيه ?check)
const tag = (u) => (nosw && String(u).startsWith(location.origin) ? String(u) + (String(u).includes('?') ? '&' : '?') + 'check=1' : u);
const realFetch = self.fetch.bind(self);
self.fetch = (u, init) => {
  const url = typeof u === 'string' ? u : (u && u.url) || String(u);
  const t0 = performance.now();
  return realFetch(tag(url), init).then((r) => {
    send('log', `fetch ${url.split('/').pop()} → ${r.status} · length=${r.headers.get('content-length') || '?'} ${r.headers.get('content-encoding') ? '· enc=' + r.headers.get('content-encoding') : ''} · ${Math.round(performance.now() - t0)}ms`);
    return r;
  }, (e) => { send('log', `fetch ${url.split('/').pop()} ✗ ${e.message}`); throw e; });
};
const realImport = self.importScripts.bind(self);
self.importScripts = (...us) => { send('log', 'importScripts ' + us.map((u) => String(u).split('/').pop()).join(', ')); return realImport(...us.map(tag)); };

(async () => {
  try {
    importScripts(base + 'pyodide.js');
    const t0 = performance.now();
    const py = await loadPyodide({ indexURL: base, stdout: (l) => send('log', 'py: ' + l), stderr: (l) => send('log', 'py-err: ' + l) });
    const out = py.runPython('import sys, json, random\nf"Python {sys.version.split()[0]} · 6*7={6*7}"');
    send('ok', `${out} · ${Math.round(performance.now() - t0)}ms`);
  } catch (e) {
    send('fail', (e && e.message) || e);
    if (e && e.stack) send('log', 'stack: ' + e.stack.slice(0, 800));
  }
})();
