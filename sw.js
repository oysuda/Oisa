// Oişa service worker (yordamçi fayl): saytni telefonda saqlaydi. Şu tufayli sayt internetsiz ham, sekin internetda ham darhol oçiladi
const CACHE = 'oisa-v5'; // Saqlaş joyi nomi (quyidagi röyxat özgarsa, raqam oşiriladi)
const HOME = './'; // Saytning özi (index.html)
const FILES = [ // Örnatişda oldindan saqlanadigan fayllar (kirill şrifti faqat kerak bölganda saqlanadi)
  './firebase.js?v=13.5.1-b1', './manifest.webmanifest', './icon-192.png', // Firebase kutubxonasi, ilova maʼlumoti va belgisi
  './fonts/manrope-latin.woff2', './fonts/manrope-latin-ext.woff2', // Asosiy matn şrifti
  './fonts/playfair-latin.woff2', './fonts/playfair-latin-ext.woff2', './fonts/playfair-italic-latin.woff2', './fonts/playfair-italic-latin-ext.woff2' // Sarlavha şrifti
]; // FILES tugadi
const ROOT = new URL(HOME, location).pathname; // Sayt papkasi manzili (masalan, /Oisa/)
const page = text => new Response(text, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }); // Saqlanadigan sahifa
const saved = req => Promise.race([caches.match(req).catch(() => null), new Promise(r => setTimeout(r, 1500))]); // Telefondagi nusxa (xotira buzilgan yoki 1,5 soniyada javob bermasa — yöq deb hisoblanadi)

async function newest() { // Internetdan eng yangi sahifani oliş va telefonda saqlaş. Natija: internetdan kelgan javob
  const res = await fetch(HOME, { cache: 'no-cache' }); // Sayt özgarmagan bölsa, server faqat "özgarmagan" deydi: sahifa qayta yuklanmaydi
  if (!res.ok || !(res.headers.get('content-type') || '').includes('text/html')) return res; // Server xatosi: saqlanmaydi
  const text = await res.text(), lib = (text.match(/firebase\.js\?v=[\w.-]+/) || [])[0]; // Sahifa matni va unga kerakli Firebase fayli
  if (!lib || !/<\/html>\s*$/.test(text)) return page(text); // Bizning sahifa emas yoki yarmi kelgan: saqlanmaydi
  const c = await caches.open(CACHE), old = await c.match(HOME); // Telefondagi nusxa
  if (old && (await old.text()) === text) return page(text); // Özgarmagan
  if (!(await c.match('./' + lib))) await c.add('./' + lib); // Avval kutubxona, keyin sahifa: yuklaş yarmida uzilsa, eski nusxa butunligiça qoladi
  await c.put(HOME, page(text)); // Yangi sahifani saqlaş
  for (const k of await c.keys()) if (k.url.includes('/firebase.js?v=') && !k.url.endsWith(lib)) await c.delete(k); // Kerak bölmay qolgan eski kutubxona joy egallamasin
  if (old) { // Ekranda eski nusxa turgan bölişi mumkin
    await c.put('./yangilandi', new Response(String(Date.now()))); // Qaçon yangilangani: bundan oldin oçilgan sahifa özi eskirganini biladi (xabar yetib bormasa ham)
    for (const w of await self.clients.matchAll({ type: 'window' })) w.postMessage('oisa-yangi'); // Oçiq sahifalarga xabar beriş
  } // if tugadi
  return page(text); // Yangi sahifa
} // newest tugadi

async function load(req) { // Faylni internetdan oliş va saqlab qöyiş
  const res = await fetch(req); // Yuklaş
  if (res.status === 200) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); } // Muvaffaqiyatli javob saqlanadi (telefonda joy qolmagan bölsa ham sahifa buzilmaydi)
  return res; // Javob
} // load tugadi

self.addEventListener('install', e => { // Birinçi marta örnatilganda yoki şu fayl özgarganda
  e.waitUntil(Promise.all([caches.open(CACHE).then(c => c.addAll(FILES)), newest()]).then(() => self.skipWaiting())); // Fayllar va sahifani saqlaş, kutmasdan işga tuşiş
}); // install tugadi

self.addEventListener('activate', e => { // Işga tuşganda
  e.waitUntil(caches.keys() // Barça saqlaş joylari
    .then(keys => Promise.all(keys.filter(k => k.startsWith('oisa-') && k !== CACHE).map(k => caches.delete(k)))) // Eski versiyalarni öçiriş
    .then(() => self.clients.claim())); // Oçiq sahifalarni darhol boşqarişga oliş
}); // activate tugadi

self.addEventListener('message', e => { if (e.data === 'oisa-tekşir') e.waitUntil(newest().then(() => {}, () => {})); }); // Ilova uzoq vaqt yopilmay tursa, vaqti-vaqti bilan yangi versiya bormi deb söraydi

self.addEventListener('fetch', e => { // Sahifa biror faylni söraganda
  const req = e.request, url = new URL(req.url); // Sörov va uning manzili
  if (req.method !== 'GET' || url.origin !== location.origin) return; // Yozişlarga va Firebase sörovlariga tegilmaydi (Firebase özining internetsiz rejimiga ega)
  if (req.mode === 'navigate') { // Sahifa oçilmoqda
    if (url.pathname !== ROOT && url.pathname !== ROOT + 'index.html') return; // Boşqa sahifa (masalan, README): odatdagidek oçiladi
    const net = newest(); e.waitUntil(net.then(() => {}, () => {})); // Yangisi fonda yuklanadi (xato bölsa ham jim)
    e.respondWith(saved(HOME).then(hit => hit || net)); // Telefondagi nusxa darhol; bölmasa — internetdan
    return; // Tugadi
  } // navigate tugadi
  if (url.searchParams.has('v') || url.pathname.startsWith(ROOT + 'fonts/')) { e.respondWith(saved(req).then(hit => hit || load(req))); return; } // Kutubxona va şriftlar: manzili özgarmaguncha mazmuni ham özgarmaydi, qayta yuklanmaydi
  const net = load(req); e.waitUntil(net.then(() => {}, () => {})); // Boşqa fayllar (belgilar, manifest): yangisi fonda yuklanadi
  e.respondWith(saved(req).then(hit => hit || net)); // Saqlangan bölsa darhol, bölmasa internetdan
}); // fetch tugadi
