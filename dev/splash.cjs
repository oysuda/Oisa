// Oişa: iPhone ochilish rasmlari (splash/). Yuklanish ekrani, logo yoki rang o'zgarsa qayta yasaladi: node serve.cjs 5173 & node splash.cjs
// iPhone manifestdagi rangdan ochilish ekranini o'zi yasamaydi: rasm berilmasa, ilova yuklanguncha oppoq ekran ko'rinadi
const { chromium } = require('playwright'); // Brauzer
const fs = require('fs'), path = require('path'); // Fayllar va yo'llar
const { execFileSync } = require('child_process'); // Rasmni siqish dasturini chaqirish uchun
const OUT = path.join(__dirname, '..', 'splash'); // Rasmlar papkasi
const URL = `http://127.0.0.1:${process.env.SITE_PORT || 5173}/`; // Sayt manzili
const DEV = [ // [eni, bo'yi, zichligi, yuqori chekka, pastki chekka] — ilova rejimidagi o'lchamlar
  [375, 667, 2, 20, 0], // SE (2, 3), 8
  [414, 736, 3, 20, 0], // 8 Plus
  [375, 812, 3, 47, 34], // X, XS, 11 Pro, 12 mini, 13 mini
  [414, 896, 2, 48, 34], // XR, 11
  [414, 896, 3, 44, 34], // XS Max, 11 Pro Max
  [390, 844, 3, 47, 34], // 12, 13, 14, 16e
  [428, 926, 3, 47, 34], // 12 va 13 Pro Max, 14 Plus
  [393, 852, 3, 59, 34], // 14 Pro, 15, 15 Pro, 16
  [430, 932, 3, 59, 34], // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  [402, 874, 3, 62, 34], // 16 Pro, 17, 17 Pro
  [420, 912, 3, 68, 34], // Air
  [440, 956, 3, 62, 34] // 16 Pro Max, 17 Pro Max
]; // DEV tugadi
function pack(f) { // Rasmni siqish: eng ko'p uchraydigan 256 rang aynan saqlanadi (rang o'tishida "halqalar" paydo bo'lmasin), qolgani eng yaqin rangga almashadi
  const pal = execFileSync('convert', [f, '-alpha', 'off', '-format', '%c', 'histogram:info:-']).toString().split('\n').map(l => /^\s*(\d+):.*?(#[0-9A-F]{6})/.exec(l)).filter(Boolean).sort((a, b) => b[1] - a[1]).slice(0, 256).map(m => 'xc:' + m[2]); // Ranglar: ko'p uchraganidan kamiga
  const t = f + '.pal.png'; execFileSync('convert', [...pal, '+append', t]); // Ranglar jadvali (vaqtincha fayl)
  execFileSync('convert', [f, '-alpha', 'off', '-dither', 'None', '-remap', t, '-strip', '-define', 'png:compression-level=9', `PNG8:${f}`]); fs.unlinkSync(t); // Siqilgan rasm
} // pack tugadi
(async () => { // Asosiy jarayon
  fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch(); let sum = 0; // Papka, brauzer, umumiy hajm
  for (const [w, h, r, top, bottom] of DEV) { // Har bir iPhone o'lchami
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: r, isMobile: true, serviceWorkers: 'block' }), p = await ctx.newPage(); // Shu telefon taqlidi
    const c = await ctx.newCDPSession(p); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom } }); // Yuqori va pastki "chekka"lar
    await p.route(/firebase\.js/, x => x.abort()); await p.goto(URL); await p.evaluate(() => document.fonts.ready); // Faqat yuklanish ekrani kerak: Firebase yuklanmaydi
    await p.evaluate(() => { const g = document.querySelector('#gate'); g.innerHTML = '<div class="g-box"><p class="lk-w">Oişa</p><p class="g-s" style="visibility:hidden">Yuklanmoqda…</p></div>'; document.querySelector('#lock').hidden = true; }); // Saytdagi bilan bir xil joyda, "Yuklanmoqda…" yozuvisiz
    const f = path.join(OUT, `${w * r}x${h * r}.png`); await p.screenshot({ path: f }); await ctx.close(); // Rasmga olish
    pack(f); // Hajmini kichraytirish
    const kb = fs.statSync(f).size / 1024; sum += kb; console.log(path.basename(f), kb.toFixed(0) + ' KB'); // Hajmi
  } // Hamma o'lcham tayyor
  console.log('jami', sum.toFixed(0) + ' KB'); await b.close(); // Yakun
})().catch(e => { console.error(e.message); process.exit(1); }); // Xato bo'lsa — kod 1
