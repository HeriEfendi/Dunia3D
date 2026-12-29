# Roadmap

## Tahap 1 — Pondasi aplikasi
- [x] Vue, TypeScript, Vite, Three.js, Dexie
- [x] Viewport eksplorasi dan menu lokasi
- [x] Simpan proyek lokal
- [x] Pisahkan runtime generik dari modul world peternakan yang diturunkan dari HTML master
- [x] Port builder model rinci sapi, domba, ayam, petani dan komponen bangunan/properti ke file modular
- [x] Pisahkan helper geometri, material/tekstur, dan kontrak rig farmer ke modul tersendiri
- [x] Susun farmer dalam folder slug terpisah dengan factory dan builder bagian tubuh
- [x] Pecah eyes/hair dan material/utilitas farmer; lengkapi GLB-first, procedural fallback, dan LOD
- [x] Ekstrak kit aset 3D lintas-dunia (`src/assets/core`, `humanoid`, `animals`, `buildings`, `plants`) tanpa duplikasi helper geometri/bagian tubuh
- [x] Tambahkan preset karakter perempuan berbasis humanoid bersama dan tampilkan sebagai NPC di dunia peternakan
- [x] Gunakan GLB animasi farmhand dengan skin rig dan klip walking bawaan
- [x] Pemilih karakter player untuk petani, warga perempuan, dan farmhand GLB
- [x] Siklus siang/malam, awan bergerak, kincir berputar, AI wandering hewan, animasi jalan, dan klik-ke-jalan
- [x] Joystick sentuh dan collider dasar untuk lingkungan/hewan
- [x] A* untuk rute klik-ke-jalan mengitari rintangan
- [x] Resolusi pemisahan antarhewan untuk mencegah sapi/domba saling menembus
- [x] Reaksi ayam melompat dan mengepak saat pemain mendekat/menyentuh area tabrakan
- [x] Variasi animasi ayam: idle, jalan, mematuk, dan melihat sekitar
- [x] Variasi animasi domba: idle, merumput, reaksi kaget, lari menjauh, dan transisi mendarat
- [x] Batasi sapi dan domba yang makan maksimal empat sekaligus dengan antrean FIFO
- [x] Tambahkan bebek dan angsa di area kolam dengan builder avian dan animasi bersama
- [x] Tambahkan 5 zona dunia baru terhubung jalan & pindah instan (**Sawah Terasering**, **Kebun Sayur & Buah**, **Gudang & Penggilingan**, **Pasar Tani & Distribusi**, **Area Irigasi & Sungai**) — zona non-aktif dirender sebagai siluet ringan (`ZoneManager`)
- [x] Tambahkan kuda, anjing penjaga, kucing lumbung, serta jalan keluar menuju kota dan hutan
- [x] Ganti anjing penjaga berbentuk domba dengan Shepherd procedural Three.js tanpa GLB
- [x] Pakai generator Shepherd asli procedural-animals pada source project kualitas low, tanpa dependency vendor eksternal
- [x] Migrasikan sapi, domba, ayam, kambing, dan kucing ke generator procedural-animals bersama
- [x] Tampilkan loading screen progres sampai seluruh aset hewan awal selesai dibuat
- [x] Gunakan Ara3D untuk farmer/warga dengan 15 animasi umum pada detail low dan fallback humanoid lokal
- [x] Self-host data Ara3D secara lokal via skrip unduh (`public/ara3d-assets/` di-ignore dari Git) agar repo ramping namun tetap offline-ready
- [x] Ganti siluet kuda berbentuk sapi dengan generator horse procedural-animals kualitas low dan delapan coat acak
- [x] Refactor bertahap karakter, hewan, & dunia ke gaya Roblox-LEGO kartun membulat ringan ([CARTOON_REFACTOR_PLAN.md](./CARTOON_REFACTOR_PLAN.md)) — Tahap 1–5 selesai, termasuk pembersihan penuh aset & library lama (`ara3d`, `procedural-runtime`, GLB lama)
- [ ] Verifikasi build penuh dan uji kontrol lintas ukuran layar (TypeScript & validasi skema v2 lolos; `npm run build` menunggu permintaan eksplisit)
- [x] Pisahkan scene menjadi sistem dunia dan entitas yang dapat diserialisasi (`dunia3d-world` v2, manifest 98 entitas ber-ID stabil, migrasi v1→v2, chunk index 32 m, obstacle turunan)

## Tahap 2 — Dunia yang bisa dibangun
- [x] Pemilihan, penempatan, pemindahan, rotasi, dan penghapusan objek (Builder Mode + katalog 24+ aset termasuk 5 kendaraan + ring seleksi + sinkron kolisi live)
- [x] Karakter/hewan/kendaraan sebagai entitas bertipe dengan ID stabil (`dunia3d-world` v2, `createEntityId`, `scene.userData.entityOps`)
- [x] Simpan/muat perubahan dunia, kendaraan, karakter kustom, dan titik lokasi (Dexie + tambah/hapus titik lokasi kustom)
- [x] Impor/ekspor proyek JSON berversi (`serializeWorldProject` / `parseWorldProjectJson` dengan validasi, migrasi otomatis, & karakter kustom)
- [x] Undo/Redo (`Ctrl+Z` / `Ctrl+Y`), snap-to-grid (`Off`/`0.5m`/`1m`/`2m`), dan duplikat entitas di Builder Mode

## Tahap 3 — Dunia ekspansif
- [x] Skema chunk dan indeks entitas (`WorldChunk` berversi, `WORLD_CHUNK_SIZE = 32` m, `ChunkStreamer`)
- [x] Streaming chunk sekitar pemain/lokasi (load radius `1`, unload radius `2` dengan hysteresis, `O(1)` saat tetap di chunk yang sama)
- [x] Persistensi perubahan chunk dan migrasi format (Dexie v2 tabel `chunks` + increment `version` per chunk berubah + migrasi otomatis `v1 → v2`)
- [x] Preset waktu 2 mode nyaman (Siang lembut tidak terlalu terik & Malam) + MiniMap 7 zona (termasuk Kota Dunia3D)
- [x] Cleanup GPU interior cache, `floatingHearts`, & `heartTexture` di `WorldRuntime.dispose()`
- [x] Refactor awal `WorldRuntime.ts` (ekstrak `CameraPresets.ts` & `PettingFx.ts`, -138 baris); lanjutan pemecahan `builders.ts`/`CharacterEditorModal.vue`/`App.vue` opsional
- [x] Efek partikel ringan (debu langkah, kunang-kunang malam, siklus hujan acak siang hari `Cerah → Mendung → Hujan`), lampu otomatis malam (lampu jalan, jendela, kendaraan + headlight), & mini aktivitas santai (5 misi eksplorasi)
- [x] Automated test dasar (`npm test` via Node built-in test runner: migrasi skema `v1 → v2`, validasi JSON, `ChunkStreamer`, `CameraTimelineRunner`)
- [x] Konfigurasi `manualChunks` bundle splitting di Vite (`vendor-three`, `vendor-app`, `world-city-interiors`, `world-zones`)
- [ ] Pengujian performa pada perangkat target (HP Android via Tauri 2 — uji manual)

## Tahap 4 — Konten berbantuan AI
- [x] CLI dasar untuk validasi, inspeksi, dan diff proyek (`npm run cli -- validate|inspect|diff`)
- [ ] Generasi scene/konten sosial otomatis berbasis seed

## Tahap 5 — Kreator dan distribusi
- [x] Kamera sinematik (keyframe timeline ease-in-out) dan preset rasio video (`Bebas`, `9:16`, `16:9`, `1:1`) di Mode Foto/Kreator
- [x] Rekam/ekspor video WebM ringan (`canvas.captureStream()` + `MediaRecorder`)
- [ ] Teks/subtitle, track audio ekspor, dan penyimpanan timeline kamera ke proyek
- [x] Fondasi Tauri 2 dan workflow rilis otomatis GitHub Actions untuk Linux, Windows, macOS, dan Android (rilis saat tag `v*`)
- [x] Menu samping dapat ditampilkan/disembunyikan pada viewport kecil agar area dunia tetap leluasa
- [ ] Uji artefak pada target desktop/mobile; signing Android dan notarization macOS untuk distribusi publik
