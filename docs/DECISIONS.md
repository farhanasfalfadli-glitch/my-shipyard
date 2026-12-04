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
| 2026-12-04 | Peluang menang = logit multinomial: skor pemain ÷ (skor pemain + Σ skor pesaing). Skor = e^(−8·(rasio harga−1)) × e^(−2·(rasio durasi−1)) × (1 + reputasi wilayah/100) × hubungan pemilik. Tawaran pesaing ditentukan saat tender muncul, jadi estimasi di UI = peluang sebenarnya. | Sesuai brief §3.3 (harga, reputasi, pesaing AI); hasil selalu 0–1, monoton, dan mudah dijelaskan. |
| 2026-12-04 | Tender diputuskan pada hari ditutup (14 hari), bukan saat tawaran dikirim; pemain boleh mengubah/menarik tawaran sebelum itu. Syarat (fasilitas, reputasi) dicek ulang saat penutupan. | Brief: tender berlaku 14 hari dan game auto-pause saat tenggat tender habis. |
| 2026-12-04 | Pembayaran New Building cair saat tahap selesai; tahap terakhir membayar sisa nilai kontrak agar total tepat 100% walau ada pembulatan. | Brief §3.5 + uang bilangan bulat. |
| 2026-12-04 | Slipway/dock dipakai pada tahap keel laying & launching (New Building) dan seluruh repair. Alokasi otomatis: repair didahulukan, lalu urut tanggal kontrak. Penjadwalan manual menyusul di Gantt (M3). | Brief §3.6: repair berebut dock dengan New Building. |
| 2026-12-04 | Jam kerja harian = pekerja produksi (welder, fitter, electrician, painter) × 8 jam × (0,6 + 0,2 × skill) × produktivitas lokasi, dibagi ke proyek sebanding kebutuhan rencananya. Jam-orang per kapal (tugboat 28.000 … LNG 1,2 juta) dan material per kapal ada di `data/ships.ts`. | Rumus progres brief §3.5; angka dipilih agar kru awal menyelesaikan tugboat ±88 hari. |
| 2026-12-04 | Stok awal 300 t baja + 10 unit cat; harga mesin/elektronik/cat tetap (50 rb/20 rb/5 rb USD), waktu kirim 14/30/21/7 hari; pesanan dibayar di muka dan ditolak jika kas kurang. | Kapal pertama bisa langsung mulai (target < 15 menit); pinjaman baru ada di M4. |
| 2026-12-04 | Penalti terlambat dibayar harian sejak lewat tenggat, maksimal 10% nilai kontrak. Hubungan pemilik ±10 per penyerahan (tepat waktu/terlambat). | Praktik umum liquidated damages; risiko terbaca lebih awal di arus kas. |
| 2026-12-04 | Temuan tambahan repair: diperiksa sekali saat progres 30%, peluang 40%, jam ekstra 20–50%, harga = tarif kontrak × 1,3; tenggat mundur sebanding bila diterima. | Brief §3.6 (variation order). |
| 2026-12-04 | Level galangan sementara tetap 1 (diisi M5). Tender memuat kapal hingga level+1 agar pemain melihat target berikutnya (terkunci jika fasilitas/reputasi belum cukup). | Progres level baru di M5. |
| 2026-12-04 | Hedging harga baja dipindah dari M2 ke M4.7 (bersama pinjaman). | Brief §6 tidak mencantumkan hedging di M2; lebih cocok dengan fitur keuangan. |
