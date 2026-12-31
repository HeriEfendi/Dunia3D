# Aturan Performa & Standarisasi Engine Dunia3D (WAJIB untuk Semua Agen)

Dokumen ini adalah **pagar pengaman wajib** agar setiap aset 3D, zona, efek, UI, dan logika baru di Dunia3D tetap ringan di browser & HP (Android/Tauri 2), rapi secara arsitektur, dan **tidak merusak optimasi yang sudah ada** maupun mengurangi kualitas visual.

> **Baca file ini sebelum membuat atau memodifikasi file di `src/domain/`, `src/data/`, `src/engine/`, `src/assets/`, `src/worlds/`, atau `src/components/`.**

---

## 1. Helper Performa Wajib (`src/assets/core/performance.ts`)

Gunakan helper bersama ini — **jangan** bikin implementasi sendiri dari nol:

| Kebutuhan | Helper Wajib | Catatan |
|---|---|---|
| Material permukaan umum | `makeSurfaceMaterial(opts)` | Otomatis memilih `MeshLambertMaterial` untuk permukaan matte (`metalness === 0 && roughness >= 0.65`) dan `MeshStandardMaterial` hanya bila butuh kilau/logam/kaca. |
| Material warna solid cached | `mat(color, roughness, metalness)` (`core/materials.ts`) atau `solidMat(color, roughness, metalness)` (`animals/cartoon/common.ts`) | Selalu cached; jangan buat material duplikat per mesh. |
| Bayangan karakter & hewan (preset `low`) | `attachBlobShadow(root, radiusX, radiusZ, yOffset)` | 1 geometry/material/texture radial bersama. Otomatis tampil saat `shadows === false` (`low`) dan sembunyi saat `shadows === true` (`medium`/`high`). |
| Bangunan/properti statis multi-bagian | `mergeStaticByMaterial(group)` | Menggabungkan sub-mesh statis per material & shadow flag → draw call turun drastis **tanpa membuang tekstur, UV, atau bump map**. |
| Objek berulang statis (≥ 6 buah identik) | `createInstancedGroup(geo, mat, matrices, opts)` | Membuat `THREE.InstancedMesh` lengkap dengan `computeBoundingSphere()`. |

---

## 2. Sistem Optimasi yang Sudah Ada (JANGAN Rusak / Bypass)

Dunia3D sudah memiliki mekanisme optimasi berikut. Fitur baru **wajib** mengikuti atau memanfaatkannya, bukan membypass-nya:

| Sistem | File | Aturan untuk Agen |
|---|---|---|
| **`QUALITY_PROFILES` (`low`/`medium`/`high`)** | `src/engine/WorldRuntime.ts` | Mengatur `pixelRatioCap` (`1.0`/`1.5`/`2.0`), `shadows`, `shadowMapSize` (`512`/`1024`/`2048`), `visibleClouds`, `particleScale`, `npcThrottleDistSq`, `animalThrottleDistSq`, `animalSeparationPasses`, `maxNightLights` (`0`/`1`/`2`), `cameraFar`, `fogRange`, `anisotropy`, `disableBumpMaps`, dan `hideDistantLandmarks`. **Jangan hardcode** nilai kualitas ini di luar `QUALITY_PROFILES`. |
| **Auto-`low` perangkat sentuh** | `src/engine/WorldRuntime.ts`, `src/assets/animals/cartoon/common.ts` | Perangkat `(pointer: coarse)` otomatis memakai preset `low` dan `roundedBox` menurunkan `segments` menjadi `1`. Pertahankan pembatasan ini untuk helper geometri baru. |
| **Shadow map lazy update** | `src/engine/WorldRuntime.ts` | `shadowMap.autoUpdate` hanya `true` di preset `high`. Di `low`/`medium`, set `this.renderer.shadowMap.needsUpdate = true` **hanya** saat waktu/zona/kualitas berubah. |
| **Chunk streaming (`ChunkStreamer`)** | `src/engine/systems/ChunkSystem.ts` | Ukuran `32 m`, `loadRadius: 1`, `unloadRadius: 2`, dengan hysteresis & early-out `O(1)` selama pemain di chunk yang sama. Entitas baru di peta utama harus masuk manifest serializable agar ter-stream otomatis. |
| **Zona aktif vs siluet jauh (`ZoneManager`)** | `src/worlds/zones/` | Hanya zona aktif yang dirender detail penuh; zona lain memakai `createZoneSilhouette`. **Jangan** memuat semua zona detail sekaligus atau menaruh objek berat di luar `detail`. |
| **Partikel & kunang-kunang** | `src/engine/systems/AtmosphereSystem.ts`, `WorldRuntime.ts` | Kunang-kunang dimatikan di `CROWDED_NO_FIREFLY_ZONES` (`city`, `market`, `mill`), di-throttle `~15 Hz` (`0.065s`), dan diskalakan via `geometry.setDrawRange(0, activeFireflyCount)`. |
| **Isolasi interior** | `src/engine/WorldRuntime.ts` | Saat di interior, lampu malam outdoor (`PointLight`) dan landmark jauh dimatikan, serta fog disesuaikan. Pastikan fitur outdoor baru tidak bocor ke interior. |
| **Lampu malam palsu** | `src/assets/core/lampGlow.ts` | Pakai `addFakeLampGlow` untuk halo/pool cahaya di tanah; jangan pasang `PointLight` bebas. |
| **Mount lintas zona** | `src/engine/WorldRuntime.ts` | Kendaraan/hewan yang ditunggangi ditandai `userData.__isMounted = true` agar tidak hilang saat berpindah zona. |
| **Apply quality saat spawn dinamis** | `src/engine/WorldRuntime.ts` | Saat menambahkan subtree 3D baru setelah init (zona/interior/entitas baru), panggil `this.applyQualityToSubtree(subtree)` agar `disableBumpMaps`, `anisotropy`, dan `isBlobShadow` langsung sinkron. |

---

## 3. Standarisasi Kode & Batas Lapisan Engine

### Batas Lapisan (`src/`)
| Folder | Tanggung Jawab | DILARANG |
|---|---|---|
| `src/domain/` | Tipe proyek, chunk, entitas, koordinat, dan aturan validasi (data biasa serializable). | Mengimpor `vue`, `three`, atau `dexie`. |
| `src/data/` | Dexie IndexedDB, repository, migrasi skema berversi, impor/ekspor JSON. | Menyimpan objek Three.js atau logika scene. |
| `src/engine/` | `WorldRuntime`, renderer, input, kamera, streaming, collision, day/night, atmosphere, audio. | Logika UI Vue atau hardcode data konten dunia tertentu. |
| `src/assets/` | Kit aset 3D prosedural modular lintas-dunia (`core/`, `humanoid/`, `animals/`, `buildings/`, `plants/`, `environment/`, `vehicles/`). | Dependensi balik ke `src/worlds/` atau `src/components/`. |
| `src/worlds/<id>/` | Komposisi zona, layout, preset karakter/hewan, interior, & bangunan spesifik dunia. | Menduplikasi helper geometri/material/anatomi yang sudah ada di `src/assets/`. |
| `src/components/` | UI Vue 3 menggunakan **Options API (`defineComponent`)** untuk komponen baru (konsisten dengan `HomeScreen`, `MiniMap`, `InteractionBar`, `HuntingHud`, `HouseBuilderView`, `CharacterEditorModal`). | Menyimpan objek Three.js (`Mesh`/`Group`/`Scene`/`Texture`) di `data()`, `props`, atau state reaktif Vue. |

### Kontrak `userData` pada Objek Three.js
Gunakan nama key yang sudah menjadi standar runtime (jangan membuat sinonim baru seperti `skipMerge` atau `shadowBlob`):
- `userData.noMerge = true` — melarang `mergeStaticByMaterial` menggabungkan mesh/grup ini.
- `userData.dynamic = true` — menandai objek yang bergerak/diubah saat runtime (otomatis dilewati merge).
- `userData.isBlobShadow = true` — blob shadow yang di-toggle otomatis oleh `applyQualityToSubtree` (`!profile.shadows`).
- `userData.mergedStatic = true` — diset otomatis oleh `mergeStaticByMaterial`.
- `userData.__isMounted = true` — hewan/kendaraan yang sedang ditunggangi lintas zona.
- `userData.animation` — `{ update(delta, moving, ...) }` pada karakter/hewan beranimasi.
- `userData.playAction` — `(clipName: string) => boolean` untuk memicu pose/aksi.
- `userData.face` — `{ setExpression?(expr) }` untuk ekspresi wajah karakter kartun.
- `userData.species` / `userData.variant` — identitas hewan untuk suara/interaksi.
- `userData.nightIntensity` — intensitas `PointLight` saat malam di `WorldRuntime`.
- `userData.dispose` — `() => void`: set ke `() => undefined` **hanya** jika geometri/material/tekstur di-share lewat cache modul; wajib cleanup jika unik!

---

## 4. Daftar Tegas: BOLEH vs DILARANG

### Material, Efek & Tekstur
- **BOLEH:**
  - Pakai `makeSurfaceMaterial`, `mat()`, `solidMat()`, atau `src/assets/buildings/materials.ts`.
  - Pakai `MeshLambertMaterial` untuk permukaan matte/kasar: tanah, rumput, batu, bata, stucco, kayu kasar, daun, batang, kain, papan tanda, jerami. (Dunia3D **tidak memakai `scene.environment`**, jadi `MeshLambertMaterial` menjaga visual & `bumpMap` tetap utuh sambil memangkas biaya shader HP.)
  - Pakai `MeshStandardMaterial` **hanya** untuk kaca, air, logam, atap seng metal, besi, dan cat mengilap.
  - Pakai `MeshBasicMaterial` untuk efek unlit, siluet jauh, halo/glow lampu, dan blob shadow.
  - Untuk polish visual *Stylized Cartoon*, utamakan teknik ringan: *squash & stretch* prosedural (lompat/mendarat/interaksi), *idle breathing* lewat `userData.animation.update`, dan tuning warna bayangan/palet via `HemisphereLight` + `fill` light di `DayNightCycle.ts`.
  - Arah seni *Cozy Stylized Cartoon*: **Farm Together 2** untuk environment/terrain/tanaman/bangunan (variasi hijau rumput lembut, kanopi membulat, finishing rounded dengan tetap menjaga cap `segments`) dan **Paleo Pines** untuk palet warna harmonis, hewan, & proporsi chunky/membulat. Jangan korbankan performa demi detail yang tak terlihat pemain.
- **DILARANG:**
  - Membuat `new THREE.MeshStandardMaterial(...)` di dalam loop atau fungsi builder yang dipanggil berkali-kali untuk permukaan matte (gunakan `makeSurfaceMaterial` / `mat()` / `solidMat()`).
  - Menambah `scene.environment`, `PMREMGenerator`, post-processing berat (SSAO, Bloom pass, SSR), atau outline *inverted hull* massal tanpa permintaan eksplisit pengguna.
  - Menumpuk transparansi dan *overdraw* berlebih (daun alpha berlapis, kaca/partikel bertumpuk) yang membebani GPU HP/Android.
  - Menghapus tekstur papan/genteng/batu dan menggantinya jadi warna polos demi optimasi; gunakan **`mergeStaticByMaterial`**.

### Geometri, Draw Call & Instancing
- **BOLEH:**
  - Pakai `createInstancedGroup` (`THREE.InstancedMesh`) untuk objek statis identik ≥ 6 buah (pohon, batu, rumput, pagar, jamur, tiang lampu statis, tanaman ladang).
  - Pakai `mergeStaticByMaterial(group)` pada bangunan, gerbang, dermaga, jaringan jalan, bangku, dan dekorasi statis multi-bagian setelah semua child selesai dipasang.
  - Cache geometri berulang (`RoundedBoxGeometry`, `CylinderGeometry`, `IcosahedronGeometry`, dll.) di `Map` modul.
- **DILARANG:**
  - Membuat `new THREE.Mesh(...)` terpisah untuk puluhan/ratusan pohon, batu, rumput, pagar, atau jamur identik.
  - Memanggil `mergeStaticByMaterial` pada karakter/hewan beranimasi, kendaraan bergerak, pintu interaktif, atau mesh ber-`userData.noMerge = true`.
  - Memaksa `RoundedBoxGeometry` dengan `segments > 2` untuk objek kecil/jauh atau mengabaikan cap `isCoarsePointer`.

### Bayangan & Cahaya
- **BOLEH:**
  - Panggil `attachBlobShadow(root, rx, rz, 0.015)` pada **setiap** builder karakter manusia & hewan kartun baru.
  - Set `castShadow = false` untuk objek sangat kecil/tipis di tanah (rumput, jamur, marka jalan, bunga kecil, decal).
  - Gunakan `addFakeLampGlow` untuk lampu malam.
- **DILARANG:**
  - Menambah `PointLight` / `SpotLight` baru di luar kuota `maxNightLights` (`low=0`, `medium=1`, `high=2`).
  - Memaksa `renderer.shadowMap.enabled = true` atau `shadowMap.autoUpdate = true` secara hardcode di luar `setGraphicsQuality()`.

### Loop Runtime (`update()` / `animate()`), Data & Memory
- **BOLEH:**
  - Reuse objek sementara (`THREE.Vector3`, `THREE.Quaternion`, `THREE.Matrix4`, `THREE.Color`) di luar loop frame (`update`).
  - Throttle update jauh/non-kritis memakai jarak kuadrat (`dx * dx + dz * dz`, hindari `Math.sqrt`/`hypot` di hot loop bila tidak perlu).
  - Sediakan migrasi skema di `src/data/` dan ID stabil untuk setiap perubahan format proyek.
  - Bersihkan event listener, timer, geometry/material non-cache, dan texture unik di `dispose()`.
- **DILARANG:**
  - Memanggil `new THREE.Vector3()`, `new THREE.Matrix4()`, `new THREE.MeshStandardMaterial()`, `document.createElement('canvas')`, atau `scene.traverse()` di dalam `update(delta)` / loop per-frame.
  - Menyimpan objek Three.js di state Vue reaktif atau Dexie.
  - Menjalankan `npm run build` penuh otomatis atau auto-formatter tanpa permintaan eksplisit pengguna.

---

## 5. Checklist Wajib Sebelum Mengakhiri Tugas

Sebelum menyatakan tugas selesai, pastikan semua poin ini terpenuhi:
1. [ ] Batas lapisan (`domain`/`data`/`engine`/`assets`/`worlds`/`components`) bersih & tidak menduplikasi aset bersama di `src/assets/`.
2. [ ] Komponen Vue baru di `src/components/` memakai Options API (`defineComponent`) dan tidak menyimpan objek Three.js.
3. [ ] Tidak ada `new THREE.MeshStandardMaterial` baru untuk permukaan matte atau di dalam loop.
4. [ ] Objek berulang statis (≥ 6) memakai `createInstancedGroup` (`InstancedMesh`).
5. [ ] Bangunan/properti statis multi-bagian memanggil `mergeStaticByMaterial(group)`.
6. [ ] Karakter/hewan baru memanggil `attachBlobShadow(root, ...)` dan subtree dinamis baru memanggil `applyQualityToSubtree(...)`.
7. [ ] Mematuhi kontrak `userData` (`noMerge`, `dynamic`, `isBlobShadow`, `__isMounted`, `dispose`).
8. [ ] Tidak ada alokasi `new THREE.*`, `canvas`, atau `traverse()` di dalam `update(delta)`.
9. [ ] Tidak melanggar `QUALITY_PROFILES`, `shadowMap.autoUpdate`, `maxNightLights`, `ChunkStreamer`, atau isolasi interior.
10. [ ] Type-check lulus: `npx vue-tsc -p tsconfig.app.json --noEmit` (dan `npm test` jika menyentuh domain/chunk/kamera).
