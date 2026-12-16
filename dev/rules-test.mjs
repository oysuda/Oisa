// Firestore qoidalarini emulyatorda sinash: node rules-test.mjs <qoidalar-fayli> <filled|template>
import fs from 'fs'; // Fayl o'qish
const [file, mode] = process.argv.slice(2); // Qoidalar fayli va rejim (filled = email qo'yilgan, template = EMAIL1/EMAIL2 belgilari)
const EM = process.env.ALLOWED_EMAIL || 'yigit@test.uz'; // Qoidalarda ruxsat berilgan sinov emaili
const P = 'demo-oisa', FS = 'http://127.0.0.1:8080', AU = 'http://127.0.0.1:9099'; // Loyiha nomi va emulyator manzillari
const base = `${FS}/v1/projects/${P}/databases/(default)/documents`; // Firestore REST manzili
const json = { 'content-type': 'application/json' }; // JSON sarlavhasi
let pass = 0, fail = 0; // To'g'ri va xato tekshiruvlar soni
const ok = (name, got, want) => { const g = got === want; g ? pass++ : fail++; console.log(`${g ? 'PASS' : 'FAIL'}  ${name}: ${got}${g ? '' : ' (kutilgan ' + want + ')'}`); }; // Bitta tekshiruv natijasi
const put = await fetch(`${FS}/emulator/v1/projects/${P}:securityRules`, { method: 'PUT', headers: json, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: fs.readFileSync(file, 'utf8') }] } }) }); // Qoidalarni emulyatorga yuklash
ok('qoidalar kompilyatsiyasi', put.status, 200); // Sintaksis xatosi bo'lsa 400 qaytadi
if (put.status !== 200) console.log(await put.text()); // Kompilyatsiya xatosini ko'rsatish
await fetch(`${FS}/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' }); // Bazani tozalash
await fetch(`${AU}/emulator/v1/projects/${P}/accounts`, { method: 'DELETE' }); // Sinov hisoblarini tozalash
const signUp = async email => (await fetch(`${AU}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, { method: 'POST', headers: json, body: JSON.stringify({ email, password: 'parol123', returnSecureToken: true }) })).json(); // Emulyatorda sinov hisobi ochish
const A = await signUp(EM), B = await signUp('begona@test.uz'); // Ruxsatli (A) va begona (B) hisob
if (!A.idToken || !B.idToken) { console.log('signUp xato', A, B); process.exit(1); } // Hisob ochilmasa to'xtash
const req = async (who, method, path) => { const h = { ...json }; if (who) h.authorization = 'Bearer ' + who.idToken; const r = await fetch(`${base}/${path}`, { method, headers: h, body: method === 'PATCH' ? JSON.stringify({ fields: { t: { stringValue: 'x' } } }) : undefined }); return r.status; }; // So'rov yuborib, javob kodini olish
const W = (who, p) => req(who, 'PATCH', p), R = (who, p) => req(who, 'GET', p); // Yozish va o'qish
if (mode === 'filled') { // Email qo'yilgan qoidalar
  ok('Siz: umumiy yozuv qo\'shish (items)', await W(A, 'items/t1'), 200); // Ruxsat
  ok('Siz: umumiy yozuvni o\'qish', await R(A, 'items/t1'), 200); // Ruxsat
  ok('Siz: meta/main yozish', await W(A, 'meta/main'), 200); // Ruxsat
  ok('Siz: presence yozish', await W(A, 'presence/yigit'), 200); // Ruxsat
  ok('Siz: ro\'yxatda yo\'q bo\'lim (hack)', await W(A, 'hack/x'), 403); // Taqiq: noma'lum bo'lim
  ok('Siz: o\'z members yozuvingiz', await W(A, `members/${A.localId}`), 200); // Ruxsat
  ok('Siz: boshqaning members yozuvi', await W(A, `members/${B.localId}`), 403); // Taqiq: birovniki
  ok('Siz: members o\'qish', await R(A, `members/${A.localId}`), 200); // Ruxsat
  ok('Siz: shaxsiy yozuv yozish', await W(A, `users/${A.localId}/items/p1`), 200); // Ruxsat
  ok('Siz: shaxsiy yozuvni o\'qish', await R(A, `users/${A.localId}/items/p1`), 200); // Ruxsat
  ok('Siz: boshqaning shaxsiy yozuvi', await R(A, `users/${B.localId}/items/p1`), 403); // Taqiq: birovning maxfiy joyi
  ok('Begona: umumiy yozuvni o\'qish', await R(B, 'items/t1'), 403); // Taqiq
  ok('Begona: umumiy yozuv qo\'shish', await W(B, 'items/t2'), 403); // Taqiq
  ok('Begona: o\'z shaxsiy joyi', await W(B, `users/${B.localId}/items/p`), 403); // Taqiq: ro'yxatda yo'q
  ok('Begona: members o\'qish', await R(B, `members/${A.localId}`), 403); // Taqiq
  ok('Kirmagan: o\'qish', await R(null, 'items/t1'), 403); // Taqiq: hisobsiz
  ok('Kirmagan: yozish', await W(null, 'items/t3'), 403); // Taqiq: hisobsiz
} else { // Shablon: EMAIL1/EMAIL2 belgilari hech kimga mos kelmasligi kerak
  ok('Shablon: siz ham kira olmaysiz (EMAIL1 belgisi)', await W(A, 'items/t1'), 403); // Taqiq
  ok('Shablon: shaxsiy joy ham yopiq', await W(A, `users/${A.localId}/items/p`), 403); // Taqiq
  ok('Shablon: begona', await R(B, 'items/t1'), 403); // Taqiq
} // Rejimlar tugadi
console.log(`\nNATIJA: ${pass}/${pass + fail} ${fail ? 'XATO BOR' : "hammasi to'g'ri"}`); // Yakun
process.exit(fail ? 1 : 0); // Xato bo'lsa 1
