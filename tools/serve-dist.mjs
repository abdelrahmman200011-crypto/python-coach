// بيشغّل نسخة البناء (dist) محلياً بنفس الـ headers بتاعة Firebase Hosting — عشان نجرّب الـ CSP
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'firebase.json'), 'utf8'));
const headers = Object.fromEntries(cfg.hosting.headers.find((h) => h.source === '**').headers.map((h) => [h.key, h.value]));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.wasm': 'application/wasm', '.zip': 'application/zip' };
const dist = path.join(root, 'dist');
const port = Number(process.argv.find((a) => /^\d+$/.test(a)) || 5190);
// --emulator: نسخة مبنية بـ --mode emulator — نسمح للـ CSP يكلّم الإيميوليتر على 127.0.0.1 (للاختبار بس، مش للموقع الحقيقي)
if (process.argv.includes('--emulator')) {
  const emu = ' http://127.0.0.1:9099 http://127.0.0.1:8080 ws://127.0.0.1:8080';
  headers['Content-Security-Policy'] = headers['Content-Security-Policy']
    .replace('connect-src', 'connect-src' + emu).replace('frame-src', 'frame-src http://127.0.0.1:9099');
}

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join(dist, p);
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
  res.writeHead(200, { ...headers, 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`dist with prod headers on http://localhost:${port}`));
