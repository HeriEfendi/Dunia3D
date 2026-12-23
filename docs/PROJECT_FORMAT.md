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

## Bentuk aktif (v2)
`WorldProject` (`format: 'dunia3d-world'`, `version: 2`): `id`, `name`, `updatedAt`, `activeLocationId`, `locations`, `chunks`, dan `entities`.
- `WorldEntity`: `id` stabil (`bld.*`, `tree.*`, `animal.*`, `npc.*`), `type` (`building` | `plant` | `animal` | `npc`), `asset`, `position`, opsional `rotationY`, `scale`, `variant`, `seed`, `chunkId`, dan `data` (`species`, `region`, `waterArea`, `speed`, `hop`, `baseY`, `collider`).
- `WorldChunk`: `{ id: 'chunk.<cx>.<cz>', coordinates: [cx, cz], entityIds }` (ukuran chunk `WORLD_CHUNK_SIZE = 32` m).
- Migrasi otomatis `v1 → v2` tersedia via `migrateWorldProject(raw, fallbackEntities)` di `src/domain/project.ts` dan dipanggil otomatis oleh `loadProject(...)` di `src/data/database.ts`.
- Validasi dasar tersedia via `validateWorldProject(project)` (format, versi, duplikat ID, koordinat finite, `activeLocationId`).
- Manifest starter Peternakan berada di `src/worlds/peternakan/manifest.ts` (98 entitas serializable: 5 bangunan, 53 pohon, 39 hewan, 1 NPC).

## Rencana ekspansi
Tambahkan metadata aset, transformasi penuh, atribut/komponen entitas, versi chunk, seed, provenance konten AI, serta paket impor/ekspor dengan manifest dan aset. Belum menjadi kemampuan implementasi saat ini.
