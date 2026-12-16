// Yubiley hisob-kitobining birlik testlari: index.html dan funksiyalarni olib, "bugun"ni soxta qilib tekshiradi
const fs = require('fs'); // Fayl o'qish
const vm = require('vm'); // Kodni alohida muhitda bajarish
const src = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8'); // Sayt kodi
const one = re => { const m = src.match(re); if (!m) throw new Error('topilmadi: ' + re); return m[0]; }; // Bitta bo'lakni olish
const code = [ // Kerakli bo'laklar
  one(/const MON = .*$/m), one(/const okDate = .*$/m), one(/const pd = .*$/m), one(/const iso = .*$/m), // Sana yordamchilari
  one(/const diff = .*$/m), one(/const fmt = .*$/m), one(/const WD = .*$/m), one(/const addMon = .*$/m), // Yana yordamchilar
  one(/function annList\(s\) \{[\s\S]*?\} \/\/ annList tugadi/), one(/const annT = .*$/m), one(/const leftT = .*$/m), // Yubileylar ro'yxati
  one(/function annNow\(\) \{[\s\S]*?\} \/\/ annNow tugadi/), one(/function together\(s\) \{[\s\S]*?\} \/\/ together tugadi/), // Hozirgi holat va davomiylik
].join('\n'); // Bitta matn
const ctx = { st: { meta: { start: '' } }, NOW: null, Math, Date, String, Number }; // Muhit
ctx.today = () => { const t = new Date(ctx.NOW); t.setHours(0, 0, 0, 0); return t; }; // Soxta "bugun"
vm.createContext(ctx); vm.runInContext(code + '\nthis.api = { annNow, together, annList, addMon, annT, leftT, iso, pd };', ctx); // Bajarish
const A = ctx.api; let fail = 0, pass = 0; // Natijalar
const eq = (name, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) { pass++; } else { fail++; console.log('XATO', name, 'kutilgan:', exp, 'chiqdi:', got); } }; // Tekshiruv
const at = (today, start) => { ctx.NOW = A.pd(today).getTime(); ctx.st.meta.start = start; return A.annNow(); }; // Holatni o'rnatish
const brief = x => x && `${A.annT(x)}@${A.iso(x.d)}#${x.left}`; // Qisqa ko'rinish

let an = at('2026-12-16', '2024-02-14'); // 1-holat: oddiy kun
eq('davomiylik', A.together(an.s), '2 yil 10 oy 2 kun'); // Birga o'tgan vaqt
eq('keyingi 3 ta', an.up.slice(0, 4).map(brief), ['3 yil@2027-02-14#60', '1111 kun@2027-03-01#75', '4 yil@2028-02-14#425', '1500 kun@2028-03-24#464']); // Kelayotganlar
eq("o'tgan 2 ta", an.past.slice(0, 4).map(brief), ['1000 kun@2026-11-10#-36', '900 kun@2026-08-02#-136', '800 kun@2026-04-24#-236', '2 yil@2026-02-14#-305']); // O'tganlar
eq('bugun yo\'q', an.now.length, 0); // Bugun yubiley emas

an = at('2024-05-24', '2024-02-14'); // 2-holat: 100-kun
eq('100 kun bugun', an.now.map(brief), ['100 kun@2024-05-24#0']); // Bugun 100 kun

an = at('2025-02-28', '2024-02-29'); // 3-holat: 29-fevral, kabisa bo'lmagan yil
eq('29-fevral → 28-fevral', an.now.map(brief), ['1 yil@2025-02-28#0']); // 1 yil
eq('4 yil 29-fevralda', an.up.find(x => x.k === 'y' && x.n === 4).d.getDate(), 29); // 2028 kabisa yili

an = at('2026-02-28', '2026-01-31'); // 4-holat: 31-yanvar + 1 oy
eq('1 oy = 28-fevral', an.now.map(brief), ['1 oy@2026-02-28#0']); // 1 oy
eq('2 oy = 31-mart', brief(an.up.find(x => x.k === 'o' && x.n === 2)), '2 oy@2026-03-31#31'); // 2 oy
eq('davomiylik (1 oy)', A.together(an.s), '1 oy'); // Aniq 1 oy

an = at('2026-12-16', '2026-12-16'); // 5-holat: bugun boshlangan
eq('bugun boshlandi', A.together(an.s), 'bugun boşlandi'); // Matn
eq('birinchisi 1 oy', brief(an.up[0]), '1 oy@2027-01-16#31'); // Birinchi yubiley

eq('kelajakdagi sana', at('2026-12-16', '2027-01-01'), null); // 6-holat: xato kiritilgan sana
eq("noto'g'ri sana", at('2026-12-16', ''), null); // Sana yo'q

an = at('2026-12-16', '1990-05-01'); // 7-holat: juda eski sana
eq('eski sana: son', an.past.length > 50 && an.up.length > 10, true); // Ro'yxatlar bor
eq('eski sana: davomiylik', A.together(an.s), '36 yil 7 oy 15 kun'); // Davomiylik

eq('ertaga', A.leftT(1), 'ertaga'); eq('bugun', A.leftT(0), 'bugun'); eq('60 kun', A.leftT(60), '60 kundan keyin'); // Matnlar
an = at('2026-12-16', '2024-02-14'); // Qayta tekshirish uchun
const all = A.annList(an.s); // Hammasi
eq('takrorlanmaydi', new Set(all.map(x => x.k + x.n)).size, all.length); // Bir xil yubiley ikki marta yo'q
eq('tartib', all.every((x, i) => !i || all[i - 1].d <= x.d), true); // Sana bo'yicha tartiblangan
console.log(`TZ=${process.env.TZ || 'UTC'}: ${pass} ta to'g'ri, ${fail} ta xato`); // Yakun
process.exit(fail ? 1 : 0); // Xato bo'lsa 1
