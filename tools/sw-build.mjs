// بعد الـ build: بيحط رقم النسخة وقايمة ملفات التطبيق جوه dist/sw.js
// عشان كل deploy يعمل كاش جديد ويمسح القديم، والتطبيق يفتح من غير نت.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const dist = path.join(root, 'dist');
const SKIP = /^(podcasts|voice|pyodide)\/|\.map$|^sw\.js$/; // الصوت والبودكاست وبايثون ليهم طرق تانية

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else files.push(path.relative(dist, p).split(path.sep).join('/'));
  }
})(dist);

const precache = files.filter((f) => !SKIP.test(f)).map((f) => '/' + f).sort();
const hash = crypto.createHash('sha256');
for (const f of precache) hash.update(f).update(fs.readFileSync(path.join(dist, f)));
const build = hash.digest('hex').slice(0, 10);

const swPath = path.join(dist, 'sw.js');
let sw = fs.readFileSync(swPath, 'utf8');
// بنبدّل السطور نفسها بالظبط (مش أول ظهور للكلمة — الكلمة موجودة في التعليق فوق كمان)
const B = "const BUILD = '__BUILD__';", P = 'const PRECACHE = __PRECACHE__;';
if (!sw.includes(B) || !sw.includes(P)) throw new Error('dist/sw.js مش فيه السطور المتوقعة (BUILD / PRECACHE)');
sw = sw.replace(B, `const BUILD = ${JSON.stringify(build)};`).replace(P, `const PRECACHE = ${JSON.stringify(precache)};`);
if (sw.includes('__PRECACHE__;') || sw.includes("'__BUILD__'")) throw new Error('sw.js لسه فيه placeholders');
fs.writeFileSync(swPath, sw);
const kb = Math.round(precache.reduce((s, f) => s + fs.statSync(path.join(dist, f)).size, 0) / 1024);
console.log(`sw.js: build ${build} · ${precache.length} ملف (${kb} KB) هيتحفظوا للأوفلاين`);
