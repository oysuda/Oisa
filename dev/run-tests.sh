#!/usr/bin/env bash
# Oişa: barça sinovlar bitta buyruq bilan. Işlatiş: cd dev && npm ci && ./run-tests.sh
set -u                                                        # Aniqlanmagan özgaruvçi işlatilsa — xato
cd "$(dirname "$0")"                                          # Skript turgan dev/ papkasiga ötiş
export NO_PROXY="127.0.0.1,localhost,::1,oisa.test"           # Lokal manzillarga proksisiz ulaniş
export no_proxy="$NO_PROXY"                                   # Kiçik harfli nusxasi (ayrim dasturlar uçun)
AU=http://127.0.0.1:9099; FS=http://127.0.0.1:8080            # Emulyator manzillari: Auth va Firestore
RES=()                                                        # Natijalar röyxati
run() { local n="$1"; shift; if "$@"; then RES+=("PASS  $n"); else RES+=("FAIL  $n"); fi; }  # Bitta sinovni yurgiziş va natijasini yoziş
reset() {                                                     # Bazani va hisoblarni tozalab, 3 ta sinov hisobini oçiş
  curl -s --noproxy '*' -X DELETE "$FS/emulator/v1/projects/demo-oisa/databases/(default)/documents" > /dev/null  # Bazani tozalaş
  curl -s --noproxy '*' -X DELETE "$AU/emulator/v1/projects/demo-oisa/accounts" > /dev/null  # Hisoblarni tozalaş
  for e in yigit@test.uz oisa@test.uz begona@test.uz; do      # Uç sinov hisobi (faqat emulyatorda)
    curl -s --noproxy '*' -H 'Content-Type: application/json' -d "{\"email\":\"$e\",\"password\":\"parol123\",\"returnSecureToken\":true}" "$AU/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key" > /dev/null  # Hisob oçiş
  done                                                        # Hisoblar tayyor
}                                                             # reset tugadi
run "CSP: içki skriptlar xeşi va asosiy taqiqlar" node csp.cjs  # Xavfsizlik siyosati (index.html özgarsa, xeşlar yangilanganmi)
run "service worker: sekin internet, internetsiz holat, server xatosi (10 holat)" node sw-test.cjs  # Saqlangan nusxa qaçon oçiladi
for tz in UTC America/New_York Asia/Tashkent Australia/Lord_Howe; do run "yubiley hisobi (TZ=$tz)" env TZ="$tz" node unit.cjs; done  # Yubiley hisobi 4 xil vaqt mintaqasida
for tz in UTC America/New_York Asia/Tashkent Australia/Lord_Howe; do run "mavzu kalendari (TZ=$tz)" env TZ="$tz" node theme.cjs; done  # Fasl va bayram kunlari 4 xil vaqt mintaqasida
sed "s/'EMAIL1'/'yigit@test.uz'/; s/'EMAIL2'/'oisa@test.uz'/" ../firestore.rules > firestore.rules  # Saytdagi qoidalar, sinov emaillari bilan
setsid npx firebase emulators:start --project demo-oisa --only auth,firestore > emulator.log 2>&1 &  # Emulyatorlar (alohida jarayon guruhida)
EMU=$!                                                        # Emulyator guruhi raqami
setsid python3 -m http.server 5173 --bind 127.0.0.1 --directory .. > http.log 2>&1 &  # Saytni lokal serverda oçiş
WEB=$!                                                        # Server guruhi raqami
trap 'kill -INT -- -$EMU 2>/dev/null; kill -- -$WEB 2>/dev/null; sleep 3; kill -9 -- -$EMU 2>/dev/null' EXIT  # Tugaganda ikkalasini ham töxtatiş
for u in "$FS/" "$AU/" "http://127.0.0.1:5173/"; do curl -s --noproxy '*' --retry 60 --retry-connrefused --retry-delay 2 -o /dev/null "$u" || { echo "Işga tuşmadi: $u (emulator.log ni körib çiqing)"; exit 1; }; done  # Hammasi tayyor bölişini kutiş
run "qoidalar shabloni: EMAIL1/EMAIL2 bilan heç kim kira olmaydi (5 holat)" node rules-test.mjs ../firestore.rules template  # Saytdagi shablon xavfsiz
run "Firestore qoidalari (76 holat)" node rules-test.mjs firestore.rules filled  # Kim nimani köradi va yoza oladi, notöğri maʼlumot rad etiladi
reset; run "töliq sinov (50 qadam)" node e2e.cjs             # Ikki foydalanuvçi bilan töliq sinov
reset; run "xavfsizlik: rol, XSS, havola, zaxira, eski yozuv, PIN, iframe (14 qadam)" node sec.cjs  # Hujumlarga qarşi tekşiruvlar
reset; run "yubiley ekranlari (15 qadam)" node ui.cjs        # Yubiley, yurakçalar, PIN, harakatni kamaytiriş
reset; run "Yangi yil tabrigi (13 qadam)" node ny.cjs        # Faqat unga, 2-yanvargaça, ilova har oçilganda bir marta, qor
reset; run "fasl va bayram mavzulari (18 qadam)" node th.cjs # Ranglar, zarraçalar, bezaklar, tuğilgan kun, yarim tun
reset; run "qulaylik: VoiceOver, sarlavhalar, kontrast (18 ekran)" node a11y.cjs  # axe-core: WCAG 2.2 AA talablari
run "haqiqiy config (smoke)" node smoke.cjs                   # Haqiqiy Firebase sozlamalari bilan oçiliş
printf '\n===== YAKUN =====\n'; printf '%s\n' "${RES[@]}"   # Natijalar röyxati
! printf '%s\n' "${RES[@]}" | grep -q '^FAIL'                # Bitta FAIL bölsa — xato kodi bilan çiqiş
