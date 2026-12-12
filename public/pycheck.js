// 🩺 فحص بايثون على الجهاز — بيجرّب بايثون بكذا طريقة ويقول أنهي اشتغلت وأنهي لأ (ومن غير ما يلمس بيانات التطبيق)
const $ = (s) => document.querySelector(s);
const CDN = (v) => `https://cdn.jsdelivr.net/pyodide/v${v}/full/`;
const TESTS = [
  { id: 'app', title: '١. ملعب التطبيق نفسه (بالظبط زي ما الطالب بيشغّله)', run: () => appWorker() },
  { id: 'sw', title: '٢. ملفاتنا عن طريق الحفظ على الجهاز (service worker)', run: () => checkWorker('/pyodide/0.29.5/', false) },
  { id: 'net', title: '٣. ملفاتنا من السيرفر مباشرة (من غير الحفظ على الجهاز)', run: () => checkWorker('/pyodide/0.29.5/', true) },
  { id: 'cdn27', title: '٤. النسخة القديمة 0.27.2 من السيرفر الرسمي (للمقارنة)', run: () => checkWorker(CDN('0.27.2'), false) },
  { id: 'cdn29', title: '٥. نفس نسختنا 0.29.5 من السيرفر الرسمي', run: () => checkWorker(CDN('0.29.5'), false) },
  { id: 'cdn314', title: '٦. أحدث نسخة 314.0.8 من السيرفر الرسمي', run: () => checkWorker(CDN('314.0.8'), false) },
];
const report = [];

function info() {
  const ua = navigator.userAgent;
  const chrome = (ua.match(/Chrome\/([\d.]+)/) || [])[1] || '?';
  const rows = {
    'الجهاز': /Android/.test(ua) ? 'Android ' + ((ua.match(/Android ([\d.]+)/) || [])[1] || '') : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : navigator.platform,
    'كروم': chrome,
    'مفتوح من': matchMedia('(display-mode: standalone)').matches ? 'الأيقونة (تطبيق متثبّت)' : 'المتصفح',
    'الرام': (navigator.deviceMemory || '?') + ' GB',
    'المعالج': (navigator.hardwareConcurrency || '?') + ' أنوية',
    'service worker': navigator.serviceWorker?.controller ? 'شغال' : 'مش شغال',
    'JSPI': typeof WebAssembly.Suspending === 'function' ? 'موجود' : 'مش موجود',
    'النت': navigator.onLine ? 'متصل' : 'مش متصل',
  };
  $('#info').innerHTML = Object.entries(rows).map(([k, v]) => `<div><span>${k}</span><b dir="ltr">${v}</b></div>`).join('');
  report.push('UA: ' + ua, ...Object.entries(rows).map(([k, v]) => `${k}: ${v}`));
}

function row(t) {
  const el = document.createElement('div');
  el.className = 'test';
  el.innerHTML = `<div class="head"><span class="st">⏳</span><b>${t.title}</b><span class="ms"></span></div><div class="res"></div><details><summary>التفاصيل</summary><pre dir="ltr"></pre></details>`;
  $('#tests').append(el);
  return el;
}

function runWorker(url, onMsg, timeoutMs = 120000) {
  return new Promise((resolve) => {
    const logs = [];
    let w;
    const done = (ok, text) => { clearTimeout(t); try { w.terminate(); } catch { /* */ } resolve({ ok, text, logs }); };
    const t = setTimeout(() => done(false, 'timeout: مخلصش في دقيقتين'), timeoutMs);
    try { w = new Worker(url); } catch (e) { done(false, 'مقدرش يفتح الـ worker: ' + e.message); return; }
    w.onerror = (e) => { logs.push('worker onerror: ' + (e.message || '?')); e.preventDefault?.(); done(false, 'worker error: ' + (e.message || '?')); };
    w.onmessage = (e) => onMsg(e.data, logs, done, w);
  });
}

const checkWorker = (base, nosw) => runWorker(`/pycheck-worker.js?base=${encodeURIComponent(base)}${nosw ? '&nosw=1' : ''}&t=${Date.now()}`, (m, logs, done) => {
  if (m.type === 'log') logs.push(m.text);
  else if (m.type === 'ok') done(true, m.text);
  else if (m.type === 'fail') done(false, m.text);
});

// نفس ملف التطبيق (py-worker.js) ونشغّل كود فعلاً
const appWorker = () => runWorker('/py-worker.js', (m, logs, done, w) => {
  if (m.type === 'ready') { logs.push('ready ✓ — بنشغّل كود'); w.postMessage({ id: 1, code: 'print(6 * 7)', tests: [], opts: {} }); return; }
  if (m.type === 'boot-error') { if (m.stack) logs.push(m.stack); done(false, m.error); return; }
  if (m.id === 1) { const r = m.result || {}; done(!r.error && /42/.test(r.stdout || ''), r.error || ('الناتج: ' + (r.stdout || '').trim())); }
});

async function start() {
  $('#go').disabled = true;
  $('#tests').innerHTML = '';
  report.length = 0;
  info();
  for (const t of TESTS) {
    const el = row(t);
    el.scrollIntoView({ block: 'nearest' });
    const t0 = performance.now();
    const r = await t.run();
    const ms = Math.round(performance.now() - t0);
    el.classList.add(r.ok ? 'ok' : 'bad');
    el.querySelector('.st').textContent = r.ok ? '✅' : '❌';
    el.querySelector('.ms').textContent = (ms / 1000).toFixed(1) + 's';
    el.querySelector('.res').textContent = r.text;
    el.querySelector('pre').textContent = r.logs.join('\n') || '—';
    if (!r.ok) el.querySelector('details').open = true;
    report.push('', `${r.ok ? 'OK ' : 'FAIL'} ${t.id} (${ms}ms): ${r.text}`, ...r.logs.slice(-25).map((l) => '   ' + l));
  }
  $('#go').disabled = false;
  $('#go').textContent = '🔁 جرّب تاني';
  $('#share').hidden = false;
}

async function share() {
  const text = '🩺 فحص بايثون\n' + report.join('\n');
  try {
    if (navigator.share) { await navigator.share({ title: 'فحص بايثون', text }); return; }
  } catch { /* اتلغى */ }
  try { await navigator.clipboard.writeText(text); $('#share').textContent = '✓ اتنسخ — الصقه في الشات'; } catch { /* المتصفح مش سامح بالنسخ */ }
  // النتيجة كمان بتظهر في الصفحة نفسها — تقدر تحددها وتنسخها من أي متصفح
  const box = $('#out'); box.hidden = false; box.value = text; box.focus(); box.select();
}

$('#go').addEventListener('click', start);
$('#share').addEventListener('click', share);
info();
