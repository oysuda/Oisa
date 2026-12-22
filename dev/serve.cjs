// Sinov serveri: saytni shu kompyuterda ochadi. Bir necha sinov bir vaqtda ketishi uchun emulyator portlari har xil bo'lishi mumkin:
// server index.html dagi portlarni yo'l-yo'lakay almashtiradi va CSP xeshini moslaydi (fayllarning o'zi o'zgarmaydi)
// Ishlatish: node serve.cjs 5174 8081 9100   (sayt, Firestore va Auth portlari)
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'); // Kutubxonalar
const ROOT = path.join(__dirname, '..'); // Sayt papkasi
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }; // Fayl turlari
const sha = t => `'sha256-${crypto.createHash('sha256').update(t, 'utf8').digest('base64')}'`; // CSP uchun xesh
function page(fsPort, auPort, edit) { // index.html ni kerakli portlar bilan tayyorlash (edit — sinov uchun qo'shimcha o'zgartirish)
  let h = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); if (fsPort === 8080 && auPort === 9099 && !edit) return h; // Odatdagi portlar: o'zgarishsiz
  const mod = t => t.match(/<script type="module">([\s\S]*?)<\/script>/)[1], old = sha(mod(h)); if (edit) h = edit(h); // Asosiy kod va uning eski xeshi; o'zgartirish
  h = h.replaceAll('127.0.0.1:8080', `127.0.0.1:${fsPort}`).replaceAll('127.0.0.1:9099', `127.0.0.1:${auPort}`).replace("(db, '127.0.0.1', 8080)", `(db, '127.0.0.1', ${fsPort})`); // Portlar
  return h.replace(old, sha(mod(h))); // Yangi xesh
} // page tugadi
function serve(site, fsPort = 8080, auPort = 9099, opt = {}) { // Serverni yoqish (opt.mute — javob bermaslik, opt.edit — sahifani o'zgartirib berish)
  return new Promise(ok => { const s = http.createServer((q, r) => { if (opt.mute) return; // Har bir so'rov (jim rejimda javob yo'q)
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.normalize(path.join(ROOT, u === '/' ? 'index.html' : u)); // So'ralgan fayl
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end("yo'q"); return; } // Papkadan tashqariga chiqib bo'lmaydi
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(path.basename(f) === 'index.html' ? page(fsPort, auPort, opt.edit) : fs.readFileSync(f)); // Javob
  }).listen(site, '127.0.0.1', () => ok(s)); }); // Tayyor
} // serve tugadi
module.exports = { serve }; // Boshqa sinovlar uchun
if (require.main === module) { const [a, b, c] = process.argv.slice(2).map(Number); serve(a || 5173, b || 8080, c || 9099).then(() => console.log('tayyor')); } // Buyruq sifatida ishga tushirilganda
