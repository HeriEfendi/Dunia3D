# Dunia3D

Prototipe aplikasi dunia 3D open-world: eksplorasi, pembangunan konten, dan alur kreator video yang direncanakan. Fondasi saat ini menggunakan Vue 3, TypeScript, Three.js, Vite, dan Dexie.

## Menjalankan

```sh
npm install
npm run dev
```

Build produksi: `npm run build`.

## Rilis lintas platform

Setelah perubahan siap di-commit dan working tree bersih pada branch `main`, jalankan:

```sh
npm run release -- 0.1.1
```

Skrip menyamakan versi npm/Tauri/Cargo, membuat commit versi dan tag `v0.1.1`, lalu mendorong keduanya ke `origin`. Tag memicu workflow GitHub Actions untuk membangun desktop dan Android serta menerbitkan GitHub Release. Pastikan akses push GitHub tersedia. Jangan memakai ulang tag yang sudah pernah diterbitkan.

HTML lama [Peternakan 3D.html](./Peternakan%203D.html) dipertahankan sebagai referensi visual dan perilaku, bukan entry point aplikasi.

## Dokumen proyek
- [Status](./docs/STATUS.md)
- [Roadmap](./docs/ROADMAP.md)
- [Arsitektur](./docs/ARCHITECTURE.md)
- [Format proyek](./docs/PROJECT_FORMAT.md)
