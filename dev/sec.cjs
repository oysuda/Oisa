// Oişa: xavfsizlik sinovlari (Firebase emulator + Playwright): rol, XSS, havolalar, zaxira, PIN qulf, iframe, CSP
const { chromium } = require('playwright'); // Brauzer
const fs = require('fs'); // Fayllar
const URL = `http://127.0.0.1:${process.env.SITE_PORT || 5173}/`; // Sayt manzili
const SH = __dirname + '/shots/'; // Rasmlar papkasi
const PASS = 'parol123'; // Sinov paroli
const FS = `http://127.0.0.1:${process.env.FS_PORT || 8080}/v1/projects/demo-oisa/databases/(default)/documents/`; // Firestore emulator REST manzili
const res = [], errs = []; // Natijalar va konsol xatolari
const sleep = ms => new Promise(r => setTimeout(r, ms)); // Kutish
fs.mkdirSync(SH, { recursive: true }); // Rasmlar papkasini yaratish

async function step(name, fn, page) { // Bitta sinov qadami
  try { await fn(); res.push(['PASS', name]); console.log('PASS', name); } // Muvaffaqiyat
  catch (e) { res.push(['FAIL', name, e.message.split('\n')[0]]); console.log('FAIL', name, '→', e.message.split('\n')[0]); if (page) await page.screenshot({ path: SH + 'fail-sec-' + name.replace(/\W+/g, '_') + '.png' }).catch(() => {}); } // Xato
} // step tugadi
const txt = (p, sel, t, timeout = 10000) => p.waitForFunction(([s, x]) => [...document.querySelectorAll(s)].some(e => e.textContent.includes(x)), [sel, t], { timeout }); // Matn paydo bo'lishini kutish
const tab = (p, t) => p.click(`.tabs button[data-tab=${t}]`); // Pastki menyu
const closeSheet = async p => { await p.click('#sheet .x'); await p.waitForSelector('#sheet', { state: 'hidden' }); }; // Oynani yopish va yopilishini kutish
const vis = (p, s) => p.evaluate(s => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s }); document.dispatchEvent(new Event('visibilitychange')); }, s); // Ilovani fonga yuborish yoki qaytarish (taqlid)
const inert = p => p.evaluate(() => document.querySelector('.app').inert); // Qulf ortidagi ekran "muzlatilgan"mi
const pin = async (p, code) => { for (const k of code) await p.click(`[data-act=key][data-v="${k}"]`); }; // PIN tugmalarini bosish

async function mkCtx(b, label) { // Telefon taqlidi (soat to'xtatilgan: vaqtni sinov o'zi suradi)
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'uz-UZ', timezoneId: 'Asia/Tashkent' }); // Kontekst
  await ctx.addInitScript(() => document.addEventListener('securitypolicyviolation', e => console.error(`CSP-BUZILISH ${e.violatedDirective} ${e.blockedURI}`))); // Xavfsizlik siyosati buzilsa — konsolga
  const page = await ctx.newPage(); // Sahifa
  await page.clock.setFixedTime(new Date()); // Soat to'xtaydi (taymerlar ishlayveradi)
  page.on('console', m => { if (m.type() === 'error') errs.push(`[${label}] ${m.text()}`); }); // Konsol xatolari
  page.on('pageerror', e => errs.push(`[${label}] pageerror ${e.message}`)); // Kod xatolari
  return { ctx, page }; // Natija
} // mkCtx tugadi

(async () => { // Asosiy jarayon
  const b = await chromium.launch(); // Brauzer
  const A = await mkCtx(b, 'A'), a = A.page; // Yigitning telefoni
  let alerts = 0; a.on('dialog', d => { alerts++; d.dismiss().catch(() => {}); }); // alert() chiqsa — XSS ishlagan bo'ladi

  // ---------- ROL: EMAILGA BOG'LANGAN ----------
  await step("Rol: boshqaning ismini tanlab bo'lmaydi, o'zinikini — bo'ladi", async () => { // Qoidalar rolni emaildan aniqlaydi
    await a.goto(URL); await a.waitForSelector('#login', { timeout: 20000 }); // Kirish oynasi
    await a.fill('#l-email', 'yigit@test.uz'); await a.fill('#l-pass', PASS); await a.click('#l-btn'); // Kirish
    await a.waitForSelector('[data-act=role][data-v=b]:not([disabled])', { timeout: 20000 }); // "Siz kimsiz?"
    await a.click('[data-act=role][data-v=b]'); await txt(a, '#toast', 'boşqa hisobga tegişli'); // Qizning ismi — rad etiladi
    if (await a.isHidden('#gate')) throw new Error("noto'g'ri rol bilan kirdi"); // Kirmasligi kerak
    await a.click('[data-act=role][data-v=a]'); await a.waitForSelector('#gate', { state: 'hidden', timeout: 15000 }); await a.waitForSelector('.hero'); // O'z ismi — kiradi
  }, a);

  // ---------- XSS VA HAVOLALAR ----------
  await step('XSS: sarlavhadagi HTML kod sifatida ishlamaydi', async () => { // Matn faqat matn bo'lib ko'rinadi
    await tab(a, 'wishes'); await a.click('.fab'); await a.fill('#f-title', '<img src=x onerror=alert(1)><script>alert(2)</script>'); await a.click('#f button[type=submit]'); // Zararli sarlavha
    await txt(a, '.rt', '<img src=x onerror'); await sleep(500); // Matn sifatida chiqdi
    const n = await a.evaluate(() => document.querySelectorAll('#main .rt img, #main .rt script').length); // HTML element bo'lib qolganmi
    if (n || alerts) throw new Error(`element: ${n}, alert: ${alerts}`); // Bo'lmasligi kerak
  }, a);
  await step("Havola: javascript: saqlanmaydi, http:// esa noreferrer bilan ko'rinadi", async () => { // Havola tekshiruvi
    await a.click('.fab'); await a.fill('#f-title', 'Havola sinovi'); await a.fill('#f-link', 'javascript:alert(1)'); await a.click('#f button[type=submit]'); // Xavfli havola
    await txt(a, '#toast', 'Havola notöğri'); if (await a.isHidden('#sheet')) throw new Error('forma yopilib, saqlandi'); // Saqlanmadi
    await a.fill('#f-link', 'http://example.com/sovga'); await a.click('#f button[type=submit]'); await a.waitForSelector('#sheet', { state: 'hidden' }); // Oddiy http havola
    const rel = await a.getAttribute('a[href="http://example.com/sovga"]', 'rel'); if (!/noopener/.test(rel || '') || !/noreferrer/.test(rel || '')) throw new Error('rel: ' + rel); // Ko'rinadi, xavfsiz ochiladi
  }, a);
  await step('Forma: uzunlik chegarasi (maxlength) bor', async () => { // Juda uzun matn kiritib bo'lmaydi
    await a.click('.fab'); const m = await a.evaluate(() => ['#f-title', '#f-note', '#f-link'].map(s => document.querySelector(s).maxLength)); await closeSheet(a); // Chegaralar
    if (m.join() !== '200,3000,1000') throw new Error(m.join()); // Kutilgan qiymatlar
  }, a);

  // ---------- ZAXIRADAN TIKLASH ----------
  await step("Zaxira: 520 ta yozuv yoziladi (bir necha to'plam), zararli maydon va ID tashlanadi", async () => { // Katta va buzilgan zaxira
    const items = Array.from({ length: 520 }, (_, i) => ({ id: 'imp' + i, type: 'wish', by: 'a', at: 1, upd: 1, about: 'b', cat: "Sovğalar", prio: 2, title: 'imp-' + i })); // 520 ta xohish
    items[0] = { ...items[0], hack: 'x', onclick: 'alert(1)', link: 'javascript:alert(1)', prio: 99 }; // Zararli maydonlar
    items.push({ id: '../evil', type: 'wish', title: 'yomon ID' }, { id: 'v1', type: 'virus', title: "yomon tur" }); // Yaroqsiz yozuvlar
    await a.click('header [data-act=settings]'); await a.click('[data-act=imp]'); // Tiklash oynasi
    await a.evaluate(j => { document.querySelector('#impt').value = j; }, JSON.stringify({ app: 'oisa', v: 3, items, photos: {}, marks: [] })); // Zaxira matni
    await a.click('[data-act=doimp]'); await txt(a, '#toast', '520 ta yangi', 20000); // Natija xabari
    const all = async () => { const out = []; let tok = ''; do { const r = await (await fetch(FS + 'items?pageSize=300' + (tok ? '&pageToken=' + tok : ''), { headers: { Authorization: 'Bearer owner' } })).json(); out.push(...(r.documents || [])); tok = r.nextPageToken; } while (tok); return out; }; // Barcha yozuvlar (sahifama-sahifa)
    let docs = []; for (let i = 0; i < 40; i++) { docs = (await all()).filter(d => /^imp-/.test(d.fields.title?.stringValue || '')); if (docs.length >= 520) break; await sleep(500); } // Bazaga yozilishini kutish
    if (docs.length !== 520) throw new Error('bazada: ' + docs.length); // Hammasi yozildi
    const d0 = docs.find(d => d.name.endsWith('/imp0')).fields; // Zararli yozuv
    if (d0.hack || d0.onclick || d0.link || d0.prio?.integerValue !== '3') throw new Error(JSON.stringify(d0)); // Tozalangan: faqat ma'lum maydonlar, muhimlik 1–3
  }, a);

  // ---------- ESKI YOZUVLAR ----------
  await step("Eski yozuv: notanish maydoni bo'lsa ham maxfiyga o'tadi va qaytadi", async () => { // Oldingi versiyalardan qolgan yozuv yangi qoidalarda ham ishlaydi
    const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }; // Qoidalarni chetlab o'tish (faqat emulyatorda): bazaga to'g'ridan-to'g'ri yozish
    const S = v => ({ stringValue: v }), N = v => ({ integerValue: String(v) }); // REST maydon ko'rinishlari
    const put = await fetch(FS + 'items/legacy1', { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { type: S('wish'), by: S('b'), at: N(1), upd: N(1), about: S('b'), cat: S('Sovğalar'), prio: N(2), title: S('Eski yozuv'), hack: S('x'), v1old: { booleanValue: true } } }) }); // Notanish maydonli eski yozuv
    if (!put.ok) throw new Error('eski yozuv yozilmadi: ' + put.status); // Tayyorlash
    const mem = await (await fetch(FS + 'members', { headers: H })).json(); // "Men kimman" yozuvlari
    const uidA = mem.documents.find(d => d.fields.role.stringValue === 'a').name.split('/').pop(); // Yigitning hisob ID'si
    const code = async p => (await fetch(FS + p, { headers: H })).status; // Hujjat bormi (200) yoki yo'qmi (404)
    const until = async (p, want) => { for (let i = 0; i < 30; i++) { if ((await code(p)) === want) return; await sleep(300); } throw new Error(`${p}: ${await code(p)} (kutilgan ${want})`); }; // Holatni kutish
    const flip = async () => { await a.locator('.rt', { hasText: 'Eski yozuv' }).click(); await a.click('.privsw'); await a.click('#f button[type=submit]'); await a.waitForSelector('#sheet', { state: 'hidden' }); }; // Formani ochib, "Faqat men ko'raman"ni almashtirish
    await tab(a, 'wishes'); await flip(); // Maxfiyga o'tkazish
    await until(`users/${uidA}/items/legacy1`, 200); await until('items/legacy1', 404); // Ko'chdi: umumiy joyda yo'q, maxfiy joyda bor
    const f = (await (await fetch(FS + `users/${uidA}/items/legacy1`, { headers: H })).json()).fields; // Ko'chgan yozuv
    if (f.hack || f.v1old || f.title?.stringValue !== 'Eski yozuv') throw new Error(JSON.stringify(f)); // Notanish maydonlar tashlandi, qolgani joyida
    await flip(); await until('items/legacy1', 200); await until(`users/${uidA}/items/legacy1`, 404); // Qaytarish: yana umumiy
  }, a);

  // ---------- PIN QULF ----------
  await step('PIN: sozlamalardagi maydon parol emas (iPhone uni hisob paroli deb saqlamaydi)', async () => { // Parol saqlash oynasi chiqmasin
    await a.click('header [data-act=settings]'); const t = await a.evaluate(() => [document.querySelector('#s-pin').type, document.querySelector('#s-pin').autocomplete]); // Maydon turi
    if (t.join() !== 'text,off') throw new Error(t.join()); // Matn maydoni, avtoto'ldirishsiz
    await a.fill('#s-pin', '1234'); await a.click('#pinf button'); await a.waitForSelector('[data-act=pindel]'); await closeSheet(a); // PIN o'rnatish
  }, a);
  await step("PIN: fonga o'tishi bilan qulf yopadi; 1 daqiqadan tez qaytsa — PIN so'ralmaydi", async () => { // Ilovalar ro'yxatidagi rasmda ma'lumot ko'rinmasin
    await vis(a, 'hidden'); if (!(await a.isVisible('#lock'))) throw new Error("fonda qulf yo'q"); if (!(await inert(a))) throw new Error('ortidagi ekran ochiq'); // Fonda — qulf
    await vis(a, 'visible'); await a.waitForSelector('#lock', { state: 'hidden', timeout: 3000 }); if (await inert(a)) throw new Error('ekran muzlab qoldi'); // Tez qaytdi — darhol ochiq
  }, a);
  await step("PIN: fonda 1 daqiqadan uzoq qolsa — PIN so'raladi", async () => { // Telefon qo'ldan ketgan holat
    const t0 = await a.evaluate(() => Date.now()); await vis(a, 'hidden'); await a.clock.setFixedTime(t0 + 61000); await vis(a, 'visible'); await sleep(600); // 61 soniya fonda
    if (!(await a.isVisible('#lock')) || !(await inert(a))) throw new Error("qulf yo'q"); // Qulf turibdi
    await pin(a, '1234'); await a.waitForSelector('#lock', { state: 'hidden' }); // To'g'ri PIN
  }, a);
  await step("PIN: 5 ta xatodan keyin kutish (qayta ochish ham bekor qilmaydi), keyin to'g'ri PIN ochadi", async () => { // Taxmin qilib topishga qarshi
    const t0 = await a.evaluate(() => Date.now()); await vis(a, 'hidden'); await a.clock.setFixedTime(t0 + 120000); await vis(a, 'visible'); await a.waitForSelector('#lock:not([hidden])'); // Qulf
    for (let i = 0; i < 4; i++) { await pin(a, '1111'); await sleep(350); } // 4 ta xato — hali kutish yo'q
    if (await a.isDisabled('[data-act=key][data-v="1"]')) throw new Error('4 ta xatoda bloklandi'); // Erta bloklanmasin
    await pin(a, '1111'); await txt(a, '#lk-msg', 'soniyadan keyin'); if (!(await a.isDisabled('[data-act=key][data-v="1"]'))) throw new Error("tugmalar o'chmadi"); // 5-xato — kutish
    await a.reload(); await a.waitForSelector('#lock:not([hidden])'); await txt(a, '#lk-msg', 'soniyadan keyin'); // Qayta ochilganda ham kutish davom etadi
    await a.clock.setFixedTime(t0 + 120000 + 31000); await a.waitForFunction(() => !document.querySelector('[data-act=key][data-v="1"]').disabled, null, { timeout: 5000 }); // 31 soniyadan keyin
    await pin(a, '1234'); await a.waitForSelector('#lock', { state: 'hidden' }); // To'g'ri PIN
    if (await a.evaluate(() => localStorage.getItem('oisa-pin-f'))) throw new Error('xatolar hisobi tozalanmadi'); // Hisob nolga tushdi
  }, a);

  // ---------- ESC, IFRAME ----------
  await step("Esc: \"Ha/Yo'q\" savolini yopadi va hech narsa o'chirmaydi", async () => { // Klaviatura
    await tab(a, 'wishes'); await a.locator('.rt', { hasText: 'Havola sinovi' }).click(); await a.click('#f [data-act=del]'); await a.waitForSelector('#dlg:not([hidden])'); // O'chirish savoli
    await a.keyboard.press('Escape'); await a.waitForSelector('#dlg', { state: 'hidden' }); if (await a.isHidden('#sheet')) throw new Error('forma ham yopildi'); // Faqat savol yopildi
    await a.keyboard.press('Escape'); await a.waitForSelector('#sheet', { state: 'hidden' }); await txt(a, '.rt', 'Havola sinovi'); // Yozuv joyida
  }, a);
  await step('Iframe: boshqa sayt ichida ilova ishga tushmaydi', async () => { // Clickjacking'ga qarshi
    const p = await A.ctx.newPage(); await p.setContent(`<iframe src="${URL}" style="width:390px;height:700px;border:0"></iframe>`); // Begona sahifa ichida
    const f = await (await p.waitForSelector('iframe')).contentFrame(); await f.waitForFunction(() => (document.querySelector('#gate')?.textContent || '').includes('boşqa sayt içida'), null, { timeout: 15000 }); // Ogohlantirish
    if (await f.$('#login')) throw new Error('kirish oynasi chiqdi'); await p.close(); // Kirish oynasi bo'lmasligi kerak
  }, a);

  // ---------- YAKUN ----------
  await step("CSP: xavfsizlik siyosati buzilmadi (hamma narsa ruxsat etilgan manzillardan)", async () => { const v = errs.filter(e => /CSP-BUZILISH|Content Security Policy/.test(e)); if (v.length) throw new Error(v.join(' | ')); }); // Siyosat buzilishi yo'q
  await step("Sahifada kod xatosi yo'q", async () => { const pe = errs.filter(e => /pageerror/.test(e)); if (pe.length) throw new Error(pe.join(' | ')); }); // Xatolar
  await b.close(); // Brauzerni yopish
  const f = res.filter(r => r[0] === 'FAIL'); console.log(`\nNATIJA: ${res.length - f.length}/${res.length} o'tdi`); f.forEach(r => console.log('  ✗', r[1], '→', r[2])); // Yakun
  console.log('Konsol xatolari:', errs.length ? '\n  ' + errs.join('\n  ') : "yo'q"); // Konsol
  process.exit(f.length ? 1 : 0); // Natija kodi
})(); // Asosiy jarayon tugadi
