# Oişa: sinov vositalari (`dev/`)

Bu papka saytning özi uçun kerak emas. U saytni özgartirgandan keyin hamma narsa işlayotganini tekşiriş uçun.

## Bitta buyruq bilan barça sinovlar

```bash
cd dev          # Şu papkaga ötiş
npm ci          # Kutubxonalarni package-lock.json dagi aniq versiyalarda örnatiş
./run-tests.sh  # Barça sinovlar (6–8 daqiqa)
```

Kerak: Node.js 22+, Java 21+ (Firebase emulyatori uçun), Python 3, Playwright va Chromium. Claude Code bulut muhitida bularning hammasi oldindan örnatilgan.

## Nimalar tekşiriladi

| Fayl | Nima tekşiradi | Kutilgan natija |
|---|---|---|
| `csp.cjs` | Xavfsizlik siyosati (CSP): `index.html` dagi içki skriptlar xeşi, asosiy taqiqlar, `onclick="..."` kabi kodlar yöqligi | PASS |
| `sw-test.cjs` | Service worker: sekin internetda 3,5 soniyada saqlangan nusxa, internetsiz holat, server vaqtinça işlamasa saqlangan nusxa, faqat HTML saqlaniši, Firebase sörovlariga tegmasligi | 10/10 |
| `unit.cjs` | Yubiley hisobi, 4 xil vaqt mintaqasida | 21/21 (har birida) |
| `theme.cjs` | Fasl va bayram kalendari: qaysi kuni qaysi mavzu, hayit sanalari, tuğilgan kun (29-fevral ham), 4 xil vaqt mintaqasida | 25/25 (har birida) |
| `rules-test.mjs` | Firestore qoidalari: kim nimani köradi va yoza oladi; notöğri yoki zararli maʼlumot (noma'lum maydon, `javascript:` havola, rasm emas, juda uzun matn, birovning kayfiyati yoki roli) rad etiladi; eski versiyadan qolgan begona maydonni tozalaş mumkin, özgartiriş mumkin emas; shablon (`EMAIL1`/`EMAIL2`) heç kimni kiritmaydi | 76/76 va 5/5 |
| `e2e.cjs` | Ikki foydalanuvçi bilan töliq sinov: kiriş, xohişlar, maxfiylik, onlayn holat, joylaşuv, rasmlar, internetsiz rejim, barça ekranlarda CSP buzilmasligi va boşqalar | 50/50 |
| `sec.cjs` | Xavfsizlik: rol emailga boğlangan, XSS, havolalar, 520 ta yozuvli va zararli zaxira, begona maydonli eski yozuvni maxfiyga ötkaziş, PIN (fonda qulf, 1 daqiqa, 5 ta xatodan keyin kutiş), `Esc`, iframe içida oçilmasligi | 14/14 |
| `ui.cjs` | Yubiley ekranlari, yurakçalar, PIN, "Harakatni kamaytiriş" | 15/15 |
| `ny.cjs` | Yangi yil tabrigi: faqat unga, 2-yanvargaça, ilova har oçilganda bir marta (fondan qaytganda emas), PIN, qor | 13/13 |
| `th.cjs` | Fasl va bayram mavzulari: har bir mavzuning rangi, zarraçalari va bezagi, qayta çizilganda zarraçalar sakramasligi, tuğilgan kun sozlamasi (ikkalasida), yarim tunda almaşiş, "Harakatni kamaytiriş" | 18/18 |
| `a11y.cjs` | Qulaylik (accessibility): 18 ta ekranda axe-core bilan WCAG 2.2 AA tekşiruvi — VoiceOver uçun nomlar, sarlavhalar tartibi, rang kontrasti | 18 ekran, 0 muammo |
| `smoke.cjs` | Sayt haqiqiy Firebase sozlamalari bilan oçiladi, haqiqiy kiriş manzili CSP'da ruxsat etilgan. Google'ga ketadigan sörovlar yölda ushlab qolinadi, haqiqiy bazaga heç narsa yozilmaydi | PASS |

`e2e.cjs` dagi ikkita HTTP 400 (ataylab notöğri parol) va internetsiz rejim xatolari kutilgan holat. `ny.cjs` va `th.cjs` dagi "update time that is in the future" yozuvlari ham kutilgan: sinovda telefon soati ataylab oldinga va orqaga suriladi.

## Mavzular kalendari

Boş sahifadagi rangli blok sanaga qarab özgaradi (`index.html` dagi `themeOf`). Bir kunga bir neçta mos kelsa, ustunlik tartibi: tuğilgan kun → hayit → 14-fevral → 8-mart → Navröz → Yangi yil → fasl.

- Fasllar: qiş (dekabr–fevral), bahor (mart–may), yoz (iyun–avgust), kuz (sentabr–noyabr).
- Yangi yil: 25-dekabrdan 2-yanvargaça. 14-fevral, 8-mart, Navröz (21-mart): faqat öşa kun.
- Hayitlar: 3 kundan. 2027–2030 sanalari `HAYIT` jadvalida (kutilayotgan sanalar, rasmiy eʼlon 1 kun farq qilişi mumkin). Boşqa yillar hijriy kalendar jadval usulida hisoblanadi (2026 yilgi haqiqiy sanalarni aniq topadi). Rasmiy sana boşqaça eʼlon qilinsa, `HAYIT` jadvalini tuzating.
- Tuğilgan kun: Sozlamalar → "Qizning tuğilgan kuni". 29-fevral bölsa, oddiy yillarda 28-fevral.

## Qoidalar

Sinovlar saytdagi `../firestore.rules` faylini tekşiradi. `run-tests.sh` undagi `EMAIL1` va `EMAIL2` örniga sinov emaillarini (`yigit@test.uz`, `oisa@test.uz`) qöyib, `dev/firestore.rules` faylini yasaydi. Bu fayl GitHub'ga yuklanmaydi. Haqiqiy emaillar faqat Firebase konsolida turadi.

Rol emailga boğlangan: `EMAIL1` — yigit (`a`), `EMAIL2` — qiz (`b`). Tartib almaşib qolsa, kayfiyat, joylaşuv va onlayn holat yozilmaydi.

## Xavfsizlik siyosati (CSP)

`../index.html` boşida `Content-Security-Policy` bor: faqat saytning özidagi kod va ikkita içki skript (SHA-256 xeşi bilan) işlaydi, ulaniş faqat Firebase (`*.googleapis.com`), Google şriftlari va OpenStreetMap xaritasiga. `127.0.0.1:8080` va `127.0.0.1:9099` — faqat kompyuterdagi sinov emulyatori uçun.

Içki skriptlardan birortasi özgarsa, xeş ham özgaradi va brauzer kodni işga tuşirmaydi. Şuning uçun har bir özgarişdan keyin:

```bash
node csp.cjs --fix  # Xeşlarni yangilaş
node csp.cjs        # Tekşiriş (run-tests.sh ham birinçi bölib şuni tekşiradi)
```

Firebase'da keyinçalik reCAPTCHA yoki Analytics yoqilsa, ularning manzillarini ham CSP'ga qöşiş kerak böladi.

## `firebase.js` ni qayta yiğiş

```bash
npm run build:firebase  # ../fb-entry.js → ../firebase.js (firebase 13.4.0, esbuild 0.28.2)
```

Keyin `../index.html` dagi `?v=` qiymatini, `../sw.js` dagi `SHELL` röyxatini va `CACHE` nomini ham yangilang.

## Yangilaş tartibi

1. Saytni (`../index.html` va boşqa fayllarni) özgartiring.
2. Içki skript özgargan bölsa, `node csp.cjs --fix`.
3. `./run-tests.sh` ni işga tuşiring: hammasi PASS bölsin.
4. Sayt egasidan ruxsat söraş kerak: u har bir yuklaşdan oldin natijani körib, ruxsat berişni xohlaydi.
5. `gh-pages` branch'iga push qiling. GitHub Pages saytni 1–2 daqiqada yangilaydi: https://oysuda.github.io/Oisa/
