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
4. `src/worlds/<world-id>`: komposisi scene saja; setiap aset domain dipisah menjadi file builder. `peternakan` memiliki folder `buildings/`, `animals/`, `plants/`, dan `characters/`, serta modul `environment.ts`. World pertama bersumber dari resep scene [Peternakan 3D.html](../Peternakan%203D.html). Karakter disusun per slug di `characters/farmer/`: factory merakit builder legs/torso/arms/head/eyes/hair/hat; `materials/` memisahkan fabric/skin/hair, `utils/` berisi noise/canvas/geometri, sementara animator, loader, LOD, dan tipe rig tetap khusus farmer.
5. `src/features`: alur jelajah, bangun, kreator.
6. `src/components`: elemen UI Vue yang dapat digunakan ulang.
7. Kelak `packages/cli`: CLI Node yang menjalankan command domain tanpa membuka browser.

## Alur data
UI/CLI -> command tervalidasi -> ProjectRepository -> dokumen proyek -> WorldRuntime + world module terpilih -> scene Three.js.
Perubahan runtime harus diterjemahkan menjadi command/data proyek sebelum disimpan.

## Ekspansi dunia
Lokasi menunjuk koordinat dunia; chunk memiliki ID stabil, koordinat, dan ID entitas. Runtime kelak memuat chunk dalam radius/area aktif dan melepas objek render di luar area aktif tanpa menghapus data persisten.
