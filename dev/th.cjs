// Oişa: fasl va bayram mavzularini sinash (Firebase emulator + Playwright)
const { chromium } = require('playwright'); // Brauzer
const fs = require('fs'); // Fayllar
const URL = `http://127.0.0.1:${process.env.SITE_PORT || 5173}/`; // Sayt manzili
const SH = __dirname + '/shots/'; // Rasmlar papkasi
const PASS = 'parol123'; // Sinov paroli
const res = [], errs = []; // Natijalar va konsol xatolari
const sleep = ms => new Promise(r => setTimeout(r, ms)); // Kutish
fs.mkdirSync(SH, { recursive: true }); // Rasmlar papkasini yaratish
const T = s => new Date(s.length === 10 ? s + 'T12:00:00+05:00' : s); // Sana (faqat kun berilsa — Toshkent vaqti bilan tush payti)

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
const thOf = p => p.evaluate(() => document.documentElement.dataset.th); // Hozirgi mavzu
const count = (p, sel) => p.evaluate(s => document.querySelectorAll(s).length, sel); // Elementlar soni
const colors = p => p.evaluate(() => { const r = document.documentElement, x = document.createElement('i'); x.style.color = getComputedStyle(r).getPropertyValue('--hb').trim() || 'red'; document.body.appendChild(x); const hb = getComputedStyle(x).color; x.remove(); return { hb, top: getComputedStyle(document.querySelector('.top')).backgroundColor, meta: document.querySelector('meta[name=theme-color]').content, hbRaw: getComputedStyle(r).getPropertyValue('--hb').trim() }; }); // Mavzu rangi, yuqori panel rangi va telefon paneli rangi

async function mkCtx(b, label, extra = {}, time = null) { // Telefon taqlidi (kerak bo'lsa, soxta vaqt bilan)
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'uz-UZ', timezoneId: 'Asia/Tashkent', ...extra }); // Kontekst (Toshkent vaqti)
  await ctx.route(/openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' })); // Xarita kerak emas
  const page = await ctx.newPage(); // Sahifa
  if (time) await page.clock.setFixedTime(time); // Telefon soatini belgilangan vaqtga qo'yish (taymerlar odatdagidek ishlaydi)
  page.on('console', m => { if (m.type() === 'error') errs.push(`[${label}] ${m.text()}`); }); // Konsol xatolari
  page.on('pageerror', e => errs.push(`[${label}] pageerror ${e.message}`)); // Kod xatolari
  return { ctx, page }; // Natija
} // mkCtx tugadi
async function skipNy(p) { if (await p.isVisible('#ny')) { await p.click('#ny [data-act=nyclose]'); await p.waitForSelector('#ny', { state: 'hidden' }); } } // Yangi yil tabrigi chiqsa, yopish
async function enter(p, email, role) { // Kirish va rol tanlash
  await p.goto(URL); await p.waitForSelector('#login', { timeout: 20000 }); // Kirish oynasi
  await p.fill('#l-email', email); await p.fill('#l-pass', PASS); await p.click('#l-btn'); // Ma'lumotlar
  const r = await Promise.race([p.waitForSelector(`[data-act=role][data-v=${role}]:not([disabled])`, { timeout: 20000 }).then(() => 'role', () => 'x'), p.waitForSelector('.hero', { timeout: 20000 }).then(() => 'home', () => 'x')]); // Rol so'raladimi yoki darhol kiradimi
  if (r === 'role') await p.click(`[data-act=role][data-v=${role}]`); // Rol tanlash
  await p.waitForSelector('#gate', { state: 'hidden', timeout: 20000 }); await p.waitForSelector('.hero'); await skipNy(p); // Bosh sahifa
} // enter tugadi
async function at(p, when) { // Telefon soatini o'zgartirib, ilovani qayta ochish
  await p.clock.setFixedTime(T(when)); await p.reload(); await p.waitForSelector('.hero', { timeout: 20000 }); await skipNy(p); await sleep(300); // Bosh sahifa chizildi
} // at tugadi
async function expectTheme(p, th, parts, orn) { // Mavzu, zarrachalar soni va bezakni tekshirish
  const got = await thOf(p); if (got !== th) throw new Error(`mavzu: ${got}, kutilgan: ${th}`); // Mavzu nomi
  for (const [k, n] of Object.entries(parts)) { const c = await count(p, `.hero .fx-p .p-${k}`); if (c !== n) throw new Error(`${k}: ${c} ta, kutilgan ${n}`); } // Har tur zarrachalar soni
  if (orn && !(await count(p, `.hero .fx ${orn}`))) throw new Error('bezak yo‘q: ' + orn); // Doimiy bezak
  const c = await colors(p); if (c.top !== c.hb) throw new Error(`yuqori panel ${c.top}, mavzu rangi ${c.hb}`); if (c.meta !== c.hbRaw) throw new Error(`theme-color ${c.meta}, kutilgan ${c.hbRaw}`); // Panel va telefon paneli mavzu rangida
} // expectTheme tugadi

(async () => { // Asosiy jarayon
  const b = await chromium.launch(); // Brauzer
  const A = await mkCtx(b, 'A', {}, T('2026-12-16')); const a = A.page; // Yigit telefoni: 16-dekabr

  await step('A kiradi: 16-dekabr — qish mavzusi (18 ta qor, qor yulduzi)', async () => { // Bugungi holat
    await enter(a, 'yigit@test.uz', 'a'); await expectTheme(a, 'winter', { snow: 18 }, '.o-flake'); // Qish
  }, a);
  await step('Boshqa bo‘limda yuqori panel odatdagi qizil, bezak yo‘q', async () => { // Mavzu faqat bosh sahifada
    await tab(a, 'wishes'); await sleep(200); const c = await colors(a); // Xohishlar bo'limi
    if (c.top !== 'rgb(122, 14, 34)' || c.meta !== '#7a0e22') throw new Error(`panel ${c.top}, theme-color ${c.meta}`); if (await count(a, '.fx')) throw new Error('bezak qoldi'); // Odatdagi rang
    await tab(a, 'home'); await a.waitForSelector('.hero .fx'); const d = await colors(a); if (d.top !== d.hb) throw new Error('bosh sahifada panel mavzu rangida emas'); // Qaytganda yana mavzu
  }, a);
  await step('Qayta chizilganda zarrachalar joyidan sakramaydi', async () => { // Doimiy harakat uzilmasin
    const r = await a.evaluate(() => { // Bitta vazifa ichida: o'lchash → qayta chizish → yana o'lchash
      const pos = () => [...document.querySelectorAll('.hero .fx-p i')].map(e => ({ l: e.style.left, y: new DOMMatrix(getComputedStyle(e).transform).m42 })); // Joyi va pastga siljishi
      const p1 = pos(); document.querySelector('.tabs button[data-tab=wishes]').click(); document.querySelector('.tabs button[data-tab=home]').click(); const p2 = pos(); // Bo'lim almashib qaytadi (ekran butunlay qayta chiziladi)
      const H = document.querySelector('.hero .fx-p').offsetHeight; // Blok balandligi
      return { n: p1.length, same: p1.length === p2.length && p1.every((x, i) => x.l === p2[i].l), dy: Math.max(0, ...p1.map((x, i) => Math.abs(x.y - p2[i].y)).filter(d => d < H)) }; // Natija (aynan shu lahzada pastga yetib, yana tepadan boshlagan zarracha hisobga olinmaydi)
    }); // evaluate tugadi
    if (!r.n || !r.same || r.dy > 4) throw new Error(JSON.stringify(r)); // Joylar bir xil, siljish 4px dan kam
  }, a);

  const cases = [ // Har bir mavzu o'z kunida
    ['2026-12-31', 'newyear', { snow: 20 }, '.o-swag .o-bl'], ['2027-02-14', 'feb14', { heart: 11 }, null], ['2027-03-08', 'mar8', { puff: 12 }, '.o-twig'], // Yangi yil, 14-fevral, 8-mart
    ['2027-03-10', 'hayit', { star: 16 }, '.o-moon'], ['2027-03-21', 'navruz', { bloom: 6, gleaf: 6 }, '.o-sun'], ['2027-04-15', 'spring', { petal: 10, bloom: 4 }, '.o-twig'], // Hayit, Navro'z, bahor
    ['2027-07-15', 'summer', { glint: 16 }, '.o-sun'], ['2027-10-15', 'autumn', { leaf: 12 }, null] // Yoz, kuz
  ]; // cases tugadi
  for (const [d, th, parts, orn] of cases) await step(`${d}: ${th} mavzusi`, async () => { // Har bir sana
    await at(a, d); await expectTheme(a, th, parts, orn); // Tekshirish
    const h = await a.evaluate(() => Math.ceil(document.querySelector('.hero').getBoundingClientRect().bottom) + 12); await a.screenshot({ path: SH + `th-${th}.png`, clip: { x: 0, y: 0, width: 390, height: h } }); // Bosh blok rasmi
  }, a);

  const B = await mkCtx(b, 'B', {}, T('2027-07-15')); const bp = B.page; // Uning telefoni: 15-iyul
  await step('Tug‘ilgan kun: sozlamada kiritiladi — ikkalasida ham bayram bezagi', async () => { // Yangi sozlama
    await at(a, '2027-07-15'); await a.click('header [data-act=settings]'); await txt(a, '#sheet label span', 'Qizning tuğilgan kuni'); await scan(a, 'sozlamalar'); // Sozlamalar oynasi
    await a.fill('#s-bd', '2001-07-15'); await a.locator('#s-bd').dispatchEvent('change'); await txt(a, '#toast', 'Saqlandi'); await closeSheet(a); // Sanani saqlash
    await expectTheme(a, 'bday', { conf: 16, ball: 3 }, '.o-swag .o-fl'); // Bayram bezagi
    const pt = await a.evaluate(() => getComputedStyle(document.querySelector('.hero')).paddingTop); if (pt !== '38px') throw new Error('bayroqchalar uchun joy yo‘q: ' + pt); // Tepada joy
    const h = await a.evaluate(() => Math.ceil(document.querySelector('.hero').getBoundingClientRect().bottom) + 12); await a.screenshot({ path: SH + 'th-bday.png', clip: { x: 0, y: 0, width: 390, height: h } }); // Rasm
    await enter(bp, 'oisa@test.uz', 'b'); await bp.waitForFunction(() => document.documentElement.dataset.th === 'bday', null, { timeout: 15000 }); // U ham ko'radi
  }, a);
  await step('Sana saqlangan; o‘chirilsa — ikkalasida oddiy fasl', async () => { // Sozlamani olib tashlash
    await a.click('header [data-act=settings]'); const v = await a.inputValue('#s-bd'); if (v !== '2001-07-15') throw new Error('saqlanmagan: ' + v); // Qayta ochilganda qiymat bor
    await a.fill('#s-bd', ''); await a.locator('#s-bd').dispatchEvent('change'); await txt(a, '#toast', 'Saqlandi'); await closeSheet(a); // O'chirish
    if ((await thOf(a)) !== 'summer') throw new Error('A: ' + (await thOf(a))); await bp.waitForFunction(() => document.documentElement.dataset.th === 'summer', null, { timeout: 15000 }); // Ikkalasida yoz
  }, a);
  await step('Yarim tunda mavzu o‘zi almashadi (ilova ochiq turganda, 30 soniya ichida)', async () => { // Sahifa yangilanmasa ham
    await at(a, '2027-02-13T23:59:40+05:00'); if ((await thOf(a)) !== 'winter') throw new Error('13-fevral: ' + (await thOf(a))); // Kechasi — qish
    await a.clock.setFixedTime(T('2027-02-14T00:00:05+05:00')); await a.waitForFunction(() => document.documentElement.dataset.th === 'feb14', null, { timeout: 40000 }); // Yarim tundan keyin
    if ((await count(a, '.hero .fx-p .p-heart')) !== 11) throw new Error('yurakchalar yo‘q'); // Yangi zarrachalar
  }, a);
  await step('"Harakatni kamaytirish": zarrachalar yo‘q, rang va bezak bor', async () => { // Reduced motion
    const D = await mkCtx(b, 'D', { reducedMotion: 'reduce' }, T('2026-12-31')); const d = D.page; await enter(d, 'yigit@test.uz', 'a'); // Yangi telefon
    if ((await thOf(d)) !== 'newyear') throw new Error('mavzu: ' + (await thOf(d))); if (await count(d, '.fx-p')) throw new Error('zarrachalar bor'); // Harakat yo'q
    if ((await count(d, '.hero .o-swag .o-bl')) !== 12) throw new Error('chiroqlar yo‘q'); await D.ctx.close(); // Bezak bor
  }, a);
  await step('U uchun Yangi yil tabrigi ham joyida, yopilgach — Yangi yil mavzusi', async () => { // Oldingi xususiyat buzilmagan
    await bp.clock.setFixedTime(T('2026-12-31T21:00:00+05:00')); await bp.reload(); await bp.waitForSelector('.hero', { timeout: 20000 }); // 31-dekabr kechasi
    if (!(await bp.isVisible('#ny'))) throw new Error('tabrik chiqmadi'); await skipNy(bp); await expectTheme(bp, 'newyear', { snow: 20 }, '.o-swag .o-bl'); // Tabrik, keyin mavzu
  }, bp);

  await step('Sahifada kod xatosi yo‘q', async () => { const pe = errs.filter(e => /pageerror/.test(e)); if (pe.length) throw new Error(pe.join(' | ')); }); // Xatolar
  await step('Sozlamalarda eski alifbo yo‘q', async () => { if (old.size) throw new Error([...old].join(', ')); }); // Alifbo

  await b.close(); // Brauzerni yopish
  const f = res.filter(r => r[0] === 'FAIL'); console.log(`\nNATIJA: ${res.length - f.length}/${res.length} o'tdi`); f.forEach(r => console.log('  ✗', r[1], '→', r[2])); // Yakun
  console.log('Konsol xatolari:', errs.length ? '\n  ' + errs.join('\n  ') : 'yo‘q'); // Konsol
  process.exit(f.length ? 1 : 0); // Natija kodi
})(); // Asosiy jarayon tugadi
