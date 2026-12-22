// Service worker (sw.js) sinovi — brauzersiz, Node.js ichida soxta muhit bilan: sekin internet, internetsiz holat, yangi versiya, nima saqlanadi
const fs = require('fs'); // Fayl o'qish
const path = require('path'); // Fayl yo'llari
const vm = require('vm'); // Kodni alohida muhitda ishga tushirish
const DIR = path.join(__dirname, '..'); // Sayt papkasi
const code = fs.readFileSync(path.join(DIR, 'sw.js'), 'utf8'), index = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8'); // Sinaladigan fayl va asosiy sahifa
const BASE = 'https://oysuda.github.io/Oisa/'; // Sayt manzili (soxta muhit uchun)
let pass = 0, fail = 0; // Natijalar
const ok = (name, good, info = '') => { good ? pass++ : fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${info ? ' — ' + info : ''}`); }; // Bitta tekshiruv
const sleep = ms => new Promise(r => setTimeout(r, ms)); // Kutish
const doc = (txt, v = '1') => `<html><script src="./firebase.js?v=${v}"></script>${txt}</html>\n`; // Soxta sahifa (qaysi kutubxona kerakligi ichida yozilgan)
const html = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8' } }); // HTML javob
const js = body => new Response(body, { headers: { 'content-type': 'text/javascript' } }); // JS javob

function load(net, cached = {}, opt = {}) { // sw.js ni soxta "telefon" ichida yuklash: net(manzil) — internet, cached — telefondagi nusxalar
  const abs = k => new URL(typeof k === 'string' ? k : k.url, BASE).href; // To'liq manzil
  const store = new Map(Object.entries(cached).map(([k, v]) => [abs(k), v])), puts = [], asked = [], told = []; // Saqlangan fayllar; yangi saqlanganlar; internetdan so'ralganlar; sahifaga xabarlar
  const get = async k => (opt.deadCache ? new Promise(() => {}) : store.get(abs(k))?.clone()); // Telefondagi nusxa (deadCache — xotira javob bermaydi)
  const go2 = async (u, init) => { asked.push(abs(u)); return net(abs(u), init); }; // Internetga so'rov
  const cache = { match: get, put: async (k, r) => { puts.push(abs(k)); store.set(abs(k), r); }, add: async k => { const r = await go2(k); if (!r.ok) throw new TypeError('add'); puts.push(abs(k)); store.set(abs(k), r); }, addAll: async l => { for (const k of l) await cache.add(k); }, keys: async () => [...store.keys()].map(url => ({ url })), delete: async k => store.delete(abs(k)) }; // Bitta saqlash joyi
  const names = new Set(opt.names || []), caches = { match: get, open: async () => cache, keys: async () => [...names], delete: async n => names.delete(n) }; // Barcha saqlash joylari
  const handlers = {}, waits = []; // Hodisa tutqichlari va fondagi ishlar
  const self = { addEventListener: (t, f) => { handlers[t] = f; }, skipWaiting: () => { self.skipped = true; }, clients: { claim: async () => {}, matchAll: async () => [{ postMessage: m => told.push(m) }] }, location: new URL('sw.js', BASE) }; // Service worker "o'zi"
  vm.runInNewContext(code, { self, caches, fetch: go2, location: self.location, URL, Response, Promise, setTimeout, console }); // Kodni yuklash
  const fire = (type, e = {}) => { handlers[type](Object.assign(e, { waitUntil: p => waits.push(p) })); return Promise.all(waits); }; // Hodisa yuborish
  const go = (u, mode = 'navigate', method = 'GET') => { const e = { request: { url: abs(u), mode, method }, res: null, respondWith(p) { this.res = p; }, waitUntil: p => waits.push(p) }; handlers.fetch(e); return e.res; }; // Sahifa yoki fayl so'rash
  return { go, fire, puts, asked, told, names, self, text: async k => (await get(k))?.text(), idle: () => Promise.all(waits) }; // Natija
} // load tugadi
const site = (pages = {}) => async u => { const k = u.replace(BASE, './'), v = pages[k]; if (v === undefined) return k.startsWith('./firebase.js') || k.startsWith('./fonts') ? js('kod ' + k) : html('yo\'q', 404); return typeof v === 'function' ? v() : v; }; // Soxta server

(async () => { // Asosiy jarayon
  { // 1) Juda sekin internet, telefonda nusxa bor
    const s = load(() => sleep(4000).then(() => html(doc('yangi'))), { './': html(doc('eski')) }), t0 = Date.now(), r = await s.go('./'), dt = Date.now() - t0; // Ochish
    ok('sekin internet: telefondagi nusxa darhol ochiladi', (await r.text()) === doc('eski') && dt < 200, `${dt} ms`); // Kutmaydi
  }
  { // 2) Internet yo'q
    const s = load(() => Promise.reject(new TypeError('offline')), { './': html(doc('eski')) }), r = await s.go('./index.html'); await s.idle(); // Ochish
    ok("internet yo'q: telefondagi nusxa ochiladi va buzilmaydi", (await r.text()) === doc('eski') && !s.puts.length && !s.told.length); // Kutmasdan
  }
  { // 3) Saytning yangi versiyasi chiqqan
    const s = load(site({ './': () => html(doc('yangi')) }), { './': html(doc('eski')), './firebase.js?v=1': js('kod') }), r = await s.go('./'), t = await r.text(); await s.idle(); // Ochish
    ok('yangi versiya: eskisi ochiladi, yangisi fonda saqlanadi, sahifaga xabar boradi', t === doc('eski') && (await s.text('./')) === doc('yangi') && s.told.join() === 'oisa-yangi' && Math.abs(Date.now() - Number(await s.text('./yangilandi'))) < 2000); // Keyingi ochilishda yangisi
    ok('kutubxona o\'zgarmagan bo\'lsa, qayta yuklanmaydi', !s.asked.some(u => u.includes('firebase.js'))); // 700 KB tejaladi
  }
  { // 4) Sayt o'zgarmagan
    const s = load(site({ './': () => html(doc('bir xil')) }), { './': html(doc('bir xil')), './firebase.js?v=1': js('kod') }); await s.go('./'); await s.idle(); // Ochish
    ok("sayt o'zgarmagan: xabar ham, qayta saqlash ham yo'q", !s.told.length && !s.puts.length); // Bekorga ishlamaydi
  }
  { // 5) Yangi sahifaga yangi kutubxona kerak
    const s = load(site({ './': () => html(doc('yangi', '2')) }), { './': html(doc('eski')), './firebase.js?v=1': js('kod 1') }); await s.go('./'); await s.idle(); // Ochish
    ok('yangi kutubxona avval, sahifa keyin saqlanadi; eskisi o\'chiriladi', s.puts.join() === [BASE + 'firebase.js?v=2', BASE, BASE + 'yangilandi'].join() && !(await s.text('./firebase.js?v=1'))); // Tartib
  }
  { // 6) Yangi kutubxona yuklanmay qoldi
    const s = load(async u => { if (u.includes('firebase.js')) throw new TypeError('uzildi'); return html(doc('yangi', '2')); }, { './': html(doc('eski')), './firebase.js?v=1': js('kod 1') }); await s.go('./'); await s.idle(); // Ochish
    ok('yuklash yarmida uzilsa: eski sahifa va kutubxona butunligicha qoladi', (await s.text('./')) === doc('eski') && !!(await s.text('./firebase.js?v=1')) && !s.told.length); // Aralashib ketmaydi
  }
  { // 7) Yarmi kelgan yoki begona sahifa
    for (const [n, b] of [['yarmi kelgan sahifa', doc('yangi').slice(0, 50)], ['begona sahifa (masalan, Wi-Fi kirish oynasi)', '<html>Wi-Fi</html>']]) { const s = load(site({ './': () => html(b) }), { './': html(doc('eski')) }); await s.go('./'); await s.idle(); ok(`${n} saqlanmaydi`, (await s.text('./')) === doc('eski') && !s.told.length); } // Himoya
  }
  { // 8) Telefonda nusxa yo'q
    const s = load(() => sleep(1800).then(() => html(doc('yangi')))), r = await s.go('./'); await s.idle().catch(() => {}); // 1,8 soniyada javob
    ok("nusxa yo'q bo'lsa internetni kutadi", (await r.text()) === doc('yangi') && !s.told.length); // Yangi sahifa, "yangi versiya" xabarisiz
  }
  { // 9) GitHub vaqtincha ishlamayapti (503)
    const s = load(site({ './': () => html('xato', 503) }), { './': html(doc('eski')) }), r = await s.go('./'); await s.idle(); // Nusxa bor
    ok('server ishlamasa (503): telefondagi nusxa ochiladi va buzilmaydi', (await r.text()) === doc('eski') && !s.puts.length); // Xato sahifa saqlanmaydi
    const z = load(site({ './': () => html('xato', 503) })), q = await z.go('./'); ok("server ishlamasa va nusxa yo'q: serverning o'z javobi ko'rsatiladi", q.status === 503); // Bo'sh ekran emas
  }
  { // 10) Telefon xotirasi javob bermay qolsa
    const s = load(site({ './': () => html(doc('yangi')) }), {}, { deadCache: true }), t0 = Date.now(), r = await s.go('./icon-192.png', 'no-cors'), dt = Date.now() - t0; // Belgi so'rash
    ok('telefon xotirasi jim qolsa, 1,5 soniyada internetdan olinadi', r.status === 404 && dt >= 1400 && dt < 2500, `${dt} ms`); // Abadiy kutib qolmaydi
  }
  { // 11) Fayllar
    const s = load(site({ './icon-192.png': () => js('yangi belgi') }), { './firebase.js?v=1': js('kod'), './fonts/a.woff2': js('shrift'), './icon-192.png': js('eski belgi') }); // Saqlangan fayllar
    const a = await (await s.go('./firebase.js?v=1', 'cors')).text(), b = await (await s.go('./fonts/a.woff2', 'cors')).text(); ok("kutubxona va shriftlar telefondan olinadi, internetga so'rov ketmaydi", a === 'kod' && b === 'shrift' && !s.asked.length); // Tarmoqsiz
    const c = await (await s.go('./icon-192.png', 'no-cors')).text(); await s.idle(); await sleep(20); ok('belgi darhol telefondan, yangisi fonda saqlanadi', c === 'eski belgi' && (await s.text('./icon-192.png')) === 'yangi belgi'); // Fonda yangilash
    await (await s.go('./fonts/b.woff2', 'cors')).text(); await sleep(20); ok('yangi shrift birinchi ishlatilganda saqlanadi', !!(await s.text('./fonts/b.woff2'))); // Kirill shrifti
  }
  { // 12) Tegilmaydigan so'rovlar
    const s = load(site()); // Bo'sh
    ok("Firebase so'rovlariga tegilmaydi", s.go('https://firestore.googleapis.com/v1/x', 'cors') === null); // Service worker aralashmaydi
    ok("POST (yozish) so'rovlariga tegilmaydi", s.go('./', 'navigate', 'POST') === null); // Aralashmaydi
    ok("boshqa sahifalar (README, 404) odatdagidek ochiladi", s.go('./dev/README.md') === null && s.go('./yoq-sahifa') === null); // Ilova bilan almashtirilmaydi
  }
  { // 13) O'rnatish va eski versiyani tozalash
    const s = load(site({ './': () => html(doc('sayt')), './manifest.webmanifest': () => js('{}'), './icon-192.png': () => js('png') }), {}, { names: ['oisa-v4', 'oisa-v5', 'boshqa'] }); // Yangi telefon
    await s.fire('install'); ok("o'rnatish: sahifa va fayllar saqlanadi", (await s.text('./')) === doc('sayt') && s.self.skipped && !s.told.length && !(await s.text('./yangilandi'))); // Hammasi joyida
    await s.fire('activate'); ok("eski versiya xotirasi o'chiriladi, boshqalariga tegilmaydi", [...s.names].sort().join() === 'boshqa,oisa-v5'); // Tozalash
  }
  { // 14) Uzoq ochiq turgan ilova "yangi versiya bormi?" deb so'raydi
    const s = load(site({ './': () => html(doc('yangi')) }), { './': html(doc('eski')), './firebase.js?v=1': js('kod') }); await s.fire('message', { data: 'oisa-tekşir' }); // So'rov
    ok("ochiq turgan ilova so'rasa, yangi versiya topiladi", s.told.join() === 'oisa-yangi' && (await s.text('./')) === doc('yangi')); // Topildi
    const z = load(site()); await z.fire('message', { data: 'boshqa' }); ok("notanish xabarga javob yo'q", !z.asked.length); // E'tiborsiz
  }
  { // 15) Ro'yxat haqiqiy fayllarga mosmi
    const list = [...code.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'(\.\/[^']+)'/g)].map(m => m[1]), lib = [...new Set([...index.matchAll(/firebase\.js\?v=[\w.-]+/g)].map(m => './' + m[0]))]; // sw.js va index.html dagi manzillar
    const lost = list.filter(f => !fs.existsSync(path.join(DIR, f.split('?')[0]))); ok("ro'yxatdagi hamma fayl mavjud", list.length > 5 && !lost.length, lost.join(', ') || `${list.length} ta`); // Yo'q fayl o'rnatishni buzadi
    ok('kutubxona versiyasi index.html va sw.js da bir xil', lib.length === 1 && list.includes(lib[0]), lib.join(', ')); // Mos kelmasa, ikki marta yuklanadi
    const fonts = [...index.matchAll(/url\(['"]?(?:\.\/)?(fonts\/[\w.-]+)/g)].map(m => './' + m[1]), miss = fonts.filter(f => !fs.existsSync(path.join(DIR, f)) || (!list.includes(f) && !f.includes('cyrillic'))); ok("index.html dagi shriftlar mavjud va ro'yxatda", fonts.length > 5 && !miss.length, miss.join(', ') || `${fonts.length} ta`); // Shriftlar
  }
  console.log(`\nNATIJA: ${pass}/${pass + fail} ${fail ? 'XATO BOR' : "hammasi to'g'ri"}`); // Yakun
  process.exit(fail ? 1 : 0); // Xato bo'lsa 1
})().catch(e => { console.log('FAIL  sinov to\'xtab qoldi —', e.message); process.exit(1); }); // Ishga tushirish
