# Oişa

Ikki kişilik şaxsiy daftar: xohişlar, "mumkin / mumkin emas"lar, sevimlilar va ölçamlar, kelajak rejalari, muhim sanalar va yubileylar, rasmli xotiralar, "Oçgin, qaçonki…" xatlari, kayfiyat, joylaşuv va onlayn holat.

Saytdagi barça yozuvlar yangi özbek lotin alifbosida (Ö, Ğ, Ş, Ç va tutuq belgisi ʼ).

Sayt manzili: https://oysuda.github.io/Oisa/ (GitHub Pages, `gh-pages` branch).

## Fayllar

| Fayl | Vazifasi |
|---|---|
| `index.html` | Saytning özi: dizayn va butun kod |
| `firebase.js` | Firebase JS SDK 13.5.1, bitta faylga yiğilgan (esbuild) |
| `fb-entry.js` | `firebase.js` qaysi funksiyalardan yiğilganini körsatadi |
| `sw.js` | Service worker: saytni telefonda saqlaydi, şuning uçun sayt internetsiz ham darhol oçiladi |
| `fonts/` | Şriftlar (Manrope va Playfair Display, OFL litsenziyasi). Saytning özida turadi: Google serveri sekin bölsa ham matn darhol körinadi |
| `splash/` | iPhone oçiliş rasmlari: ilova yuklanguniça oppoq ekran örniga "Oişa" yozuvi körinadi (12 xil ekran ölçami, `dev/splash.cjs` yasaydi) |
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

## Öçirilganni qaytariş

- Yozuv öçirilsa, ekrandan darhol ketadi, bazadan esa 7 soniyadan keyin öçadi. Şu orada xabardagi "Qaytariş" bosilsa, yozuv rasmlari bilan joyiga qaytadi.
- Şu payt ilova fonga ötsa, öçiriş darhol bajariladi. Ilova tosatdan yopilib qolsa, öçiriş keyingi oçilişda oxiriga yetadi; şerik bu orada yozuvni özgartirgan bölsa, u öçirilmaydi.

## Barmoq harakatlari

- Xotirada bir neçta rasm bölsa, kattalaştirilgan rasmni yonga surib keyingisiga ötsa böladi. Pastdagi nuqtalar neçançi rasm ekanini körsatadi.
- Pastdan çiqadigan har qanday oynani pastga tortib yopsa böladi ("✕" ham işlayveradi). Klaviatura oçiq bölsa, birinçi tortiş faqat uni yopadi. Formada saqlanmagan matn bölsa, uzoqroq tortiş kerak; matn qoralamada qoladi.

## Qotib qolmaslik

- Sayt telefondagi nusxadan darhol oçiladi, yangi maʼlumotlar keyin fonda keladi. Internet sekin yoki yöq bölsa ham kutib qolmaydi.
- Ulaniş "jim" bölib qolsa (telefon tarmoqqa ulangan, lekin server javob bermayapti), sayt buni özi sezadi, "Server bilan aloqa yöq" deb ogohlantiradi va qayta ulanadi.
- Ulaniş joyida bölsa-yu, javoblar yölda tiqilib qolsa, rasm yoki yozuv 2–3 soniyada boşqa yöl bilan (oddiy sörov orqali) olinadi, aloqa esa özi yangilanadi. Birinçi kiriş ham şu himoyada.
- iPhone fonda turgan ilovaning xotirasini uzib qöysa, sayt özini yangilaydi va öşa ekranga qaytadi. Yozilayotgan matn qoralama sifatida saqlanadi: "Saqlanmagan yozuv bor". "Saqlaş" bosilgan zahoti ilova yopilib qolsa ham matn yöqolmaydi: baza tasdiqlaguniça nusxasi turadi.
- Muammo takrorlansa: Sozlamalar → "Texnik maʼlumot" oynasida oxirgi hodisalar vaqti bilan yozib boriladi (şaxsiy yozuvlarsiz).

## Xavfsizlik

- Maʼlumotlar Firebase Firestore'da saqlanadi. Ularni faqat qoidalarda yozilgan ikki email öqiy va yoza oladi.
- `firestore.rules` faylida emaillar örniga `EMAIL1` (yigit, `a` rol) va `EMAIL2` (qiz, `b` rol) turibdi. Haqiqiy emaillar faqat Firebase konsolida yoziladi, bu yerga emas.
- Qoidalar har bir yozuvni tekşiradi: faqat maʼlum maydonlar, töğri turdagi qiymatlar, uzunlik çegarasi, havola faqat `http(s)://`, rasm faqat JPEG/PNG/WebP/GIF va 1 MB gaça. Kayfiyat, joylaşuv va onlayn holatni har kim faqat özi uçun yozadi; rol emailga boğlangan, uni boşqasiga almaştirib bölmaydi.
- `index.html` da xavfsizlik siyosati (CSP) bor: begona kod işlamaydi, ulaniş faqat Firebase va OpenStreetMap'ga. Sayt boşqa sayt içida (iframe) oçilmaydi.
- PIN-kod: ilova oçilganda va fonda 1 daqiqadan uzoq turib qaytganda söraladi; fonga ötişi bilan ekran yopiladi. 5 ta xatodan keyin kutiş vaqti boşlanadi (30 soniya, keyin 1, 2, 4, 5 daqiqa). PIN — telefon qöldan ketganda ekranni yopadigan qulf; asosiy himoya — hisob paroli va Firestore qoidalari.
- `index.html` dagi Firebase sozlamalari (`apiKey` va boşqalar) maxfiy emas: ular faqat loyihani tanitadi, himoyani qoidalar taʼminlaydi.
- Yangi hisob oçiş öçirilgan. Hisoblar faqat Firebase konsolida yaratiladi.

## Yangilaş eslatmasi

Sayt `gh-pages` branch'idan beriladi: özgarişlarni şu branch'ga push qiling, GitHub saytni 1–2 daqiqada yangilaydi. Telefon avval eski nusxani oçadi, yangisini fonda yuklab oladi: "Yangi versiya tayyor" eslatmasidagi tugma bosilganda, ilova 1 daqiqadan köp fonda turib qaytganda yoki keyingi oçilişda yangisi körinadi.

`firebase.js` yangilanganda `index.html` dagi ikkita `?v=` qiymatini, `sw.js` dagi `FILES` röyxatini va `CACHE` nomini ham özgartiring (`dev/sw-test.cjs` mosligini tekşiradi).

`index.html` dagi içki skript özgarganda CSP xeşlarini yangilang: `node dev/csp.cjs --fix` (aks holda brauzer kodni işga tuşirmaydi).

## `firebase.js` ni qayta yiğiş

`fb-entry.js` faylidan (faqat kerakli funksiyalar röyxati) quyidagiça yiğiladi:

```bash
npm i --save-exact firebase@13.5.1 esbuild@0.28.2   # Kutubxonalarni aniq versiyada örnatiş
npx esbuild fb-entry.js --bundle --format=esm --minify --target=es2020 --legal-comments=eof --outfile=firebase.js   # Bitta faylga yiğiş
```
