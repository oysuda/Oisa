// Haqiqiy Firebase sozlamalari bilan tutun-sinovi: sayt "oisa.test" domenida (localhost emas) ochiladi, Google'ga ketadigan so'rovlar yo'lda ushlab qolinadi
const { chromium } = require('playwright'); // Brauzer
const fs = require('fs'); // Fayl o'qish
const path = require('path'); // Fayl yo'llari
const KEY = (fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').match(/apiKey: '([^']+)'/) || [])[1]; // index.html dagi haqiqiy apiKey
(async () => { // Asosiy qism
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP oisa.test 127.0.0.1'] }); // oisa.test manzili shu kompyuterga yo'naltiriladi
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); // Telefon o'lchami
  const page = await ctx.newPage(); // Sahifa
  const errs = [], auth = [], other = [], csp = []; // Kod xatolari, kirish so'rovlari, Google'ga boshqa so'rovlar, CSP buzilishlari
  page.on('pageerror', e => errs.push(e.message)); // Kod xatolarini yig'ish
  await ctx.addInitScript(() => document.addEventListener('securitypolicyviolation', e => console.error(`CSP-BUZILISH ${e.violatedDirective} ${e.blockedURI}`))); // Xavfsizlik siyosati buzilsa — konsolga
  page.on('console', m => { if (m.type() === 'error' && /CSP-BUZILISH|Content Security Policy/.test(m.text())) csp.push(m.text()); }); // Haqiqiy Firebase manzillari CSP da ruxsat etilganmi
  await ctx.route(/^https:\/\/[^/]*(googleapis\.com|firebaseio\.com|firebaseapp\.com|gstatic\.com)\//, r => { other.push(r.request().url().split('?')[0]); r.abort(); }); // Google'ga boshqa so'rovlar to'xtatiladi (bu filtr avval qo'shiladi)
  await ctx.route(/identitytoolkit\.googleapis\.com/, r => { auth.push(r.request().url()); r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS', errors: [{ message: 'INVALID_LOGIN_CREDENTIALS' }] } }) }); }); // Kirish so'roviga soxta "noto'g'ri parol" javobi (keyin qo'shilgan filtr ustun turadi)
  await page.goto(`http://oisa.test:${process.env.SITE_PORT || 5173}/`, { waitUntil: 'domcontentloaded' }); // Saytni ochish
  await page.waitForSelector('#login', { timeout: 15000 }); // Kirish oynasi chiqishi kerak
  const cfgGate = await page.evaluate(() => document.body.innerText.includes('Firebase hali ulanmagan')); // "Firebase hali ulanmagan" oynasi chiqmasligi kerak
  await page.fill('#l-email', 'sinov@example.com'); // Soxta email
  await page.fill('#l-pass', 'notogri-parol'); // Soxta parol
  await page.click('#l-btn'); // Kirish tugmasi
  await page.waitForFunction(() => document.querySelector('#l-err')?.textContent.trim().length > 0, null, { timeout: 15000 }); // Xato xabarini kutish
  const err = await page.textContent('#l-err'); // Xato matni
  const keyOk = !!KEY && auth.length > 0 && auth.every(u => u.includes('key=' + KEY)); // Kirish so'rovi haqiqiy kalit bilan ketdimi
  const splash = await page.evaluate(async () => { // iPhone ochilish rasmlari: har birining o'lchami uning ekran shartiga aynan mosmi va hajmi kichikmi
    const bad = [], L = [...document.querySelectorAll('link[rel=apple-touch-startup-image]')]; for (const l of L) { const [w, h, r] = l.media.match(/\d+/g).map(Number), b = await (await fetch(l.href)).blob(), i = await createImageBitmap(b).catch(() => null); if (!i || i.width !== w * r || i.height !== h * r || b.size > 150000) bad.push(l.getAttribute('href')); } return { n: L.length, bad }; }); // Topilgan rasmlar soni va nomos keladiganlari
  const pass = !cfgGate && keyOk && /notöğri/.test(err) && !errs.length && !csp.length && splash.n === 12 && !splash.bad.length; // Umumiy natija
  console.log(JSON.stringify({ cfgGate, keyOk, err, authCalls: auth.length, otherCalls: other, pageErrors: errs, csp, splash })); // Tafsilotlar
  console.log(pass ? 'SMOKE: PASS' : 'SMOKE: FAIL'); // Yakun
  await b.close(); // Brauzerni yopish
  process.exit(pass ? 0 : 1); // Xato bo'lsa 1
})(); // Ishga tushirish
