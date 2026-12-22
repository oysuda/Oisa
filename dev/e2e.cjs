// Oişa: ikki foydalanuvchi bilan to'liq sinov (Firebase emulator + Playwright)
const { chromium } = require('playwright'); // Brauzer
const fs = require('fs'); // Fayllar
const URL = `http://127.0.0.1:${process.env.SITE_PORT || 5173}/`; // Sayt manzili
const SH = __dirname + '/shots/'; // Rasmlar papkasi
fs.mkdirSync(SH, { recursive: true }); // Rasmlar papkasini yaratish
const PASS = 'parol123'; // Sinov paroli
const res = []; // Natijalar
const errs = []; // Konsol xatolari
const sleep = ms => new Promise(r => setTimeout(r, ms)); // Kutish

async function step(name, fn, page) { // Bitta sinov qadami
  try { await fn(); res.push(['PASS', name]); console.log('PASS', name); } // Muvaffaqiyat
  catch (e) { res.push(['FAIL', name, e.message.split('\n')[0]]); console.log('FAIL', name, '→', e.message.split('\n')[0]); if (page) await page.screenshot({ path: SH + 'fail-' + name.replace(/\W+/g, '_') + '.png' }).catch(() => {}); } // Xato
} // step tugadi
const txt = (p, sel, t, timeout = 10000) => p.waitForFunction(([s, x]) => [...document.querySelectorAll(s)].some(e => e.textContent.replace(/\u00a0/g, ' ').includes(x)), [sel, t], { timeout }); // Matn paydo bo'lishini kutish (uzilmaydigan bo'sh joy oddiy bo'sh joy deb olinadi)
const noTxt = (p, sel, t, timeout = 10000) => p.waitForFunction(([s, x]) => ![...document.querySelectorAll(s)].some(e => e.textContent.includes(x)), [sel, t], { timeout }); // Matn yo'qolishini kutish
const tab = (p, t) => p.click(`.tabs button[data-tab=${t}]`); // Pastki menyu
const seg = (p, k, v) => p.click(`[data-act=set][data-k=${k}][data-v="${v}"]`); // Segment
const save = p => p.click('#f button[type=submit]'); // Formani saqlash
const closeSheet = p => p.click('#sheet .x'); // Oynani yopish

async function mkCtx(b, lat, lng, label) { // Telefon taqlidi
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, geolocation: { latitude: lat, longitude: lng }, permissions: ['geolocation'], locale: 'uz-UZ', acceptDownloads: true }); // Kontekst
  await ctx.addInitScript(() => document.addEventListener('securitypolicyviolation', e => console.error(`CSP-BUZILISH ${e.violatedDirective} ${e.blockedURI}`))); // Xavfsizlik siyosati (CSP) buzilsa — konsolga
  await ctx.route(/openstreetmap\.org/, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body style="margin:0;display:grid;place-items:center;height:100vh;font:14px sans-serif;background:#e8e4e4;color:#555">OpenStreetMap xaritasi</body></html>' })); // Xarita o'rniga test sahifa
  const page = await ctx.newPage(); // Sahifa
  page.on('console', m => { if (m.type() === 'error') errs.push(`[${label}] ${m.text()}`); }); // Konsol xatolari
  page.on('pageerror', e => errs.push(`[${label}] pageerror ${e.message}`)); // Kod xatolari
  page.on('response', r => { if (r.status() >= 400) errs.push(`[${label}] HTTP ${r.status()} ${r.url().split('?')[0]}`); }); // Server xatolari (manzili bilan)
  return { ctx, page }; // Natija
} // mkCtx tugadi

const signIn = async email => (await fetch(`http://127.0.0.1:${process.env.AU_PORT || 9099}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: PASS, returnSecureToken: true }) })).json(); // REST orqali kirish: { idToken, localId }
const FS = `http://127.0.0.1:${process.env.FS_PORT || 8080}/v1/projects/demo-oisa/databases/(default)/documents/`; // Firestore emulator REST manzili
const fsGet = (path, token) => fetch(FS + path, { headers: { Authorization: 'Bearer ' + token } }); // Hujjat(lar)ni o'qish
const fsPatch = (path, token) => fetch(FS + path, { method: 'PATCH', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { x: { stringValue: 'buzish' } } }) }); // Hujjat yozishga urinish
const scanOld = p => p.evaluate(() => { const t = [document.body.innerText, document.querySelector('#lock').textContent, document.querySelector('#dlg').textContent, ...[...document.querySelectorAll('[placeholder],[aria-label],[title]')].map(e => [e.getAttribute('placeholder'), e.getAttribute('aria-label'), e.getAttribute('title')].join(' '))].join(' '); return [...new Set(t.match(/[A-Za-zÀ-ž]*(?:[oOgG]['‘’ʻ`]|sh|ch)[A-Za-zÀ-ž]*/gi) || [])].filter(w => !/^Chrome/.test(w)); }); // Ekranda eski alifbo harflari (oʻ, gʻ, sh, ch) qolganmi
const old = new Set(); // Topilgan eski so'zlar

async function skipNy(p) { // Yangi yil tabrigi chiqqan bo'lsa, yopish (u alohida ny.cjs da sinaladi)
  if (await p.isVisible('#ny')) { await p.click('#ny [data-act=nyclose]'); await p.waitForSelector('#ny', { state: 'hidden' }); } // Faqat ko'ringanda
} // skipNy tugadi
async function login(p, email) { // Kirish
  await p.goto(URL); // Saytni ochish
  await p.waitForSelector('#login', { timeout: 20000 }); // Kirish oynasi
  await p.fill('#l-email', email); await p.fill('#l-pass', PASS); // Ma'lumotlar
  await p.click('#l-btn'); // Kirish
} // login tugadi

(async () => { // Asosiy jarayon
  const b = await chromium.launch(); // Brauzer
  const A = await mkCtx(b, 41.3111, 69.2797, 'A'), B = await mkCtx(b, 41.3300, 69.3000, 'B'); // Ikki telefon
  const a = A.page, bp = B.page; // Qisqa nomlar

  // ---------- KIRISH VA ROL ----------
  await step('A: login sahifasi chiqadi', async () => { await a.goto(URL); await a.waitForSelector('#login', { timeout: 20000 }); await a.screenshot({ path: SH + '01-login.png' }); (await scanOld(a)).forEach(w => old.add('login:' + w)); }, a);
  await step("A: noto'g'ri parol xatosi", async () => { await a.fill('#l-email', 'yigit@test.uz'); await a.fill('#l-pass', 'xato'); await a.click('#l-btn'); await txt(a, '#l-err', "notöğri"); }, a);
  await step('A: kirish + rol tanlash', async () => { await a.fill('#l-pass', PASS); await a.click('#l-btn'); await a.waitForSelector('[data-act=role][data-v=a]:not([disabled])', { timeout: 15000 }); await a.screenshot({ path: SH + '02-role.png' }); await a.click('[data-act=role][data-v=a]'); await a.waitForSelector('#gate', { state: 'hidden', timeout: 15000 }); await a.waitForSelector('.hero'); }, a);
  await step("B: kirish, 'a' rol band", async () => { await login(bp, 'oisa@test.uz'); await bp.waitForSelector('[data-act=role][data-v=b]', { timeout: 15000 }); if (!(await bp.isDisabled('[data-act=role][data-v=a]'))) throw new Error('a rol band emas'); await bp.click('[data-act=role][data-v=b]'); await bp.waitForSelector('#gate', { state: 'hidden', timeout: 15000 }); await bp.waitForSelector('.hero'); await skipNy(bp); }, bp);

  // ---------- YANGI ALIFBO: BARCHA EKRANLAR ----------
  await step("Yangi alifbo: ekranlarda eski harflar (oʻ, gʻ, sh, ch) yo'q", async () => {
    const grab = async n => (await scanOld(a)).forEach(w => old.add(n + ':' + w)); // Joriy ekranni tekshirish
    await grab('home'); // Bosh sahifa
    for (const [t, k, vs] of [['wishes'], ['know', 'know', ['rules', 'favs', 'quiz']], ['plans', 'plans', ['plans', 'dates']], ['us', 'us', ['mem', 'letters', 'loc']]]) { await tab(a, t); if (!k) { await grab(t); continue; } for (const v of vs) { await seg(a, k, v); await grab(t + '/' + v); } } // Barcha bo'limlar
    await tab(a, 'home'); await a.click('.fab'); await grab('chooser'); // "Nima qo'shamiz?" oynasi
    for (const ty of ['wish', 'rule', 'fav', 'plan', 'date', 'memory', 'letter']) { await a.click(`#sheet [data-act=add][data-type=${ty}]`); await grab('form-' + ty); await closeSheet(a); await a.click('.fab'); } // Barcha formalar
    await closeSheet(a); await a.click('header [data-act=settings]'); await grab('settings'); await a.click('#sheet [data-act=insthelp]'); await grab('install'); await closeSheet(a); // Sozlamalar va o'rnatish
    await a.click('header [data-act=search]'); await a.fill('#q', 'zzzz'); await txt(a, '#qr', 'Heç narsa topilmadi'); await grab('search'); await closeSheet(a); // Qidiruv
    await a.waitForSelector('#sheet', { state: 'hidden' }); // Oyna yopildi (animatsiyadan keyin)
    await tab(a, 'know'); await seg(a, 'know', 'rules'); await tab(a, 'plans'); await seg(a, 'plans', 'plans'); await tab(a, 'us'); await seg(a, 'us', 'mem'); await tab(a, 'home'); // Ichki tablarni boshlang'ich holatga qaytarish
    if (old.size) throw new Error([...old].join(', ')); // Eski harfli so'z topilsa xato
  }, a);

  // ---------- ONLAYN HOLAT ----------
  await step("A: sherik onlayn ko'rinadi (bosh sahifa + sarlavha)", async () => { await tab(a, 'home'); await a.waitForSelector('.hero [data-pres] .pdot.on', { timeout: 15000 }); await a.waitForSelector('#pchip:not([hidden]) .pdot.on'); await txt(a, '.hero [data-pres]', 'Oişa · onlayn'); }, a);
  await step("B fonga o'tadi → A da 'onlayn edi'; qaytadi → 'onlayn'", async () => {
    await bp.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); // B ilovani yopdi
    await txt(a, '.hero [data-pres]', 'onlayn edi', 15000); if (await a.$('.hero [data-pres] .pdot.on')) throw new Error("nuqta hali 'onlayn'"); // A ko'radi
    await bp.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); // B qaytdi
    await a.waitForSelector('.hero [data-pres] .pdot.on', { timeout: 15000 }); await noTxt(a, '.hero [data-pres]', 'edi'); await a.click('#pchip'); await txt(a, '#toast', 'Oişa · onlayn'); // A yana "onlayn" ko'radi
  }, a);

  // ---------- UMUMIY SOZLAMALAR ----------
  await step('A: tanishgan kun → B da kunlar soni', async () => { await a.click('header [data-act=settings]'); await a.fill('#s-st', '2024-02-14'); await a.locator('#s-st').dispatchEvent('change'); await closeSheet(a); await bp.waitForFunction(() => Number(document.querySelector('.days b')?.textContent) > 500, null, { timeout: 10000 }); }, bp);
  await step("A: yangi bo'lim → B da ko'rinadi", async () => { await a.click('header [data-act=settings]'); await a.fill('#s-cat', 'Kitoblar'); await a.click('#catf button'); await closeSheet(a); await tab(bp, 'wishes'); await txt(bp, '.chips .chip', 'Kitoblar'); await tab(bp, 'home'); }, bp);

  // ---------- XOHISHLAR ----------
  await step("A: xohish qo'shish → B real vaqtda ko'radi", async () => { await tab(a, 'wishes'); await a.click('.fab'); await a.fill('#f-title', 'Oq atirgullar guldastasi'); await a.click('[data-act=star][data-v="3"]'); await a.fill('#f-price', "300 000 so'm"); await a.fill('#f-link', 'example.com/gul'); await save(a); await txt(a, '.rt', 'Oq atirgullar'); await tab(bp, 'wishes'); await txt(bp, '.rt', 'Oq atirgullar'); await bp.waitForSelector('a[href="https://example.com/gul"]'); }, bp);
  await step('A: xohishni tahrirlash → B yangilanadi', async () => { await a.click('.rb[data-act=edit]'); await a.fill('#f-price', "350 000 so'm"); await save(a); await txt(bp, '.rm', "350 000 so'm"); }, bp);
  await step("A: ikkinchi xohish 'Kitoblar' bo'limida", async () => { await a.click('.fab'); await a.selectOption('#f-cat', 'Kitoblar'); await a.fill('#f-title', "She'rlar kitobi"); await save(a); await txt(bp, '.rt', "She'rlar kitobi"); await bp.click('[data-act=set][data-k=cat][data-v="Kitoblar"]'); await noTxt(bp, '.rt', 'Oq atirgullar'); await bp.click('[data-act=set][data-k=cat][data-v="all"]'); }, bp);
  await step("B: xohishni bajarildi deb belgilaydi → A da 'Bajarildi'", async () => { const row = bp.locator('li.row', { hasText: "She'rlar kitobi" }); await row.locator('[data-act=done]').click(); await seg(a, 'wf', 'done'); await txt(a, '.rt', "She'rlar kitobi"); await seg(a, 'wf', 'open'); }, a);

  // ---------- KAYFIYAT VA QOIDALAR ----------
  await step("B: kayfiyat 'Charchagan' → A bosh sahifada", async () => { await tab(bp, 'home'); await bp.click('[data-act=mood][data-v=tired]'); await tab(a, 'home'); await txt(a, '.mood .big', 'Çarçagan'); }, a);
  await step("A: 'mumkin emas' qoidasi → bosh sahifadagi eslatma", async () => { await tab(a, 'know'); await a.click('.fab'); await a.click('#f input[name=kind][value=no] + span'); await a.fill('#f-title', 'Kechikib kelish'); await save(a); await txt(a, '.rt', 'Kechikib kelish'); await a.click('.fab'); await a.fill('#f-title', 'Gul sovg\'a qilish'); await save(a); await tab(a, 'home'); await txt(a, '.tips', 'Kechikib kelish'); await txt(a, '.tips', "Gul sovg'a qilish"); await a.screenshot({ path: SH + '03-home-A.png', fullPage: true }); }, a);

  // ---------- SANALAR VA REJALAR ----------
  const d10 = new Date(); d10.setDate(d10.getDate() + 10); const iso10 = `${d10.getFullYear()}-${String(d10.getMonth() + 1).padStart(2, '0')}-${String(d10.getDate()).padStart(2, '0')}`; // 10 kundan keyingi sana
  await step("A: muhim sana → B da '10 kun qoldi'", async () => { await tab(a, 'plans'); await seg(a, 'plans', 'dates'); await a.click('.fab'); await a.fill('#f-title', "Oişaning tug'ilgan kuni"); await a.fill('#f-date', iso10); await save(a); await tab(bp, 'home'); await bp.waitForFunction(() => [...document.querySelectorAll('.cd')].some(e => e.textContent.includes("tug'ilgan") && e.querySelector('b')?.textContent === '10'), null, { timeout: 10000 }); }, bp);
  await step('B: reja + holatni almashtirish → A', async () => { await tab(bp, 'plans'); await bp.click('.fab'); await bp.fill('#f-title', "Dengiz bo'yida dam olish"); await bp.fill('#f-when', '2027-yil yozi'); await save(bp); await bp.click('li.row [data-act=status]'); await tab(a, 'plans'); await seg(a, 'plans', 'plans'); await txt(a, '.pill', 'Jarayonda'); }, a);

  // ---------- XAT ----------
  await step('A: yopiq xat → B ochadi → A da "ochildi"', async () => { await tab(a, 'us'); await seg(a, 'us', 'letters'); await a.click('.fab'); await a.fill('#f-title', "Xafa bo'lganingda och"); await a.fill('#f-text', 'Sen mening eng katta baxtimsan.'); await save(a); await tab(bp, 'home'); await txt(bp, '.letter-n', '1 ta yopiq xat'); await bp.click('.letter-n'); await bp.click('[data-act=openLetter]'); await bp.click('#dlgy'); await txt(bp, '.letter', 'eng katta baxtim'); await bp.screenshot({ path: SH + '04-letter-B.png' }); await closeSheet(bp); await txt(a, '.env', 'oçildi'); }, a);
  await step('Qidiruv yopiq xat matnini oshkor qilmaydi', async () => { await a.click('.fab'); await a.fill('#f-title', 'Sog\'inganda och'); await a.fill('#f-text', 'maxfiysoz'); await save(a); await bp.click('header [data-act=search]'); await bp.fill('#q', 'maxfiysoz'); await txt(bp, '#qr', 'Heç narsa topilmadi'); await closeSheet(bp); }, bp);

  // ---------- XOTIRA VA RASM ----------
  const jpg = SH + 'test.jpg'; // Test rasmi (shots/ papkasida, GitHub'ga tushmaydi)
  await step('Test rasmi tayyorlash', async () => { const t = await b.newPage({ viewport: { width: 1600, height: 1200 } }); await t.setContent('<body style="margin:0;height:100vh;background:linear-gradient(135deg,#7a0e22,#f6f4f4)"></body>'); await t.screenshot({ path: jpg, type: 'jpeg', quality: 90 }); await t.close(); });
  await step("B: rasmli xotira → A rasmni ko'radi", async () => { await tab(bp, 'us'); await seg(bp, 'us', 'mem'); await bp.click('.fab'); await bp.fill('#f-title', 'Birinchi qor'); await bp.fill('#f-text', 'Qorda sayr qildik.'); await bp.setInputFiles('#f-file', jpg); await bp.waitForSelector('#ph figure img[src^="blob:"]'); await save(bp); await tab(a, 'us'); await seg(a, 'us', 'mem'); await a.waitForSelector('.strip img.ok[src^="blob:"]', { timeout: 15000 }); const w = await a.$eval('.strip img', i => i.naturalWidth); if (w > 1000) throw new Error('rasm kichraytirilmagan: ' + w); await a.screenshot({ path: SH + '05-memory-A.png' }); }, a);
  await step("A: rasmni kattalashtirish", async () => { await a.click('.strip button'); await a.waitForSelector('#bigimg[src^="blob:"]'); await closeSheet(a); }, a);

  // ---------- JOYLASHUV ----------
  await step("A: joylashuv yoqadi → B xaritani ko'radi", async () => { await seg(a, 'us', 'loc'); await a.click('.tog'); await a.waitForSelector('#locon:not([hidden])'); await tab(bp, 'us'); await seg(bp, 'us', 'loc'); await txt(bp, '#locdyn', 'Hozir ulaşilmoqda'); await bp.waitForFunction(() => (document.querySelector('#mapf')?.src || '').includes('marker=41.31110,69.27970'), null, { timeout: 10000 }); }, bp);
  await step("B: joylashuv yoqadi → ikkalasida masofa", async () => { await bp.click('.tog'); await bp.waitForSelector('.dist .km'); await a.waitForSelector('.dist .km', { timeout: 10000 }); const k = await a.textContent('.dist .km'); if (!/^2,\d km$/.test(k)) throw new Error('masofa: ' + k); await a.screenshot({ path: SH + '06-location-A.png', fullPage: true }); }, a);
  await step('A siljiydi → B xaritasi yangilanadi (20s cheklov)', async () => { const src0 = await bp.$eval('#mapf', f => f.src); await sleep(21000); await A.ctx.setGeolocation({ latitude: 41.3500, longitude: 69.3400 }); await bp.waitForFunction(s => document.querySelector('#mapf').src !== s && document.querySelector('#mapf').src.includes('marker=41.35000,69.34000'), src0, { timeout: 15000 }); }, bp);
  await step("A: joylashuvni o'chiradi → koordinatalar o'chadi", async () => { await a.click('.tog'); await a.waitForSelector('#locon', { state: 'hidden' }); await txt(bp, '#locdyn', 'ulaşilmayapti'); await bp.waitForSelector('#mapbox', { state: 'hidden' }); }, bp);

  // ---------- SEVIMLILAR VA TEST ----------
  await step("A: tez qo'shish orqali 2 ta sevimli", async () => { await tab(a, 'know'); await seg(a, 'know', 'favs'); await a.click(`[data-act=addfav][data-l="Uzuk ölçami"]`); await a.fill('#f-value', '16,5'); await save(a); await a.click('[data-act=addfav][data-l="Sevimli gul"]'); await a.fill('#f-value', 'Oq atirgul'); await save(a); await txt(a, '.tile .v', '16,5'); await tab(bp, 'know'); await seg(bp, 'know', 'favs'); await txt(bp, '.tile .v', 'Oq atirgul'); }, bp);
  await step('A: test (1/2) natijasi saqlanadi', async () => { await seg(a, 'know', 'quiz'); await a.click('[data-act=qstart]'); await a.click('[data-act=qshow]'); await a.click('[data-act=qans][data-v="1"]'); await a.click('[data-act=qshow]'); await a.click('[data-act=qans][data-v="0"]'); await txt(a, '.quiz .q', '1 / 2'); await tab(a, 'home'); await tab(a, 'know'); await txt(a, '.quiz', 'Eng yaxşi natijangiz: 1/2'); }, a);

  // ---------- TASODIFIY TANLASH, QIDIRUV ----------
  await step('A: tasodifiy tanlagich', async () => { await tab(a, 'home'); await a.click('[data-act=pick]'); await txt(a, '.pick .idea', 'Oq atirgullar'); }, a);
  await step("A: qidiruv → natijaga o'tish: yozuv panel ostidan ko'rinadi va yoritiladi", async () => { // Topilgan yozuvni ro'yxatdan qidirib yurish shart emas
    const box = a.viewportSize(); await a.setViewportSize({ width: 390, height: 380 }); // Past ekran: yozuv birinchi qarashda ko'rinmaydi
    await a.click('header [data-act=search]'); await a.fill('#q', 'atirgul'); await a.waitForSelector('#qr [data-act=goto]'); const id = await a.getAttribute('#qr [data-act=goto]', 'data-id'); await a.click('#qr [data-act=goto]'); // Qidirish va bosish
    const r = await a.evaluate(i => { const e = document.querySelector(`#vw [data-key="${i}"]`); return e && { y: e.getBoundingClientRect().top, bar: document.querySelector('.top').getBoundingClientRect().bottom, h: innerHeight, on: e.getAnimations().some(x => x.effect.getKeyframes()[0].backgroundColor) }; }, id); // Joyi va yoritilishi
    await a.waitForSelector('#sheet', { state: 'hidden' }); await a.setViewportSize(box); // Oyna yopildi, ekran avvalgi holatda
    if (!r || r.y < r.bar || r.y > r.h * 0.7 || !r.on) throw new Error(JSON.stringify(r)); // Panel ostida qolmagan, ekranda va yoritilgan
  }, a);

  // ---------- MAXFIYLIK ----------
  const TA = await signIn('yigit@test.uz'), TB = await signIn('oisa@test.uz'); // REST tokenlar (A va B)
  await step("A: maxfiy xohish → A 'Faqat siz' ko'radi, B ko'rmaydi", async () => { await tab(a, 'wishes'); await seg(a, 'wf', 'open'); await a.click('.fab'); await a.fill('#f-title', 'Kutilmagan sayohat'); await a.click('#f .privsw'); if (!(await a.isChecked('#f-priv'))) throw new Error('almashtirgich yoqilmadi'); await save(a); const row = a.locator('li.row', { hasText: 'Kutilmagan sayohat' }); await row.locator('.lockb', { hasText: 'Faqat siz' }).waitFor(); await tab(bp, 'wishes'); await seg(bp, 'wf', 'open'); await txt(bp, '.rt', 'Oq atirgullar'); await sleep(1500); if (await bp.locator('.rt', { hasText: 'Kutilmagan sayohat' }).count()) throw new Error("B maxfiy xohishni ko'rdi"); await bp.click('header [data-act=search]'); await bp.fill('#q', 'kutilmagan'); await txt(bp, '#qr', 'Heç narsa topilmadi'); await closeSheet(bp); await a.screenshot({ path: SH + '19-private-A.png' }); }, bp);
  await step("Qoidalar: B A'ning shaxsiy ma'lumotini o'qiy/yoza olmaydi", async () => {
    const own = await fsGet(`users/${TA.localId}/items`, TA.idToken); const j = await own.json(); if (own.status !== 200 || !(j.documents || []).some(d => d.fields.title.stringValue === 'Kutilmagan sayohat')) throw new Error('A o\'zinikini o\'qiy olmadi: ' + own.status); // A o'zinikini o'qiydi
    const r1 = await fsGet(`users/${TA.localId}/items`, TB.idToken); if (r1.status !== 403) throw new Error('B o\'qidi: ' + r1.status); // B o'qiy olmaydi
    const r2 = await fsPatch(`users/${TA.localId}/items/buzish`, TB.idToken); if (r2.status !== 403) throw new Error('B yozdi: ' + r2.status); // B yoza olmaydi
    const r3 = await fsPatch(`members/${TA.localId}`, TB.idToken); if (r3.status !== 403) throw new Error('B A rolini o\'zgartirdi: ' + r3.status); // B A'ning rolini o'zgartira olmaydi
    const sh = await (await fsGet('items?pageSize=300', 'owner')).json(); if ((sh.documents || []).some(d => d.fields.title?.stringValue === 'Kutilmagan sayohat')) throw new Error("maxfiy xohish umumiy joyda"); // Umumiy joyda yo'q
  });
  await step("A: maxfiylikni o'chiradi → B ko'radi; qayta yoqadi → B ko'rmaydi", async () => { await a.locator('.rb', { hasText: 'Kutilmagan sayohat' }).click(); await a.click('#f .privsw'); await save(a); await txt(bp, '.rt', 'Kutilmagan sayohat'); await a.locator('.rb', { hasText: 'Kutilmagan sayohat' }).click(); if (await a.isChecked('#f-priv')) throw new Error("almashtirgich o'chmagan"); await a.click('#f .privsw'); await save(a); await noTxt(bp, '.rt', 'Kutilmagan sayohat'); await a.locator('li.row', { hasText: 'Kutilmagan sayohat' }).locator('.lockb').waitFor(); }, bp);
  await step("A: sovg'a belgisi → faqat A ko'radi", async () => { const row = a.locator('li.row', { hasText: 'Oq atirgullar' }); await row.locator('[data-act=mark]').click(); await txt(a, '#toast', 'faqat siz'); await row.locator('.lockb', { hasText: "Siz sovğa qilasiz" }).waitFor(); if ((await row.locator('[data-act=mark]').getAttribute('aria-pressed')) !== 'true') throw new Error('belgi bosilmagan'); await sleep(1200); const rb = bp.locator('li.row', { hasText: 'Oq atirgullar' }); if (await rb.locator('[data-act=mark]').count() || await rb.locator('.lockb').count()) throw new Error("B belgini ko'rdi"); const ms = await (await fsGet(`users/${TA.localId}/marks`, TA.idToken)).json(); if ((ms.documents || []).length !== 1) throw new Error('belgi bazada yo\'q'); const r = await fsGet(`users/${TA.localId}/marks`, TB.idToken); if (r.status !== 403) throw new Error('B belgilarni o\'qidi: ' + r.status); }, a);
  await step("A: maxfiy rasmli xotira → rasm shaxsiy joyda, B ko'rmaydi", async () => { await tab(a, 'us'); await seg(a, 'us', 'mem'); await a.click('.fab'); await a.fill('#f-title', 'Maxfiy kun'); await a.setInputFiles('#f-file', jpg); await a.waitForSelector('#ph figure img[src^="blob:"]'); await a.click('#f .privsw'); await save(a); await a.waitForSelector('.mem .strip img.ok', { timeout: 15000 }); await txt(a, '.mem h3', 'Maxfiy kun'); await sleep(1500); const pr = await (await fsGet(`users/${TA.localId}/photos`, 'owner')).json(); if ((pr.documents || []).length !== 1) throw new Error('shaxsiy rasm: ' + (pr.documents || []).length); const pub = await (await fsGet('photos', 'owner')).json(); if ((pub.documents || []).length !== 1) throw new Error('umumiy rasmlar: ' + (pub.documents || []).length); await tab(bp, 'us'); await seg(bp, 'us', 'mem'); await txt(bp, '.mem h3', 'Birinchi qor'); if (await bp.locator('.mem h3', { hasText: 'Maxfiy kun' }).count()) throw new Error("B maxfiy xotirani ko'rdi"); await a.screenshot({ path: SH + '20-private-mem-A.png' }); }, bp);
  await step("Qidiruv: eski va yangi alifbo bir xil topiladi", async () => { await a.click('header [data-act=search]'); for (const q of ['ölçam', "o'lcham", 'tuğilgan', "tug'ilgan", 'şeʼrlar', "She'rlar"]) { await a.fill('#q', q); await a.waitForSelector('#qr [data-act=goto]', { timeout: 5000 }).catch(() => { throw new Error('topilmadi: ' + q); }); } await closeSheet(a); }, a);

  // ---------- BEGONA ODAM ----------
  const C = await mkCtx(b, 41, 69, 'C'); // Uchinchi telefon
  await step("Begona hisob: 'Ruxsat berilmagan'", async () => { await login(C.page, 'begona@test.uz'); await txt(C.page, '#gate', 'Ruxsat berilmagan', 15000); await C.page.screenshot({ path: SH + '07-denied.png' }); }, C.page);

  // ---------- PIN ----------
  await step("A: PIN o'rnatish → qayta ochilganda qulf", async () => { await a.click('header [data-act=settings]'); await a.fill('#s-pin', '1234'); await a.click('#pinf button'); await a.waitForSelector('[data-act=pindel]'); await a.reload(); await a.waitForSelector('#lock:not([hidden])'); await a.screenshot({ path: SH + '08-pin.png' }); }, a);
  await step("A: noto'g'ri PIN → qulf qoladi; to'g'ri PIN → ochiladi", async () => { for (const k of '1111') await a.click(`[data-act=key][data-v="${k}"]`); await sleep(400); if (await a.isHidden('#lock')) throw new Error("noto'g'ri PIN ochdi"); for (const k of '1234') await a.click(`[data-act=key][data-v="${k}"]`); await a.waitForSelector('#lock', { state: 'hidden' }); }, a);
  await step("A: 'PIN'ni unutdim' → parol bilan o'chirish", async () => { await a.reload(); await a.waitForSelector('#lock:not([hidden])'); await a.click('[data-act=forgot]'); await a.fill('#lk-pass', 'xato'); await a.click('#lk-pw button[type=submit]'); await txt(a, '#lk-err', "notöğri"); await a.fill('#lk-pass', PASS); await a.click('#lk-pw button[type=submit]'); await a.waitForSelector('#lock', { state: 'hidden' }); if (await a.evaluate(() => localStorage.getItem('oisa-pin'))) throw new Error("PIN o'chmadi"); }, a);

  // ---------- INTERNETSIZ ----------
  await step('A: internetsiz qayta ochish (service worker)', async () => { await a.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 10000 }); await A.ctx.setOffline(true); const r = await a.reload(); if (!r || !r.fromServiceWorker()) throw new Error('sahifa service worker dan kelmadi'); await a.waitForSelector('.hero', { timeout: 15000 }); await txt(a, '#offn', "Internet yöq"); await tab(a, 'wishes'); await txt(a, '.rt', 'Oq atirgullar'); await a.screenshot({ path: SH + '09-offline-A.png' }); }, a);
  await step("A: internetsiz xohish → internet kelganda B ko'radi", async () => { await a.click('.fab'); await a.fill('#f-title', 'Internetsiz yozilgan xohish'); await save(a); await txt(a, '.rt', 'Internetsiz yozilgan'); await sleep(1500); await A.ctx.setOffline(false); await tab(bp, 'wishes'); await txt(bp, '.rt', 'Internetsiz yozilgan', 30000); }, bp);

  // ---------- ZAXIRA ----------
  let file = null; // Zaxira fayli
  await step('A: zaxira fayli yuklab olinadi', async () => { await tab(a, 'home'); await a.click('header [data-act=settings]'); await a.click('[data-act=exp]'); await a.waitForSelector('[data-act=expsave]', { timeout: 15000 }); const [dl] = await Promise.all([a.waitForEvent('download'), a.click('[data-act=expsave]')]); file = SH + dl.suggestedFilename(); await dl.saveAs(file); const j = JSON.parse(fs.readFileSync(file, 'utf8')); if (j.app !== 'oisa' || j.v !== 3 || j.items.length < 8 || Object.keys(j.photos).length !== 1 || Object.keys(j.pphotos || {}).length !== 1 || (j.marks || []).length !== 1 || !j.items.some(i => i.priv === true)) throw new Error(`v=${j.v} items=${j.items.length} photos=${Object.keys(j.photos).length} pphotos=${Object.keys(j.pphotos || {}).length} marks=${(j.marks || []).length}`); }, a);
  await step('A: zaxiradan tiklash (birlashtirish)', async () => { await a.click('header [data-act=settings]'); await a.click('[data-act=imp]'); await a.setInputFiles('#impf', file); await txt(a, '#impn', 'Tanlandi'); await a.click('[data-act=doimp]'); await txt(a, '#toast', 'ta yangi'); }, a);

  // ---------- O'CHIRISH ----------
  await step("A: qoidani o'chirish → B dan ham yo'qoladi", async () => { await tab(a, 'know'); await seg(a, 'know', 'rules'); await a.locator('.rb', { hasText: 'Kechikib kelish' }).click(); await a.click('#f [data-act=del]'); await a.click('#dlgy'); await tab(bp, 'know'); await seg(bp, 'know', 'rules'); await noTxt(bp, '.rt', 'Kechikib kelish', 15000); }, bp); // Bazadan 7 soniyadan keyin o'chadi ("Qaytariş" muddati)
  await step("B: xotirani o'chirish → rasmi ham o'chadi", async () => { await tab(bp, 'us'); await seg(bp, 'us', 'mem'); await bp.click('.mem [data-act=edit]'); await bp.click('#f [data-act=del]'); await bp.click('#dlgy'); let n = 1; for (let i = 0; i < 60 && n; i++) { await sleep(200); n = ((await fetch(FS + 'photos', { headers: { Authorization: 'Bearer owner' } }).then(r => r.json())).documents || []).length; } if (n) throw new Error('rasm qoldi: ' + n); }, bp); // 7 soniyadan keyin rasm ham ketadi

  // ---------- CHIQISH ----------
  await step('A: hisobdan chiqish', async () => { await a.click('header [data-act=settings]'); await a.click('.set [data-act=logout]'); await a.click('#dlgy'); await a.waitForSelector('#login', { timeout: 20000 }); }, a);

  await step("Parolni tiklash xati yuboriladi", async () => { await a.fill('#l-email', 'yigit@test.uz'); await a.click('[data-act=reset]'); await txt(a, '#toast', 'tiklaş havolasi'); }, a);
  await step('Skrinshotlar: rejalar, sanalar, sevimlilar, test, sozlamalar', async () => { await tab(bp, 'plans'); await seg(bp, 'plans', 'plans'); await bp.waitForTimeout(2800); await bp.screenshot({ path: SH + '11-plans-B.png' }); await seg(bp, 'plans', 'dates'); await bp.screenshot({ path: SH + '12-dates-B.png' }); await tab(bp, 'know'); await seg(bp, 'know', 'favs'); await bp.screenshot({ path: SH + '13-favs-B.png' }); await tab(bp, 'home'); await bp.screenshot({ path: SH + '14-home-B.png' }); await bp.click('header [data-act=settings]'); await bp.screenshot({ path: SH + '15-settings-B.png' }); await bp.click('#sheet [data-act=insthelp]'); await bp.screenshot({ path: SH + '16-install-B.png' }); await closeSheet(bp); await bp.click('.fab'); await bp.screenshot({ path: SH + '17-chooser-B.png' }); await bp.click('[data-act=add][data-type=wish]'); await bp.screenshot({ path: SH + '18-form-B.png' }); await closeSheet(bp); }, bp);
  await step("CSP: barcha ekranlarda xavfsizlik siyosati buzilmadi", async () => { const v = errs.filter(e => /CSP-BUZILISH|Content Security Policy/.test(e)); if (v.length) throw new Error(v.join(' | ')); }); // Ruxsatsiz manzil yoki kod yo'q
  await bp.screenshot({ path: SH + '10-wishes-B.png', fullPage: true }).catch(() => {}); // Yakuniy rasm
  await b.close(); // Brauzerni yopish
  const f = res.filter(r => r[0] === 'FAIL'); // Xatolar
  console.log(`\n=== ${res.length - f.length}/${res.length} PASS ===`); // Yakun
  f.forEach(r => console.log('FAIL:', r[1], '→', r[2])); // Xatolar ro'yxati
  console.log('\nConsole errors:', errs.length ? '\n' + errs.join('\n') : 'yo\'q'); // Konsol xatolari
  process.exit(f.length ? 1 : 0); // Xato bo'lsa 1
})(); // Ishga tushirish
