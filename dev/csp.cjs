// CSP tekshiruvi: index.html dagi ichki <script> lar xeshi Content-Security-Policy dagi bilan bir xilmi
// Ishlatish: node csp.cjs        — tekshirish (mos kelmasa xato kodi 1 bilan chiqadi)
//            node csp.cjs --fix  — xeshlarni avtomatik yangilash (ichki skript o'zgargandan keyin)
const fs = require('fs'); // Fayllar
const path = require('path'); // Fayl yo'llari
const crypto = require('crypto'); // SHA-256 hisoblash
const file = path.join(__dirname, '..', 'index.html'); // Sayt fayli
const html = fs.readFileSync(file, 'utf8'); // Fayl matni
const fix = process.argv.includes('--fix'); // Tuzatish rejimimi
let fails = 0; // Xatolar soni
const check = (name, good, info = '') => { console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${info ? ': ' + info : ''}`); if (!good) fails++; }; // Bitta tekshiruv

const meta = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/); // CSP qatori
if (!meta) { console.log('FAIL  CSP meta topilmadi'); process.exit(1); } // Yo'q bo'lsa — davom etib bo'lmaydi
const csp = meta[1]; // Siyosat matni
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]); // Ichki skriptlar (src siz)
const want = scripts.map(t => `'sha256-${crypto.createHash('sha256').update(t, 'utf8').digest('base64')}'`); // Kerakli xeshlar
const src = (csp.match(/(?:^|;\s*)script-src ([^;]*)/) || [])[1] || ''; // script-src qismi
const have = src.split(/\s+/).filter(x => x.startsWith("'sha256-")); // Hozir yozilgan xeshlar
const same = want.length === have.length && want.every(h => have.includes(h)); // Mos keladimi

if (fix && !same) { // Tuzatish kerak
  const next = csp.replace(/((?:^|;\s*)script-src )([^;]*)/, (m, a, b) => a + ["'self'", ...want].join(' ')); // Yangi script-src: faqat sayt fayllari + ichki skriptlar xeshi
  fs.writeFileSync(file, html.replace(meta[0], meta[0].replace(csp, next))); // Faylga yozish
  console.log(`TUZATILDI  ${want.length} ta xesh yozildi`); // Xabar
  process.exit(0); // Tayyor
} // fix tugadi

check(`ichki skriptlar xeshi (${scripts.length} ta)`, same, same ? '' : `kerak: ${want.join(' ')} | bor: ${have.join(' ')} → "node csp.cjs --fix"`); // Asosiy tekshiruv
check("script-src faqat 'self' va xeshlar", src.split(/\s+/).every(x => x === "'self'" || x.startsWith("'sha256-")), src); // unsafe-inline, unsafe-eval, boshqa saytlar yo'q
for (const d of ["default-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"]) check(`CSP da ${d}`, csp.includes(d)); // Asosiy taqiqlar
check("HTML va shablonlarda on...= hodisa atributlari yo'q", !/\son[a-z]+=["']/i.test(html.replace(/<meta [^>]*>/g, ''))); // onclick="..." kabi kodlar CSP da ishlamaydi
check("javascript: havolalar yo'q", !/href=["']\s*javascript:/i.test(html)); // Xavfli havola
check('CSP sahifaning boshida (skriptlardan oldin)', html.indexOf(meta[0]) < html.indexOf('<script') && html.indexOf(meta[0]) < html.indexOf('<link')); // Kech qo'yilsa, oldingi fayllarga ta'sir qilmaydi
console.log(`\nNATIJA: ${fails ? 'XATO BOR' : "hammasi to'g'ri"}`); // Yakun
process.exit(fails ? 1 : 0); // Xato bo'lsa 1
