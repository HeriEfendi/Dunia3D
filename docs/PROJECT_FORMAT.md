# Format Proyek Dunia

Format kanonis awal bernama `dunia3d-world`, JSON berversi. Implementasi starter ada di `src/domain/project.ts`.

## Prinsip skema
- Selalu sertakan `format` dan `version`; perubahan tidak kompatibel harus menaikkan versi dan memiliki migrasi.
- `id` stabil, bukan indeks array atau nama tampilan.
- Transformasi memakai koordinat dunia yang konsisten; posisi `[x, y, z]` dalam satuan meter konseptual.
- Lokasi adalah titik perjalanan cepat bernama; chunk adalah unit pemuatan, keduanya bukan konsep yang sama.
- Entitas menyimpan `type`, referensi `asset`, transformasi, dan data khusus bertipe. Jangan menyimpan instance Three.js.
- Aset direferensikan melalui ID katalog/URI proyek, tidak ditanamkan dalam definisi entitas.
- Perubahan yang ditulis AI/CLI harus divalidasi sebelum diterapkan; sediakan preview/diff sebelum operasi batch.

## Bentuk awal
`WorldProject`: format/version, id, name, updatedAt, activeLocationId, locations, chunks, entities.

## Rencana ekspansi
Tambahkan metadata aset, transformasi penuh, atribut/komponen entitas, versi chunk, seed, provenance konten AI, serta paket impor/ekspor dengan manifest dan aset. Belum menjadi kemampuan implementasi saat ini.
