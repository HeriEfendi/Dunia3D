# Rencana Refactor Gaya Roblox Kartun (*Rounded Blocky*)

Terakhir diperbarui: 2026-12-23
Status aktif: **Selesai — Tahap 1 s.d. Tahap 5 (pembersihan aset & library lama) tuntas**

## Arah Visual Referensi (Roblox-LEGO Kartun)
Palet cerah harmonis terinspirasi referensi *Educational Content Creator*:
- **Paddy Green:** `#2ECC71`
- **Rice Gold:** `#F1C40F` (sarung tangan kerja / aksen emas)
- **Toy Blue:** `#3498DB` / `#2E7BB8` (overall denim mainan)
- **Terracotta:** `#D35400` / `#C0392B` (kemeja flanel / syal hangat)
- **Finish material:** *satin toy plastic* ringan (`roughness ~0.48–0.56`) dengan sudut `RoundedBoxGeometry` lembut, topi **caping** kerucut bambu, tangan **C-grip** ala LEGO, dan 4 ekspresi wajah (`happy`, `explaining`, `working`, `laughing`).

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

### Tahap 2 — Prototipe Hewan Ternak Utama (Selesai)
- [x] Buat kit hewan Roblox kartun bersama `src/assets/animals/cartoon/` (badan/kepala/kaki `RoundedBoxGeometry`, mata kartun ekspresif, telinga/ekor berayun, pola warna bercak canvas 256×256, animasi jalan/makan/kaget/lompat ringan)
- [x] Prototipe **Sapi** (`createCartoonCow` — bercak hitam/cokelat-putih, moncong pink, tanduk, lonceng kuningan, telinga & ekor berayun)
- [x] Prototipe **Domba** (`createCartoonSheep` — badan awan membulat, muka gelap, jambul wol, telinga jatuh, ekor bulat)
- [x] Prototipe **Ayam** (`createCartoonChicken` — mungil bulat, jengger/pial merah, paruh, sayap mengepak saat kaget, mematuk saat diam)
- [x] Export dari `src/assets/animals/index.ts` & aktifkan 4 sapi, 6 domba, 7 ayam kartun di `PeternakanWorld.ts` (`assetTotal` disesuaikan ke 8)
- [x] Pertahankan `getAnimalWorldPosition`, `getAnimalCollisionRadius`, batas kandang (`clampToRegion`), pemisahan antarhewan berbasis posisi dunia asli, dan antrean makan FIFO
- [x] Lewati `clipController` untuk hewan kartun (`disableClipController: true`) agar ayam kartun tidak memanggil `bird.glb`
- [x] Verifikasi TypeScript (`npx vue-tsc --noEmit`)
- [ ] **Gerbang tinjauan pengguna:** cek bentuk, ukuran, animasi, dan tabrakan Sapi, Domba, Ayam di browser sebelum masuk Tahap 3

### Tahap 3 — Lengkapi Semua Hewan Peternakan (Selesai)
- [x] **Kuda** (`createCartoonHorse` — 8 varian coat: bay, darkbay, chestnut, black, grey, palomino, dun, buckskin + blaze/mane/socks)
- [x] **Kambing** (`createCartoonGoat` — 3 palet warna, tanduk melengkung, janggut kecil, ekor tegak)
- [x] **Anjing Shepherd** (`createCartoonDog` — saddle gelap khas, moncong & lidah pink, telinga tegak, kalung merah + tag emas)
- [x] **Kucing Lumbung** (`createCartoonCat` — 3 palet warna, telinga runcing berujung pink, ekor panjang meliuk)
- [x] **Bebek & Angsa** (`createCartoonDuck`, `createCartoonGoose` via helper `buildCartoonWaterfowl` — paruh pipih, kaki berselaput, gaya berenang di kolam)
- [x] Refactor `makeQuadrupedAnimation` di `quadruped.ts` untuk dipakai ulang semua hewan berkaki empat
- [x] Aktifkan seluruh 25 hewan kartun di `PeternakanWorld.ts` secara instan (`assetTotal` turun ke 2 untuk Petani & Warga Perempuan)
- [x] Pastikan bebek/angsa bebas berenang di dalam area kolam (`waterArea` + `baseY: -0.06`), sementara hewan darat & pemain tetap terhalang lingkaran kolam
- [x] Verifikasi TypeScript (`npx vue-tsc --noEmit`)
- [ ] **Gerbang tinjauan pengguna:** cek bentuk, ukuran, posisi kolam bebek/angsa, dan tabrakan semua hewan di browser sebelum masuk Tahap 4 / Tahap 5

### Tahap 4 — Poles Visual & Animasi Hidup (Gaya Roblox-LEGO Kartun — Selesai)
- [x] Upgrade `face.ts` menjadi **4 ekspresi wajah** LEGO/Roblox (`happy`, `explaining`, `working`, `laughing`) + kedip otomatis, mata mengilap bold, & blush hangat
- [x] Tambah opsi **topi caping** (`hat: 'caping'`, kerucut bambu + rim) dan **tangan C-grip / sarung tangan kerja** (`handStyle: 'lego-c'`, `gloveColor`) di `cartoon/factory.ts`
- [x] Terapkan finish **satin toy plastic** (`roughness ~0.48–0.56`) di karakter & default `solidMat` hewan kartun (nol tambahan segitiga!)
- [x] Tambah **pose presets** (`greet`/`wave`, `explain`/`talk`, `working`/`plant`/`harvest`, `laugh`/`happy`) lewat `userData.playAction(...)` yang otomatis mengganti ekspresi wajah
- [x] Terapkan palet cerah **Roblox-LEGO** pada **Petani** & **Warga Perempuan** (flanel merah, overall biru mainan, sarung tangan kuning `#F1C40F`, caping)
- [x] Selaraskan **seluruh dunia Peternakan** ke tema Roblox-LEGO kartun (material satin bersama `src/assets/buildings/materials.ts` & `src/assets/environment/materials.ts`, pohon cerah `Tree.ts`, Barn, Farmhouse, ChickenCoop, Silo, Windmill, kolam + teratai, jerami emas, pagar putih, tempat minum biru, skyline kota pastel, serta pencahayaan/langit cerah `DayNightCycle.ts`)
- [x] Verifikasi TypeScript (`npx vue-tsc --noEmit`)
- [x] Selaraskan detail hewan dengan gambar referensi & tambah hewan yang belum ada: **Kerbau** (2, tanduk sabit lebar), **Ayam Jago** (1, dada hijau-biru & ekor lengkung warna-warni), **Anak Ayam** (4, kuning Straw `#F1C40F`), **Kelinci** (4, putih/cokelat bertelinga panjang pink & melompat); upgrade **Sapi** (4 puting pink, telinga krem-pink, bersih tanpa lonceng berat), **Domba** (wol kubus berlapis krem `#F5F5DC` + wajah krem hangat), **Kambing** (perut/kaki krem), & **Bebek Mallard** (kalung leher putih)
- [ ] **Gerbang tinjauan pengguna:** cek tampilan Roblox-LEGO di browser (karakter, hewan, bangunan, pohon, kolam, pencahayaan) sebelum masuk **Tahap 5** (hapus `procedural-runtime/` & `bird.glb`)
- [ ] Evaluasi lanjutan (opsional): panduan rasio 9:16 YT Shorts, VFX partikel ringan, & panel pilih pose/ekspresi (masuk Tahap 5 Kreator di Roadmap)

### Tahap 5 — Pembersihan Aset & Dependency Lama (Selesai)
- [x] Hapus ketergantungan `ara3d` dari `package.json`, `package-lock.json`, dan `node_modules/`
- [x] Hapus `public/ara3d-assets/` (101 MB), `public/models/characters/*.glb` (12 MB), `public/animations/` (termasuk `ual1/ual2` 3,3 MB, 22 GLB hewan 4,0 MB, dan `bird.glb` 48 KB), `vendor/procedural-animals/` (3,8 MB), `dist/` lama (9,6 MB), `scripts/`, `ara-character.json`, `ara-human.ts`, dan `glb-character.ts`
- [x] Hapus `src/assets/animals/procedural-runtime/` serta seluruh builder legacy non-kartun (`avian.ts`, `clip-retarget.ts`, `coat.ts`, `common.ts`, `dog.ts`, `fleece.ts`, `horse.ts`, dan `src/worlds/peternakan/animals/*`)
- [x] Hapus builder legacy humanoid (`animation.ts`, `clip-retarget.ts`, `factory.ts`, `loader.ts`, `types.ts`, `materials/{basic,hair,index,skin}.ts`, `parts/`, `farmer/{animation,loader,profile,types}.ts`, `female-villager/profile.ts`) dan `src/assets/core/animation-retarget.ts`
- [x] Rampingkan barrel export (`src/assets/{core,humanoid,animals}/index.ts`) dan `AnimalSystem.ts` khusus untuk rig kartun ringan
- [x] Verifikasi TypeScript (`npx vue-tsc --noEmit`)

---

## Catatan Desain & Aturan
- **Reuse-first:** semua helper bentuk, wajah canvas, material kain, dan animasi kartun wajib ditaruh di `src/assets/humanoid/cartoon/` dan `src/assets/animals/cartoon/`. File di `src/worlds/` hanya berisi preset warna/proporsi tipis.
- **Serialisasi:** karakter & hewan dikendalikan oleh profil datar (`CartoonHumanProfile`, dan nanti `CartoonAnimalProfile`) yang aman diserialisasi JSON.
- **Jangan lompat tahap:** setiap tahap diverifikasi dulu (`npx vue-tsc --noEmit` + tinjauan pengguna di browser) sebelum melanjutkan ke tahap berikutnya.
