# Status Proyek

Terakhir diperbarui: 2026-12-22

## Sudah disepakati
- Target browser, Android, Linux, Windows, dan macOS; tanpa Electron.
- Vue 3 + TypeScript + Three.js, Tauri 2 untuk target native, Dexie untuk penyimpanan lokal.
- Dunia open-world yang dapat diperluas dan dimuat bertahap.
- Pemain bisa berjalan dan pindah lokasi melalui menu UI.
- Konten dunia kelak dapat dibuat/diubah AI melalui CLI dan format proyek tervalidasi.

## Sudah dibuat
- Scaffold Vue/Vite/TypeScript dan tampilan workspace adaptif.
- Scene Three.js awal dengan karakter placeholder, peternakan, titik lokasi, kamera orbit, dan kontrol WASD.
- Konten scene dipisah ke `src/worlds/peternakan/`, diadaptasi dari komposisi/aset prosedural HTML master; runtime kini menerima builder world dan tidak mengimpor detail peternakan.
- Builder lumbung, silo, rumah, kandang ayam, kincir, pohon, petani, sapi, domba, dan ayam dipisah per file.
- Farmer ditata dalam folder per-karakter: factory mengorkestrasi builder legs, torso, arms, head, eyes/eyelids, hair/beard, dan hat; material fabric/skin/hair, utilitas noise/canvas/geometri, loader+LOD, animator, serta tipe rig berada di modul terpisah.
- Iterasi visual farmer: mata dimajukan agar tidak tertanam, topi diturunkan ke kepala, kontras janggut/tuft dirapikan, dan idle mencakup napas, weight shift, sway bahu/kepala, blink, dan gaze.
- Perbaikan anatomi & pakaian farmer (`utils/geometry.ts`, `parts/torso.ts`, `arms.ts`, `legs.ts`, `head.ts`, `eyes.ts`, `hair.ts`, `hat.ts`): torso elips proporsional, pelvis tanpa tonjolan depan, bib & tali overall melengkung menempel permukaan kemeja (offset seragam ~1,3–1,5 cm), lengan & kaki loft mulus dengan manset tergulung dan boot berstruktur (sol tepat di `y=0`), kepala satu mesh hasil *sculpt* tanpa garis potong bola, leher ramping dengan kerah/syal rapat serta lekuk dagu–tenggorokan tegas, ujung hidung dirapikan, rambut penuh & jambang meruncing, janggut sangat tipis yang menempel kontur `sculptHeadPoint` (tanpa gumpalan abu-abu di dagu) dan kumis tipis, topi jerami miring natural dengan *brim* melengkung seragam, serta arah kedip kedua kelopak mata disamakan di `animation.ts`.
- Perbaikan model sapi (`src/worlds/peternakan/animals/Cow.ts`): mengganti tumpukan bola torso/leher/kaki dengan *spine loft* kontinu (Catmull-Rom) dari bokong ke leher dan kepala, *dewlap* menyatu, *muzzle* halus, tanduk/ekor meruncing (normal keluar & tutup pangkal/ujung) dengan *tuft* terpasang pada pivot `CowTail`, ambing/puting loft rapi, kaki kontur halus tanpa patahan silinder, *pastern* & kuku belah rata di `y=0`, serta *dewclaw* menempel pas di belakang pergelangan.
- Perbaikan model ayam & domba (`animals/geometry.ts`, `animals/Chicken.ts`, `animals/Sheep.ts`): utilitas loft bersama diekstrak; ayam kini berupa badan/leher kontinu, sayap terlipat merapat, ekor kipas melengkung, jengger & pial halus, paruh dua bagian, mata ber-*catchlight*, dan kaki berpaha bulu + cakar rata di `y≈0`; domba diperbaiki bug `vertexColors: true` yang membuat wol `InstancedMesh` hitam pekat, badan/leher wol & kepala/moncong kontinu, mata pupil horizontal, telinga meruncing, ekor wol berpivot `SheepTail`, manset wol paha/bahu menyatu ke badan, serta kuku belah rata di `y=0`.
- Perbaikan bangunan, tumbuhan, dan lingkungan peternakan (`buildings/materials.ts`, `Barn.ts`, `Silo.ts`, `Farmhouse.ts`, `ChickenCoop.ts`, `Windmill.ts`, `plants/Tree.ts`, `environment.ts`, `PeternakanWorld.ts`): tekstur prosedural PBR (*board-and-batten*, *clapboard*, genteng/atap logam bergelombang, batu fondasi, bata, baja galvanis, kulit kayu, jerami); lumbung *gambrel* berfondasi batu dengan rel pintu geser, *hayloft* + katrol, dan cupola; silo baja bergelombang ber-rib kubah, cerobong pakan, & tangga berkandang; rumah bertiang beranda, cerobong bata, jendela berdaun jendela & kotak bunga; kandang ayam bertiang fondasi, ramp bersisir, kotak sarang, & ventilasi kawat; kincir berfondasi batu, jendela celah, & 4 layar kayu-kanvas ber-pitch; pohon pinus berlapis *scalloped* + variasi pohon oak/broadleaf berbatang kulit kayu & akar melebar; serta rumput ber-bump, jalan tanah melengkung, kolam bertingkat dengan teratai/alang-alang/batu alami, bal jerami bertali, bak air berikat besi, dan pagar bertutup tiang.
- Rig berjalan farmer memiliki pivot siku/pergelangan dan lutut/pergelangan kaki dengan gait terkoordinasi.
- Kaki sapi, domba, dan ayam kini memiliki pivot lutut/ankle dan flex gait per spesies.
- Refactor modularitas lintas-dunia (`src/assets/`): seluruh utilitas geometri/tekstur/noise/material disatukan di `src/assets/core/` (menghapus duplikasi di `farmer/utils/`, `animals/geometry.ts`, `Cow.ts`, `textures.ts`, dan `environment.ts`); rig/bagian tubuh/material/animator/loader manusia diekstrak ke `src/assets/humanoid/` (`createHumanoid(profile)` dan `loadHumanoid(profile)` opsional); bagian tubuh & tekstur hewan bersama berada di `src/assets/animals/` (`common.ts`, `coat.ts`, `fleece.ts`, `avian.ts` dengan opsi `webbed` siap untuk bebek/angsa); material & komponen bangunan/tumbuhan/lingkungan berada di `src/assets/buildings/`, `src/assets/plants/`, dan `src/assets/environment/`; serta shim `shared.ts`, `buildings/materials.ts`, dan `textures.ts` di folder world sudah dihapus sehingga seluruh impor langsung ke `src/assets/*`. Aturan reuse-first dicatat di `AGENTS.md` dan `docs/ARCHITECTURE.md`.
- Aset GLB berat (`public/models/farmhand*.glb`, ~17 MB), `scripts/extract-humanoid-animations.mjs`, klip `animations/farmhand.ts`, `rigged-loader.ts`, `segmentSkinnedMesh.ts`, dan karakter `farmhand` dihapus agar aplikasi tetap ringan (fokus prosedural: `Petani` dan `Warga perempuan`).
- Public API karakter bersama tetap kompatibel lewat registry `characters/index.ts` dan shim `characters/Farmer.ts`.
- Karakter perempuan `FemaleVillager` ditambahkan sebagai preset tipis di atas `createHumanoid(profile)`, dengan opsi rambut panjang pada builder rambut bersama; NPC ditempatkan di dunia peternakan dan idle animator humanoid tetap diperbarui oleh runtime.
- GLB animasi Farmhand dari Meshy disalin ke `public/models/farmhand-animated.glb`; rig 22 joint dan klip `Walking` asli dimuat melalui `GLTFLoader`/`AnimationMixer`, dengan klip berjalan aktif saat player bergerak.
- Karena GLB tidak menyertakan UV/tekstur/material/warna vertex, loader memberi warna vertex prosedural berdasarkan posisi mesh: kulit, rambut, kemeja plaid, denim, jahitan, dan sepatu.
- Loader rigged humanoid GLB, pemilihan animasi locomotion, dan pewarnaan vertex diekstrak menjadi utilitas reusable `src/assets/humanoid/rigged-loader.ts`; profil Farmhand hanya mengatur sumber aset dan palet.
- Mesh skinned GLB kini disegmentasi oleh bobot joint menjadi bagian render kepala, torso, lengan kiri/kanan, dan kaki kiri/kanan melalui utilitas Three.js `segmentSkinnedMesh`; semua bagian tetap memakai skeleton dan animasi bersama.
- Klip `Walking` dan `Running` Farmhand diekstrak ke modul `src/assets/humanoid/animations/farmhand.ts`; generator `scripts/extract-humanoid-animations.mjs` dapat meregenerasi modul tersebut dari GLB. Loader humanoid menerima klip eksternal, dan tombol Shift memilih animasi lari.
- UI pemilih karakter dapat mengganti player antara petani, warga perempuan, dan Farmhand; seluruhnya memakai kontrol gerak player, sementara Farmhand memakai animasi authored dari GLB.
- Ambang peringatan chunk Vite dinaikkan menjadi 1 MB sebagai sinyal diagnostik, bukan pembatas fitur atau ukuran aplikasi.
- Port efek/gerak master: siklus waktu yang bisa diatur, awan bergerak, kincir berputar, hewan berkeliaran dengan animasi bagian tubuh, animasi langkah petani, dan klik tanah untuk berjalan ke tujuan.
- Joystick layar sentuh serta A* lokal untuk klik-ke-jalan yang menghindari collision box/circle.
- Menu pindah lokasi dan penyimpanan proyek lokal melalui Dexie.
- Dokumen agen, arsitektur, format proyek, roadmap, dan status.

## Verifikasi
- `npm run build` berhasil (`vue-tsc -b && vite build`).
- Pemeriksaan geometri farmer lewat skrip Node/Three.js: `Box3` min `y=0.000`, tinggi `1.883 m`, `0` NaN, seluruh volume mesh tertutup bernormal keluar (`OUTWARD`), serta cek *raycast* jarak bib/tali overall, rambut/topi, dan kedalaman mata sudah rapat.
- Pemeriksaan geometri sapi (`Cow_1`..`Cow_4`) lewat skrip Node/Three.js: `minY=0.000`, `maxY=1.921 m`, `0` NaN, `0` normal terbalik (winding `createTaperedTubeGeometry` diperbaiki + tutup pangkal/ujung), seluruh kaki terhubung ke bahu/pinggul, ambing menyatu ke perut, dan ekor bebas dari bokong (`3.6–21.9 cm`).
- Pemeriksaan geometri ayam (`Chicken_1`..`Chicken_3`) & domba (`Sheep`) lewat skrip Node/Three.js: ayam `minY=-0.001`, `maxY=0.793 m`, domba `minY=0.000`, `maxY=1.468 m`, keduanya `0` NaN, `0` normal terbalik, `0` mismatch `vertexColors`, dan semua sambungan kaki/ekor rapat.
- Pemeriksaan geometri bangunan, pohon, & lingkungan lewat skrip Node/Three.js: `Barn` (`minY=0`, `11.30 m`), `Silo` (`minY=0`, `11.16 m`), `Farmhouse` (`minY=0`, `6.98 m`), `ChickenCoop` (`minY=-0.022 m` ujung ramp, `2.69 m`), `Windmill` (`minY=0`, `12.99 m`, pivot `blades` aktif), `TreePine` (`minY=0`, `520` tri), `TreeOak` (`minY=0`, `664` tri), dan lingkungan (`220` mesh), semuanya `0` NaN.
- Audit pasca-refactor `src/assets/`: `createLoftGeometry`, `createSpineLoftGeometry`, & `createTaperedTubeGeometry` hanya ada di `src/assets/core/geometry.ts`; smoke test `Farmer`, `VillagerTest` (profil manusia baru tanpa tulis anatomi ulang), `Cow_1/2`, `Sheep`, `Chicken_1/3`, semua bangunan, dan kedua tipe pohon lulus dengan `0` NaN, `0` normal terbalik, dan `0` mismatch `vertexColors`.
- Audit lanjutan (`2026-12-22`): `0` duplikasi helper canvas/noise/geometri di luar `src/assets/`, shim world (`shared.ts`, `buildings/materials.ts`, `textures.ts`) sudah dihapus, dan `loadFarmer({ lod: true })` mengembalikan `LOD` 2 level lewat `loadHumanoid(FARMER_PROFILE)`.
- Inspeksi visual langsung lewat browser subagent belum bisa dijalankan (Chrome remote debugging / `DevToolsActivePort` belum aktif); perlu dicek ulang secara visual di browser oleh pengguna.
- Build memberi peringatan bundle JavaScript >500 kB; pantau dan pecah bundle saat fitur bertambah.
- Instalasi melaporkan 3 moderate audit findings; tinjau terpisah sebelum rilis.

## Direncanakan / belum tersedia
- Streaming chunk sungguhan dan persistensi entitas per chunk.
- Mode membangun/menyunting objek dan karakter.
- Impor aset realistis, rigging/animasi, kolisi dan navigasi.
- CLI AI, validasi skema, serta generasi konten.
- Rekam/ekspor video dan timeline kamera.
- Adapter Tauri dan pipeline build Android/Linux/Windows/macOS.
- Pengujian navigasi/collision di browser dan perangkat sentuh nyata.
