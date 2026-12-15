# Research notes, 2026-12-15

## Ball sort (genre standard, dari app populer)
- Tabung kapasitas 4, 2 tabung kosong, warna naik 3 ke 12.
  https://zizugames.com/games/ball-sort
- Rangkaian sewarna di atas pindah bersama sebanyak yang muat; undo
  tanpa batas; hint; extra tube; restart; tanpa timer/hukuman; board
  terverifikasi solvable oleh solver.
  https://webgameplus.com/games/ball-sort-puzzle/
  https://ballsort.com/how-to-play
- App Store version: 10.000 level, bintang 1-3, daily challenge, simbol
  warna untuk colorblind, +Tube sampai 2 per level, hint. Semua itu
  dikunci iklan/koin di app, di versi kita gratis semua.
  https://apps.apple.com/iq/app/ball-sort-color-puzzle-game/id1550516821
  https://play.google.com/store/apps/details?id=com.ball.sort.game.puzzlefun&hl=en&gl=vu

## Falling blocks (guideline modern)
- Papan 10x20 + buffer, 7-bag, hold sekali per blok, ghost, SRS 5 kick
  tests, lock delay 0.5s 15 reset, next queue.
  https://playjolti.com/tips/tetris-guideline
  https://www.tetris.wiki/Guideline
- Skor Single/Double/Triple/Quad 100/300/500/800 x level, T-Spin
  400/800/1200/1600, combo 50 x combo x level, soft drop +1/sel,
  hard drop +2/sel, level naik tiap 10 baris, gravitasi
  (0.8-(level-1)*0.007)^(level-1) detik/baris, DAS 167ms ARR 33ms.
  https://tetris.ultimate-games.app/manual/

## Keputusan
- Nama original "Main Yuk!", game "Sortir Bola" dan "Blok Jatuh".
  Mekanik genre sama persis, nama/logo/aset Tetris tidak dipakai
  (trademark). Visual gaya app mobile (indigo gelap, glossy) tapi
  digambar sendiri pakai CSS/SVG.
- Web PWA vanilla, offline, localStorage. Firebase Hosting saja,
  Firestore tidak perlu (tidak ada data server, progress lokal).
- Gratis total: tidak ada iklan, IAP, login, tracking, request keluar.
