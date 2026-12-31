# Status Proyek (Snapshot Aktif)

Terakhir diperbarui: 2026-12-31

> Simpan dokumen ini **tetap ringkas** (kondisi aktif saja, target `< 4 KB`). Perbarui dengan **mengedit/mengganti** poin lama dan **menghapus** info usang — jangan menumpuk changelog di sini. Riwayat lengkap ada di `git log` dan [CHANGELOG.md](./CHANGELOG.md).

## Stack & Arsitektur Aktif
- **Frontend:** Vue 3 + TypeScript + Vite (`src/App.vue`, komponen utama Options API).
- **3D Runtime:** Three.js (`src/engine/WorldRuntime.ts`) + aset modular kartun Roblox-LEGO di `src/assets/` (0 KB GLB/audio eksternal, 100% offline).
- **Penyimpanan:** Dexie IndexedDB v2 (`src/data/database.ts`, skema proyek `dunia3d-world` v2 dengan `entities`, `chunks`, `vehicles`, `characters`).
- **Native:** Tauri 2 (Android, Linux, Windows, macOS).
- **Audio:** Web Audio API prosedural ([AudioSystem.ts](../src/engine/systems/AudioSystem.ts)) dengan `DynamicsCompressor`, bus reverb ringan, 5 mood BGM 32-step (`farm`, `night`, `indoor`, `city`, `forest`), hujan, suara hewan formant/vibrato, & SFX aksi.

## Fitur Utama yang Aktif
- **8 Zona Dunia Terhubung (`ZoneManager`):** `farmstead`, `terraces`, `orchard`, `mill`, `market`, `irrigation`, `city` (17 bangunan), dan `forest` (mode berburu). Hanya zona aktif yang dirender detail penuh; zona lain berupa siluet ringan.
- **Peternakan & Chunk Streaming:** `ChunkStreamer` (`32 m`, `loadRadius: 1`, `unloadRadius: 2`), manifest serializable (`98+` entitas termasuk 5 kendaraan), 39 hewan kartun (dengan animasi tidur saat malam), dan roster 10 karakter + `CharacterEditorModal`.
- **Benturan hewan:** Profil massa hewan farm dan zona memakai helper bersama; knockback global dibatasi (`2.1` horizontal, hop awal `0.6–0.75`) dan hewan yang sedang jatuh tidak dipush ulang.
- **Benturan kendaraan kota:** Mobil lalu lintas dan parkir terdaftar sebagai actor collider; knockback karakter/kendaraan memakai massa serta kecepatan melalui sistem benturan bersama.
- **Orientasi & batas dunia:** PWA meminta orientasi landscape saat dibuka/ada gesture; perimeter dunia terhalang collider dan ditandai barisan batu instanced.
- **Permukaan kota:** Elevasi permukaan tiap strip jalan dibedakan tipis untuk mencegah z-fighting pada persimpangan.
- **Interior & Kendaraan Lintas Map:** Bangunan enterable dengan furnitur interaktif; kendaraan & hewan yang ditunggangi tetap ter-render lintas zona (`__isMounted = true`) dan otomatis pulang ke asal bila diturunkan di beda zona.
- **Mode Bangun & Kreator:** Builder Mode (katalog, Undo/Redo 50 aksi, snap-grid, duplikat, ekspor/impor `.dunia3d.json`), House Builder (`HouseBuilderView.vue`, 40 komponen, cutaway, denah/keliling, estimasi biaya), serta Creator Mode (rasio `9:16`/`16:9`/`1:1`, rekam WebM, timeline kamera).
- **Mode Siang/Malam & Atmosfer:** 2 preset (`Siang`/`Malam`), fake lamp glow ringan ([lampGlow.ts](../src/assets/core/lampGlow.ts)), isolasi `PointLight` malam (`low: 0`, `medium: 1`, `high: 2`, mati total di interior), kunang-kunang hanya di area tenang (throttle `15 Hz`), dan siklus hujan acak siang hari.
- **Kamera & Kontrol:** 7 preset dengan label jelas `Lock` (`Karakter`, `Belakang`, `Selfie` — kemudi langsung anti feedback loop) vs `Bebas` (`Dekat`, `Sedang`, `Jauh`, `Atas` — selalu mengikuti perpindahan karakter), `enablePan: false`, redaman rotasi, plus tombol **Kunci Putar Kamera**.
- **Interaksi Tombol 1-Tap (`InteractionBar.vue`):** Menggantikan modal chat ngobrol. Maksimal **1 tombol utama + 5 tombol kecil** (sisanya masuk `⋯`), memprioritaskan objek terdekat (NPC: `Tos`/`Peluk`/`Hadiah`/`Pamer`/`Ajak`/`Pose`/`Duduk`/`Misi`/`Toko`; Hewan: `Elus`/`Perah-Telur-Wol`/`Gendong`/`Makan`/`Sikat`/`Bola`/`Nama`), default minimal saat menjauh (`Siul`, `Taruh`, `Lepas`, `Pancing`/`Roti`, perintah *companion*). State sosial tersimpan di `localStorage` (`dunia3d.social.v1`).
- **UI & Performa:** `HomeScreen.vue`, `MiniMap.vue`, switcher grafik `Rendah`/`Sedang`/`Tinggi` (auto `low` di perangkat sentuh), HUD FPS/`renderer.info`, helper `src/assets/core/performance.ts` (`makeSurfaceMaterial`, `attachBlobShadow`, `mergeStaticByMaterial`, `createInstancedGroup`), & aturan wajib [PERFORMANCE_RULES.md](./PERFORMANCE_RULES.md).

## Verifikasi & Utilitas
- Type-check rutin: `npx vue-tsc -p tsconfig.app.json --noEmit` (jangan jalankan `npm run build` penuh kecuali diminta eksplisit).
- Unit test dasar: `npm test` (`tests/core.test.ts`).
- CLI proyek: `npm run cli -- validate|inspect|diff`.

## Backlog / Perlu Cek Manual
- **Peningkatan visual ringan (Stylized Cartoon, aman HP):**
  1. Squash & stretch prosedural saat karakter/hewan melompat, mendarat, atau berinteraksi.
  2. Idle breathing / gerakan hidup halus pada karakter melalui `userData.animation.update` (`src/assets/humanoid/cartoon/factory.ts`).
  3. Tuning warna bayangan & palet siang via `HemisphereLight` + `fill` light di [DayNightCycle.ts](../src/engine/systems/DayNightCycle.ts) (tanpa post-processing/SSAO/Bloom/outline massal).
- Uji visual & performa perangkat nyata (Android APK & desktop) untuk mode malam, kamera kunci saat bertarung di Hutan, audio prosedural, dan tata letak `InteractionBar` pada layar kecil.
- Tinjau 3 temuan audit npm moderate sebelum rilis.
