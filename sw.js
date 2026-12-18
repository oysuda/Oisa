// Oişa service worker: sayt fayllarini telefonda saqlab, internetsiz ham oçilişini taʼminlaydi
const CACHE = 'oisa-v4'; // Saqlaş joyi nomi (yangilanişda raqam özgartiriladi)
const SLOW_MS = 3500; // Internet sekin bölsa, şunça kutgaç telefondagi nusxa oçiladi (yangisi fonda yuklanadi)
const SHELL = ['./', './index.html', './firebase.js?v=13.4.0-b2', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png']; // Örnatişda oldindan saqlanadigan fayllar
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com']; // Şrift serverlari

self.addEventListener('install', e => { // Service worker birinçi marta örnatilganda
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); // Fayllarni saqlaş va kutmasdan işga tuşiş
}); // install tugadi

self.addEventListener('activate', e => { // Yangi versiya işga tuşganda
  e.waitUntil(caches.keys() // Barça saqlaş joylari
    .then(keys => Promise.all(keys.filter(k => k.startsWith('oisa-') && k !== CACHE).map(k => caches.delete(k)))) // Eski versiyalarni öçiriş
    .then(() => self.clients.claim())); // Oçiq sahifalarni darhol boşqarişga oliş
}); // activate tugadi

const keep = (req, res) => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; }; // Muvaffaqiyatli javobni saqlab qöyiş

self.addEventListener('fetch', e => { // Sahifa har bir fayl söraganda
  const req = e.request; // Sörov
  if (req.method !== 'GET') return; // Faqat öqiş sörovlari (yozişlarga tegilmaydi)
  const url = new URL(req.url); // Sörov manzili
  if (req.mode === 'navigate' && url.origin === location.origin) { // Sahifaning özi oçilayotganda
    const net = fetch(req).then(res => ((res.headers.get('content-type') || '').includes('text/html') ? keep('./index.html', res) : res)); // Avval internetdan eng yangi versiya (faqat HTML sahifa saqlanadi)
    e.waitUntil(net.then(() => {}, () => {})); // Fondagi yuklaş tugaşini kutiş (xato bölsa ham jim)
    e.respondWith(new Promise(done => { // Qaysi biri oldin tayyor bölsa, öşa
      let sent = false; const send = r => { if (r && !sent) { sent = true; done(r); } }; // Faqat bir marta javob beriş
      const saved = fb => caches.match('./index.html').then(hit => send(hit || fb)); // Saqlangan nusxa (bölmasa — fb)
      net.then(r => (r.status >= 500 ? saved(r) : send(r)), () => saved(Response.error())); // Internetdan keldi (server vaqtinça işlamasa — saqlangan nusxa) yoki internet yöq: saqlangan nusxa
      setTimeout(() => caches.match('./index.html').then(send), SLOW_MS); // Internet juda sekin: saqlangan nusxa (bölsa)
    })); // respondWith tugadi
    return; // Tugadi
  } // navigate tugadi
  if (url.origin === location.origin) { // Saytning boşqa fayllari (firebase.js, ikonkalar)
    const net = fetch(req).then(res => keep(req, res)); // Fonda yangisini yuklaş
    e.waitUntil(net.then(() => {}, () => {})); // Fondagi yuklaş tugaşini kutiş (xato bölsa ham jim)
    e.respondWith(caches.match(req).then(hit => hit || net)); // Saqlangan bölsa darhol, bölmasa internetdan
    return; // Tugadi
  } // same-origin tugadi
  if (FONTS.includes(url.hostname)) { // Şriftlar
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => keep(req, res)))); // Avval saqlangan, bölmasa internetdan
  } // fonts tugadi
  // Firebase (Firestore, Auth) sörovlariga tegilmaydi: ular özining internetsiz rejimiga ega
}); // fetch tugadi
