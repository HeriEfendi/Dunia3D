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
- **Kelola `docs/STATUS.md` secara ringkas (snapshot aktif, bukan changelog):** saat menyelesaikan fitur atau mengubah perilaku, **edit/ganti** entri terkait dan **hapus** bagian yang sudah tidak relevan/usang — jangan hanya menumpuk bullet baru di bawah (target `< 4 KB`). Simpan riwayat jangka panjang di `git log` atau [docs/CHANGELOG.md](docs/CHANGELOG.md) (jangan wajib dibaca agen tiap sesi).
- Jangan menandai fitur sebagai selesai jika masih berupa placeholder.
- **Build/verifikasi:** jangan jalankan `npm run build` atau build penuh secara otomatis; build proyek bisa lama. Gunakan diagnostics TypeScript/editor dan pemeriksaan statis yang relevan. Jalankan build penuh hanya jika pengguna secara eksplisit memintanya.

## Gaya Visual & Karakter Aktif (Roblox Kartun Membulat)
Karakter manusia aktif menggunakan kit prosedural ringan **`src/assets/humanoid/cartoon/`** (`createCartoonHuman(profile)` dengan `RoundedBoxGeometry`, wajah canvas 256×256 berkedip, dan `makeFabricMaterial` bersama) — tanpa aset eksternal/Ara3D/GLB berat.
- Rencana refactor bertahap & progress checklist: [docs/CARTOON_REFACTOR_PLAN.md](docs/CARTOON_REFACTOR_PLAN.md).
- Untuk memodifikasi tampilan karakter (warna, rambut, topi, pakaian, ekspresi), ubah preset tipis di `src/worlds/<world>/characters/<id>/factory.ts`, lalu verifikasi dengan `npx vue-tsc --noEmit` dan cek visual di `npm run dev`.
- **Polish visual *Stylized Cartoon* (aman HP):** gunakan *squash & stretch* prosedural (lompat/mendarat/interaksi), *idle breathing* via `userData.animation.update`, dan tuning warna bayangan/palet via `HemisphereLight` + `fill` light di `DayNightCycle.ts` — hindari Bloom, SSAO, post-processing berat, atau outline *inverted hull* massal.
- **Arah seni (*Cozy Stylized Cartoon*):** *Farm Together 2* sebagai referensi environment/terrain/tanaman/bangunan hangat, *Paleo Pines* sebagai referensi palet warna harmonis, hewan, dan proporsi chunky/membulat (anatomi karakter manusia tetap memakai kit Roblox kartun membulat `src/assets/humanoid/cartoon/`). Utamakan variasi rona rumput lembut, kanopi membulat, finishing rounded pada properti (patuhi cap `segments`), batasi transparansi/overdraw, dan jangan korbankan performa demi detail yang tak terlihat pemain.

## Aturan Performa & Standarisasi Wajib (Baca Sebelum Menulis Aset/Zona/Engine/UI)
Detail lengkap, tabel optimasi existing, kontrak `userData`, & checklist 10 poin: [docs/PERFORMANCE_RULES.md](docs/PERFORMANCE_RULES.md). Ringkasan tegas yang **tidak boleh dilanggar**:
- **Material:** gunakan `makeSurfaceMaterial`, `mat()`, `solidMat()`, atau `src/assets/buildings/materials.ts`. Jangan buat `new THREE.MeshStandardMaterial` di dalam loop atau untuk permukaan matte (otomatis `MeshLambertMaterial` karena scene tidak memakai `scene.environment`). Sisakan `MeshStandardMaterial` hanya untuk kaca, air, logam, atap seng, & cat mengilap.
- **Draw call & Instancing:** objek berulang statis (≥ 6 buah identik seperti pohon, batu, pagar, jamur, tanaman) **wajib** memakai `createInstancedGroup` (`InstancedMesh`). Bangunan/properti/jalan statis multi-bagian **wajib** memanggil `mergeStaticByMaterial(group)` (menjaga 100% tekstur, UV & bump map — jangan buang tekstur jadi warna polos).
- **Blob shadow & subtree dinamis:** setiap builder karakter manusia & hewan kartun baru **wajib** memanggil `attachBlobShadow(root, rx, rz, 0.015)` (tampil otomatis saat preset `low`). Subtree 3D baru yang di-spawn setelah init wajib melewati `applyQualityToSubtree(...)`.
- **Optimasi existing (jangan rusak/bypass):** pertahankan `QUALITY_PROFILES` (`low`/`medium`/`high`), auto-`low` sentuh & cap `roundedBox`, `shadowMap.autoUpdate = (quality === 'high')`, `ChunkStreamer` (`32 m`), `ZoneManager` (detail vs siluet), throttle kunang-kunang `15 Hz` & `CROWDED_NO_FIREFLY_ZONES`, isolasi interior, serta `userData.__isMounted`.
- **Cahaya & bayangan:** pakai `addFakeLampGlow` untuk lampu malam; dilarang menambah `PointLight`/`SpotLight` bebas di luar kuota `maxNightLights`. Objek kecil di tanah pakai `castShadow = false`.
- **Loop `update(delta)` & memory:** dilarang membuat `new THREE.Vector3/Matrix4/Material/canvas` atau `scene.traverse()` per frame. Gunakan `userData.dispose = () => undefined` hanya untuk aset ter-cache; aset unik wajib di-dispose.
- **Standarisasi kode & kontrak:** `src/domain` bebas `vue`/`three`/`dexie`; komponen baru di `src/components/` memakai Options API (`defineComponent`); jangan simpan objek Three.js di state Vue/Dexie; patuhi key `userData` standar (`noMerge`, `dynamic`, `isBlobShadow`, `__isMounted`, `animation`, `playAction`, `face`, `dispose`). Jangan merge objek bergerak/beranimasi.

## Referensi
- Aturan Performa: [docs/PERFORMANCE_RULES.md](docs/PERFORMANCE_RULES.md)
- Status: [docs/STATUS.md](docs/STATUS.md)
- Arsitektur: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Format proyek: [docs/PROJECT_FORMAT.md](docs/PROJECT_FORMAT.md)
- Rencana: [docs/ROADMAP.md](docs/ROADMAP.md)
