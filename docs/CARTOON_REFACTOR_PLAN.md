# Rencana Refactor Gaya Roblox Kartun (*Rounded Blocky*)

Terakhir diperbarui: 2026-12-23
Status aktif: **Tahap 1 selesai (menunggu tinjauan visual pengguna sebelum masuk Tahap 2)**

## Tujuan & Target Performa
Memindahkan karakter manusia dan hewan Dunia3D dari aset semi-realistis berat (Ara3D + `procedural-runtime` fur shells/DQS/IK) ke gaya **Roblox kartun membulat (*rounded blocky*)** agar:
- Mulus 60 FPS di browser desktop maupun HP Android (Tauri 2).
- Gaya visual **seragam & hidup** (senada dengan bangunan/pohon stylized, tidak kaku, tidak ada bug z-fighting/tekstur hilang).
- **100% offline & instan** tanpa unduhan data eksternal ~50 MB atau file GLB jutaan byte.
- Mudah dikustomisasi dan diserialisasi lewat preset JSON tipis (ramah CLI AI & masa depan editor).

### Anggaran Teknis (Target vs Lama)
| Kategori | Sebelumnya (Lama) | Target Roblox Kartun |
|---|---|---|
| Karakter manusia | 25.962–41.598 tris, 11–24 draw call, 4,8–6,8 MB GLB | ~1.000–2.000 tris, 1–3 material bersama, 0 KB file eksternal |
| Hewan per ekor | `low`: 4 draw call, DQS + fur shells + runtime IK | ~250–900 tris, tanpa fur shells/DQS, animasi prosedural ringan |
| Loading karakter | Web Worker / fetch 11,5 MB GLB | Instan (<10 ms prosedural) |
| Ketergantungan eksternal | `ara3d` + `ara3d-data` (~50 MB) + `procedural-runtime` | Pure Three.js + kit bersama `src/assets/` |

---

## Tahapan & Checklist Progres

### Tahap 1 — Kit & Prototipe Karakter Manusia (Selesai)
- [x] Buat rencana & tracking markdown ([CARTOON_REFACTOR_PLAN.md](./CARTOON_REFACTOR_PLAN.md))
- [x] Buat builder wajah kartun ekspresif berbasis canvas 256×256 dengan frame kedip otomatis (`src/assets/humanoid/cartoon/face.ts`)
- [x] Buat builder reusable `createCartoonHuman(profile)` memakai `RoundedBoxGeometry` (`head segments=2`, `body/limbs segments=1`), reuse `makeFabricMaterial`, rambut/topi/overall/syal/kancing opsional, serta animasi hidup (napas, kedip, ayun lengan/kaki/kepala, bounce jalan/lari) (`src/assets/humanoid/cartoon/factory.ts`)
- [x] Export dari `src/assets/humanoid/index.ts`
- [x] Aktifkan prototipe **Petani** (`farmer`) dan **Warga Perempuan** (`female-villager`) di dunia Peternakan tanpa menghapus kode lama terlebih dahulu
- [x] Verifikasi TypeScript (`npx vue-tsc --noEmit`)
- [ ] **Gerbang tinjauan pengguna:** cek proporsi, wajah, warna, topi, dan animasi jalan/lari di browser

### Tahap 2 — Prototipe Hewan Ternak Utama (Belum mulai)
- [ ] Buat kit hewan Roblox kartun bersama `src/assets/animals/cartoon/` (badan/kepala/kaki `RoundedBoxGeometry`, mata kartun ekspresif, telinga/ekor berayun, pola warna bercak/bulu canvas mini, animasi jalan/makan/kaget/lompat ringan)
- [ ] Prototipe **Sapi** (bercak hitam-putih, moncong pink, lonceng kecil opsional)
- [ ] Prototipe **Domba** (badan awan membulat ala blok lembut, muka gelap, telinga jatuh)
- [ ] Prototipe **Ayam** (mungil bulat, jengger/pial merah, sayap mengepak saat kaget)
- [ ] Pertahankan `getAnimalWorldPosition`, `getAnimalCollisionRadius`, batas kandang, dan antrean makan FIFO
- [ ] Verifikasi visual & performa bersama pengguna sebelum mengganti sisa hewan

### Tahap 3 — Lengkapi Semua Hewan Peternakan (Belum mulai)
- [ ] **Kuda** (dengan varian coat warna seperti sebelumnya)
- [ ] **Kambing** (tanduk kecil melengkung, janggut kecil)
- [ ] **Anjing Shepherd** (moncong & telinga tegak khas, ekor berayun)
- [ ] **Kucing Lumbung** (telinga runcing, ekor panjang meliuk)
- [ ] **Bebek & Angsa** (paruh pipih, kaki berselaput, gaya kolam)
- [ ] Uji tabrakan semua spesies terhadap pagar, bangunan, pohon, hewan lain, dan pemain

### Tahap 4 — Poles Visual & Animasi Hidup (Belum mulai)
- [ ] Haluskan proporsi jika perlu (mis. lebih chibi / lebih Roblox klasik)
- [ ] Tambah aksi ekspresif ringan (melambai, lompat ceria, kaget, makan) tanpa menambah beban berat
- [ ] Evaluasi berbagi geometri & material cache antar hewan sejenis (atau `InstancedMesh` untuk kawanan jauh)
- [ ] Cek konsistensi palet warna karakter/hewan dengan lingkungan Peternakan (pagar, pohon, tanah, air)

### Tahap 5 — Pembersihan Aset & Dependency Lama (Sebagian selesai lebih awal)
- [x] Hapus ketergantungan `ara3d` dari `package.json` (hapus juga `predev`, `setup:ara-assets`, `build:characters` agar tidak mengunduh ulang)
- [x] Hapus `public/ara3d-assets/` (101 MB), `public/models/characters/*.glb` (12 MB), `public/animations/humanoid/` (3,3 MB), 22 GLB hewan tidak terpakai + `manifest.json` (4,0 MB; menyisakan `bird.glb` 48 KB untuk bebek/angsa), `vendor/procedural-animals/` (3,8 MB), `dist/` lama (9,6 MB), `scripts/`, `ara-character.json`, `ara-human.ts`, dan `glb-character.ts`
- [ ] Jalankan `npm install` agar `node_modules/ara3d` & `package-lock.json` ikut bersih (opsional)
- [ ] Hapus `src/assets/animals/procedural-runtime/` & `public/animations/animals/bird.glb` setelah hewan Tahap 2–3 diganti semua
- [ ] Perbarui `docs/ROADMAP.md` & uji build penuh (jika diminta pengguna) + uji performa Android/Tauri

---

## Catatan Desain & Aturan
- **Reuse-first:** semua helper bentuk, wajah canvas, material kain, dan animasi kartun wajib ditaruh di `src/assets/humanoid/cartoon/` dan `src/assets/animals/cartoon/`. File di `src/worlds/` hanya berisi preset warna/proporsi tipis.
- **Serialisasi:** karakter & hewan dikendalikan oleh profil datar (`CartoonHumanProfile`, dan nanti `CartoonAnimalProfile`) yang aman diserialisasi JSON.
- **Jangan lompat tahap:** setiap tahap diverifikasi dulu (`npx vue-tsc --noEmit` + tinjauan pengguna di browser) sebelum melanjutkan ke tahap berikutnya.
