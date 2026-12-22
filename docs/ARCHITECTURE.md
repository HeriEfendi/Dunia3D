# Arsitektur Awal

## Prinsip
- UI Vue mengatur mode dan mengirim command; runtime Three.js memiliki loop frame dan objek render.
- Domain proyek berisi data biasa yang dapat diserialisasi, tidak bergantung pada Vue atau Three.js.
- Repository Dexie menyimpan dokumen proyek lokal. Format ekspor proyek menjadi kontrak terbuka dan berversi.
- Runtime dunia memuat chunk sesuai kebutuhan; identitas entitas tidak berubah ketika chunk dilepas/dimuat.
- CLI AI memakai domain, skema, dan layanan command yang sama dengan aplikasi.

## Lapisan
1. `src/domain`: tipe proyek, lokasi, chunk, entitas, aturan validasi.
2. `src/data`: Dexie, repository, migrasi dan impor/ekspor.
3. `src/engine`: renderer, input, kamera, streaming dan sistem runtime generik.
4. `src/assets`: kit aset 3D prosedural yang **lintas-dunia, modular, dan siap dipakai ulang**:
   - `src/assets/core/`: `noise.ts`, `canvas.ts` (`buildTexturePair`, helper `CanvasTexture`), `geometry.ts` (sumber tunggal `createLoftGeometry`, `createSpineLoftGeometry`, `createSurfacePatchGeometry`, `createRibbonStrapGeometry`, `createTaperedTubeGeometry`, `addSegment`, `addTube`, `ell`), dan `materials.ts` (`mat`, `mesh`, `box`, `cylinder`).
   - `src/assets/humanoid/`: rig, material berparameter, part builder (`head`, `eyes`, `hair`, `hat`, `torso`, `arms`, `legs`, `segmentSkinnedMesh`), animator idle (`HumanoidAnimator`), `createHumanoid(profile)`, loader GLB-first/LOD (`loader.ts`: `loadHumanoid`/`loadHumanoidGLB`), serta `loadRiggedHumanoid(profile)` untuk GLB berskin/animasi. `segmentSkinnedMesh(source, prefix)` memisahkan render mesh ke bagian tubuh berdasarkan joint sambil mempertahankan skeleton bersama.
   - `src/assets/animals/`: bagian tubuh dan tekstur hewan bersama — `common.ts` (`addAnimalEye`, `addTaperedEar`, `addClovenFoot`, `buildQuadrupedLeg`, `addCurvedTail`), `coat.ts` (`furTexture`, `makeHideBumpTexture`), `fleece.ts` (`makeWoolTextures`, `addSpineFleece`, `addEllipsoidFleece`), dan `avian.ts` (`buildAvianWing`, `buildAvianTailFan`, `buildAvianBeak`, `buildAvianLeg` termasuk opsi `webbed` untuk bebek/angsa).
   - `src/assets/buildings/`: tekstur PBR prosedural (`materials.ts`) dan komponen arsitektur (`components.ts`: `addGableWall`, `addPitchedRoof`, `addWindow`).
   - `src/assets/plants/`: `common.ts` (`createFlaredTrunk`, `createScallopedCone`, `addCanopyClusters`).
   - `src/assets/environment/`: tekstur alam/tanah prosedural (`materials.ts`: `createGrassTextures`, `createDirtTexture`).
5. `src/worlds/<world-id>`: komposisi scene dan preset aset spesifik dunia; tidak boleh menduplikasi helper geometri/material atau bagian tubuh bersama. `peternakan` menyusun `buildings/`, `animals/`, `plants/`, `characters/farmer/` (preset tipis + loader GLB/LOD di atas `src/assets/humanoid/`), serta `environment.ts`. World pertama bersumber dari resep scene [Peternakan 3D.html](../Peternakan%203D.html).
6. `src/features`: alur jelajah, bangun, kreator.
7. `src/components`: elemen UI Vue yang dapat digunakan ulang.
8. Kelak `packages/cli`: CLI Node yang menjalankan command domain tanpa membuka browser.

## Alur data
UI/CLI -> command tervalidasi -> ProjectRepository -> dokumen proyek -> WorldRuntime + world module terpilih -> scene Three.js.
Perubahan runtime harus diterjemahkan menjadi command/data proyek sebelum disimpan.

## Ekspansi dunia
Lokasi menunjuk koordinat dunia; chunk memiliki ID stabil, koordinat, dan ID entitas. Runtime kelak memuat chunk dalam radius/area aktif dan melepas objek render di luar area aktif tanpa menghapus data persisten.
