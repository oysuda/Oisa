# Oişa

Ikki kişilik şaxsiy daftar: xohişlar, "mumkin / mumkin emas"lar, sevimlilar va ölçamlar, kelajak rejalari, muhim sanalar va yubileylar, rasmli xotiralar, "Oçgin, qaçonki…" xatlari, kayfiyat, joylaşuv va onlayn holat.

Saytdagi barça yozuvlar yangi özbek lotin alifbosida (Ö, Ğ, Ş, Ç va tutuq belgisi ʼ).

Sayt manzili: https://oysuda.github.io/Oisa/ (GitHub Pages, `gh-pages` branch).

## Fayllar

| Fayl | Vazifasi |
|---|---|
| `index.html` | Saytning özi: dizayn va butun kod |
| `firebase.js` | Firebase JS SDK 13.4.0, bitta faylga yiğilgan (esbuild) |
| `fb-entry.js` | `firebase.js` qaysi funksiyalardan yiğilganini körsatadi |
| `sw.js` | Service worker: sayt internetsiz ham oçilişi uçun |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | Telefonga ilova sifatida örnatiş |
| `firestore.rules` | Firestore xavfsizlik qoidalari namunasi |
| `.nojekyll` | GitHub Pages fayllarni özgartirmasdan bersin |

## Maxfiylik

- Har bir yozuvda "Faqat men köraman" tugmasi bor. Bunday yozuvlar `users/{sizning ID}/...` ostida saqlanadi va qoidalar ularni şerigingizga umuman bermaydi.
- "Men sovğa qilaman" belgilari va test natijasi ham faqat egasiga körinadi.
- Onlayn holat (`presence`) va joylaşuv (`loc`) ikkalangizga körinadi. Joylaşuvni har kim özi yoqadi va özi öçiradi.

## Yubileylar

Sozlamalardagi "Tanişgan kuningiz" asosida hisoblanadi:

- 100, 200 … 1000 kun, keyin har 500 kunda (1500, 2000 …);
- çiroyli sonlar: 1111, 2222 … 9999 kun;
- birinçi yilda har oy (1 oy … 11 oy), keyin har yili.

Keyingi yubiley boş sahifada körinadi. Yubiley kuni tabrik kartasi va yengil yurakçalar çiqadi: har telefonda kuniga bir marta, "Harakatni kamaytiriş" yoqilgan bölsa esa çiqmaydi. Hisob telefonning özida bajariladi, bazaga heç narsa yozilmaydi.

## Xavfsizlik

- Maʼlumotlar Firebase Firestore'da saqlanadi. Ularni faqat qoidalarda yozilgan ikki email öqiy va yoza oladi.
- `firestore.rules` faylida emaillar örniga `EMAIL1` (yigit, `a` rol) va `EMAIL2` (qiz, `b` rol) turibdi. Haqiqiy emaillar faqat Firebase konsolida yoziladi, bu yerga emas.
- Qoidalar har bir yozuvni tekşiradi: faqat maʼlum maydonlar, töğri turdagi qiymatlar, uzunlik çegarasi, havola faqat `http(s)://`, rasm faqat JPEG/PNG/WebP/GIF va 1 MB gaça. Kayfiyat, joylaşuv va onlayn holatni har kim faqat özi uçun yozadi; rol emailga boğlangan, uni boşqasiga almaştirib bölmaydi.
- `index.html` da xavfsizlik siyosati (CSP) bor: begona kod işlamaydi, ulaniş faqat Firebase, Google şriftlari va OpenStreetMap'ga. Sayt boşqa sayt içida (iframe) oçilmaydi.
- PIN-kod: ilova oçilganda va fonda 1 daqiqadan uzoq turib qaytganda söraladi; fonga ötişi bilan ekran yopiladi. 5 ta xatodan keyin kutiş vaqti boşlanadi (30 soniya, keyin 1, 2, 4, 5 daqiqa). PIN — telefon qöldan ketganda ekranni yopadigan qulf; asosiy himoya — hisob paroli va Firestore qoidalari.
- `index.html` dagi Firebase sozlamalari (`apiKey` va boşqalar) maxfiy emas: ular faqat loyihani tanitadi, himoyani qoidalar taʼminlaydi.
- Yangi hisob oçiş öçirilgan. Hisoblar faqat Firebase konsolida yaratiladi.

## Yangilaş eslatmasi

Sayt `gh-pages` branch'idan beriladi: özgarişlarni şu branch'ga push qiling, GitHub saytni 1–2 daqiqada yangilaydi.

`firebase.js` yangilanganda `index.html` dagi `?v=` qiymatini, `sw.js` dagi `SHELL` röyxatini va `CACHE` nomini ham özgartiring.

`index.html` dagi içki skript özgarganda CSP xeşlarini yangilang: `node dev/csp.cjs --fix` (aks holda brauzer kodni işga tuşirmaydi).

## `firebase.js` ni qayta yiğiş

`fb-entry.js` faylidan (faqat kerakli funksiyalar röyxati) quyidagiça yiğiladi:

```bash
npm i --save-exact firebase@13.4.0 esbuild@0.28.2   # Kutubxonalarni aniq versiyada örnatiş
npx esbuild fb-entry.js --bundle --format=esm --minify --target=es2020 --legal-comments=eof --outfile=firebase.js   # Bitta faylga yiğiş
```
