# Oişa: sinov vositalari (`dev/`)

Bu papka saytning özi uçun kerak emas. U saytni özgartirgandan keyin hamma narsa işlayotganini tekşiriş uçun.

## Bitta buyruq bilan barça sinovlar

```bash
cd dev          # Şu papkaga ötiş
npm ci          # Kutubxonalarni package-lock.json dagi aniq versiyalarda örnatiş
./run-tests.sh  # Barça sinovlar (3–5 daqiqa)
```

Kerak: Node.js 22+, Java 21+ (Firebase emulyatori uçun), Python 3, Playwright va Chromium. Claude Code bulut muhitida bularning hammasi oldindan örnatilgan.

## Nimalar tekşiriladi

| Fayl | Nima tekşiradi | Kutilgan natija |
|---|---|---|
| `unit.cjs` | Yubiley hisobi, 4 xil vaqt mintaqasida | 21/21 (har birida) |
| `rules-test.mjs` | Firestore qoidalari: kim nimani köradi va yoza oladi | 18/18 |
| `e2e.cjs` | Ikki foydalanuvçi bilan töliq sinov: kiriş, xohişlar, maxfiylik, onlayn holat, joylaşuv, rasmlar, internetsiz rejim va boşqalar | 49/49 |
| `ui.cjs` | Yubiley ekranlari, yurakçalar, PIN, "Harakatni kamaytiriş" | 15/15 |
| `ny.cjs` | Yangi yil tabrigi: faqat unga, 2-yanvargaça, ilova har oçilganda bir marta (fondan qaytganda emas), PIN, qor | 13/13 |
| `smoke.cjs` | Sayt haqiqiy Firebase sozlamalari bilan oçiladi. Google'ga ketadigan sörovlar yölda ushlab qolinadi, haqiqiy bazaga heç narsa yozilmaydi | PASS |

`e2e.cjs` dagi ikkita HTTP 400 (ataylab notöğri parol) va internetsiz rejim xatolari kutilgan holat. `ny.cjs` dagi "update time that is in the future" yozuvlari ham kutilgan: sinovda telefon soati ataylab oldinga va orqaga suriladi.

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
