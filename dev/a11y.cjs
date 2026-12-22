// Oişa: qulaylik (accessibility) sinovi — har bir ekranda axe-core: VoiceOver uchun nomlar, sarlavhalar, kontrast va boshqalar
const { chromium } = require('playwright'); // Brauzer
const fs = require('fs'); // Fayl o'qish
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); // axe-core kodi (dev/node_modules ichidan)
const URL = `http://127.0.0.1:${process.env.SITE_PORT || 5173}/`; // Lokal sayt
const PASS = 'parol123'; // Sinov paroli
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']; // Tekshiriladigan qoidalar to'plamlari (WCAG 2.2 AA + yaxshi amaliyotlar)
const sleep = ms => new Promise(r => setTimeout(r, ms)); // Kutish
const found = [], errs = []; let screens = 0; // Topilgan muammolar, kod xatolari, tekshirilgan ekranlar soni

async function audit(page, name) { // Bitta ekranni tekshirish
  await page.addScriptTag({ content: AXE }); // axe-core'ni sahifaga joylash (faqat shu sinovda: CSP chetlab o'tilgan)
  const r = await page.evaluate(async tags => await window.axe.run(document, { runOnly: { type: 'tag', values: tags } }), TAGS); // Tekshirish
  screens++; // Hisoblash
  for (const v of r.violations) found.push(`${name}: [${v.impact}] ${v.id} — ${v.help} → ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' ; ')}`); // Muammolarni yig'ish
  console.log(`${r.violations.length ? 'FAIL' : 'PASS'} ${name}${r.violations.length ? ' — ' + r.violations.map(v => v.id).join(', ') : ''}`); // Ekran natijasi
}

(async () => { // Asosiy jarayon
  const b = await chromium.launch(); // Brauzer
  const ctx = await b.newContext({ bypassCSP: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'uz-UZ', timezoneId: 'Asia/Tashkent' }); // Telefon (axe'ni joylash uchun CSP chetlab o'tiladi)
  const p = await ctx.newPage(); // Sahifa
  p.on('pageerror', e => errs.push(e.message)); // Kod xatolari
  const tab = async t => { await p.click(`.tabs button[data-tab=${t}]`); await sleep(500); }; // Pastki menyu
  const sub = async (k, v) => { await p.click(`[data-act=set][data-k=${k}][data-v=${v}]`); await sleep(500); }; // Ichki bo'lim
  const close = async () => { await p.click('#sheet .x'); await p.waitForSelector('#sheet', { state: 'hidden' }); }; // Oynani yopish

  await p.goto(URL); await p.waitForSelector('#login', { timeout: 20000 }); await audit(p, 'Kirish oynasi'); // Kirish
  await p.fill('#l-email', 'yigit@test.uz'); await p.fill('#l-pass', PASS); await p.click('#l-btn'); // Kirish
  await p.waitForSelector('[data-act=role][data-v=a]:not([disabled])', { timeout: 20000 }); await audit(p, '"Siz kimsiz?"'); // Rol tanlash
  await p.click('[data-act=role][data-v=a]'); await p.waitForSelector('#gate', { state: 'hidden', timeout: 15000 }); await p.waitForSelector('.hero'); await sleep(800); // Bosh sahifa
  await audit(p, "Bosh sahifa (bo'sh)"); // Hali yozuvsiz
  await p.click('.fab'); await sleep(400); await audit(p, "Qo'shish menyusi"); await close(); // "+" menyusi
  await tab('wishes'); await p.click('.fab'); await p.waitForSelector('#f'); await sleep(300); await audit(p, 'Xohish formasi'); // Forma
  await p.fill('#f-title', 'Oq atirgullar'); await p.fill('#f-link', 'https://example.com/gul'); await p.click('#f button[type=submit]'); await p.waitForSelector('#sheet', { state: 'hidden' }); // Bitta xohish
  await audit(p, 'Xohishlar'); // Ro'yxat bilan
  await tab('home'); await audit(p, 'Bosh sahifa'); // Xohish bilan
  await tab('know'); await audit(p, 'Bilish: mumkin/emas'); await sub('know', 'favs'); await audit(p, 'Bilish: sevimlilar'); await sub('know', 'quiz'); await audit(p, 'Bilish: test'); // Bilish
  await tab('plans'); await audit(p, 'Rejalar'); await sub('plans', 'dates'); await audit(p, 'Muhim sanalar'); // Rejalar
  await tab('us'); await audit(p, 'Xotiralar'); await sub('us', 'letters'); await audit(p, 'Xatlar'); await sub('us', 'loc'); await audit(p, 'Joylashuv'); // Biz
  await p.click('header [data-act=search]'); await p.fill('#q', 'atir'); await sleep(400); await audit(p, 'Qidiruv'); await close(); // Qidiruv
  await p.click('header [data-act=settings]'); await p.waitForSelector('#s-na'); await sleep(300); await audit(p, 'Sozlamalar'); // Sozlamalar
  await p.fill('#s-pin', '1234'); await p.click('#pinf button'); await p.waitForSelector('[data-act=pindel]'); await close(); // PIN o'rnatish
  await p.reload(); await p.waitForSelector('#lock:not([hidden])', { timeout: 20000 }); await sleep(400); await audit(p, 'PIN qulfi'); // Qulf
  await b.close(); // Brauzerni yopish
  console.log(`\nNATIJA: ${screens} ta ekran, ${found.length} ta muammo`); found.forEach(f => console.log('  ✗', f)); // Yakun
  if (errs.length) console.log('Kod xatolari:\n  ' + errs.join('\n  ')); // Xatolar
  process.exit(found.length || errs.length ? 1 : 0); // Natija kodi
})().catch(e => { console.log('XATO', e.message); process.exit(1); }); // Kutilmagan xato
