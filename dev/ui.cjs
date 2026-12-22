// Oişa: yubiley hisoblagichini ikki telefonda sinash (Firebase emulator + Playwright)
const { chromium } = require('playwright'); // Brauzer
const fs = require('fs'); // Fayllar
const URL = `http://127.0.0.1:${process.env.SITE_PORT || 5173}/`; // Sayt manzili
const SH = __dirname + '/shots/'; // Rasmlar papkasi
const PASS = 'parol123'; // Sinov paroli
const res = [], errs = []; // Natijalar va konsol xatolari
const sleep = ms => new Promise(r => setTimeout(r, ms)); // Kutish
fs.mkdirSync(SH, { recursive: true }); // Rasmlar papkasini yaratish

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

async function mkCtx(b, label, extra = {}) { // Telefon taqlidi
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'uz-UZ', timezoneId: 'Asia/Tashkent', ...extra }); // Kontekst (Toshkent vaqti)
  await ctx.route(/openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' })); // Xarita kerak emas
  const page = await ctx.newPage(); // Sahifa
  page.on('console', m => { if (m.type() === 'error') errs.push(`[${label}] ${m.text()}`); }); // Konsol xatolari
  page.on('pageerror', e => errs.push(`[${label}] pageerror ${e.message}`)); // Kod xatolari
  return { ctx, page }; // Natija
} // mkCtx tugadi
async function enter(p, email, role) { // Kirish va rol tanlash
  await p.goto(URL); await p.waitForSelector('#login', { timeout: 20000 }); // Kirish oynasi
  await p.fill('#l-email', email); await p.fill('#l-pass', PASS); await p.click('#l-btn'); // Ma'lumotlar
  const r = await Promise.race([p.waitForSelector(`[data-act=role][data-v=${role}]:not([disabled])`, { timeout: 20000 }).then(() => 'role', () => 'x'), p.waitForSelector('.hero', { timeout: 20000 }).then(() => 'home', () => 'x')]); // Rol so'raladimi yoki darhol kiradimi
  if (r === 'role') { await p.click(`[data-act=role][data-v=${role}]`); } // Rol tanlash
  await p.waitForSelector('#gate', { state: 'hidden', timeout: 20000 }); await p.waitForSelector('.hero'); // Bosh sahifa
  if (await p.isVisible('#ny')) { await p.click('#ny [data-act=nyclose]'); await p.waitForSelector('#ny', { state: 'hidden' }); } // Yangi yil tabrigi chiqsa, yopish (u ny.cjs da sinaladi)
} // enter tugadi
async function setStart(p, v) { // Tanishgan kunni sozlamalarda o'zgartirish
  await p.click('header [data-act=settings]'); await p.waitForSelector('#s-st'); // Sozlamalar
  await p.fill('#s-st', v); await p.locator('#s-st').dispatchEvent('change'); // Yangi sana
  await txt(p, '#toast', 'Saqlandi'); await closeSheet(p); // Saqlandi va yopildi
} // setStart tugadi
const dayIso = (p, add) => p.evaluate(n => { const t = new Date(); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; }, add); // Telefondagi "bugun ± n kun"
const daysTo = (p, y, m, d) => p.evaluate(([y, m, d]) => { const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(y, m - 1, d) - t) / 864e5); }, [y, m, d]); // Sanagacha necha kun
const confCount = p => p.evaluate(() => document.querySelectorAll('.conf i').length); // Ekrandagi yurakchalar soni

(async () => { // Asosiy jarayon
  const b = await chromium.launch(); // Brauzer
  const A = await mkCtx(b, 'A'), B = await mkCtx(b, 'B', { colorScheme: 'dark' }); // Ikki telefon (B tungi rejimda)
  const a = A.page, bp = B.page; // Qisqa nomlar

  await step('A va B kiradi', async () => { await enter(a, 'yigit@test.uz', 'a'); await enter(bp, 'oisa@test.uz', 'b'); }, a); // Kirish

  await step("Sana yo'q: bosh sahifada yubiley qatori yo'q, sanalar sahifasida taklif", async () => { // Sana kiritilmagan holat
    if (await a.$('.ann')) throw new Error('sana yoʻq, lekin .ann bor'); // Qator chiqmasligi kerak
    await tab(a, 'plans'); await a.click('[data-act=set][data-k=plans][data-v=dates]'); // Muhim sanalar
    await txt(a, '.cd[data-act=settings]', 'Köriş uçun tanişgan kuningizni kiriting'); await scan(a, 'sanalar-bosh'); // Taklif qatori
    await a.click('.cd[data-act=settings]'); await a.waitForSelector('#s-st'); await closeSheet(a); await tab(a, 'home'); // Bosilganda sozlamalar ochiladi
  }, a);

  const d100 = await dayIso(a, -100); // Bugundan 100 kun oldin
  await step('Yubiley kuni: A da "Bugun — 100 kun!", tabrik kartasi va yurakchalar', async () => { // 100-kun
    await setStart(a, d100); // Sanani kiritish (oyna yopilgach yurakchalar)
    await txt(a, '.hero .ann.on', 'Bugun — 100 kun!'); await txt(a, '.annc .big', '100 kun birgamiz'); // Qator va karta
    await a.waitForSelector('.conf i', { timeout: 3000 }); const n = await confCount(a); if (n !== 14) throw new Error('yurakchalar soni ' + n); // Yurakchalar uchdi
    await sleep(1100); await a.screenshot({ path: SH + 'y1-bugun.png' }); // Rasm (yurakchalar havoda)
    await a.waitForSelector('.conf', { state: 'detached', timeout: 6000 }); // 4,3 soniyadan keyin olib tashlanadi
    await scan(a, 'bosh-yubiley'); // Alifbo
  }, a);
  await step('Yurakchalar kuniga bir marta: qayta chizilganda chiqmaydi', async () => { // Takrorlanmaydi
    const key = 'oisa-ann-' + (await dayIso(a, 0)); if ((await a.evaluate(k => localStorage.getItem(k), key)) !== '1') throw new Error('belgi saqlanmadi'); // Belgi bor
    await tab(a, 'wishes'); await tab(a, 'home'); await sleep(300); if (await confCount(a)) throw new Error('yurakchalar qayta chiqdi'); // Qayta chizish
    await a.reload(); await a.waitForSelector('.hero .ann.on', { timeout: 20000 }); await sleep(300); if (await confCount(a)) throw new Error('qayta ochilganda yana chiqdi'); // Qayta ochish
  }, a);
  await step('B (tungi rejim) ham yubileyni ko‘radi va unda ham yurakchalar bir marta chiqadi', async () => { // Umumiy sana
    await txt(bp, '.hero .ann.on', 'Bugun — 100 kun!', 15000); await txt(bp, '.annc .big', '100 kun birgamiz'); // B ekranida
    await bp.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('oisa-ann-')).forEach(k => localStorage.removeItem(k))); await tab(bp, 'wishes'); await tab(bp, 'home'); // B ning belgisini tozalab, qayta chizish
    await bp.waitForSelector('.conf i', { timeout: 3000 }); await sleep(1000); await bp.screenshot({ path: SH + 'y5-tungi.png' }); // B da ham yurakchalar
  }, bp);
  await step('Tabrik kartasidagi "Xat yoziş" xat formasini ochadi', async () => { // Karta tugmasi
    await a.click('.annc [data-act=add][data-type=letter]'); await a.waitForSelector('#f'); await txt(a, '#f h3', 'Yangi: yopiq xat'); await closeSheet(a); // Xat formasi
  }, a);
  await step('Yubileylar oynasi (100-kun): keyingilari va o‘tganlari', async () => { // Oyna
    await a.click('.hero .ann'); await txt(a, '#sheet h3', 'Yubileylar'); // Ochildi
    await txt(a, '#sheet', 'Birga: 3 oy'); await txt(a, '#sheet .annh', 'Keyingilari'); await txt(a, '#sheet .annh', 'Ötganlari'); // Sarlavhalar
    const up = await a.$$eval('#sheet .cd:not(.past)', e => e.map(x => x.innerText.replace(/\s+/g, ' '))); if (up.length !== 6 || !up[0].includes('Bugun') || !up[0].includes('100 kun')) throw new Error('keyingilari: ' + up.join(' | ')); // 6 ta, birinchisi bugun
    const past = await a.$$eval('#sheet .cd.past', e => e.map(x => x.innerText.replace(/\s+/g, ' '))); if (past.length !== 3 || !past[0].includes('3 oy')) throw new Error("o'tganlari: " + past.join(' | ')); // 3 oy, 2 oy, 1 oy
    await scan(a, 'oyna-100'); await closeSheet(a); // Alifbo va yopish
  }, a);

  await step('Oddiy kun (2024-02-14): "Keyingi yubiley: 3 yil · N kundan keyin"', async () => { // Odatdagi holat
    await setStart(a, '2024-02-14'); const n = await daysTo(a, 2027, 2, 14); // Sana va kutilgan kunlar
    await txt(a, '.hero .ann:not(.on)', `Keyingi yubiley: 3 yil · ${n} kundan keyin`); if (await a.$('.annc')) throw new Error('tabrik kartasi chiqmasligi kerak'); // Qator bor, karta yo'q
    await a.screenshot({ path: SH + 'y2-oddiy.png' }); await scan(a, 'bosh-oddiy'); // Rasm
    await txt(bp, '.hero .ann', `3 yil · ${n} kundan keyin`, 15000); // B ham ko'radi
  }, a);
  await step('Yubileylar oynasi (2024-02-14): 6 ta keyingi, 5 ta o‘tgan, davomiylik', async () => { // Oyna
    await a.click('.hero .ann'); await txt(a, '#sheet', 'Tanişgan kuningiz: 14-fevral, 2024'); // Ochildi
    const c = await a.$$eval('#sheet .cd', e => [e.filter(x => !x.classList.contains('past')).length, e.filter(x => x.classList.contains('past')).length]); if (c[0] !== 6 || c[1] !== 5) throw new Error('soni: ' + c); // 6 + 5
    const first = await a.$eval('#sheet .cd', e => e.innerText.replace(/\s+/g, ' ')); if (!/3 yil 14-fevral, 2027 · yakşanba/.test(first)) throw new Error('birinchi qator: ' + first); // 2027-02-14 — yakshanba
    await a.screenshot({ path: SH + 'y3-oyna.png' }); await scan(a, 'oyna-oddiy'); await closeSheet(a); // Rasm
  }, a);
  await step('Muhim sanalar sahifasida eng yaqin yubiley qatori', async () => { // Sanalar sahifasi
    await tab(a, 'plans'); await a.click('[data-act=set][data-k=plans][data-v=dates]'); const n = await daysTo(a, 2027, 2, 14); // Sahifa
    await txt(a, '.cd[data-act=ann]', 'Yubiley: 3 yil'); await txt(a, '.cd[data-act=ann] .n', String(n)); await a.screenshot({ path: SH + 'y4-sanalar.png' }); await scan(a, 'sanalar'); // Qator
    await a.click('.cd[data-act=ann]'); await txt(a, '#sheet h3', 'Yubileylar'); await closeSheet(a); await tab(a, 'home'); // Bosilganda oyna
  }, a);
  await step('Kelajakdagi sana xato hisoblanadi: kunlar va yubiley chiqmaydi', async () => { // Xato sana
    const tm = await dayIso(a, 5); await setStart(a, tm); // 5 kundan keyingi sana
    await a.waitForSelector('.hero .days button[data-act=settings]'); if (await a.$('.hero .ann')) throw new Error('kelajakdagi sana uchun yubiley chiqdi'); // Taklif tugmasi
    const max = await a.evaluate(() => { document.querySelector('header [data-act=settings]').click(); return new Promise(r => setTimeout(() => r(document.querySelector('#s-st').getAttribute('max')), 400)); }); // Kalendar cheklovi
    if (max !== (await dayIso(a, 0))) throw new Error('max: ' + max); await closeSheet(a); // Bugundan keyingi sana tanlanmaydi
  }, a);
  await step('PIN qulfi bilan: yurakchalar qulf ochilgandan keyin chiqadi', async () => { // PIN holati
    const C = await mkCtx(b, 'C'); const c = C.page; await enter(c, 'yigit@test.uz', 'a'); // Yangi telefon (toza xotira)
    await c.click('header [data-act=settings]'); await c.fill('#s-pin', '1234'); await c.click('#pinf button'); await c.waitForSelector('[data-act=pindel]'); await closeSheet(c); // PIN o'rnatish
    await setStart(c, d100); await sleep(300); await c.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('oisa-ann-')).forEach(k => localStorage.removeItem(k))); // Yubiley kuni, belgini tozalash
    await c.reload(); await c.waitForSelector('#lock:not([hidden])', { timeout: 20000 }); await sleep(800); if (await confCount(c)) throw new Error('qulf ortida yurakchalar chiqdi'); // Qulf turibdi
    for (const k of '1234') await c.click(`[data-act=key][data-v="${k}"]`); await c.waitForSelector('#lock', { state: 'hidden' }); // Qulfni ochish
    await c.waitForSelector('.conf i', { timeout: 3000 }); await C.ctx.close(); // Endi chiqdi
  }, a);
  await step('"Harakatni kamaytirish" yoqilganda yurakchalar chiqmaydi', async () => { // Reduced motion
    const D = await mkCtx(b, 'D', { reducedMotion: 'reduce' }); const d = D.page; await enter(d, 'oisa@test.uz', 'b'); // Yangi telefon
    await txt(d, '.hero .ann.on', 'Bugun — 100 kun!', 15000); await sleep(800); if (await confCount(d)) throw new Error('yurakchalar chiqdi'); await D.ctx.close(); // Faqat yozuv
  }, a);

  await step('Sahifada kod xatosi yo‘q', async () => { const pe = errs.filter(e => /pageerror/.test(e)); if (pe.length) throw new Error(pe.join(' | ')); }); // Xatolar
  await step('Yangi ekranlarda eski alifbo yo‘q', async () => { if (old.size) throw new Error([...old].join(', ')); }); // Alifbo

  await b.close(); // Brauzerni yopish
  const f = res.filter(r => r[0] === 'FAIL'); console.log(`\nNATIJA: ${res.length - f.length}/${res.length} o'tdi`); f.forEach(r => console.log('  ✗', r[1], '→', r[2])); // Yakun
  console.log('Konsol xatolari:', errs.length ? '\n  ' + errs.join('\n  ') : 'yo‘q'); // Konsol
  process.exit(f.length ? 1 : 0); // Natija kodi
})(); // Asosiy jarayon tugadi
