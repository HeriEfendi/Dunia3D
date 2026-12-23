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

## Workflow Modifikasi & Build Ulang Karakter GLB
Agar karakter manusia ringan di runtime (tidak di-bake ulang di browser setiap reload), karakter Ara3D memakai **spec JSON deklaratif** yang di-export menjadi `.glb` statis:
- **Sumber spec karakter:** `src/worlds/<world>/characters/<id>/ara-character.json` (contoh: `farmer`, `female-villager`).
- **Aset Ara3D lokal (gitignored):** `public/ara3d-assets/` — otomatis diunduh via `npm run setup:ara-assets` (atau `--force` jika ada tekstur yang hilang/rusak).
- **Output GLB runtime:** `public/models/characters/<id>.glb` — dimuat lewat `loadAraCharacterGLB(...)` dari `src/assets/humanoid/`.
- **Setiap kali memodifikasi karakter** (rambut, jenggot, mata, alis, pakaian, warna, sepatu, proporsi, animasi, dll.):
  1. Ubah `ara-character.json` pada folder karakter tersebut (dan jika memakai runtime fallback, selaraskan juga `factory.ts`/`profile.ts`).
  2. Jalankan build ulang GLB untuk karakter yang diubah:
     - Satu karakter: `npm run build:characters -- <id>` (mis. `npm run build:characters -- farmer`)
     - Semua karakter: `npm run build:characters`
  3. Untuk aksesori rawan z-fighting di Ara3D (seperti topi jerami `cowboy_hat` yang brim-nya datar tanpa ketebalan dan menyembunyikan rambut), gunakan `hat: "none"` di spec JSON lalu pasang komponen solid reusable dari `src/assets/humanoid/parts/hat.ts` (`buildHat`) melalui opsi `strawHat: true` pada `loadAraCharacterGLB(...)`.
  4. Pertahankan `faceShapes: false`, `speechShapes: false`, `carry: "none"`, `detail: "low"`, `rig: "game_lite"`, dan daftar animasi seminimal yang dipakai runtime (`idle,walk,run`) agar ukuran GLB dan beban GPU tetap ringan.
  5. Verifikasi dengan `npx vue-tsc --noEmit` lalu cek visual karakter di browser (`npm run dev`).

## Referensi
- Status: [docs/STATUS.md](docs/STATUS.md)
- Arsitektur: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Format proyek: [docs/PROJECT_FORMAT.md](docs/PROJECT_FORMAT.md)
- Rencana: [docs/ROADMAP.md](docs/ROADMAP.md)
