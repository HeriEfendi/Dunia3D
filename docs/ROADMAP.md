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
- [ ] Pemilihan, penempatan, pemindahan, dan penghapusan objek
- [ ] Karakter/hewan sebagai entitas bertipe dengan ID stabil
- [ ] Simpan/muat perubahan dunia dan titik lokasi
- [ ] Impor/ekspor proyek

## Tahap 3 — Dunia ekspansif
- [ ] Skema chunk dan indeks entitas
- [ ] Streaming chunk sekitar pemain/lokasi
- [ ] Persistensi perubahan chunk dan migrasi format
- [ ] Pengujian performa pada perangkat target

## Tahap 4 — Konten berbantuan AI
- [ ] CLI untuk validasi, inspeksi, dan perubahan proyek
- [ ] Skema perintah aman dengan preview/diff
- [ ] Generasi scene/konten sosial yang dapat diulang dengan seed

## Tahap 5 — Kreator dan distribusi
- [ ] Kamera sinematik dan preset rasio video (termasuk template 9:16 YT Shorts, panel pose/ekspresi, VFX ringan & subtitle sesuai arah referensi Roblox-LEGO)
- [ ] Rekam/ekspor, teks, audio, dan timeline
- [ ] Integrasi Tauri 2 serta uji target desktop/mobile
