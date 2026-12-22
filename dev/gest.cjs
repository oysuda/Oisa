// Oişa: o'chirilganni qaytarish, rasmlarni yonga surish va oynani pastga tortib yopish sinovlari (barmoq harakatlari brauzerning o'z teginish hodisalari bilan)
const { chromium } = require('playwright'); // Brauzer
const FSP = Number(process.env.FS_PORT || 8080), URL = `http://127.0.0.1:${process.env.SITE_PORT || 5173}/`, PASS = 'parol123'; // Firestore porti, sayt manzili va sinov paroli
const FS = `http://127.0.0.1:${FSP}/v1/projects/demo-oisa/databases/(default)/documents/`, H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }; // Firestore emulator REST manzili va egasi nomidan ruxsat
const res = [], errs = []; // Natijalar va konsol xatolari
const sleep = ms => new Promise(r => setTimeout(r, ms)); // Kutish

const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null; // Faqat ayrim qadamlarni yurgizish (masalan: ONLY=rasm node gest.cjs)
async function step(name, fn, page) { // Bitta sinov qadami
  if (ONLY && !ONLY.test(name)) return; // Bu safar kerak emas
  try { const i = await fn(); res.push(['PASS', name]); console.log('PASS', name + (i ? `: ${i}` : '')); } // Muvaffaqiyat
  catch (e) { res.push(['FAIL', name, e.message.split('\n')[0]]); console.log('FAIL', name, '→', e.message.split('\n')[0]); if (page) await page.screenshot({ path: __dirname + '/shots/fail-gest-' + name.replace(/\W+/g, '_').slice(0, 60) + '.png' }).catch(() => {}); } // Xato
} // step tugadi
const must = (ok, msg) => { if (!ok) throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg)); }; // Shart bajarilmasa — xato
const txt = (p, sel, t, timeout = 10000) => p.waitForFunction(([s, x]) => [...document.querySelectorAll(s)].some(e => e.textContent.includes(x)), [sel, t], { timeout }); // Matn paydo bo'lishini kutish
const noTxt = (p, sel, t, timeout = 10000) => p.waitForFunction(([s, x]) => ![...document.querySelectorAll(s)].some(e => e.textContent.includes(x)), [sel, t], { timeout }); // Matn yo'qolishini kutish
const tab = (p, t) => p.click(`.tabs button[data-tab=${t}]`); // Pastki menyu
const opened = p => p.waitForFunction(() => document.querySelector('#gate')?.hidden && document.querySelector('#vw'), null, { timeout: 20000 }); // Sayt ochilishini kutish
const shut = p => p.waitForSelector('#sheet', { state: 'hidden', timeout: 5000 }); // Oyna yopilishini kutish
const go = async (p, t) => { if (await p.isVisible('#dlg')) await p.click('#dlgn'); if (await p.isVisible('#sheet')) { await p.click('#sheet .x'); await shut(p); } await tab(p, t); }; // Toza holatda bo'limga o'tish (oldingi qadam yarmida qolgan bo'lsa ham)

// ---------- Baza bilan to'g'ridan-to'g'ri ishlash (REST) ----------
const val = v => (typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(val) } } : { stringValue: String(v) }); // Qiymatni Firestore ko'rinishiga aylantirish
const put = async (path, o) => { const r = await fetch(FS + path, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)])) }) }); must(r.ok, `baza: ${path} ${r.status}`); }; // Hujjat yozish
const has = async path => (await fetch(FS + path, { headers: H })).status === 200; // Hujjat bormi
const goneIn = async (path, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (!(await has(path))) return Date.now() - t; await sleep(100); } throw new Error(`${path} ${ms} ms da o'chmadi`); }; // Hujjat o'chishini kutish: necha ms da
const item = (id, type, title, more = {}) => put('items/' + id, { type, by: 'a', at: Date.now() - 60000, upd: Date.now() - 60000, title, ...more }); // Yozuv qo'shish

// ---------- Barmoq ----------
const touch = (c, type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }); // Bitta teginish hodisasi
async function drag(c, x0, y0, x1, y1, o = {}) { // Barmoqni surish: ms — davomiyligi, hold — oxirida to'xtab turish, stay — barmoq olinmaydi
  const n = Math.max(2, Math.round((o.ms || 240) / 16)); await touch(c, 'touchStart', [[x0, y0]]); // Tegdi
  for (let i = 1; i <= n; i++) { await touch(c, 'touchMove', [[x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]]); await sleep(12); } // Surildi
  if (o.hold) await sleep(o.hold); if (!o.stay) await touch(c, 'touchEnd', []); // To'xtadi va ko'tarildi
} // drag tugadi
const state = p => p.evaluate(() => { const s = document.querySelector('#sheet'), c = document.querySelector('.sh-card'), b = document.querySelector('#shc'); return { yopiq: s.hidden, y: Math.round(new DOMMatrix(getComputedStyle(c).transform).m42), fon: +(+getComputedStyle(s.querySelector('.sh-bg')).opacity).toFixed(2), ich: Math.round(b.scrollTop), tepa: Math.round(c.getBoundingClientRect().top), fokus: document.activeElement.id }; }); // Oynaning holati
const ready = async p => { await p.waitForSelector('#sheet.in'); return state(p); }; // Oyna to'liq ochilishini kutish
const VIS = () => { let v = 'visible'; Object.defineProperty(document, 'visibilityState', { get: () => v }); window.__vis = x => { v = x; document.dispatchEvent(new Event('visibilitychange')); }; localStorage.setItem('oisa-inst', '1'); }; // Fonga o'tishni taqlid qilish; "o'rnating" eslatmasi chiqmasin

(async () => { // Asosiy jarayon
  const b = await chromium.launch(), mk = async ctx => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::ERR|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); }); return { p, c: await ctx.newCDPSession(p) }; }; // Brauzer va yangi sahifa (xatolar yig'iladi)
  const phone = async (who, role) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'uz-UZ', timezoneId: 'Asia/Tashkent' }); await ctx.addInitScript(VIS); const x = await mk(ctx), p = x.p; // Telefon taqlidi
    await p.goto(URL); await p.waitForSelector('#login', { timeout: 20000 }); await p.fill('#l-email', who + '@test.uz'); await p.fill('#l-pass', PASS); await p.click('#l-btn'); await p.waitForSelector(`[data-act=role][data-v=${role}]:not([disabled])`, { timeout: 20000 }); await p.click(`[data-act=role][data-v=${role}]`); await opened(p); // Kirish
    if (await p.isVisible('#ny')) { await p.click('[data-act=nyclose]'); await p.waitForSelector('#ny', { state: 'hidden' }); } return { ctx, ...x }; }; // Yangi yil tabrigi chiqsa — yopish
  const A = await phone('yigit', 'a'), B = await phone('oisa', 'b'); let a = A.p, ac = A.c; const bp = B.p; // Ikki telefon
  const pic = (w, h, col) => a.evaluate(([w, h, col]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.arc(w / 2, h / 2, h / 6, 0, 7); g.fill(); return c.toDataURL('image/jpeg', 0.8); }, [w, h, col]); // Rasm yasash
  const photo = async (id, w, h, col) => put('photos/' + id, { d: await pic(w, h, col), by: 'a', at: Date.now() }); // Rasmni bazaga qo'yish
  await photo('r1', 1200, 800, '#b5452f'); await photo('r2', 900, 1200, '#2f6b5b'); await photo('r3', 1200, 400, '#7fa8d8'); await photo('r4', 1200, 900, '#a58'); await photo('k1', 800, 800, '#444'); // Yotiq, tik, ensiz va kvadrat rasmlar
  await item('mem', 'memory', 'Toğdagi kun', { date: '2026-12-10', photos: ['r1', 'r2', 'r3'] }); await item('kino', 'memory', 'Kino', { date: '2026-11-01', photos: ['k1'] }); await item('past', 'memory', 'Past albom', { date: '2026-12-15', photos: ['r1', 'r3', 'r4'] }); await item('yarim', 'memory', 'Yarim albom', { date: '2026-10-01', photos: ['r1', 'yoq1', 'r3'] }); // Xotiralar (oxirgisida bitta rasm bazada yo'q)
  for (const [id, t] of [['soat', 'Soat'], ['fon1', 'Fon sinovi'], ['olik1', 'Ölik sinovi'], ['olik2', 'Tahrir sinovi'], ['sherik', 'Şerik sinovi'], ['zax', 'Zaxira sinovi']]) await item(id, 'wish', t, { about: 'b', cat: 'Sovğalar', prio: 2 }); await item('chiq', 'wish', 'Çiqiş sinovi', { about: 'b', cat: 'Sovğalar', prio: 2, by: 'b' }); // Xohishlar
  await tab(bp, 'us'); await txt(bp, '.mem', 'Kino'); await tab(a, 'us'); await txt(a, '.mem', 'Yarim albom'); // Ikkalasida ham ko'rindi
  const kill = async (p, title) => { await p.locator('.rb', { hasText: title }).click(); await p.click('#f [data-act=del]'); await p.click('#dlgy'); await txt(p, '#toast.on', 'Öçirildi'); }; // Xohishni o'chirish
  const killMem = async (p, title) => { await p.locator('.mem', { hasText: title }).locator('[data-act=edit]').click(); await p.click('#f [data-act=del]'); await p.click('#dlgy'); await txt(p, '#toast.on', 'Öçirildi'); }; // Xotirani o'chirish
  const undoBtn = p => p.locator('#toast button'); // "Qaytariş" tugmasi

  // ---------- O'CHIRILGANNI QAYTARISH ----------
  let back = 0, imp = 0; // Qachon qaytarilgani va zaxiradan tiklangani (muddat boshqa qadamlar ketayotganda o'tadi)
  await step("Öçirilgan yozuv ekrandan darhol ketadi, bazada va şerikda turadi; Qaytariş — uç rasmi bilan joyiga qaytaradi", async () => { // Eng muhim holat
    await go(a, 'us'); await killMem(a, 'Toğdagi kun'); must(await a.locator('.mem', { hasText: 'Toğdagi kun' }).count() === 0, 'ekranda qoldi'); await sleep(700); // Ro'yxatdan ketdi
    must(await has('items/mem') && await has('photos/r1') && await has('photos/r3'), "bazadan darhol o'chib ketdi"); must(await bp.locator('.mem', { hasText: 'Toğdagi kun' }).count() === 1, "sherikda yo'qoldi"); // Bazada va sherikda turibdi
    const r = await undoBtn(a).boundingBox(); must(r.height >= 44 && r.width >= 44, r); await undoBtn(a).tap(); await txt(a, '#toast.on', 'Qaytarildi'); back = Date.now(); // Barmoq uchun yetarli tugma
    must(await a.evaluate(() => [...document.querySelectorAll('.mem')].find(e => e.textContent.includes('Toğdagi kun')).getAnimations({ subtree: true }).length > 0), 'qaytgan yozuv yoritilmadi'); await a.waitForFunction(() => [...document.querySelectorAll('.mem')].find(e => e.textContent.includes('Toğdagi kun'))?.querySelectorAll('.strip img.ok').length >= 1, null, { timeout: 5000 }); // Yoritildi, rasmi joyida
  }, a); // Qadam tugadi
  await step("Ketma-ket ikki öçiriş: birinçisi darhol, ikkinçisi 7 soniyadan keyin bazadan ham, şerikdan ham öçadi (rasmi va sovğa belgisi bilan)", async () => { // Muddat
    await go(a, 'wishes'); await a.locator('.row', { hasText: 'Soat' }).locator('[data-act=mark]').click(); await sleep(500); const uid = await a.evaluate(() => Object.keys(localStorage).find(k => /^oisa-role/.test(k)).replace(/^oisa-role-?/, '')); must(await has(`users/${uid}/marks/soat`), 'belgi yozilmadi'); // Sovg'a belgisi
    await kill(a, 'Soat'); await sleep(400); must(await has('items/soat'), "darhol o'chib ketdi"); await tab(a, 'us'); await killMem(a, 'Kino'); const t = Date.now(); const s1 = await goneIn('items/soat', 2500); await goneIn(`users/${uid}/marks/soat`, 1500); must(await has('items/kino'), "ikkinchisi ham o'chdi"); // Birinchisi endi butunlay o'chdi
    await goneIn('items/kino', 9000); const s2 = Date.now() - t; must(s2 > 6000, `juda erta: ${s2} ms`); await goneIn('photos/k1', 1500); await noTxt(bp, '.mem', 'Kino', 3000); await sleep(500); must(await undoBtn(a).count() === 0, "ko'rinmas tugma qoldi"); return `${s1} ms va ${(s2 / 1000).toFixed(1)} s`; // Ikkinchisi muddatida
  }, a); // Qadam tugadi
  await step("Qaytarilgan yozuv 7 soniyadan keyin ham joyida", async () => { must(back, 'qaytarilmagan'); await sleep(Math.max(0, back + 8500 - Date.now())); must(await has('items/mem') && await has('photos/r1') && await has('photos/r2') && await has('photos/r3'), "baribir o'chib ketdi"); }, a); // Taymer bekor bo'lgan
  await step("Ilova fonga ötsa, öçiriş darhol bajariladi va tugma yöqoladi", async () => { // iPhone fondagi ilovani to'xtatib qo'yadi
    await go(a, 'wishes'); await kill(a, 'Fon sinovi'); await a.evaluate(() => __vis('hidden')); const ms = await goneIn('items/fon1', 2500); await a.evaluate(() => __vis('visible')); await sleep(400); must(await undoBtn(a).count() === 0, 'tugma qoldi'); return ms + ' ms'; // Bazadan ketdi
  }, a); // Qadam tugadi
  const crash = async () => { ac.send('Page.crash').catch(() => {}); await sleep(200); await a.close(); ({ p: a, c: ac } = await mk(A.ctx)); }; // Ilovani majburan o'ldirish va yangi sahifa
  await step("Ilova tosatdan yopilib qolsa, öçiriş keyingi oçilişda oxiriga yetadi", async () => { // Hech narsa yozib ulgurmaydi
    await go(a, 'wishes'); await kill(a, 'Ölik sinovi'); await crash(); must(await has('items/olik1'), "o'lishdan oldin o'chgan: sinov noto'g'ri"); await a.goto(URL); await opened(a); const ms = await goneIn('items/olik1', 15000); await tab(a, 'wishes'); must(await a.locator('.rb', { hasText: 'Ölik sinovi' }).count() === 0, "ekranda ko'rindi"); // O'chdi
    await sleep(300); must(await a.evaluate(() => localStorage.getItem('oisa-gone')) === null, 'belgi qoldi'); return ms + ' ms'; // Eslab qolingan belgi tozalandi
  }, a); // Qadam tugadi
  await step("Ilova öçirilayotganda yopilib qolsa va şerik yozuvni özgartirsa — keyingi oçilişda u öçirilmaydi", async () => { // Uning o'zgarishi yo'qolmasin
    await go(a, 'wishes'); await kill(a, 'Tahrir sinovi'); await crash(); await put('items/olik2', { type: 'wish', by: 'a', at: Date.now() - 60000, upd: Date.now() + 5000, title: 'Tahrir sinovi 2', about: 'b', cat: 'Sovğalar', prio: 3 }); await a.goto(URL); await opened(a); await tab(a, 'wishes'); await txt(a, '.rt', 'Tahrir sinovi 2'); await sleep(1200); must(await has('items/olik2'), "o'chib ketdi"); must(await a.evaluate(() => localStorage.getItem('oisa-gone')) === null, 'belgi qoldi'); // Joyida
  }, a); // Qadam tugadi
  await step("Şu payt şerik ham öçirib yuborsa: Qaytariş buni töğri aytadi", async () => { // Ikki kishi bir vaqtda
    await go(a, 'wishes'); await kill(a, 'Şerik sinovi'); await fetch(FS + 'items/sherik', { method: 'DELETE', headers: H }); await sleep(700); await undoBtn(a).tap(); await txt(a, '#toast.on', 'allaqaçon öçirilgan'); must(await a.locator('.rb', { hasText: 'Şerik sinovi' }).count() === 0, "o'lik yozuv ko'rindi"); // To'g'ri xabar
  }, a); // Qadam tugadi
  await step("Öçirib, darhol zaxiradan tiklansa — yozuv qoladi (kutib turgan öçiriş unga tegmaydi)", async () => { // Import bilan to'qnashuv
    const copy = JSON.stringify({ app: 'oisa', v: 3, items: [{ id: 'zax', type: 'wish', by: 'a', at: Date.now() - 60000, upd: Date.now() - 60000, title: 'Zaxira sinovi', about: 'b', cat: 'Sovğalar', prio: 2 }] }); // Oldin olingan zaxira
    await go(a, 'wishes'); await kill(a, 'Zaxira sinovi'); await a.click('header [data-act=settings]'); await a.click('[data-act=imp]'); await a.fill('#impt', copy); await a.click('[data-act=doimp]'); await txt(a, '#toast.on', '1 ta yangi'); await txt(a, '.rt', 'Zaxira sinovi', 3000); imp = Date.now(); // Ro'yxatga qaytdi
  }, a); // Qadam tugadi

  // ---------- RASMLARNI YONGA SURISH ----------
  const gal = () => a.evaluate(() => { const g = document.querySelector('.gal'), n = g.children.length, w = g.children[1].offsetLeft - g.children[0].offsetLeft; return { rasm: +(g.scrollLeft / w).toFixed(2), nuqta: [...document.querySelectorAll('.phd i')].findIndex(d => d.classList.contains('on')), n, tayyor: g.querySelectorAll('img').length, alt: document.querySelector('#bigimg')?.alt }; }); // Lenta holati
  const at = async (k, msg) => { await sleep(750); const s = await gal(); must(s.rasm === k && s.nuqta === k, `${msg}: ${JSON.stringify(s)}`); }; // Lenta to'xtagach, aynan k-rasmdami
  await step("Rasmlar oynasi: oçilgaç balandligi sakramaydi (rasmlar hali xotirada bölmaganda ham)", async () => { // Uchinchi rasm ro'yxatda ko'rinmaydi, ya'ni hali yuklanmagan
    let h = []; for (let i = 0; i < 3 && h.length !== 1; i++) { await a.reload(); await opened(a); await tab(a, 'us'); await a.waitForSelector('.mem .strip img.ok'); await a.evaluate(() => { window.__h = []; const c = document.querySelector('.sh-card'), f = () => { if (!document.querySelector('#sheet').hidden) __h.push(c.offsetHeight); requestAnimationFrame(f); }; f(); }); // Har kadrda o'lchash (kompyuter band bo'lib qolsa, rasm 250 ms da ulgurmasligi mumkin: 3 urinish)
      await a.locator('.mem', { hasText: 'Past albom' }).locator('[data-act=photo]').first().click(); await ready(a); await sleep(700); h = [...new Set(await a.evaluate(() => __h))]; must((await gal()).tayyor === 3, await gal()); } // Uchala rasm tayyor
    must(h.length === 1, 'balandliklar: ' + h.join(', ')); return h[0] + ' px'; // Bitta balandlik
  }, a); // Qadam tugadi
  await step("Yonga suriş: har surişda bitta rasm (kuçli siltaşda ham), nuqtalar ergaşadi, çetida töxtaydi, oyna yopilmaydi", async () => { // Barmoq bilan
    await go(a, 'us'); await a.locator('.mem', { hasText: 'Toğdagi kun' }).locator('[data-act=photo]').first().click(); await ready(a); await at(0, 'boshi'); await drag(ac, 340, 450, 40, 456, { ms: 70 }); await at(1, 'siltashdan keyin'); await drag(ac, 320, 450, 80, 470); await at(2, 'uchinchisi'); await drag(ac, 320, 450, 80, 450); await at(2, 'chetida'); await drag(ac, 80, 450, 320, 430); await at(1, 'orqaga'); await drag(ac, 200, 450, 130, 452, { hold: 200 }); await at(1, 'ozgina surilsa qaytadi'); // Bittadan
    must(await a.evaluate(() => [...document.querySelectorAll('.bigp')].every(x => getComputedStyle(x).scrollSnapStop === 'always')), 'har rasmda to\'xtash qoidasi yo\'q'); // Siltash kuchi har xil bo'lgani uchun qoidaning o'zi ham tekshiriladi
    must(!(await state(a)).yopiq && (await state(a)).y === 0, await state(a)); await drag(ac, 200, 400, 206, 660, { hold: 120 }); await shut(a); // Rasm ustidan pastga tortilsa yopiladi
  }, a); // Qadam tugadi
  await step("Bosilgan rasm oçiladi: ikkinçisi bosilsa — ikkinçisi, nomi VoiceOver uçun raqami bilan", async () => { // To'g'ri rasmdan boshlash
    await go(a, 'us'); // "Biz" bo'limi
    await a.locator('.mem', { hasText: 'Toğdagi kun' }).locator('[data-act=photo]').nth(1).click(); await ready(a); await a.waitForSelector('#bigimg'); await at(1, 'ikkinchi'); const s = await gal(); must(s.alt === 'Toğdagi kun, 2/3', s); must(await a.locator('.gal[role=group][tabindex="0"]').count() === 1, 'nomsiz'); await a.keyboard.press('Escape'); await shut(a); // Nomi
  }, a); // Qadam tugadi
  await step('Yuklanmagan rasm: sababi yoziladi, "Qayta uriniş" aynan öşa rasmni oçadi, qolganlari körinadi', async () => { // Bitta rasm hali yetib kelmagan
    await go(a, 'us'); // "Biz" bo'limi
    await a.locator('.mem', { hasText: 'Yarim albom' }).locator('[data-act=photo]').first().click(); await ready(a); await txt(a, '.bigp', 'Rasm yuklanmadi'); must((await gal()).tayyor === 2, await gal()); const g = await a.locator('.gal').boundingBox(), y = g.y + g.height / 2; await drag(ac, 320, y, 80, y); await at(1, "yo'q rasm"); const h = (await state(a)).tepa; // Ikkitasi bor, bittasi yo'q
    await photo('yoq1', 900, 1200, '#734'); await a.click('.bigp [data-act=photo]'); await a.waitForFunction(() => document.querySelectorAll('.gal img').length === 3, null, { timeout: 8000 }); await at(1, 'qayta urinishdan keyin'); must(Math.abs((await state(a)).tepa - h) < 2, 'rasm kelganda oyna sakradi'); await a.keyboard.press('Escape'); await shut(a); // Endi hammasi bor
  }, a); // Qadam tugadi

  // ---------- OYNANI PASTGA TORTISH ----------
  await step("Tortiş: oyna barmoqqa ergaşadi va fon oçiladi; ozgina tortilsa qaytadi, yetarliça tortilsa yopiladi", async () => { // Asosiy harakat
    await go(a, 'home'); await a.click('.fab'); const s0 = await ready(a), y = s0.tepa + 140; must(s0.y === 0 && s0.fon === 1, s0); await drag(ac, 195, y, 195, y + 120, { hold: 150, stay: true }); const s1 = await state(a); must(s1.y > 95 && s1.y <= 120 && s1.fon < 0.95, s1); // Ergashdi
    await touch(ac, 'touchEnd', []); await sleep(400); const s2 = await state(a); must(!s2.yopiq && s2.y === 0 && s2.fon === 1, s2); await drag(ac, 195, y, 195, y + 230, { hold: 150 }); await shut(a); // Qaytdi; keyin yopildi
    await a.click('.fab'); const s3 = await ready(a); must(s3.y === 0 && s3.fon === 1 && s3.tepa === s0.tepa, s3); // Keyingi safar toza ochildi
  }, a); // Qadam tugadi
  await step("Tez siltaş yopadi; bosiş, yonga yoki tepaga suriş va ikkinçi barmoq — yöq", async () => { // Tasodifan yopilib ketmasin
    await go(a, 'home'); await a.click('.fab'); const y = (await ready(a)).tepa + 140, keep = async m => { await sleep(420); const s = await state(a); must(!s.yopiq && s.y === 0 && s.fon === 1, m + ': ' + JSON.stringify(s)); }; await drag(ac, 120, y, 300, y + 40); await keep('yonga'); await drag(ac, 195, y + 100, 195, y - 60); await keep('tepaga'); // Boshqa harakatlar
    await drag(ac, 150, y, 150, y + 200, { stay: true }); await touch(ac, 'touchStart', [[150, y + 200], [260, y + 100]]); await touch(ac, 'touchEnd', []); await keep('ikkinchi barmoq'); await drag(ac, 195, y, 195, y + 200, { stay: true }); await touch(ac, 'touchCancel', []); await keep("qo'ng'iroq"); // Bekor bo'lgan harakat
    await drag(ac, 195, y, 195, y + 150, { ms: 60 }); await shut(a); await a.click('.fab'); await ready(a); await a.locator('#shc [data-act=add]').first().tap(); await a.waitForSelector('#f'); await a.click('#sheet .x'); await shut(a); // Siltash yopdi; oddiy bosish ishlaydi
  }, a); // Qadam tugadi
  await step("Içi surilgan oyna: örtasidan tortilsa matn suriladi, tutqiçidan tortilsa yopiladi", async () => { // Uzun sozlamalar
    await go(a, 'home'); await a.click('header [data-act=settings]'); await ready(a); await a.evaluate(() => { document.querySelector('#shc').scrollTop = 420; }); await sleep(200); const y = (await state(a)).tepa; await drag(ac, 40, y + 250, 40, y + 430, { hold: 200 }); await sleep(500); const s = await state(a); must(!s.yopiq && s.y === 0 && s.ich < 300 && s.ich > 100, s); // Faqat matn surildi
    await drag(ac, 195, y + 14, 195, y + 270, { hold: 150 }); await shut(a); // Tutqich
  }, a); // Qadam tugadi
  await step("Klaviatura oçiq bölsa: birinçi tortiş faqat uni yopadi, ikkinçisi oynani", async () => { // Qidiruv
    await go(a, 'home'); await a.click('header [data-act=search]'); await ready(a); await a.click('#q'); must((await state(a)).fokus === 'q', await state(a)); const y = (await state(a)).tepa + 200; await drag(ac, 195, y, 195, y + 260, { hold: 150 }); await sleep(400); const s = await state(a); must(!s.yopiq && s.y === 0 && s.fokus !== 'q', s); await drag(ac, 195, y, 195, y + 260, { hold: 150 }); await shut(a); // Avval klaviatura, keyin oyna
  }, a); // Qadam tugadi
  await step("Yozilgan matn bor forma: tez siltaş yopmaydi, uzoq tortilsa yopiladi va matn qoralamada qoladi", async () => { // Bexosdan yo'qotmaslik
    await go(a, 'wishes'); await a.click('.fab'); await ready(a); await a.fill('#f-title', 'Yarim yozuv'); await a.evaluate(() => document.activeElement.blur()); const y = (await state(a)).tepa + 14; await drag(ac, 195, y, 195, y + 150, { ms: 60 }); await sleep(420); const s = await state(a); must(!s.yopiq && s.y === 0, s); // Siltash yetmaydi
    await drag(ac, 195, y, 195, y + 260, { hold: 150 }); await shut(a); await txt(a, '#offn', 'Saqlanmagan yozuv bor'); await a.click('[data-act=draft]'); await ready(a); must(await a.inputValue('#f-title') === 'Yarim yozuv', 'matn yöq'); await a.click('.drf [data-act=drx]'); await sleep(200); // Qoralamadan qaytdi, tozalash
    const y2 = (await state(a)).tepa + 14; await drag(ac, 195, y2, 195, y2 + 150, { ms: 60 }); await shut(a); // Bo'sh formani siltash yopadi
  }, a); // Qadam tugadi
  await step("Yangi rasm qöşilgan forma: tortilsa avval söraladi", async () => { // Rasm qoralamaga sig'maydi
    await go(a, 'us'); await a.click('.fab'); await ready(a); const d = await pic(600, 400, '#a33'); await a.setInputFiles('#f-file', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(d.split(',')[1], 'base64') }); await a.waitForSelector('#ph img'); await sleep(500); const y = (await state(a)).tepa + 14; // Rasm tanlandi
    await drag(ac, 195, y, 195, y + 260, { hold: 150 }); await txt(a, '#dlgt', 'saqlanmaydi'); await a.click('#dlgn'); await sleep(350); const s = await state(a); must(!s.yopiq && s.y === 0 && await a.locator('#ph img').count() === 1, s); await drag(ac, 195, y, 195, y + 260, { hold: 150 }); await a.click('#dlgy'); await shut(a); // "Qoliş", keyin "Yopiş"
  }, a); // Qadam tugadi
  await step("Harakat kamaytirilgan telefonda: tortiş işlaydi, qaytiş va yopiliş animatsiyasiz", async () => { // iPhone sozlamasi
    await go(a, 'home'); await a.emulateMedia({ reducedMotion: 'reduce' }); await a.click('.fab'); const y = (await ready(a)).tepa + 140; await drag(ac, 195, y, 195, y + 100, { hold: 150 }); await sleep(40); const s = await state(a); must(!s.yopiq && s.y === 0, s); await drag(ac, 195, y, 195, y + 240, { hold: 150 }); await sleep(120); must((await state(a)).yopiq, 'darhol yopilmadi'); await a.emulateMedia({ reducedMotion: 'no-preference' }); // Darhol
  }, a); // Qadam tugadi
  await step("Zaxiradan tiklangan yozuv 7 soniyadan keyin ham joyida", async () => { must(imp, 'tiklanmagan'); await sleep(Math.max(0, imp + 8500 - Date.now())); await go(a, 'wishes'); must(await has('items/zax') && await a.locator('.rb', { hasText: 'Zaxira sinovi' }).count() === 1, "tiklangan yozuv o'chib ketdi"); }, a); // O'chirish unga tegmagan
  await step("Öçirib, darhol hisobdan çiqilsa ham öçiriş serverga yetib boradi", async () => { // Oxirgi lahza
    await go(bp, 'wishes'); await kill(bp, 'Çiqiş sinovi'); await bp.click('header [data-act=settings]'); await bp.click('.set [data-act=logout]'); await bp.click('#dlgy'); await bp.waitForSelector('#login', { timeout: 20000 }); must(!(await has('items/chiq')), 'bazada qoldi'); // Chiqqanda allaqachon o'chgan
  }, bp); // Qadam tugadi
  await step("Sahifada kod xatosi yo'q", async () => { must(!errs.length, errs.join(' | ')); }); // Xatolar

  await b.close(); const f = res.filter(r => r[0] === 'FAIL'); console.log(`\nNATIJA: ${res.length - f.length}/${res.length} o'tdi`); f.forEach(r => console.log('  ✗', r[1], '→', r[2])); // Yakun
  process.exit(f.length ? 1 : 0); // Natija kodi
})(); // Asosiy jarayon tugadi
