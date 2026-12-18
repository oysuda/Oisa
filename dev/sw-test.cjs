// Service worker (sw.js) sinovi — brauzersiz, Node.js ichida soxta muhit bilan: sekin internet, internetsiz holat, nima saqlanadi
const fs = require('fs'); // Fayl o'qish
const path = require('path'); // Fayl yo'llari
const vm = require('vm'); // Kodni alohida muhitda ishga tushirish
const code = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'); // Sinaladigan fayl
const ORIGIN = 'https://oysuda.github.io'; // Sayt manzili (soxta muhit uchun)
let pass = 0, fail = 0; // Natijalar
const ok = (name, good, info = '') => { good ? pass++ : fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${info ? ' — ' + info : ''}`); }; // Bitta tekshiruv
const sleep = ms => new Promise(r => setTimeout(r, ms)); // Kutish
const html = body => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } }); // HTML javob

function load(net, cached) { // sw.js ni soxta "telefon" ichida yuklash: net — internet (fetch), cached — telefondagi nusxa
  const store = new Map(cached ? [['./index.html', cached]] : []), puts = []; // Saqlangan fayllar va yangi saqlanganlar
  const key = k => (typeof k === 'string' ? k : k.url); // Kalit: matn yoki so'rov manzili
  const cache = { put: async (k, r) => { puts.push(key(k)); store.set(key(k), r); }, addAll: async () => {} }; // Bitta saqlash joyi
  const caches = { match: async k => store.get(key(k)), open: async () => cache, keys: async () => [], delete: async () => true }; // Barcha saqlash joylari
  const handlers = {}; // Hodisa tutqichlari
  const self = { addEventListener: (t, f) => { handlers[t] = f; }, skipWaiting: () => {}, clients: { claim: async () => {} }, location: new URL(ORIGIN + '/Oisa/sw.js') }; // Service worker "o'zi"
  vm.runInNewContext(code, { self, caches, fetch: net, location: self.location, URL, Response, Promise, setTimeout, console }); // Kodni yuklash
  const go = (url, mode = 'navigate', method = 'GET') => { const e = { request: { url, mode, method }, res: null, respondWith(p) { this.res = p; }, waitUntil() {} }; handlers.fetch(e); return e.res; }; // So'rov yuborish
  return { go, puts }; // Natija
} // load tugadi

(async () => { // Asosiy jarayon
  { // 1) Juda sekin internet, telefonda nusxa bor
    const s = load(() => sleep(10000).then(() => html('yangi')), html('eski')); // Internet 10 soniyada javob beradi
    const t0 = Date.now(), r = await s.go(ORIGIN + '/Oisa/'), dt = Date.now() - t0; // Ochish
    ok('sekin internet: 3,5 soniyada telefondagi nusxa ochiladi', (await r.text()) === 'eski' && dt >= 3000 && dt < 5000, `${dt} ms`); // Uzoq kutmaydi
  }
  { // 2) Internet yo'q
    const s = load(() => Promise.reject(new TypeError('offline')), html('eski')); // Tarmoq xatosi
    const t0 = Date.now(), r = await s.go(ORIGIN + '/Oisa/'); // Ochish
    ok("internet yo'q: darhol telefondagi nusxa", (await r.text()) === 'eski' && Date.now() - t0 < 500); // Kutmasdan
  }
  { // 3) Yaxshi internet
    const s = load(() => Promise.resolve(html('yangi')), html('eski')); // Tez javob
    const r = await s.go(ORIGIN + '/Oisa/'); await sleep(50); // Ochish
    ok('yaxshi internet: eng yangi versiya ochiladi va saqlanadi', (await r.text()) === 'yangi' && s.puts.includes('./index.html')); // Yangisi
  }
  { // 4) HTML bo'lmagan sahifa (masalan, dev/README.md)
    const s = load(() => Promise.resolve(new Response('# md', { headers: { 'content-type': 'text/markdown' } })), html('eski')); // Markdown fayl
    const r = await s.go(ORIGIN + '/Oisa/dev/README.md'); await sleep(50); // Ochish
    ok("HTML bo'lmagan sahifa ilova nusxasi o'rniga saqlanmaydi", (await r.text()) === '# md' && !s.puts.length); // Saqlanmadi
  }
  { // 5) Birinchi ochilish (telefonda nusxa yo'q), internet sekin
    const s = load(() => sleep(4500).then(() => html('yangi')), null); // 4,5 soniya
    const r = await s.go(ORIGIN + '/Oisa/'); // Ochish
    ok("birinchi ochilish: nusxa yo'q bo'lsa internetni kutadi", (await r.text()) === 'yangi'); // Kutib, yangisini oladi
  }
  { // 6) GitHub Pages vaqtincha ishlamayapti (503), telefonda nusxa bor
    const s = load(() => Promise.resolve(new Response('xato', { status: 503, headers: { 'content-type': 'text/html' } })), html('eski')); // Server xatosi
    const r = await s.go(ORIGIN + '/Oisa/'); await sleep(50); // Ochish
    ok("server ishlamasa (503): telefondagi nusxa ochiladi va u buzilmaydi", (await r.text()) === 'eski' && !s.puts.length); // Xato sahifa saqlanmadi
  }
  { // 7) Server xatosi va telefonda nusxa yo'q
    const s = load(() => Promise.resolve(new Response('xato', { status: 503, headers: { 'content-type': 'text/html' } })), null); // Birinchi ochilish
    const r = await s.go(ORIGIN + '/Oisa/'); // Ochish
    ok("server ishlamasa va nusxa yo'q: serverning o'z javobi ko'rsatiladi", r.status === 503); // Bo'sh ekran emas
  }
  { // 8) Topilmagan sahifa (404) ilova bilan almashtirilmaydi
    const s = load(() => Promise.resolve(new Response('yo\'q', { status: 404, headers: { 'content-type': 'text/html' } })), html('eski')); // 404
    const r = await s.go(ORIGIN + '/Oisa/yoq-sahifa'); await sleep(50); // Ochish
    ok("404 sahifa o'zgarmaydi va saqlanmaydi", r.status === 404 && !s.puts.length); // To'g'ri javob
  }
  { // 9) Firebase va yozish so'rovlariga tegilmaydi
    const s = load(() => Promise.resolve(html('x')), null); // Tarmoq
    ok("Firebase so'rovlariga tegilmaydi", s.go('https://firestore.googleapis.com/v1/x', 'cors') === null); // Service worker aralashmaydi
    ok("POST (yozish) so'rovlariga tegilmaydi", s.go(ORIGIN + '/Oisa/', 'navigate', 'POST') === null); // Aralashmaydi
  }
  console.log(`\nNATIJA: ${pass}/${pass + fail} ${fail ? 'XATO BOR' : "hammasi to'g'ri"}`); // Yakun
  process.exit(fail ? 1 : 0); // Xato bo'lsa 1
})(); // Ishga tushirish
