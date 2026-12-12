// بينسخ ملفات Pyodide من node_modules لـ public/pyodide/<version>/ عشان ملعب بايثون يشتغل من غير نت
// (بدل ما يتحمّل من cdn.jsdelivr.net). بيشتغل لوحده قبل dev و build.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const src = path.join(root, 'node_modules', 'pyodide');
const { version } = JSON.parse(fs.readFileSync(path.join(src, 'package.json'), 'utf8'));
const FILES = ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
const out = path.join(root, 'public', 'pyodide', version);

if (version !== '0.29.5') {
  // شرح الأخطاء (pyErrors.js) متظبط على رسايل النسخة دي بالظبط
  console.error(`✖ pyodide ${version} — المتوقع 0.29.5 (اتأكد من package.json)`);
  process.exit(1);
}
fs.mkdirSync(out, { recursive: true });
let copied = 0;
for (const f of FILES) {
  const a = path.join(src, f), b = path.join(out, f);
  if (fs.existsSync(b) && fs.statSync(b).size === fs.statSync(a).size) continue;
  fs.copyFileSync(a, b);
  copied++;
}
console.log(`pyodide ${version}: ${copied ? `اتنسخ ${copied} ملف` : 'جاهز'} → public/pyodide/${version}/`);
