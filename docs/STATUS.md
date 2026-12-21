# Status Proyek

Terakhir diperbarui: 2026-12-21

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
- Rig berjalan farmer memiliki pivot siku/pergelangan dan lutut/pergelangan kaki dengan gait terkoordinasi.
- Kaki sapi, domba, dan ayam kini memiliki pivot lutut/ankle dan flex gait per spesies.
- Public API karakter bersama tetap kompatibel lewat registry `characters/index.ts` dan shim `characters/Farmer.ts`.
- Ambang peringatan chunk Vite dinaikkan menjadi 1 MB sebagai sinyal diagnostik, bukan pembatas fitur atau ukuran aplikasi.
- Port efek/gerak master: siklus waktu yang bisa diatur, awan bergerak, kincir berputar, hewan berkeliaran dengan animasi bagian tubuh, animasi langkah petani, dan klik tanah untuk berjalan ke tujuan.
- Joystick layar sentuh serta A* lokal untuk klik-ke-jalan yang menghindari collision box/circle.
- Menu pindah lokasi dan penyimpanan proyek lokal melalui Dexie.
- Dokumen agen, arsitektur, format proyek, roadmap, dan status.

## Verifikasi
- `npm run build` berhasil (`vue-tsc -b && vite build`).
- Pemeriksaan geometri farmer lewat skrip Node/Three.js: `Box3` min `y=0.000`, tinggi `1.883 m`, `0` NaN, seluruh volume mesh tertutup bernormal keluar (`OUTWARD`), serta cek *raycast* jarak bib/tali overall, rambut/topi, dan kedalaman mata sudah rapat.
- Pemeriksaan geometri sapi (`Cow_1`..`Cow_4`) lewat skrip Node/Three.js: `minY=0.000`, `maxY=1.921 m`, `0` NaN, `0` normal terbalik (winding `createTaperedTubeGeometry` diperbaiki + tutup pangkal/ujung), seluruh kaki terhubung ke bahu/pinggul, ambing menyatu ke perut, dan ekor bebas dari bokong (`3.6–21.9 cm`).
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
