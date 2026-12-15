# Main Yuk!

Game web puzzle seru buat anak. Dua game dalam satu halaman:

- **Sortir Bola** — susun bola warna-warni ke tabung yang benar
- **Blok Jatuh** — susun blok jatuh untuk menghapus baris

**100% gratis: tanpa iklan, tanpa in-app purchase, tanpa login, tanpa tracking.**

---

## Cara Main

### Sortir Bola

1. Tap tabung berisi bola — bola paling atas terangkat.
2. Tap tabung lain untuk memindahkan bola. Hanya bisa pindah ke tabung kosong atau tabung dengan bola warna sama di atasnya.
3. Rangkaian bola sewarna di atas pindah sekaligus.
4. Tabung selesai saat semua 4 bola satu warna.
5. Menang jika semua warna terkelompok.

**Fitur gratis:**
- **Undo** tanpa batas
- **Restart** level kapan saja
- **Hint** — solver otomatis menunjukkan langkah selanjutnya
- **+Tabung** — satu tabung kosong ekstra per level (sekali pakai)
- **Simbol** — tampilkan simbol di bola untuk bantu bedakan warna

**Keyboard:** `←→` navigasi · `Enter/Space` pilih · `U` undo · `R` restart · `H` hint

### Blok Jatuh

1. Blok jatuh dari atas. Susun agar baris penuh.
2. Baris penuh otomatis terhapus.
3. Level naik tiap 10 baris, blok makin cepat.

**Kontrol HP:**
- Tombol ←→ : geser blok
- ↻↺ : putar blok
- ↓ : soft drop (lebih cepat)
- **Jatuhkan** : langsung ke bawah (hard drop)
- ⇧ : simpan (hold) blok sekarang

**Gestur di papan:**
- Geser kiri/kanan → pindah blok
- Tap → putar blok
- Geser bawah → soft drop
- Flick bawah cepat → hard drop

**Keyboard:** `←→` geser · `↓` soft drop · `Space` hard drop · `↑/X` putar CW · `Z` putar CCW · `C/Shift` hold · `P/Esc` pause

**Mode:**
- **Santai** — kecepatan setengah, cocok buat anak
- **Biasa** — kecepatan standar

---

## Deploy ke Firebase Hosting

### Prasyarat

```bash
npm install -g firebase-tools
firebase login
```

### Setup project baru

```bash
# Di folder ini:
firebase init hosting
# - Pilih project Firebase kamu
# - Public directory: public
# - Single-page app: No
# - Overwrite index.html: No
```

Atau edit `.firebaserc` langsung:

```json
{
  "projects": {
    "default": "nama-project-firebase-kamu"
  }
}
```

### Deploy

```bash
firebase deploy --only hosting
```

### Free tier

Firebase Hosting gratis (Spark plan):
- 10 GB storage
- 360 MB/hari transfer
- SSL otomatis
- CDN global

Tidak perlu Firestore — semua progress disimpan di `localStorage` browser.

---

## Jalankan Lokal

Tidak butuh build step. Pakai server HTTP sederhana:

```bash
# Python
python3 -m http.server 8080 --directory public

# Node (npx)
npx serve public

# Atau langsung buka public/index.html di browser
```

---

## Tes

```bash
node --test tests/ballsort.test.js tests/blok.test.js
```

Atau via npm:

```bash
npm test
```

---

## Teknis

- Vanilla HTML/CSS/JS, tanpa framework, tanpa CDN.
- PWA: installable, offline penuh setelah load pertama (Service Worker cache-first).
- Progress tersimpan di `localStorage`.
- Suara via Web Audio API (tidak ada file audio — semua di-generate).
- Ball sort solver pakai BFS dengan pruning heuristik.
- Blok Jatuh: SRS rotation, 7-bag randomizer, T-Spin detection, lock delay 500ms/15 reset.

---

*Dibuat dengan ❤️ untuk anak-anak Indonesia.*
