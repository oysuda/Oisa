# Oişa: sinov vositalari (`dev/`)

Bu papka saytning özi uçun kerak emas. U saytni özgartirgandan keyin hamma narsa işlayotganini tekşiriş uçun.

## Bitta buyruq bilan barça sinovlar

```bash
cd dev          # Şu papkaga ötiş
npm ci          # Kutubxonalarni package-lock.json dagi aniq versiyalarda örnatiş
./run-tests.sh  # Barça sinovlar (4–6 daqiqa)
```

Kerak: Node.js 22+, Java 21+ (Firebase emulyatori uçun), Python 3, Playwright va Chromium. Claude Code bulut muhitida bularning hammasi oldindan örnatilgan.

## Nimalar tekşiriladi

| Fayl | Nima tekşiradi | Kutilgan natija |
|---|---|---|
| `unit.cjs` | Yubiley hisobi, 4 xil vaqt mintaqasida | 21/21 (har birida) |
| `theme.cjs` | Fasl va bayram kalendari: qaysi kuni qaysi mavzu, hayit sanalari, tuğilgan kun (29-fevral ham), 4 xil vaqt mintaqasida | 25/25 (har birida) |
| `rules-test.mjs` | Firestore qoidalari: kim nimani köradi va yoza oladi | 18/18 |
| `e2e.cjs` | Ikki foydalanuvçi bilan töliq sinov: kiriş, xohişlar, maxfiylik, onlayn holat, joylaşuv, rasmlar, internetsiz rejim va boşqalar | 49/49 |
| `ui.cjs` | Yubiley ekranlari, yurakçalar, PIN, "Harakatni kamaytiriş" | 15/15 |
| `ny.cjs` | Yangi yil tabrigi: faqat unga, 2-yanvargaça, ilova har oçilganda bir marta (fondan qaytganda emas), PIN, qor | 13/13 |
| `th.cjs` | Fasl va bayram mavzulari: har bir mavzuning rangi, zarraçalari va bezagi, qayta çizilganda zarraçalar sakramasligi, tuğilgan kun sozlamasi (ikkalasida), yarim tunda almaşiş, "Harakatni kamaytiriş" | 18/18 |
| `smoke.cjs` | Sayt haqiqiy Firebase sozlamalari bilan oçiladi. Google'ga ketadigan sörovlar yölda ushlab qolinadi, haqiqiy bazaga heç narsa yozilmaydi | PASS |

`e2e.cjs` dagi ikkita HTTP 400 (ataylab notöğri parol) va internetsiz rejim xatolari kutilgan holat. `ny.cjs` va `th.cjs` dagi "update time that is in the future" yozuvlari ham kutilgan: sinovda telefon soati ataylab oldinga va orqaga suriladi.

## Mavzular kalendari

Boş sahifadagi rangli blok sanaga qarab özgaradi (`index.html` dagi `themeOf`). Bir kunga bir neçta mos kelsa, ustunlik tartibi: tuğilgan kun → hayit → 14-fevral → 8-mart → Navröz → Yangi yil → fasl.

- Fasllar: qiş (dekabr–fevral), bahor (mart–may), yoz (iyun–avgust), kuz (sentabr–noyabr).
- Yangi yil: 25-dekabrdan 2-yanvargaça. 14-fevral, 8-mart, Navröz (21-mart): faqat öşa kun.
- Hayitlar: 3 kundan. 2027–2030 sanalari `HAYIT` jadvalida (kutilayotgan sanalar, rasmiy eʼlon 1 kun farq qilişi mumkin). Boşqa yillar hijriy kalendar jadval usulida hisoblanadi (2026 yilgi haqiqiy sanalarni aniq topadi). Rasmiy sana boşqaça eʼlon qilinsa, `HAYIT` jadvalini tuzating.
- Tuğilgan kun: Sozlamalar → "Qizning tuğilgan kuni". 29-fevral bölsa, oddiy yillarda 28-fevral.

## Qoidalar

Sinovlar saytdagi `../firestore.rules` faylini tekşiradi. `run-tests.sh` undagi `EMAIL1` va `EMAIL2` örniga sinov emaillarini (`yigit@test.uz`, `oisa@test.uz`) qöyib, `dev/firestore.rules` faylini yasaydi. Bu fayl GitHub'ga yuklanmaydi. Haqiqiy emaillar faqat Firebase konsolida turadi.

## `firebase.js` ni qayta yiğiş

```bash
npm run build:firebase  # ../fb-entry.js → ../firebase.js (firebase 13.4.0, esbuild 0.28.2)
```

Keyin `../index.html` dagi `?v=` qiymatini, `../sw.js` dagi `SHELL` röyxatini va `CACHE` nomini ham yangilang.

## Yangilaş tartibi

1. Saytni (`../index.html` va boşqa fayllarni) özgartiring.
2. `./run-tests.sh` ni işga tuşiring: hammasi PASS bölsin.
3. Sayt egasidan ruxsat söraş kerak: u har bir yuklaşdan oldin natijani körib, ruxsat berişni xohlaydi.
4. `gh-pages` branch'iga push qiling. GitHub Pages saytni 1–2 daqiqada yangilaydi: https://oysuda.github.io/Oisa/
