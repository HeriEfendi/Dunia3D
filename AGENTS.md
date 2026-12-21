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
- Muat dunia bertahap berdasarkan chunk. Jangan mengasumsikan seluruh dunia selalu berada di memori.
- Perbarui `docs/STATUS.md` dan roadmap saat menyelesaikan fitur atau mengubah rencana.
- Jangan menandai fitur sebagai selesai jika masih berupa placeholder.

## Referensi
- Status: [docs/STATUS.md](docs/STATUS.md)
- Arsitektur: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Format proyek: [docs/PROJECT_FORMAT.md](docs/PROJECT_FORMAT.md)
- Rencana: [docs/ROADMAP.md](docs/ROADMAP.md)
