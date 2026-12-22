// Oişa: qotib qolmaslik sinovlari — yomon internet, "jim" server, o'lib qolgan telefon bazasi, yarmida qolgan yozuv, rasm, buzuq ma'lumot
const { chromium } = require('playwright'); // Brauzer
const http = require('http'); // Oraliq server uchun
const { serve } = require('./serve.cjs'); // Sayt serveri
const FSP = Number(process.env.FS_PORT || 8080), AUP = Number(process.env.AU_PORT || 9099), P0 = Number(process.env.SITE_PORT || 5173) + 1000; // Emulyator portlari va shu sinovning o'z portlari
const URL = `http://127.0.0.1:${P0}/`, PASS = 'parol123'; // Sayt manzili va sinov paroli
const FS = `http://127.0.0.1:${FSP}/v1/projects/demo-oisa/databases/(default)/documents/`; // Firestore emulator REST manzili
const res = [], errs = []; // Natijalar va konsol xatolari
const sleep = ms => new Promise(r => setTimeout(r, ms)); // Kutish
const net = { mute: false, stall: 0, trap: '' }, site = { mute: false, edit: null }; // Tarmoq holati: mute — server javob bermaydi (ulanish esa ochiq turaveradi); stall — shu vaqtgacha ochilgan yangiliklar oqimi jim, yangi so'rovlar esa ishlaydi; trap — so'rovda shu matn o'tishi bilan oqim tiqiladi; site — sayt serveri (edit — yangi versiyani taqlid qilish)
const proxy = (port, to) => new Promise(ok => { const s = http.createServer((q, r) => { // Oraliq server: brauzer va emulyator orasida turadi
  if (net.mute) { q.resume(); return; } // Jim: so'rov qabul qilinadi, javob yo'q
  const t0 = Date.now(), stuck = () => net.mute || (t0 < net.stall && q.method === 'GET' && q.url.includes('/Listen/channel')); // Bu javob tiqilib qolganmi
  q.on('data', c => { if (net.trap && String(c).includes(net.trap)) { net.trap = ''; net.stall = Date.now() + 1; } }); // Tuzoq: aynan shu so'rovning javobi tiqilib qoladi
  const x = http.request({ host: '127.0.0.1', port: to, path: q.url, method: q.method, headers: q.headers }, a => { r.writeHead(a.statusCode, a.headers); a.on('data', c => { if (!stuck()) r.write(c); }); a.on('end', () => { if (!stuck()) r.end(); }); }); // Javobni uzatish
  x.on('error', () => r.destroy()); r.on('close', () => x.destroy()); q.pipe(x); }).listen(port, '127.0.0.1', () => ok(s)); }); // Xato va uzilish

const ONLY = process.env.ONLY && new RegExp(process.env.ONLY, 'i'); // Faqat ayrim qadamlarni yurgizish (kirish qadami doim bajariladi)
async function step(name, fn, page) { // Bitta sinov qadami
  if (ONLY && res.length && !ONLY.test(name)) return; // Bu qadam so'ralmagan
  try { const i = await fn(); res.push(['PASS', name]); console.log('PASS', name + (i ? `: ${i}` : '')); } // Muvaffaqiyat
  catch (e) { res.push(['FAIL', name, e.message.split('\n')[0]]); console.log('FAIL', name, '→', e.message.split('\n')[0]); if (page) await page.screenshot({ path: __dirname + '/shots/fail-live-' + name.replace(/\W+/g, '_').slice(0, 60) + '.png' }).catch(() => {}); } // Xato
} // step tugadi
const txt = (p, sel, t, timeout = 10000) => p.waitForFunction(([s, x]) => [...document.querySelectorAll(s)].some(e => e.textContent.includes(x)), [sel, t], { timeout }); // Matn paydo bo'lishini kutish
const noTxt = (p, sel, t, timeout = 10000) => p.waitForFunction(([s, x]) => ![...document.querySelectorAll(s)].some(e => e.textContent.includes(x)), [sel, t], { timeout }); // Matn yo'qolishini kutish
const tab = (p, t) => p.click(`.tabs button[data-tab=${t}]`); // Pastki menyu
const opened = (p, timeout = 20000) => p.waitForFunction(() => document.querySelector('#gate')?.hidden && document.querySelector('#vw'), null, { timeout, polling: 50 }); // Sayt ochilishini kutish
const DEAD = () => { // Sahifaga qo'yiladigan kod: IndexedDB "o'lishi" va fonga o'tishni taqlid qilish
  const never = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : k in t ? t[k] : never()), set: (t, k, v) => { t[k] = v; return true; }, apply: () => never() }); // Hech qachon javob bermaydigan obyekt
  const old = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (...a) { return window.__dead ? never() : old.apply(this, a); }; // Baza o'lgan bo'lsa — jim
  let vis = 'visible'; Object.defineProperty(document, 'visibilityState', { get: () => vis }); window.__vis = v => { vis = v; document.dispatchEvent(new Event('visibilitychange')); }; // Fon va qaytish
}; // DEAD tugadi

(async () => { // Asosiy jarayon
  const srv = await Promise.all([serve(P0, P0 + 100, P0 + 200, site), proxy(P0 + 100, FSP), proxy(P0 + 200, AUP)]); // Sayt va ikki oraliq server
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'uz-UZ', timezoneId: 'Asia/Tashkent' }); await ctx.addInitScript(DEAD); // Telefon taqlidi
  const hosts = new Set(), mk = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('request', r => { const h = new globalThis.URL(r.url()); if (/^http/.test(h.protocol) && !h.pathname.endsWith('/cleardot.gif')) hosts.add(h.hostname); }); return p; }; // Yangi sahifa: xatolar va so'rov ketgan manzillarni yig'adi (cleardot.gif — Firebase uzilishda internet borligini shu rasm bilan tekshiradi)
  let p = await mk(); // Birinchi sahifa
  await step('Kirish: tugmada "Kirilmoqda…" va ism tanlash', async () => { await p.goto(URL); await p.waitForSelector('#login', { timeout: 20000 }); await p.fill('#l-email', 'yigit@test.uz'); await p.fill('#l-pass', PASS); await p.click('#l-btn'); await p.waitForSelector('[data-act=role][data-v=a]:not([disabled])', { timeout: 15000 }); await p.click('[data-act=role][data-v=a]'); await opened(p); await txt(p, '#toast', 'Xuş kelibsiz'); }, p); // Oddiy kirish

  // ---------- YOZUV YARMIDA QOLSA ----------
  await step("Qoralama: sahifa yopilib qolsa, yozilgan matn qaytadi va saqlanadi", async () => { // iPhone fondagi ilovani yopib qo'yishi mumkin
    await tab(p, 'wishes'); await p.click('.fab'); await p.fill('#f-title', 'Yarmida qolgan xohiş'); await p.fill('#f-note', 'uzun izoh'); await p.reload(); await opened(p); // Yozayotganda sahifa yangilandi
    await txt(p, '#offn', 'Saqlanmagan yozuv bor'); await p.click('[data-act=draft]'); const v = await p.evaluate(() => [document.querySelector('#f-title').value, document.querySelector('#f-note').value, document.querySelector('.drf')?.textContent || '']); // Davom ettirish
    if (v[0] !== 'Yarmida qolgan xohiş' || v[1] !== 'uzun izoh' || !v[2].includes('tiklandi')) throw new Error(v.join(' | ')); // Matn joyida
    await p.click('#f [type=submit]'); await txt(p, '.rt', 'Yarmida qolgan xohiş'); await noTxt(p, '#offn', 'Saqlanmagan'); // Saqlandi, eslatma yo'qoldi
  }, p);
  await step('Qoralama: "Tozalaş" maydonlarni boşlanğiç holatiga qaytaradi', async () => { // Eski matn kerak bo'lmasa
    await p.click('.rb[data-act=edit]'); await p.fill('#f-title', 'boşqaça'); await p.click('#sheet .x'); await p.waitForSelector('#sheet', { state: 'hidden' }); await p.click('[data-act=draft]'); await p.click('.drf [data-act=drx]'); // O'zgartirib yopish, davom ettirib tozalash
    const v = await p.inputValue('#f-title'); if (v !== 'Yarmida qolgan xohiş') throw new Error(v); await p.click('#sheet .x'); await p.waitForSelector('#sheet', { state: 'hidden' }); await noTxt(p, '#offn', 'Saqlanmagan'); // Asl matn, eslatma yo'q
  }, p);
  await step("Tahrirlaş: faqat özgargan maydon yoziladi (şerik özgartirgani saqlanadi)", async () => { // Ikki kişi bir vaqtda tahrirlasa
    const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, d = (await (await fetch(FS + 'items', { headers: H })).json()).documents.find(x => x.fields.title.stringValue === 'Yarmida qolgan xohiş'), id = d.name.split('/').pop(); // Yozuv
    await p.click('.rb[data-act=edit]'); await fetch(FS + `items/${id}?updateMask.fieldPaths=price`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { price: { stringValue: '77' } } }) }); await txt(p, '.rm', '77'); // Forma ochiq turganda sherik narxni o'zgartirdi
    await p.fill('#f-note', 'yangi izoh'); await p.click('#f [type=submit]'); await txt(p, '.rn', 'yangi izoh'); await sleep(400); const f = (await (await fetch(FS + 'items/' + id, { headers: H })).json()).fields; if (f.price?.stringValue !== '77' || f.note.stringValue !== 'yangi izoh') throw new Error(JSON.stringify(f)); // Ikkalasi ham joyida
  }, p);

  // ---------- RASMLAR ----------
  const png = await (async () => { const t = await b.newPage({ viewport: { width: 1800, height: 1300 } }); await t.setContent('<body style="margin:0;height:100vh;background:repeating-linear-gradient(37deg,#7a0e22 0 9px,#f3c14f 9px 21px,#2b6 21px 30px)"></body>'); const x = await t.screenshot({ type: 'png' }); await t.close(); return x; })(); // Sinov rasmi
  const shot = n => ({ name: n + '.png', mimeType: 'image/png', buffer: png }); // Fayl ko'rinishida
  await step("Rasm: tanlab darhol Saqlaş bosilsa ham rasmlar yöqolmaydi", async () => { // Ilgari tayyor bo'lmagan rasm tushib qolardi
    await tab(p, 'us'); await p.click('.fab'); await p.fill('#f-title', 'Tez saqlangan'); await p.setInputFiles('#f-file', [shot('a'), shot('b')]); await p.click('#f [type=submit]'); // Kutmasdan saqlash
    await p.waitForSelector('#sheet', { state: 'hidden', timeout: 15000 }); await p.waitForFunction(() => document.querySelectorAll('.mem .strip img.ok').length === 2, null, { timeout: 10000 }); // Ikki rasm ham joyida
    let big = []; for (let i = 0; i < 25 && big.length < 2; i++) { await sleep(200); big = ((await (await fetch(FS + 'photos', { headers: { Authorization: 'Bearer owner' } })).json()).documents || []).map(x => x.fields.d.stringValue.length); } if (big.length !== 2 || big.some(n => n > 400000)) throw new Error('rasm hajmi: ' + big); return big.map(n => Math.round(n / 1024) + ' KB').join(', '); // Kichraytirilgan
  }, p);
  await step("Rasm: xotira maxfiyga ötsa, rasmlari ham köçadi (umumiy joyda qolmaydi)", async () => { // Maxfiylik o'zgarganda
    await p.click('.mem [data-act=edit]'); await p.waitForFunction(() => document.querySelectorAll('#ph img.ok').length === 2, null, { timeout: 8000 }); await p.click('#f .privsw'); await p.click('#f [type=submit]'); await p.waitForSelector('.mem .lockb', { timeout: 10000 }); // Maxfiy qilish
    const H = { Authorization: 'Bearer owner' }; for (let i = 0; i < 30; i++) { const d = (await (await fetch(FS + 'photos', { headers: H })).json()).documents; if (!d) break; if (i === 29) throw new Error('umumiy joyda qoldi: ' + d.length); await sleep(200); } // Umumiy joy bo'sh
    await p.reload(); await opened(p); await tab(p, 'us'); await p.waitForFunction(() => document.querySelectorAll('.mem .strip img.ok').length === 2, null, { timeout: 10000 }); // Qayta ochilganda ham ko'rinadi
  }, p);
  await step("Rasm: saqlanmagan rasm bilan yopişda ogohlantiradi", async () => { // Tasodifan yopilib ketmasin
    await p.click('.fab'); await p.setInputFiles('#f-file', shot('c')); await p.waitForSelector('#ph img[src^="blob:"]'); await p.click('#sheet .x'); await txt(p, '#dlgt', 'rasmlar saqlanmaydi'); await p.click('#dlgn'); if (await p.isHidden('#sheet')) throw new Error('forma yopildi'); // Qolish
    await p.click('#sheet .x'); await p.click('#dlgy'); await p.waitForSelector('#sheet', { state: 'hidden' }); // Yopish
  }, p);

  // ---------- BUZUQ MA'LUMOT ----------
  await step("Buzuq yozuvlar saytni töxtatmaydi", async () => { // Eski versiyadan yoki qo'lda kiritilgan g'alati yozuvlar
    const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, S = v => ({ stringValue: v }), M = { mapValue: { fields: { x: S('y') } } }; // Qoidalarni chetlab o'tish (faqat emulyatorda)
    for (const [i, t] of ['wish', 'rule', 'fav', 'plan', 'date', 'memory', 'letter'].entries()) await fetch(FS + 'items/bad' + i, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { type: S(t), title: M, label: { nullValue: null }, value: M, by: S('zz'), about: S('b'), at: S('kecha'), date: { integerValue: '7' }, photos: M, group: S('size'), kind: S('ok'), cat: M, prio: S('köp'), status: S('??'), to: S('a'), link: { integerValue: '5' } } }) }); // Har turdan bittadan
    await sleep(700); for (const t of ['home', 'wishes', 'know', 'plans', 'us']) { await tab(p, t); await sleep(150); const s = await p.textContent('#vw'); if (/körsatib bölmadi/.test(s) || s.trim().length < 10) throw new Error(t + ' ochilmadi'); } // Hamma bo'lim ochiladi
    for (let i = 0; i < 7; i++) await fetch(FS + 'items/bad' + i, { method: 'DELETE', headers: H }); if (errs.length) throw new Error(errs[0]); // Tozalash
  }, p);

  // ---------- BAZA O'LIB QOLSA ----------
  await step("Telefon bazasi jim qolsa (fondan qaytganda), sahifa özini yangilaydi va öşa bölimga qaytadi", async () => { // iPhone fonda turgan ilovaning bazasini uzib qo'yadi
    await tab(p, 'plans'); await p.click('[data-act=seg][data-k=plans][data-v=dates]').catch(() => {}); const was = await p.evaluate(() => document.querySelector('.tabs [aria-current=page]').dataset.tab); await p.evaluate(() => { window.__old = 1; __vis('hidden'); window.__dead = true; const n = Date.now; Date.now = () => n() + 60000; __vis('visible'); }); const t = Date.now(); // 1 daqiqa fonda
    await p.waitForFunction(() => !window.__old && document.querySelector('#gate')?.hidden, null, { timeout: 15000 }); const now = await p.evaluate(() => document.querySelector('.tabs [aria-current=page]').dataset.tab); if (now !== was) throw new Error(`bölim almaşdi: ${was} → ${now}`); await tab(p, 'home'); return `${((Date.now() - t) / 1000).toFixed(1)} s`; // O'zi tiklandi, bo'lim o'sha
  }, p);

  // ---------- YOMON INTERNET ----------
  await step("Saqlaş bosilgan zahoti ilova ölib qolsa ham matn yöqolmaydi (7 xil holat)", async () => { // iPhone ilovani istalgan lahzada yopishi mumkin
    const out = []; for (const [i, d] of [0, 5, 15, 40, 100, 300, -1].entries()) { // Saqlashdan keyin necha ms o'tib o'ladi (-1 — telefon bazasi ham jim)
      const name = 'Yoqolmasin ' + i; await tab(p, 'plans'); await p.click('.fab'); await p.fill('#f-title', name); if (d < 0) await p.evaluate(() => { window.__dead = true; }); // Reja yozish
      await p.evaluate(() => document.querySelector('#f [type=submit]').click()); if (d > 0) await sleep(d); const c = await ctx.newCDPSession(p); c.send('Page.crash').catch(() => {}); await sleep(150); await p.close(); // Saqlash va sahifani majburan o'ldirish
      p = await mk(); await p.goto(URL); await opened(p); await tab(p, 'plans'); await sleep(500); const r = await p.evaluate(n => ({ list: [...document.querySelectorAll('#vw .rt')].filter(e => e.textContent.trim() === n).length, note: document.querySelector('#offn').textContent.includes('Saqlanmagan yozuv bor') }), name); // Qayta ochish: ro'yxatdami yoki tiklash taklifidami
      if (r.list + (r.note ? 1 : 0) !== 1) throw new Error(`${d} ms: ${JSON.stringify(r)}`); out.push(r.list ? 'bazada' : 'taklifda'); if (!r.note) continue; // Yo'qolgan ham, ikkilangan ham emas
      await p.click('#offn [data-act=draft]'); if ((await p.inputValue('#f-title')) !== name) throw new Error('matn tiklanmadi'); await p.click('#f [type=submit]'); await p.waitForFunction(n => [...document.querySelectorAll('#vw .rt')].filter(e => e.textContent.trim() === n).length === 1 && !document.querySelector('#offn').textContent.includes('Saqlanmagan'), name, { timeout: 10000 }); // Davom ettirib saqlash: bitta yozuv, eslatma yo'q
    } await tab(p, 'home'); return out.join(', '); // Bosh sahifaga qaytish; har holatda matn qayerdan topildi
  }, p);
  await step("Server jim qolsa: ogohlantiradi, tiklangaç özi ulanadi", async () => { // Yarim ochiq ulanish
    await p.waitForTimeout(1200); net.mute = true; await p.click('[data-act=mood]'); let t = Date.now(); await txt(p, '#offn', 'Server bilan aloqa yöq', 32000); const a = Math.round((Date.now() - t) / 1000); // Yozuvga javob yo'q
    net.mute = false; t = Date.now(); await p.click('[data-act=kick]'); await noTxt(p, '#offn', 'Server bilan aloqa', 15000); return `${a} s da sezdi, tugma bosilgaç ${((Date.now() - t) / 1000).toFixed(1)} s da ulandi`; // Tiklandi
  }, p);
  await step("Internet bor, lekin server javob bermasa ham sayt darhol oçiladi", async () => { // Ilgari 30 soniya kutardi
    net.mute = true; const q = await mk(), t = Date.now(); await q.goto(URL, { waitUntil: 'commit' }); await opened(q, 8000); const s = Date.now() - t; net.mute = false; await q.close(); if (s > 4000) throw new Error(s + ' ms'); return s + ' ms'; // Telefondagi nusxadan
  }, p);
  await step("Yangiliklar oqimi tiqilib qolsa: rasm oddiy sörov bilan keladi, aloqa özi yangilanadi", async () => { // Ulanish ochiq, so'rovlar o'tadi, lekin javob kelmaydi (WebKit'da kuzatilgan)
    const H = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, S = v => ({ stringValue: v }), png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='; // Qoidalarni chetlab yozish; eng kichik rasm
    const put = (path, fields) => fetch(FS + path, { method: 'PATCH', headers: H, body: JSON.stringify({ fields }) }), mem = title => put('items/oqim', { type: S('memory'), title: S(title), date: S('2026-01-05'), by: S('b'), at: { integerValue: String(Date.now()) }, photos: { arrayValue: { values: ['oqim1', 'oqim2', 'oqim3'].map(S) } } }); // Hujjat va xotira yozish
    for (const k of [1, 2, 3]) await put('photos/oqim' + k, { d: S(png), by: S('b') }); await mem('Oqim sinovi'); await tab(p, 'us'); const m = p.locator('.mem', { hasText: 'Oqim' }); await m.waitFor({ timeout: 15000 }); await m.scrollIntoViewIfNeeded(); await p.waitForFunction(() => [...document.querySelectorAll('.mem')].find(e => e.textContent.includes('Oqim')).querySelectorAll('.strip img.ok').length >= 2, null, { timeout: 10000 }); // Ko'rinib turgan ikki rasm keldi, uchinchisi hali so'ralmagan
    net.stall = Date.now(); let t = Date.now(); await m.locator('[data-act=photo]').first().click(); await p.waitForFunction(() => document.querySelectorAll('.gal img').length === 3, null, { timeout: 15000 }); const a = Date.now() - t; if (a > 5000) throw new Error(`rasm ${a} ms da keldi`); if (a < 1000) throw new Error(`oqim tiqilmagan: ${a} ms`); // Uchinchi rasm
    await p.click('#sheet .x'); await p.waitForSelector('#sheet', { state: 'hidden' }); t = Date.now(); await mem('Oqim tirik'); await txt(p, '.mem', 'Oqim tirik', 6000); const c = Date.now() - t; await fetch(FS + 'items/oqim', { method: 'DELETE', headers: H }); for (const k of [1, 2, 3]) await fetch(FS + 'photos/oqim' + k, { method: 'DELETE', headers: H }); await noTxt(p, '.mem', 'Oqim'); await tab(p, 'home'); return `rasm ${(a / 1000).toFixed(1)} s da, keyingi yangilik ${(c / 1000).toFixed(1)} s da`; // Yangiliklar ham yana kelyapti; tozalash
  }, p);
  await step("Birinçi kiriş: yangiliklar oqimi tiqilib qolsa ham tez oçiladi", async () => { // Sovg'a kuni: yangi telefon, xotirasi bo'sh
    const out = []; for (const what of ['rol', 'röyxatlar']) { // Oqim boshidanoq tiqilgan; rol kelgan, lekin ro'yxatlar so'ralganda tiqilgan
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'uz-UZ', timezoneId: 'Asia/Tashkent' }), q = await c.newPage(); q.on('pageerror', e => errs.push(e.message)); // Toza telefon
      try { await q.goto(URL); await q.waitForSelector('#login', { timeout: 20000 }); await q.fill('#l-email', 'yigit@test.uz'); await q.fill('#l-pass', PASS); const t = Date.now(); if (what === 'rol') net.stall = t + 2500; else net.trap = 'collectionId%22%3A%22items'; await q.click('#l-btn'); // Kirish
        await opened(q, 20000); const ms = Date.now() - t; if (net.trap) throw new Error('tuzoq ishlamadi'); if (ms < 2000) throw new Error(`${what}: oqim tiqilmagan (${ms} ms)`); const l = await q.evaluate(() => localStorage.getItem('oisa-log') || ''); if (ms > 9000 || !l.includes('oqim tiqilib') || /rol kelmadi|birinçi ma.lumot kelmadi/.test(l)) throw new Error(`${what}: ${ms} ms, ${l.slice(-300)}`); out.push(`${what} ${(ms / 1000).toFixed(1)} s`); } finally { net.stall = 0; net.trap = ''; await c.close(); } // Ochildi
    } return out.join(', '); // Natija
  }, p);
  // ---------- SAYT FAYLLARI (haqiqiy service worker) ----------
  await step("Sayt serveri javob bermasa ham telefondagi nusxadan darhol oçiladi", async () => { // Telefon uyqudan turganda internet hali yo'q
    await p.evaluate(() => navigator.serviceWorker.ready); site.mute = true; const q = await mk(), t = Date.now(); await q.goto(URL, { waitUntil: 'commit', timeout: 8000 }); await opened(q, 8000); const s = Date.now() - t; site.mute = false; srv[0].closeAllConnections(); await q.close(); if (s > 4000) throw new Error(s + ' ms'); return s + ' ms'; // Fayllar telefondan
  }, p);
  await step("Yangi versiya: eskisi darhol oçiladi, eslatma çiqadi, tugma bosilsa yangisi oçiladi", async () => { // Saytga yangilik yuklangan
    const v = () => p.evaluate(() => document.documentElement.dataset.sinov || 'eski'); site.edit = h => h.replace('<html ', '<html data-sinov="v2" '); await p.reload(); await opened(p); if ((await v()) !== 'eski') throw new Error('birinçi oçiliş: ' + (await v())); // Eski nusxa
    await txt(p, '#offn', 'yangi versiyasi tayyor'); await p.click('#offn [data-act=reload]'); await p.waitForFunction(() => document.documentElement.dataset.sinov === 'v2', null, { timeout: 8000 }); await opened(p); await noTxt(p, '#offn', 'yangi versiyasi'); // Yangisi
  }, p);
  await step("Yangi versiya: ilova uzoq turib qaytsa, özi yangilanadi va öşa bölimda qoladi", async () => { // Hech narsa bosmasdan
    await tab(p, 'wishes'); site.edit = h => h.replace('<html ', '<html data-sinov="v3" '); await p.evaluate(() => navigator.serviceWorker.controller.postMessage('oisa-tekşir')); await txt(p, '#offn', 'yangi versiyasi tayyor'); // Yangi versiya yuklandi
    await p.evaluate(() => { __vis('hidden'); const n = Date.now; Date.now = () => n() + 90000; __vis('visible'); }); await p.waitForFunction(() => document.documentElement.dataset.sinov === 'v3', null, { timeout: 8000 }); await opened(p); const t = await p.evaluate(() => document.querySelector('.tabs [aria-current=page]').dataset.tab); if (t !== 'wishes') throw new Error('bölim: ' + t); // O'sha bo'lim
  }, p);

  await step("Hisob tekşiruvi: aloqani uzmaydi; hisob öçirib qöyilsa, kiriş oynasi çiqadi", async () => { // Har ochilishda 6 soniyadan keyin fonda tekshiriladi
    let ses = 0, look = 0; const on = r => { const u = r.url(); if (u.includes('/Listen/channel') && r.method() === 'POST' && !/[?&]SID=/.test(u)) ses++; if (u.includes('accounts:lookup')) look++; }; p.on('request', on); await p.reload(); await opened(p); await sleep(8000); p.off('request', on); if (look < 1 || ses !== 1) throw new Error(`tekşiruv ${look} marta, ulaniş ${ses} marta`); // Tekshirildi, lekin yangiliklar oqimi bitta bo'lib qoldi
    const id = await p.evaluate(() => Object.keys(localStorage).find(k => k.startsWith('oisa-role-'))?.slice(10)), dis = v => fetch(`http://127.0.0.1:${AUP}/identitytoolkit.googleapis.com/v1/projects/demo-oisa/accounts:update`, { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: id, disableUser: v }) }).then(r => { if (!r.ok) throw new Error('emulyator: ' + r.status); }); // Hisobni o'chirib qo'yish (faqat emulyatorda)
    await dis(true); try { await p.reload(); await opened(p); await p.waitForSelector('#login', { timeout: 14000 }); } finally { await dis(false); } // Kirish oynasiga qaytdi
  }, p);
  await step("Boşqa saytlarga sörov yöq (şrift va kod özimizda)", async () => { const x = [...hosts].filter(h => h !== '127.0.0.1'); if (x.length) throw new Error(x.join(', ')); }); // Shrift serveri sekin bo'lsa ham sayt ochiladi
  await step("Sahifada kod xatosi yo'q", async () => { if (errs.length) throw new Error(errs.join(' | ')); }); // Xatolar

  await b.close(); srv.forEach(s => { s.closeAllConnections(); s.close(); }); // Yopish
  const f = res.filter(r => r[0] === 'FAIL'); console.log(`\nNATIJA: ${res.length - f.length}/${res.length} o'tdi`); f.forEach(r => console.log('  ✗', r[1], '→', r[2])); // Yakun
  process.exit(f.length ? 1 : 0); // Natija kodi
})(); // Asosiy jarayon tugadi
