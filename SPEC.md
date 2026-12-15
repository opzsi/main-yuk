# Main Yuk! - spec build (Kiro)

Game web buat anak, 100% gratis: tanpa iklan, tanpa in-app purchase, tanpa
login, tanpa tracking, tanpa request ke luar. Dua game dalam satu halaman:
**Sortir Bola** (ball sort) dan **Blok Jatuh** (falling blocks gaya Tetris,
nama dan visual original, jangan pakai nama/logo/aset Tetris).

Target skor gate 9.5 di semua dimensi: ART, LOGIC, UX ANAK, MOBILE,
PERFORMANCE. Kalau belum 9.5, iterasi terus.

## Stack (locked)

- Vanilla HTML/CSS/JS, tanpa framework, tanpa CDN, tanpa build step.
- File di `public/`: `index.html`, `styles.css`, `js/app.js`,
  `js/ballsort.js`, `js/blok.js`, `js/audio.js`, `manifest.webmanifest`,
  `sw.js`, `icon-192.png`, `icon-512.png`.
- PWA: installable, offline penuh setelah load pertama (service worker
  cache-first untuk semua aset lokal).
- Progress dan high score di `localStorage` saja. Tidak ada Firestore,
  tidak ada akun.
- Sound pakai WebAudio (pop, klik, chime menang, thud blok), tombol mute,
  default nyala tapi baru bunyi setelah interaksi pertama.
- Logic murni harus bisa dites di Node: file logic pakai pola
  `if (typeof module !== 'undefined') module.exports = ...` di akhir.
- Tes di `tests/` pakai `node --test`, harus hijau semua.

## Visual (locked)

- Background gradien indigo gelap ke ungu, seperti game puzzle mobile.
- Kartu dan tombol rounded besar, glossy, bayangan lembut, font sistem
  rounded (`ui-rounded`, fallback system-ui), teks Bahasa Indonesia.
- Home screen: judul "Main Yuk!", dua kartu game besar dengan preview
  mini (bola warna-warni di tabung / blok warna), tombol main besar.
  Di bawahnya: level Sortir Bola terakhir dan skor terbaik Blok Jatuh.
- Semua tombol sentuh minimal 56px. Layout portrait HP dulu, tetap rapi
  di desktop (maks lebar 480px, tengah).
- Animasi: bola terangkat saat dipilih lalu terbang melengkung ke tabung
  tujuan, blok jatuh mulus, baris penuh berkedip lalu hilang, confetti
  saat menang. 60fps, pakai transform/opacity saja.
- Tanpa emoji sebagai ikon UI. Ikon gambar pakai SVG inline.
- Hormati `prefers-reduced-motion`.

## Game 1: Sortir Bola

Aturan persis genre ball sort populer:

- Tabung kaca transparan kapasitas 4 bola. Warna per level naik bertahap:
  level 1-5 = 3 warna, 6-15 = 4, 16-30 = 5, 31-50 = 6, 51-75 = 7,
  76-100 = 8, 101+ = 9 sampai 12 bergantian. Selalu 2 tabung kosong.
- Level tanpa batas (100+ tetap jalan), board dibuat dari seed = nomor
  level (deterministik, level sama = board sama) dan WAJIB terverifikasi
  solvable oleh solver sebelum ditampilkan. Tidak boleh ada tabung yang
  sudah selesai di awal.
- Tap tabung: bola paling atas terangkat di atas mulut tabung. Tap tabung
  lain: bola pindah kalau tabung tujuan kosong atau bola teratasnya warna
  sama dan ada ruang. Rangkaian bola sewarna di atas pindah bersama,
  sebanyak yang muat (perilaku app modern). Tap tabung yang sama lagi:
  batal. Tap tabung lain yang tidak bisa menerima: pilihan pindah ke situ.
  Gerakan ilegal: tabung goyang kecil + suara penolakan lembut, tidak ada
  hukuman.
- Tabung selesai (4 bola sewarna): berkilau, bunyi chime, terkunci.
- Menang saat semua warna selesai: modal bintang 1-3 (dari jumlah gerakan
  dibanding par solver), confetti, tombol Level Berikutnya / Main Lagi /
  Pilih Level.
- Fitur gratis semua, tanpa batas: Undo tanpa batas, Restart, Hint
  (solver dari posisi sekarang; kalau posisi sudah buntu, beri tahu
  untuk undo/restart), +Tabung (satu tabung kosong ekstra, sekali per
  level). Tanpa timer yang menghukum; tampilkan jumlah gerakan saja.
- Pilih level: grid nomor, yang sudah terbuka bisa dimainkan ulang,
  bintang per level tersimpan.
- Toggle simbol di bola (untuk yang sulit bedakan warna): tiap warna
  punya simbol sendiri.
- Keyboard: panah pindah fokus antar tabung, Enter/Space pilih, U undo,
  R restart, H hint.

## Game 2: Blok Jatuh

Mekanik persis guideline falling-block modern:

- Papan 10x20 plus buffer tersembunyi di atas. 7 tetromino warna standar
  genre ini (I cyan, O kuning, T ungu, S hijau, Z merah, J biru,
  L oranye), blok glossy dengan highlight.
- Randomizer 7-bag. Hold (sekali per blok). Next queue tampil 3.
  Ghost piece. Rotasi SRS lengkap dengan wall kick 5 tes (tabel JLSTZ
  dan I terpisah). Spawn flat, tengah agak kiri.
- Lock delay 500ms, reset maks 15 kali, reset allowance pulih saat blok
  turun ke baris terendah baru.
- Gravitasi: level naik tiap 10 baris, detik per baris =
  (0.8 - (level-1)*0.007)^(level-1). Soft drop 20x, +1 poin per sel.
  Hard drop langsung kunci, +2 poin per sel.
- Skor: Single 100, Double 300, Triple 500, Quad 800, semua x level.
  T-Spin 400, T-Spin Single 800, Double 1200, Triple 1600 (x level,
  deteksi 3 sudut). Back-to-back x1.5 untuk Quad/T-Spin beruntun.
  Combo +50 x combo x level. Perfect clear bonus. Popup teks aksi
  (mis. "QUAD!", "T-SPIN!") melayang di papan.
- Game over saat blok baru tidak bisa spawn (block out) atau terkunci
  penuh di atas papan (lock out): modal skor, baris, level, skor terbaik,
  tombol Main Lagi.
- Pause (tombol dan tombol P/Esc), lanjut, keluar ke home. Auto-pause
  saat tab disembunyikan.
- Kontrol HP: tombol besar di bawah papan (kiri, kanan, putar, turun,
  jatuhkan, hold). Gestur di papan: geser kiri/kanan = pindah, tap =
  putar, geser bawah = soft drop, flick bawah cepat = hard drop.
- Keyboard: panah kiri/kanan dengan DAS 167ms ARR 33ms, panah bawah
  soft drop, Space hard drop, panah atas/X putar kanan, Z putar kiri,
  C/Shift hold.
- Mode santai buat anak: pilihan kecepatan awal "Santai" (level 1,
  gravitasi setengah) dan "Biasa". Default Santai.

## Kualitas

- `node --test tests/` hijau: tes solver ball sort (board level 1-30
  solvable, gerakan legal/ilegal, undo, menang), tes blok (7-bag,
  SRS kick termasuk T-spin setup, lock delay reset, skor quad/T-spin/
  combo/B2B, game over).
- Tidak ada console error. Load pertama di bawah 1 detik di jaringan
  biasa (total aset < 300KB di luar ikon).
- README.md: cara main, cara deploy Firebase Hosting, catatan gratis
  tanpa iklan. firebase.json dengan header keamanan (CSP self only,
  X-Content-Type-Options, Referrer-Policy, cache HTML no-cache, aset
  immutable) dan .firebaserc placeholder project.
- Jangan commit secret apa pun. Jangan sentuh file di luar folder ini.
