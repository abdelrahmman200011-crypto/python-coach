// Service worker: ملعب بايثون يشتغل من غير نت، وأي تحديث للموقع يوصل على طول.
// tools/sw-build.mjs بيبدّل __BUILD__ و __PRECACHE__ بعد الـ build (في dev الـ SW مش بيتسجّل أصلاً).
const BUILD = '__BUILD__';
const PRECACHE = __PRECACHE__; // ملفات التطبيق (index.html + assets + الأيقونات + py-worker.js)
const SHELL = 'pycoach-' + BUILD;
// بايثون في كاش لوحده بالنسخة — مش بيتمسح مع كل تحديث للموقع (١٣ ميجا محدش عاوز ينزّلها كل مرة)
const PY_VER = '0.29.5';
const PY = 'pyodide-' + PY_VER;
const PY_FILES = ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'].map((f) => `/pyodide/${PY_VER}/${f}`);

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' }))))); // reload: من السيرفر نفسه، مش نسخة قديمة من كاش المتصفح
});

self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== SHELL && k !== PY).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()),
));

// بنحفظ الملف بعد ما ينزل كله (مش وهو بينزل): لو النت قطع في النص، النسخة السليمة اللي على الجهاز ماتتمسحش
// (كروم بيمسح الملف المتخزّن لو الكتابة فشلت في النص — وده اللي كان بيبوّظ بايثون على الموبايل)
// وتنزيل واحد بس لكل ملف في نفس الوقت (بدل ما ننزّل ١٣ ميجا مرتين)
const inflight = new Map();
// الملف بعد التنزيل بيبقى «مفكوك» — فلازم نشيل content-encoding ونكتب الحجم الحقيقي.
// (Firebase بيبعته مضغوط br؛ لو سبنا الحجم القديم، Safari وبعض المتصفحات بتقص الملف ← بايثون يقع بـ exit(1))
function cleanInit(res, size) {
  const headers = new Headers(res.headers);
  headers.delete('content-encoding');
  headers.set('content-length', String(size));
  return { status: res.status, statusText: res.statusText, headers };
}
function fetchAndSave(name, req) {
  const key = typeof req === 'string' ? req : req.url;
  if (!inflight.has(key)) {
    const p = fetch(req).then(async (res) => {
      if (!(res.ok && res.status === 200)) return { res };
      const blob = await res.blob();
      const init = cleanInit(res, blob.size);
      await caches.open(name).then((c) => c.put(key, new Response(blob, init))).catch(() => {});
      return { blob, init };
    }).finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return inflight.get(key).then((r) => (r.blob ? new Response(r.blob, r.init) : r.res.clone()));
}
// نسخ قديمة اتحفظت بالحجم الغلط (من النسخة اللي فاتت) ← نصلّحها مرة واحدة
async function fixOld(c, key, hit) {
  if (!hit.headers.has('content-encoding')) return hit;
  const blob = await hit.blob();
  const fixed = new Response(blob, cleanInit(hit, blob.size));
  await c.put(key, fixed.clone()).catch(() => {});
  return fixed;
}

// التطبيق بيبعت 'warm-python' وهو على النت ← ننزّل بايثون في الخلفية عشان الملعب يبقى جاهز أوفلاين
let warming = null;
async function warmPython() {
  const c = await caches.open(PY);
  for (const u of PY_FILES) {
    if (await c.match(u)) continue;
    await fetchAndSave(PY, u).catch(() => {});
  }
}
self.addEventListener('message', (e) => {
  if (e.data !== 'warm-python') return;
  warming ||= warmPython().catch(() => {}).finally(() => { warming = null; });
  e.waitUntil(warming);
});

async function cacheFirst(req, name) {
  const c = await caches.open(name);
  const hit = await c.match(req);
  if (hit) return fixOld(c, req.url, hit);
  return fetchAndSave(name, req);
}

async function networkFirst(req, fallbackHtml) {
  try {
    // no-cache: نسأل السيرفر دايماً (ولو الملف ماتغيرش بيرد بسرعة 304) — عشان py-worker.js القديم مايفضلش ساعة بعد التحديث
    const res = await fetch(req, fallbackHtml ? undefined : { cache: 'no-cache' });
    if (res.ok && res.status === 200) {
      const copy = res.clone();
      caches.open(SHELL).then((c) => c.put(fallbackHtml ? '/index.html' : req, copy));
    }
    return res;
  } catch (err) {
    const key = fallbackHtml ? '/index.html' : req;
    const hit = await caches.match(key);
    if (hit) return fixOld(await caches.open(SHELL), typeof key === 'string' ? key : key.url, hit);
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // الصوت بيتحمّل على أجزاء (Range) — نسيبه للمتصفح
  if (req.headers.has('range') || url.pathname.startsWith('/podcasts/')) return;
  // فحص «النت شغال؟» من الملعب — لازم يروح للسيرفر ومايتحفظش
  if (url.searchParams.has('check')) return;
  if (url.pathname.startsWith('/pyodide/')) return e.respondWith(cacheFirst(req, PY));
  if (url.pathname.startsWith('/assets/')) return e.respondWith(cacheFirst(req, SHELL)); // أسماءها فيها hash فمبتتغيرش
  // الصفحة نفسها: من النت الأول (عشان التحديثات)، ولو مفيش نت نرجّع آخر نسخة
  if (req.mode === 'navigate') return e.respondWith(networkFirst(req, true));
  e.respondWith(networkFirst(req, false));
});
