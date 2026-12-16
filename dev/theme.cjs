// Fasl va bayram mavzulari kalendarining birlik testlari: index.html dan themeOf va hayit hisobini olib, har xil sanalarda tekshiradi
const fs = require('fs'); // Fayl o'qish
const vm = require('vm'); // Kodni alohida muhitda bajarish
const src = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8'); // Sayt kodi
const one = re => { const m = src.match(re); if (!m) throw new Error('topilmadi: ' + re); return m[0]; }; // Bitta bo'lakni olish
const code = [ // Kerakli bo'laklar
  one(/const okDate = .*$/m), one(/const pd = .*$/m), one(/const iso = .*$/m), // Sana yordamchilari
  one(/const HAYIT = .*$/m), one(/function hijri\(y, m, d\) \{[\s\S]*?\} \/\/ hijri tugadi/), // Hayit jadvali va hijriy hisob
  one(/function hayitDays\(y\) \{[\s\S]*?\} \/\/ hayitDays tugadi/), one(/function themeOf\(t, bday\) \{[\s\S]*?\} \/\/ themeOf tugadi/), // Hayit kunlari va mavzu
].join('\n'); // Bitta matn
const load = c => { const ctx = { Math, Date, String, Number }; vm.createContext(ctx); vm.runInContext(c + '\nthis.api = { themeOf, hayitDays, hijri, iso, pd };', ctx); return ctx.api; }; // Kodni alohida muhitda ishga tushirish
const A = load(code); // Saytdagi kabi (jadval bilan)
const ALG = load(code.replace(/const HAYIT = \{.*?\};/, 'const HAYIT = {};')); // Jadvalsiz: faqat hijriy hisob
let fail = 0, pass = 0; // Natijalar
const eq = (name, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) { pass++; } else { fail++; console.log('XATO', name, 'kutilgan:', exp, 'chiqdi:', got); } }; // Tekshiruv
const th = (d, b = '') => A.themeOf(A.pd(d), b); // Sana bo'yicha mavzu
const many = (ds, b) => ds.map(d => th(d, b)); // Bir nechta sana

// 1) Fasllar chegaralari
eq('bugun (16-dekabr) — qish', th('2026-12-16'), 'winter'); // Bugungi kun
eq('fasl chegaralari', many(['2026-11-30', '2026-12-01', '2027-02-28', '2027-03-01', '2027-05-31', '2027-06-01', '2027-08-31', '2027-09-01']), ['autumn', 'winter', 'winter', 'spring', 'spring', 'summer', 'summer', 'autumn']); // Har fasl o'z oylarida
// 2) Yangi yil: 25-dekabrdan 2-yanvargacha
eq('Yangi yil oralig‘i', many(['2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']), ['winter', 'newyear', 'newyear', 'newyear', 'newyear', 'winter']); // Chegaralar
// 3) Bir kunlik bayramlar
eq('14-fevral', many(['2027-02-13', '2027-02-14', '2027-02-15']), ['winter', 'feb14', 'winter']); // Faqat o'sha kun
eq('8-mart', many(['2027-03-07', '2027-03-08']), ['spring', 'mar8']); // Faqat o'sha kun (9-mart 2027 — hayit)
eq('Navro‘z', many(['2027-03-20', '2027-03-21', '2027-03-22']), ['spring', 'navruz', 'spring']); // Faqat 21-mart
// 4) Hayitlar: jadvaldagi 2027 sanalari, 3 kundan
eq('Ramazon hayiti 2027 (9–11-mart)', many(['2027-03-09', '2027-03-10', '2027-03-11', '2027-03-12']), ['hayit', 'hayit', 'hayit', 'spring']); // 3 kun
eq('Qurbon hayiti 2027 (16–18-may)', many(['2027-05-15', '2027-05-16', '2027-05-18', '2027-05-19']), ['spring', 'hayit', 'hayit', 'spring']); // 3 kun
eq('2029: hayit 14-fevraldan ustun', many(['2029-02-14', '2029-02-16', '2029-02-17']), ['hayit', 'hayit', 'winter']); // Ustunlik tartibi
// 5) Hijriy hisob haqiqiy 2026 sanalarini aynan topadi (2026 jadvalda yo'q)
eq('2026 hayitlari (hisob)', A.hayitDays(2026).map(A.iso), ['2026-03-20', '2026-05-27']); // O'zbekistonda 2026: 20-mart va 27-may
eq('2026: hayit Navro‘zdan ustun', many(['2026-03-20', '2026-03-21', '2026-03-22', '2026-03-23']), ['hayit', 'hayit', 'hayit', 'spring']); // 21-mart ham hayit
eq('2026 Qurbon hayiti', many(['2026-05-26', '2026-05-27', '2026-05-29', '2026-05-30']), ['spring', 'hayit', 'hayit', 'spring']); // 3 kun
for (const y of [2027, 2028, 2029, 2030]) { // Jadval va hisob bir-biridan 1 kundan ortiq farq qilmasin
  const t = A.hayitDays(y), a = ALG.hayitDays(y); // Jadval va hisob
  eq(`${y}: jadval ≈ hisob (±1 kun)`, t.length === 2 && a.length === 2 && t.every((d, i) => Math.abs(Math.round((d - a[i]) / 864e5)) <= 1), true); // Farq
} // for tugadi
eq('2033: ikki Ramazon hayiti + Qurbon hayiti', A.hayitDays(2033).length, 3); // Bir yilda ikki marta keladigan hayit ham hisobda
let bad = 0; // Hayitlari topilmagan yoki boshqa yilga tushgan yillar
for (let y = 2031; y <= 2100; y++) { const h = A.hayitDays(y); if (h.length < 2 || h.some(d => d.getFullYear() !== y)) bad++; } // Uzoq kelajak: har yili kamida 2 ta hayit, hammasi shu yilda
eq('2031–2100: har yili hayitlar bor', bad, 0); // Hisob buzilmagan
const SYN = load(code.replace(/const HAYIT = \{.*?\};/, "const HAYIT = { 2040: ['12-31', '06-01'] };")); // Sun'iy holat: hayit 31-dekabrda
eq('31-dekabrdagi hayit yangi yilga o‘tadi', ['2040-12-31', '2041-01-01', '2041-01-02', '2041-01-03'].map(d => SYN.themeOf(SYN.pd(d), '')), ['hayit', 'hayit', 'hayit', 'winter']); // 3 kun, yil almashsa ham
// 6) Tug'ilgan kun
eq('tug‘ilgan kun', many(['2027-07-04', '2027-07-05', '2027-07-06'], '2001-07-05'), ['summer', 'bday', 'summer']); // Faqat o'sha kun
eq('tug‘ilgan kun hammasidan ustun', [th('2027-03-10', '2000-03-10'), th('2027-02-14', '1999-02-14'), th('2026-12-31', '2002-12-31')], ['bday', 'bday', 'bday']); // Hayit, 14-fevral, Yangi yil
eq('29-fevral: oddiy yilda 28-fevral', many(['2027-02-28', '2027-03-01'], '2004-02-29'), ['bday', 'spring']); // Kabisa bo'lmagan yil
eq('29-fevral: kabisa yilida 29-fevral', many(['2028-02-28', '2028-02-29'], '2004-02-29'), ['hayit', 'bday']); // 2028: 28-fevral hayitga to'g'ri keladi
eq('noto‘g‘ri yoki bo‘sh sana hisobga olinmaydi', [th('2027-07-05', '07-05'), th('2027-07-05', ''), A.themeOf(A.pd('2027-07-05'), undefined), A.themeOf(A.pd('2027-07-05'), null)], ['summer', 'summer', 'summer', 'summer']); // Xato ma'lumot
// 7) 2027 yilning har bir kuni: kunlar soni
const cnt = {}; for (let d = new Date(2027, 0, 1); d.getFullYear() === 2027; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) { const k = A.themeOf(d, ''); cnt[k] = (cnt[k] || 0) + 1; } // Har kunning mavzusi
eq('2027: har mavzu necha kun', cnt, { newyear: 9, winter: 80, feb14: 1, spring: 84, mar8: 1, hayit: 6, navruz: 1, summer: 92, autumn: 91 }); // Jami 365 kun

console.log(`\nMavzu kalendari: ${pass} ta to'g'ri, ${fail} ta xato (TZ=${process.env.TZ || 'tizim'})`); // Yakun
process.exit(fail ? 1 : 0); // Natija kodi
