// Oişa: Yangi yil tabrigi ekranini sinash (Firebase emulator + Playwright)
const { chromium } = require('playwright'); // Brauzer
const fs = require('fs'); // Fayllar
const URL = `http://127.0.0.1:${process.env.SITE_PORT || 5173}/`; // Sayt manzili
const SH = __dirname + '/shots/'; // Rasmlar papkasi
const PASS = 'parol123'; // Sinov paroli
const res = [], errs = []; // Natijalar va konsol xatolari
const sleep = ms => new Promise(r => setTimeout(r, ms)); // Kutish
fs.mkdirSync(SH, { recursive: true }); // Rasmlar papkasini yaratish
const T = s => new Date(s); // Sana va vaqt (Toshkent vaqti +05:00 bilan yoziladi)
const DEC31 = T('2026-12-31T21:00:00+05:00'); // Sinov uchun asosiy vaqt: 31-dekabr kechasi

async function step(name, fn, page) { // Bitta sinov qadami
  try { await fn(); res.push(['PASS', name]); console.log('PASS', name); } // Muvaffaqiyat
  catch (e) { res.push(['FAIL', name, e.message.split('\n')[0]]); console.log('FAIL', name, '→', e.message.split('\n')[0]); if (page) await page.screenshot({ path: SH + 'fail-' + name.replace(/\W+/g, '_') + '.png' }).catch(() => {}); } // Xato
} // step tugadi
const txt = (p, sel, t, timeout = 10000) => p.waitForFunction(([s, x]) => [...document.querySelectorAll(s)].some(e => e.textContent.includes(x)), [sel, t], { timeout }); // Matn paydo bo'lishini kutish
const tab = (p, t) => p.click(`.tabs button[data-tab=${t}]`); // Pastki menyu
const closeSheet = async p => { await p.click('#sheet .x'); await p.waitForSelector('#sheet', { state: 'hidden' }); }; // Oynani yopish va yopilishini kutish
const scanOld = p => p.evaluate(() => { const t = [document.body.innerText, ...[...document.querySelectorAll('[placeholder],[aria-label],[title]')].map(e => [e.getAttribute('placeholder'), e.getAttribute('aria-label'), e.getAttribute('title')].join(' '))].join(' '); return [...new Set(t.match(/[A-Za-zÀ-ž]*(?:[oOgG]['‘’ʻ`]|sh|ch)[A-Za-zÀ-ž]*/gi) || [])].filter(w => !/^Chrome/.test(w)); }); // Eski alifbo harflari qolganmi
const old = new Set(); // Topilgan eski so'zlar
const scan = async (p, where) => (await scanOld(p)).forEach(w => old.add(where + ':' + w)); // Ekranni tekshirish
const shown = p => p.isVisible('#ny'); // Tabrik ekrani ko'rinyaptimi
const flakes = p => p.evaluate(() => document.querySelectorAll('#ny .ny-snow i').length); // Qor parchalari soni
const confCount = p => p.evaluate(() => document.querySelectorAll('.conf i').length); // Yurakchalar soni
const overflow = p => p.evaluate(() => document.body.style.overflow); // Sahifa surilishi bloklanganmi
const vis = (p, s) => p.evaluate(s => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s }); document.dispatchEvent(new Event('visibilitychange')); }, s); // Ilovani fonga yuborish yoki qaytarish (taqlid)
const dayIso = (p, add) => p.evaluate(n => { const t = new Date(); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; }, add); // Telefondagi "bugun ± n kun"

async function mkCtx(b, label, extra = {}, time = null) { // Telefon taqlidi (kerak bo'lsa, soxta vaqt bilan)
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'uz-UZ', timezoneId: 'Asia/Tashkent', ...extra }); // Kontekst (Toshkent vaqti)
  await ctx.route(/openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' })); // Xarita kerak emas
  const page = await ctx.newPage(); // Sahifa
  if (time) await page.clock.setFixedTime(time); // Telefon soatini belgilangan vaqtga qo'yish (taymerlar odatdagidek ishlaydi)
  page.on('console', m => { if (m.type() === 'error') errs.push(`[${label}] ${m.text()}`); }); // Konsol xatolari
  page.on('pageerror', e => errs.push(`[${label}] pageerror ${e.message}`)); // Kod xatolari
  return { ctx, page }; // Natija
} // mkCtx tugadi
async function enter(p, email, role) { // Kirish va rol tanlash (tabrikni yopmaydi)
  await p.goto(URL); await p.waitForSelector('#login', { timeout: 20000 }); // Kirish oynasi
  await p.fill('#l-email', email); await p.fill('#l-pass', PASS); await p.click('#l-btn'); // Ma'lumotlar
  const r = await Promise.race([p.waitForSelector(`[data-act=role][data-v=${role}]:not([disabled])`, { timeout: 20000 }).then(() => 'role', () => 'x'), p.waitForSelector('.hero', { timeout: 20000 }).then(() => 'home', () => 'x')]); // Rol so'raladimi yoki darhol kiradimi
  if (r === 'role') { await p.click(`[data-act=role][data-v=${role}]`); } // Rol tanlash
  await p.waitForSelector('#gate', { state: 'hidden', timeout: 20000 }); await p.waitForSelector('.hero'); // Bosh sahifa
} // enter tugadi
async function reopen(p) { // Ilovani qayta ochish (sahifani qayta yuklash)
  await p.reload(); await p.waitForSelector('.hero', { timeout: 20000 }); // Bosh sahifa chizilguncha kutish
} // reopen tugadi

(async () => { // Asosiy jarayon
  const b = await chromium.launch(); // Brauzer
  const A = await mkCtx(b, 'A'), B = await mkCtx(b, 'B', {}, DEC31); // Ikki telefon: A — bugungi vaqt, B — 31-dekabr kechasi
  const a = A.page, bp = B.page; // Qisqa nomlar

  await step('A va B kiradi', async () => { await enter(a, 'yigit@test.uz', 'a'); await enter(bp, 'oisa@test.uz', 'b'); }, bp); // Kirish

  await step('B: tabrik chiqadi — 2027, "Yangi yiliz bilan asal qizim", "Boşlaş", 30 ta qor', async () => { // Birinchi ko'rinish
    if (!(await shown(bp))) throw new Error('tabrik chiqmadi'); // Ko'rinishi shart
    const t = await bp.evaluate(() => [document.querySelector('.ny-y').textContent, document.querySelector('#ny-t').firstChild.textContent, document.querySelector('#ny-t em').textContent, [...document.querySelectorAll('#ny button')].map(b => b.textContent).join('|')]); // Ekrandagi matnlar va tugmalar
    if (t[0] !== '2027' || t[1] !== 'Yangi yiliz bilan' || t[2] !== 'asal qizim' || t[3] !== 'Boşlaş') throw new Error('matn: ' + t.join(' / ')); // Aynan shu matn va bitta tugma
    const n = await flakes(bp); if (n !== 30) throw new Error('qor parchalari: ' + n); // Qor bor
    if ((await overflow(bp)) !== 'hidden') throw new Error('orqa sahifa surilib ketadi'); // Orqa sahifa qotirilgan
    await sleep(1400); await bp.screenshot({ path: SH + 'ny1-tabrik.png' }); await scan(bp, 'tabrik'); // Rasm va alifbo
  }, bp);
  await step('A: tabrik chiqmaydi (faqat unga), qayta ochilganda ham', async () => { // Yigit tomoni
    await sleep(600); if (await shown(a)) throw new Error('A da chiqdi'); // Chiqmasligi kerak
    await reopen(a); await sleep(800); if (await shown(a)) throw new Error('A da qayta ochilganda chiqdi'); // Qayta ochilganda ham
  }, a);
  await step('A yopiq xat yozsa ham tabrikda xat haqida gap yo‘q', async () => { // Xat qismi olib tashlangan
    await tab(a, 'us'); await a.click('[data-act=set][data-k=us][data-v=letters]'); await a.click('.fab'); // Xat formasi
    await a.fill('#f-title', 'Yangi yil kechasi oç'); await a.fill('#f-text', 'Sinov xati.'); await a.click('#f button[type=submit]'); // Xatni saqlash
    await txt(bp, '.letter-n', '1 ta yopiq xat', 15000); // Xat B ga yetib keldi (bosh sahifada, tabrik ortida)
    const t = await bp.evaluate(() => document.querySelector('#ny').innerText); if (/xat/i.test(t) || (await bp.$$('#ny button')).length !== 1) throw new Error('tabrikda xat qismi bor: ' + t); // Faqat tabrik va "Boşlaş"
  }, bp);
  await step('B: "Boşlaş" → tabrik yopiladi, bosh sahifa, qor to‘xtaydi', async () => { // Yopish
    await bp.click('#ny [data-act=nyclose]'); await bp.waitForSelector('#ny', { state: 'hidden' }); await bp.waitForSelector('.hero'); // Yopildi
    if ((await overflow(bp)) !== '') throw new Error('sahifa surilmaydi: ' + (await overflow(bp))); if (await flakes(bp)) throw new Error('qor qoldi'); // Sahifa yana suriladi, qor to'xtadi
  }, bp);
  await step('Bo‘limlar almashganda tabrik qayta chiqmaydi', async () => { // Bir ochilishda bir marta
    await tab(bp, 'home'); await tab(bp, 'wishes'); await tab(bp, 'home'); await sleep(500); if (await shown(bp)) throw new Error('qayta chiqdi'); // Chiqmasligi kerak
  }, bp);
  await step('Fondan qaytganda chiqmaydi (1 soatdan keyin ham) — faqat qayta ochilganda', async () => { // Ilovaga qaytish
    await vis(bp, 'hidden'); await bp.clock.setFixedTime(T('2026-12-31T22:00:00+05:00')); await vis(bp, 'visible'); await sleep(800); if (await shown(bp)) throw new Error('fondan qaytganda chiqdi'); // 1 soatlik tanaffus
  }, bp);
  await step('Qayta ochilganda yana chiqadi; Esc bilan yopiladi', async () => { // Yangi ochilish
    await bp.clock.setFixedTime(DEC31); await reopen(bp); if (!(await shown(bp))) throw new Error('chiqmadi'); // Qayta ochish
    await bp.waitForSelector('#ny [data-act=nyclose]'); await bp.keyboard.press('Escape'); await bp.waitForSelector('#ny', { state: 'hidden' }); // Esc
  }, bp);
  await step('2-yanvar 23:59 da chiqadi, 3-yanvar 00:00 dan chiqmaydi', async () => { // Muddat
    await bp.clock.setFixedTime(T('2027-01-02T23:59:00+05:00')); await reopen(bp); if (!(await shown(bp))) throw new Error('2-yanvarda chiqmadi'); // Oxirgi kun
    await bp.waitForSelector('#ny [data-act=nyclose]'); await bp.click('#ny [data-act=nyclose]'); await bp.waitForSelector('#ny', { state: 'hidden' }); // Yopish
    await bp.clock.setFixedTime(T('2027-01-03T00:00:05+05:00')); await reopen(bp); await sleep(1500); if (await shown(bp)) throw new Error('3-yanvarda chiqdi'); // Muddat tugadi
  }, bp);
  await step('PIN qulfi: tabrik qulf ortida, qulf ochilgach ko‘rinadi; yurakchalar tabrikdan keyin', async () => { // Qulf va yubiley bilan
    await bp.clock.setFixedTime(DEC31); await reopen(bp); await bp.waitForSelector('#ny [data-act=nyclose]'); await bp.click('#ny [data-act=nyclose]'); await bp.waitForSelector('#ny', { state: 'hidden' }); // Odatiy holat
    await bp.click('header [data-act=settings]'); await bp.fill('#s-pin', '1234'); await bp.click('#pinf button'); await bp.waitForSelector('[data-act=pindel]'); // PIN o'rnatish
    await bp.fill('#s-st', await dayIso(bp, -100)); await bp.locator('#s-st').dispatchEvent('change'); await txt(bp, '#toast', 'Saqlandi'); await closeSheet(bp); // Bugun 100 kunlik yubiley
    await sleep(300); await bp.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('oisa-ann-')).forEach(k => localStorage.removeItem(k))); // Yurakchalar belgisini tozalash
    await bp.reload(); await bp.waitForSelector('#lock:not([hidden])', { timeout: 20000 }); await bp.waitForSelector('.hero', { timeout: 20000 }); // Qulf ekrani
    const under = await bp.evaluate(() => !document.querySelector('#ny').hidden && +getComputedStyle(document.querySelector('#lock')).zIndex > +getComputedStyle(document.querySelector('#ny')).zIndex); if (!under) throw new Error('tabrik qulf ortida emas'); // Qulf ustida turadi
    for (const k of '1234') await bp.click(`[data-act=key][data-v="${k}"]`); await bp.waitForSelector('#lock', { state: 'hidden' }); // Qulfni ochish
    if (!(await shown(bp))) throw new Error('qulfdan keyin tabrik yo‘q'); await sleep(900); if (await confCount(bp)) throw new Error('yurakchalar tabrik ostida uchdi'); // Avval tabrik
    await bp.click('#ny [data-act=nyclose]'); await bp.waitForSelector('#ny', { state: 'hidden' }); await bp.waitForSelector('.conf i', { timeout: 3000 }); // Keyin yurakchalar
  }, bp);
  await step('Joylashuv yoqilgan: ruxsat so‘rovi va xabar tabrik ustiga chiqmaydi, yopilgach davom etadi', async () => { // Birinchi ekranni hech narsa buzmasin
    const E = await mkCtx(b, 'E', {}, DEC31), e = E.page; // Yangi telefon
    await e.addInitScript(() => { window.__geo = []; Geolocation.prototype.watchPosition = (ok, bad) => { const n = document.querySelector('#ny'); window.__geo.push(!!n && !n.hidden); setTimeout(() => bad({ code: window.__deny ? 1 : 2 }), 50); return 1; }; }); // Joylashuv so'ralgan payt tabrik ochiqmidi (javob: hali aniqlanmadi)
    const geo = () => e.evaluate(() => window.__geo), wait = () => e.waitForFunction(() => window.__geo.length > 0, null, { timeout: 5000 }); // So'rovlar ro'yxati va birinchisini kutish
    await enter(e, 'oisa@test.uz', 'b'); await e.waitForSelector('#ny [data-act=nyclose]'); await e.click('#ny [data-act=nyclose]'); await e.waitForSelector('#ny', { state: 'hidden' }); // Kirish
    await tab(e, 'us'); await e.click('[data-act=set][data-k=us][data-v=loc]'); await e.click('.tog'); await e.waitForSelector('.tog[aria-checked=true]'); await wait(); const n1 = (await geo()).length; if (n1 !== 1) throw new Error('yoqilganda so‘rovlar: ' + n1); // Yoqish: bitta so'rov
    await reopen(e); await sleep(1500); if (!(await shown(e))) throw new Error('tabrik yo‘q'); if ((await geo()).length) throw new Error('so‘rov tabrik ustida chiqdi'); // Tabrik turganda so'ralmaydi
    await vis(e, 'hidden'); await vis(e, 'visible'); await sleep(400); if ((await geo()).length) throw new Error('fondan qaytganda tabrik ustida chiqdi'); // Fondan qaytganda ham
    if (await e.evaluate(() => document.querySelector('#toast').classList.contains('on'))) throw new Error('tabrik ustida xabar bor'); // Xabar ham yo'q
    await e.click('#ny [data-act=nyclose]'); await wait(); if ((await geo()).join() !== 'false') throw new Error('yopilgach: ' + (await geo()).join()); // Yopilgach bir marta so'raldi
    await e.clock.setFixedTime(T('2027-01-05T10:00:00+05:00')); await reopen(e); await wait(); if ((await geo()).join() !== 'false') throw new Error('oddiy ochilishda: ' + (await geo()).join()); // Tabriksiz ochilishda ham o'zi davom etadi
    await tab(e, 'us'); await e.click('[data-act=set][data-k=us][data-v=loc]'); await e.click('.tog[aria-checked=true]'); await e.waitForSelector('.tog[aria-checked=false]'); await sleep(400); await E.ctx.close(); // Tozalash: o'chirish
  }, bp);
  await step('"Harakatni kamaytirish": tabrik bor, qor yo‘q', async () => { // Reduced motion
    const D = await mkCtx(b, 'D', { reducedMotion: 'reduce' }, DEC31); const d = D.page; await enter(d, 'oisa@test.uz', 'b'); // Yangi telefon
    if (!(await shown(d))) throw new Error('chiqmadi'); await d.waitForSelector('#ny [data-act=nyclose]'); if (await flakes(d)) throw new Error('qor bor'); // Tabrik bor, qor yo'q
    await d.click('#ny [data-act=nyclose]'); await d.waitForSelector('#ny', { state: 'hidden' }); await D.ctx.close(); // Yopildi
  }, bp);

  await step('Sahifada kod xatosi yo‘q', async () => { const pe = errs.filter(e => /pageerror/.test(e)); if (pe.length) throw new Error(pe.join(' | ')); }); // Xatolar
  await step('Tabrik ekranlarida eski alifbo yo‘q', async () => { if (old.size) throw new Error([...old].join(', ')); }); // Alifbo

  await b.close(); // Brauzerni yopish
  const f = res.filter(r => r[0] === 'FAIL'); console.log(`\nNATIJA: ${res.length - f.length}/${res.length} o'tdi`); f.forEach(r => console.log('  ✗', r[1], '→', r[2])); // Yakun
  console.log('Konsol xatolari:', errs.length ? '\n  ' + errs.join('\n  ') : 'yo‘q'); // Konsol
  process.exit(f.length ? 1 : 0); // Natija kodi
})(); // Asosiy jarayon tugadi
