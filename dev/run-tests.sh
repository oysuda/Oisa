#!/usr/bin/env bash
# Oişa: barça sinovlar bitta buyruq bilan. Işlatiş: cd dev && npm ci && ./run-tests.sh
# Sinovlar 3 ta "yölak"da bir vaqtda ketadi: har birining öz Firebase emulyatori, öz sayt serveri va öz portlari bor (taxminan 4 daqiqa)
set -u                                                        # Aniqlanmagan özgaruvçi işlatilsa — xato
cd "$(dirname "$0")"; DEV=$PWD                                # Skript turgan dev/ papkasiga ötiş
export NO_PROXY="127.0.0.1,localhost,::1,oisa.test"           # Lokal manzillarga proksisiz ulaniş
export no_proxy="$NO_PROXY"                                   # Kiçik harfli nusxasi (ayrim dasturlar uçun)
RUN="$DEV/.run"; rm -rf "$RUN"; mkdir -p "$RUN" shots         # Jurnallar va vaqtinçalik fayllar papkasi (GitHubʼga yuklanmaydi)
run() {                                                       # Bitta sinovni yurgiziş va natijasini yoziş
  local n="$1" t=$SECONDS log; shift; log=$(mktemp "$RUN/XXXXXX.log")  # Nomi, boşlangan vaqti, jurnali
  if "$@" > "$log" 2>&1; then echo "PASS  $n — $((SECONDS - t)) s" | tee -a "$RUN/natija"  # Ötdi
  else { echo "FAIL  $n — $((SECONDS - t)) s"; tail -40 "$log" | sed 's/^/        /'; } | tee "$log.f"; head -1 "$log.f" >> "$RUN/natija"; fi  # Ötmadi: jurnalning oxiri körsatiladi
}                                                             # run tugadi
up() {                                                        # Yölakni tayyorlaş: öz portlarida emulyator va sayt serveri
  local n=$1; D="$RUN/$n"; mkdir -p "$D"                      # Yölak raqami va papkasi
  export SITE_PORT=$((5200 + n)) FS_PORT=$((8200 + n)) AU_PORT=$((9200 + n))  # Sinovlar şu portlarga ulanadi
  sed "s/'EMAIL1'/'yigit@test.uz'/; s/'EMAIL2'/'oisa@test.uz'/" ../firestore.rules > "$D/firestore.rules"  # Saytdagi qoidalar, sinov emaillari bilan
  printf '{"firestore":{"rules":"firestore.rules"},"emulators":{"auth":{"host":"127.0.0.1","port":%s},"firestore":{"host":"127.0.0.1","port":%s,"websocketPort":%s},"hub":{"host":"127.0.0.1","port":%s},"logging":{"host":"127.0.0.1","port":%s},"ui":{"enabled":false},"singleProjectMode":true}}' \
    "$AU_PORT" "$FS_PORT" $((9250 + n)) $((4420 + n)) $((4520 + n)) > "$D/firebase.json"  # Emulyator sozlamasi
  (cd "$D" && exec setsid "$DEV/node_modules/.bin/firebase" emulators:start --project demo-oisa --only auth,firestore > emulator.log 2>&1) & EMU=$!  # Emulyator (alohida jarayon guruhida)
  setsid node serve.cjs "$SITE_PORT" "$FS_PORT" "$AU_PORT" > "$D/server.log" 2>&1 & WEB=$!  # Sayt serveri
  trap 'kill -INT -- -$EMU 2>/dev/null; kill -- -$WEB 2>/dev/null; sleep 3; kill -9 -- -$EMU 2>/dev/null' EXIT  # Yölak tugaganda ikkalasini ham töxtatiş
  for u in $FS_PORT $AU_PORT $SITE_PORT; do curl -s --noproxy '*' --retry 90 --retry-connrefused --retry-delay 1 -o /dev/null "http://127.0.0.1:$u/" || { echo "FAIL  $n-yölak işga tuşmadi: $D/emulator.log ni körib çiqing" | tee -a "$RUN/natija"; exit 1; }; done  # Hammasi tayyor bölişini kutiş
}                                                             # up tugadi
reset() {                                                     # Bazani va hisoblarni tozalab, 3 ta sinov hisobini oçiş
  curl -s --noproxy '*' -X DELETE "http://127.0.0.1:$FS_PORT/emulator/v1/projects/demo-oisa/databases/(default)/documents" > /dev/null  # Bazani tozalaş
  curl -s --noproxy '*' -X DELETE "http://127.0.0.1:$AU_PORT/emulator/v1/projects/demo-oisa/accounts" > /dev/null  # Hisoblarni tozalaş
  for e in yigit@test.uz oisa@test.uz begona@test.uz; do      # Uç sinov hisobi (faqat emulyatorda)
    curl -s --noproxy '*' -H 'Content-Type: application/json' -d "{\"email\":\"$e\",\"password\":\"parol123\",\"returnSecureToken\":true}" "http://127.0.0.1:$AU_PORT/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key" > /dev/null  # Hisob oçiş
  done                                                        # Hisoblar tayyor
}                                                             # reset tugadi
( # ---------- Brauzersiz tez sinovlar ----------
  run "CSP: içki skriptlar xeşi va asosiy taqiqlar" node csp.cjs  # Xavfsizlik siyosati (index.html özgarsa, xeşlar yangilanganmi)
  run "service worker: sekin internet, yangi versiya, server xatosi (26 holat)" node sw-test.cjs  # Saqlangan nusxa qaçon oçiladi va yangilanadi
  for tz in UTC America/New_York Asia/Tashkent Australia/Lord_Howe; do run "yubiley hisobi (TZ=$tz)" env TZ="$tz" node unit.cjs; done  # Yubiley hisobi 4 xil vaqt mintaqasida
  for tz in UTC America/New_York Asia/Tashkent Australia/Lord_Howe; do run "mavzu kalendari (TZ=$tz)" env TZ="$tz" node theme.cjs; done  # Fasl va bayram kunlari 4 xil vaqt mintaqasida
) &                                                           # Fonda ketadi
( up 1; run "qoidalar şabloni: EMAIL1/EMAIL2 bilan heç kim kira olmaydi (5 holat)" node rules-test.mjs ../firestore.rules template  # Saytdagi şablon xavfsiz
  run "Firestore qoidalari (76 holat)" node rules-test.mjs "$D/firestore.rules" filled  # Kim nimani köradi va yoza oladi, notöğri maʼlumot rad etiladi
  reset; run "töliq sinov (50 qadam)" node e2e.cjs            # Ikki foydalanuvçi bilan töliq sinov
  run "haqiqiy config (smoke)" node smoke.cjs                 # Haqiqiy Firebase sozlamalari bilan oçiliş
  reset; run "qulaylik: VoiceOver, sarlavhalar, kontrast (18 ekran)" node a11y.cjs ) &  # axe-core: WCAG 2.2 AA talablari
( up 2; reset; run "xavfsizlik: rol, XSS, havola, zaxira, eski yozuv, PIN, iframe (14 qadam)" node sec.cjs  # Hujumlarga qarşi tekşiruvlar
  reset; run "yubiley ekranlari (15 qadam)" node ui.cjs       # Yubiley, yurakçalar, PIN, harakatni kamaytiriş
  reset; run "öçirilganni qaytariş va barmoq harakatlari (22 qadam)" node gest.cjs ) &  # "Qaytariş", rasmlarni yonga suriş, oynani pastga tortib yopiş
( up 3; reset; run "qotib qolmaslik: yomon internet, jim server, ölik baza, qoralama, rasm, tiqilgan oqim, yangi versiya (20 qadam)" node live.cjs  # Sayt özini özi tiklay oladimi
  reset; run "fasl va bayram mavzulari (18 qadam)" node th.cjs  # Ranglar, zarraçalar, bezaklar, tuğilgan kun, yarim tun
  reset; run "Yangi yil tabrigi (14 qadam)" node ny.cjs ) &   # Faqat unga, 2-yanvargaça, ilova har oçilganda bir marta, qor
wait                                                          # Hamma yölak tugaşini kutiş
printf '\n===== YAKUN (%s s) =====\n' "$SECONDS"; sort -r "$RUN/natija"  # Natijalar röyxati
[ "$(grep -c '^PASS' "$RUN/natija")" = 21 ] && ! grep -q '^FAIL' "$RUN/natija"  # Hamma 21 guruh ötgan bölsagina muvaffaqiyat kodi
