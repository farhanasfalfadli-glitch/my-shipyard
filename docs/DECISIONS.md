# Decisions

Keputusan yang tidak dijawab langsung oleh `docs/BRIEF.md`. Format: tanggal — keputusan — alasan.

| Tanggal | Keputusan | Alasan |
| --- | --- | --- |
| 2026-12-03 | Root proyek = folder kerja `D:\MY SHIPYARD` (bukan subfolder `my-shipyard/`). Brief disalin ke `docs/BRIEF.md`; file asli dibiarkan. | Folder sudah disiapkan pemilik; subfolder tambahan tidak memberi manfaat. |
| 2026-12-03 | Node 26 (LTS sejak Okt 2026) dikunci di `.nvmrc` dan `engines: ">=26"`. | Brief meminta Node LTS terbaru; versi terpasang di mesin dev = 26. |
| 2026-12-03 | Tailwind CSS v4 lewat plugin `@tailwindcss/vite` (tanpa PostCSS config). | Cara resmi dan paling sederhana untuk Tailwind v4 + Vite. |
| 2026-12-03 | ESLint flat config dengan `typescript-eslint` (type-aware), `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `eslint-config-prettier`, `globals`. | Bagian standar dari "ESLint + Prettier" untuk proyek React+TS; tidak menambah dependensi runtime. |
| 2026-12-03 | Zustand, Immer, PixiJS, Recharts dipasang saat milestone yang memakainya (M1/M3), bukan di M0. | Menghindari dependensi tak terpakai dan menjaga bundle M0 kecil. |
| 2026-12-03 | i18n: kamus JSON + fungsi `t(key, params)` dan `formatMoney` sendiri berbasis `Intl.NumberFormat`. Bahasa default `id`. | Brief: kamus JSON sendiri tanpa dependensi berat; pemain utama Indonesia. |
| 2026-12-03 | Playwright E2E hanya Chromium di CI; browser lain dites manual sebelum rilis (checklist §7.5). | CI cepat dan stabil; checklist rilis sudah mewajibkan uji lintas-browser. |
| 2026-12-03 | GameState M1 hanya berisi field yang sudah dipakai (perusahaan, lokasi, fasilitas, tenaga kerja, inventori, pasar, ledger, log). Field tender/proyek/peta/departemen/pinjaman/riset ditambah di milestone masing-masing. | Menghindari tipe kosong yang belum punya aturan. Save baru ada di M4, jadi belum perlu migrasi; `version` tetap 1 sampai save dirilis. |
| 2026-12-03 | Kalender game 365 hari/tahun tanpa kabisat; hari 0 = 1 Januari 2027. | Sederhana dan deterministik; tanggal real tidak penting untuk gameplay. |
| 2026-12-03 | Ledger disimpan sebagai total per bulan per kategori (bukan per transaksi), dipangkas ke 24 bulan. | Ukuran save tetap kecil; laporan bulanan & grafik 12 bulan cukup dari total bulanan. |
| 2026-12-03 | Harga baja: random walk harian seragam (σ tahunan 30%) + tarikan 0,5%/hari ke USD 800/ton, dibatasi 50%–200%. Dipindah dari M2 ke M1. | Field `market` sudah ada di GameState M1 dan memberi uji determinisme yang bermakna (RNG benar-benar dipakai). Hanya memakai +,×,√ agar hasil identik di semua browser. |
| 2026-12-03 | Angka awal yang tidak ada di brief: gaji harian (Welder 40 … PM 150 USD), 47 pekerja awal, biaya rekrut USD 200/orang, pesangon 7 hari gaji, reputasi awal Asia 30/Eropa 10/Amerika 10, pengali upah & produktivitas 6 lokasi. Biaya harian awal = USD 4.420. | Perlu angka konkret untuk M1; semuanya di `src/data/` dan akan disetel di balancing pass M5. |
| 2026-12-03 | Fasilitas awal: Slipway S, gudang material, kantor pusat lv 1. Biaya harian fasilitas = biaya data × level. | Brief: mulai dengan galangan kecil; tugboat butuh Slipway S. |
| 2026-12-03 | Nama perusahaan default "Nusantara Shipyard" (bisa diganti di form game baru, maks. 40 karakter). | Pertanyaan terbuka di brief; pilihan netral yang bisa diubah pemain. |
| 2026-12-03 | Event penting (mis. kas < 30 hari biaya) membuat game auto-pause; engine menandai `important`, store yang menjeda. | Brief §3: auto-pause saat event penting; engine tetap murni. |
| 2026-12-03 | Bahasa disimpan di store Zustand kecil (`i18n/langStore.ts`) alih-alih React context. | Tanpa provider; konsisten dengan stack Zustand. |
| 2026-12-03 | Seed game baru dibuat di UI dengan `crypto.getRandomValues`. | Engine tetap murni; seed hanya input. |
