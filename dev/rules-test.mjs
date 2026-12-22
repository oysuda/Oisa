// Firestore qoidalarini emulyatorda sinash: node rules-test.mjs <qoidalar-fayli> <filled|template>
// filled: EMAIL1 = yigit@test.uz ("a"), EMAIL2 = oisa@test.uz ("b"); begona@test.uz — ro'yxatda yo'q odam
import fs from 'fs'; // Fayl o'qish
const [file, mode] = process.argv.slice(2); // Qoidalar fayli va rejim
const P = 'demo-oisa', FS = `http://127.0.0.1:${process.env.FS_PORT || 8080}`, AU = `http://127.0.0.1:${process.env.AU_PORT || 9099}`; // Loyiha nomi va emulyator manzillari
const base = `${FS}/v1/projects/${P}/databases/(default)/documents`; // Firestore REST manzili
const json = { 'content-type': 'application/json' }; // JSON sarlavhasi
let pass = 0, fail = 0; // To'g'ri va xato tekshiruvlar soni
const ok = (name, got, want) => { const g = got === want; g ? pass++ : fail++; console.log(`${g ? 'PASS' : 'FAIL'}  ${name}: ${got}${g ? '' : ' (kutilgan ' + want + ')'}`); }; // Bitta tekshiruv natijasi

// ----- Qiymatlarni Firestore REST ko'rinishiga o'girish -----
function enc(v) { // JS qiymat → Firestore REST qiymati
  if (v === null) return { nullValue: null }; // null
  if (typeof v === 'boolean') return { booleanValue: v }; // true/false
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }; // Butun yoki kasr son
  if (typeof v === 'string') return { stringValue: v }; // Matn
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } }; // Ro'yxat
  return { mapValue: { fields: fields(v) } }; // Obyekt
} // enc tugadi
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)])); // Obyektning barcha maydonlari

// ----- Emulyatorni tayyorlash -----
const put = await fetch(`${FS}/emulator/v1/projects/${P}:securityRules`, { method: 'PUT', headers: json, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: fs.readFileSync(file, 'utf8') }] } }) }); // Qoidalarni emulyatorga yuklash
ok('qoidalar kompilyatsiyasi', put.status, 200); // Sintaksis xatosi bo'lsa 400 qaytadi
if (put.status !== 200) { console.log(await put.text()); process.exit(1); } // Kompilyatsiya xatosini ko'rsatish
await fetch(`${FS}/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' }); // Bazani tozalash
await fetch(`${AU}/emulator/v1/projects/${P}/accounts`, { method: 'DELETE' }); // Sinov hisoblarini tozalash
const signUp = async email => (await fetch(`${AU}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, { method: 'POST', headers: json, body: JSON.stringify({ email, password: 'parol123', returnSecureToken: true }) })).json(); // Emulyatorda sinov hisobi ochish
const A = await signUp('yigit@test.uz'), O = await signUp('oisa@test.uz'), S = await signUp('begona@test.uz'); // Yigit (a), qiz (b), begona
if (!A.idToken || !O.idToken || !S.idToken) { console.log('signUp xato', A, O, S); process.exit(1); } // Hisob ochilmasa to'xtash

// ----- So'rovlar -----
const hdr = who => (who ? { ...json, authorization: 'Bearer ' + who.idToken } : json); // Kim nomidan
const R = async (who, path) => (await fetch(`${base}/${path}`, { headers: hdr(who) })).status; // O'qish
const C = async (who, path, data) => (await fetch(`${base}/${path}?currentDocument.exists=false`, { method: 'PATCH', headers: hdr(who), body: JSON.stringify({ fields: fields(data) }) })).status; // Yangi hujjat yaratish
const SET = async (who, path, data) => (await fetch(`${base}/${path}`, { method: 'PATCH', headers: hdr(who), body: JSON.stringify({ fields: fields(data) }) })).status; // To'liq yozish (bor bo'lsa almashtirish)
const U = async (who, path, data) => (await fetch(`${base}/${path}?${Object.keys(data).map(k => 'updateMask.fieldPaths=' + k).join('&')}&currentDocument.exists=true`, { method: 'PATCH', headers: hdr(who), body: JSON.stringify({ fields: fields(data) }) })).status; // Faqat ko'rsatilgan maydonlarni yangilash
const D = async (who, path) => (await fetch(`${base}/${path}`, { method: 'DELETE', headers: hdr(who) })).status; // O'chirish
const STAMP = async (who, path, data) => (await fetch(`${base}:commit`, { method: 'POST', headers: hdr(who), body: JSON.stringify({ writes: [{ update: { name: `projects/${P}/databases/(default)/documents/${path}`, fields: fields(data) }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }] }) })).status; // Server vaqti bilan yozish (onlayn holat kabi)

// ----- Ilova yozadigan haqiqiy ko'rinishlar -----
const now = Date.now(); // Hozirgi vaqt
const wish = { type: 'wish', by: 'a', at: now, upd: now, about: 'b', title: 'Oq atirgullar', cat: "Sovğalar", prio: 3, price: "300 000 söm", link: 'https://example.com/gul', note: 'Izoh' }; // Xohish
const memory = { type: 'memory', by: 'b', at: now, upd: now, title: 'Birinchi qor', date: '2026-12-18', text: 'Matn', photos: ['p1'] }; // Xotira
const letter = { type: 'letter', by: 'a', at: now, upd: now, title: "Xafa bo'lganingda och", text: 'Xat', to: 'b' }; // Xat
const img = 'data:image/jpeg;base64,' + 'A'.repeat(400000) + '=='; // Katta (≈400 KB) rasm matni
const photo = { d: img, by: 'a', at: now }; // Rasm hujjati
const meta = { names: { a: 'Yigit', b: 'Oişa' }, start: '', bday: '', cats: ["Sovğalar", 'Taomlar'] }; // Umumiy sozlamalar

if (mode === 'filled') { // Email qo'yilgan qoidalar
  // Yozuvlar
  ok('A: xohish qo\'shish', await C(A, 'items/w1', wish), 200); // Ruxsat
  ok('A: xohishni o\'qish', await R(A, 'items/w1'), 200); // Ruxsat
  ok('B: rasmli xotira qo\'shish', await C(O, 'items/m1', memory), 200); // Ruxsat
  ok('A: xat qo\'shish', await C(A, 'items/l1', letter), 200); // Ruxsat
  ok('B: xatni ochildi deb belgilash', await U(O, 'items/l1', { opened: now, upd: now }), 200); // Ruxsat (umumiy daftar)
  ok('B: xohishni bajarildi deb belgilash', await U(O, 'items/w1', { done: true, doneAt: now, upd: now }), 200); // Ruxsat
  ok('A: bajarilmagan qilish (doneAt: null)', await U(A, 'items/w1', { done: false, doneAt: null, upd: now }), 200); // Ruxsat
  ok("A: noma'lum maydon (hack) bilan yozuv", await C(A, 'items/x1', { ...wish, hack: 'x' }), 403); // Taqiq
  ok("A: noma'lum tur (virus)", await C(A, 'items/x2', { ...wish, type: 'virus' }), 403); // Taqiq
  ok('A: muallifsiz yozuv', await C(A, 'items/x3', { type: 'wish', at: now, title: 'x' }), 403); // Taqiq
  ok('A: juda uzun sarlavha (1001 belgi)', await C(A, 'items/x4', { ...wish, title: 'x'.repeat(1001) }), 403); // Taqiq
  ok("A: o'zbekcha harflar (ö, ş, ğ, ç) 300 ta", await C(A, 'items/x5', { ...wish, title: 'öşğç'.repeat(75) }), 200); // Ruxsat: harf sanash to'g'ri
  ok('A: javascript: havola', await C(A, 'items/x6', { ...wish, link: 'javascript:alert(1)' }), 403); // Taqiq
  ok('A: data: havola', await C(A, 'items/x7', { ...wish, link: 'data:text/html,<b>x</b>' }), 403); // Taqiq
  ok("A: bo'sh havola", await C(A, 'items/x8', { ...wish, link: '' }), 200); // Ruxsat
  ok('A: noto\'g\'ri sana', await C(A, 'items/x9', { ...memory, by: 'a', date: '18.12.2026' }), 403); // Taqiq
  ok('A: 11 ta rasm', await C(A, 'items/x10', { ...memory, by: 'a', photos: Array(11).fill('p') }), 403); // Taqiq
  ok('A: xat egasi "c"', await C(A, 'items/x11', { ...letter, to: 'c' }), 403); // Taqiq
  ok('A: yozuv turini o\'zgartirish', await U(A, 'items/w1', { type: 'plan' }), 403); // Taqiq
  ok('A: yangilashda yangi maydon (hack)', await U(A, 'items/w1', { hack: 1 }), 403); // Taqiq
  const OWN = async (path, data) => (await fetch(`${base}/${path}`, { method: 'PATCH', headers: { ...json, authorization: 'Bearer owner' }, body: JSON.stringify({ fields: fields(data) }) })).status; // Qoidalarni chetlab yozish (faqat emulyatorda): eski versiyadan qolgan yozuvni taqlid qilish
  const { type: _t, ...noType } = wish; // Turi yo'q yozuv
  ok('Tayyorlash: eski versiyadan qolgan yozuv (begona maydoni bor)', await OWN('items/old1', { ...wish, v1old: true }), 200); // Bazada shunday yozuv bor deb faraz qilamiz
  ok('A: eski yozuvni tahrirlash (begona maydonga tegmay)', await U(A, 'items/old1', { title: 'Yangi nom', upd: now }), 200); // Ruxsat
  ok("A: eski yozuvdagi begona maydonni o'zgartirish", await U(A, 'items/old1', { v1old: false }), 403); // Taqiq
  ok("A: eski yozuvni zaxiradan to'liq yozish (begona maydon olib tashlanadi)", await SET(A, 'items/old1', wish), 200); // Ruxsat: tozalash
  ok('A: yozuv turini olib tashlash', await SET(A, 'items/old1', noType), 403); // Taqiq
  ok('B: yozuvni o\'chirish', await D(O, 'items/x5'), 200); // Ruxsat (umumiy daftar)
  // Rasmlar
  ok('A: rasm (≈400 KB) qo\'shish', await C(A, 'photos/p1', photo), 200); // Ruxsat
  ok('A: rasm emas (matn)', await C(A, 'photos/p2', { ...photo, d: 'salom' }), 403); // Taqiq
  ok('A: SVG (skript bo\'lishi mumkin)', await C(A, 'photos/p3', { ...photo, d: 'data:image/svg+xml;base64,PHN2Zz4=' }), 403); // Taqiq
  ok("A: rasmda qo'shimcha maydon", await C(A, 'photos/p4', { ...photo, x: 1 }), 403); // Taqiq
  ok('A: 1 MB dan katta rasm', await C(A, 'photos/p5', { ...photo, d: 'data:image/jpeg;base64,' + 'A'.repeat(1000000) }), 403); // Taqiq
  // Umumiy sozlamalar
  ok('A: meta/main yaratish', await C(A, 'meta/main', meta), 200); // Ruxsat
  ok('B: ismni o\'zgartirish', await U(O, 'meta/main', { names: { a: 'Yigit', b: 'Malika' } }), 200); // Ruxsat
  ok('A: tanishgan kun', await U(A, 'meta/main', { start: '2024-02-14' }), 200); // Ruxsat
  ok("A: noto'g'ri tug'ilgan kun", await U(A, 'meta/main', { bday: 'ertaga' }), 403); // Taqiq
  ok('A: juda uzun ism', await U(A, 'meta/main', { names: { a: 'x'.repeat(201), b: 'b' } }), 403); // Taqiq
  ok("A: meta ga noma'lum maydon", await U(A, 'meta/main', { hack: 1 }), 403); // Taqiq
  ok('A: meta/boshqa hujjat', await C(A, 'meta/other', meta), 403); // Taqiq
  ok("A: meta ni o'chirish", await D(A, 'meta/main'), 403); // Taqiq
  // Kayfiyat, joylashuv, onlayn holat: faqat o'ziniki
  ok('A: o\'z kayfiyati (moods/a)', await SET(A, 'moods/a', { m: 'happy', at: now }), 200); // Ruxsat
  ok('A: qizning kayfiyatini yozish (moods/b)', await SET(A, 'moods/b', { m: 'sad', at: now }), 403); // Taqiq
  ok('B: o\'z kayfiyati (moods/b)', await SET(O, 'moods/b', { m: 'tired', at: now }), 200); // Ruxsat
  ok('A: qizning kayfiyatini o\'chirish', await D(A, 'moods/b'), 403); // Taqiq
  ok('A: o\'z joylashuvi', await SET(A, 'loc/a', { on: true, lat: 41.3111, lng: 69.2797, acc: 12, at: now }), 200); // Ruxsat
  ok('A: joylashuvni o\'chirish (on: false)', await SET(A, 'loc/a', { on: false, at: now }), 200); // Ruxsat
  ok('A: qizning joylashuvini soxtalashtirish', await SET(A, 'loc/b', { on: true, lat: 1, lng: 1, acc: 1, at: now }), 403); // Taqiq
  ok("A: noto'g'ri kenglik (lat 200)", await SET(A, 'loc/a', { on: true, lat: 200, lng: 1, acc: 1, at: now }), 403); // Taqiq
  ok('A: onlayn (server vaqti bilan)', await STAMP(A, 'presence/a', { on: true }), 200); // Ruxsat
  ok('A: onlayn (soxta vaqt bilan)', await SET(A, 'presence/a', { on: true, at: now }), 403); // Taqiq
  ok('A: qizni "onlayn" qilib ko\'rsatish', await STAMP(A, 'presence/b', { on: true }), 403); // Taqiq
  ok('B: onlayn (o\'ziniki)', await STAMP(O, 'presence/b', { on: false }), 200); // Ruxsat
  // Kim kim
  ok('A: o\'z members yozuvi ("a")', await SET(A, `members/${A.localId}`, { role: 'a', email: 'yigit@test.uz', at: now }), 200); // Ruxsat
  ok('A: o\'ziga "b" rolini olish', await SET(A, `members/${A.localId}`, { role: 'b', email: 'yigit@test.uz', at: now }), 403); // Taqiq
  ok('B: "a" rolini egallash', await SET(O, `members/${O.localId}`, { role: 'a', email: 'oisa@test.uz', at: now }), 403); // Taqiq
  ok('B: o\'z members yozuvi ("b")', await SET(O, `members/${O.localId}`, { role: 'b', email: 'oisa@test.uz', at: now }), 200); // Ruxsat
  ok('A: boshqaning members yozuvi', await SET(A, `members/${O.localId}`, { role: 'a', email: 'x', at: now }), 403); // Taqiq
  ok('A: members o\'qish', await R(A, `members/${O.localId}`), 200); // Ruxsat
  // Shaxsiy joy
  ok('A: maxfiy yozuv', await C(A, `users/${A.localId}/items/s1`, { ...wish }), 200); // Ruxsat
  ok('A: maxfiy yozuvni o\'qish', await R(A, `users/${A.localId}/items/s1`), 200); // Ruxsat
  ok("A: maxfiy yozuvda noma'lum maydon", await C(A, `users/${A.localId}/items/s2`, { ...wish, hack: 1 }), 403); // Taqiq
  ok('A: maxfiy rasm', await C(A, `users/${A.localId}/photos/p1`, photo), 200); // Ruxsat
  ok("A: sovg'a belgisi", await SET(A, `users/${A.localId}/marks/w1`, { at: now }), 200); // Ruxsat
  ok('A: test natijasi', await SET(A, `users/${A.localId}/data/quiz`, { s: 1, t: 2, at: now }), 200); // Ruxsat
  ok("A: shaxsiy joyda noma'lum bo'lim", await SET(A, `users/${A.localId}/hack/x`, { at: now }), 403); // Taqiq
  ok('A: shaxsiy joyda boshqa hujjat (data/x)', await SET(A, `users/${A.localId}/data/x`, { s: 1, t: 2, at: now }), 403); // Taqiq
  ok('B: A ning maxfiy yozuvini o\'qish', await R(O, `users/${A.localId}/items/s1`), 403); // Taqiq
  ok('B: A ning maxfiy joyiga yozish', await SET(O, `users/${A.localId}/items/s9`, { ...wish, by: 'b' }), 403); // Taqiq
  // Ro'yxatda yo'q joylar va odamlar
  ok("A: ro'yxatda yo'q bo'lim (hack)", await SET(A, 'hack/x', { t: 'x' }), 403); // Taqiq
  ok("Begona: umumiy yozuvni o'qish", await R(S, 'items/w1'), 403); // Taqiq
  ok("Begona: umumiy yozuv qo'shish", await C(S, 'items/s1', wish), 403); // Taqiq
  ok("Begona: o'z shaxsiy joyi", await C(S, `users/${S.localId}/items/p`, wish), 403); // Taqiq
  ok("Begona: members o'qish", await R(S, `members/${A.localId}`), 403); // Taqiq
  ok('Begona: kayfiyat yozish', await SET(S, 'moods/b', { m: 'sad', at: now }), 403); // Taqiq
  ok("Kirmagan: o'qish", await R(null, 'items/w1'), 403); // Taqiq
  ok('Kirmagan: yozish', await C(null, 'items/n1', wish), 403); // Taqiq
} else { // Shablon: EMAIL1/EMAIL2 belgilari hech kimga mos kelmasligi kerak
  ok('Shablon: yigit ham kira olmaydi (EMAIL1 belgisi)', await C(A, 'items/t1', wish), 403); // Taqiq
  ok("Shablon: qiz ham o'qiy olmaydi", await R(O, 'items/t1'), 403); // Taqiq
  ok('Shablon: shaxsiy joy ham yopiq', await C(A, `users/${A.localId}/items/p`, wish), 403); // Taqiq
  ok('Shablon: begona', await R(S, 'items/t1'), 403); // Taqiq
} // Rejimlar tugadi
console.log(`\nNATIJA: ${pass}/${pass + fail} ${fail ? 'XATO BOR' : "hammasi to'g'ri"}`); // Yakun
process.exit(fail ? 1 : 0); // Xato bo'lsa 1
