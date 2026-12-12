// بيعمل public/podcasts/manifest.json بكل الملفات الصوتية اللي في الفولدر
// بيشتغل أوتوماتيك قبل npm run dev و npm run build
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'podcasts');
fs.mkdirSync(dir, { recursive: true });
const files = fs.readdirSync(dir)
  .filter((f) => /\.(mp3|m4a|aac|ogg|opus|wav)$/i.test(f))
  .map((f) => ({ file: f, size: fs.statSync(path.join(dir, f)).size }));
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ files, generatedAt: Date.now() }, null, 1));
console.log(`podcasts: ${files.length} file(s)`);
