# Panduan Agen Dunia3D

## Tujuan
Bangun aplikasi dunia 3D open-world untuk browser dan, melalui Tauri 2, Android, Linux, Windows, serta macOS. Dunia dapat dijelajahi, dibangun, dan kelak dipakai untuk membuat konten video.

## Stack dan batas modul
- Vue 3 + TypeScript + Vite untuk aplikasi/UI.
- Three.js untuk renderer dan runtime dunia; jangan simpan objek Three.js di state Vue/Dexie.
- Dexie untuk penyimpanan lokal IndexedDB.
- Tauri 2 untuk target native; fitur khusus OS harus berada di adapter terpisah.
- CLI AI kelak membaca/menulis format proyek tervalidasi, bukan mengubah scene runtime secara langsung.

## Aturan kerja
- Pertahankan format proyek berversi dan beri migrasi untuk perubahan skema.
- Gunakan ID stabil bagi proyek, chunk, lokasi, aset, dan entitas.
- Perubahan dunia harus dapat diserialisasi; hindari logika konten yang hanya hidup dalam scene.
- Setiap aset karakter, hewan, tumbuhan, dan bangunan memiliki builder/file tersendiri; file world hanya menyusun komposisi.
- **Modular & reuse-first (`src/assets/`)**: semua primitif geometri/tekstur/material dan bagian tubuh/bangunan/tumbuhan/lingkungan yang dapat dipakai ulang harus berada di `src/assets/` (`core/`, `humanoid/`, `animals/`, `buildings/`, `plants/`, `environment/`), bukan diduplikasi di dalam folder world atau per aset.
  - Karakter manusia baru harus dibuat sebagai *profile/preset* tipis di atas `src/assets/humanoid/` (`createHumanoid(profile)`, `loadHumanoid(profile)` untuk GLB-first/LOD), hanya mengubah ciri khas (kulit, rambut, janggut, pakaian, warna, topi, skala), bukan membangun ulang anatomi dari nol.
  - Hewan sekeluarga harus memakai ulang builder bersama di `src/assets/animals/` (mis. bebek/angsa memakai `avian.ts` dengan `webbed: true` & paruh lebih pipih; kambing/rusa/babi memakai `common.ts` `buildQuadrupedLeg`, `addAnimalEye`, `addTaperedEar`, `addCurvedTail` dan `coat.ts` `furTexture`/`makeHideBumpTexture`; alpaka/domba memakai `fleece.ts`).
  - Bangunan, tumbuhan, dan tekstur alam baru memakai ulang komponen bersama di `src/assets/buildings/` (`materials.ts`, `addGableWall`, `addPitchedRoof`, `addWindow`), `src/assets/plants/` (`createFlaredTrunk`, `createScallopedCone`, `addCanopyClusters`), dan `src/assets/environment/` (`createGrassTextures`, `createDirtTexture`).
- Muat dunia bertahap berdasarkan chunk. Jangan mengasumsikan seluruh dunia selalu berada di memori.
- Perbarui `docs/STATUS.md` dan roadmap saat menyelesaikan fitur atau mengubah rencana.
- Jangan menandai fitur sebagai selesai jika masih berupa placeholder.
- **Build/verifikasi:** jangan jalankan `npm run build` atau build penuh secara otomatis; build proyek bisa lama. Gunakan diagnostics TypeScript/editor dan pemeriksaan statis yang relevan. Jalankan build penuh hanya jika pengguna secara eksplisit memintanya.

## Referensi
- Status: [docs/STATUS.md](docs/STATUS.md)
- Arsitektur: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Format proyek: [docs/PROJECT_FORMAT.md](docs/PROJECT_FORMAT.md)
- Rencana: [docs/ROADMAP.md](docs/ROADMAP.md)
