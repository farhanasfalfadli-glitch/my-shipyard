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
