# Catatan Balancing — M5

Semua angka balancing ada di `src/data/*.ts`. Dokumen ini mencatat **target**, **cara mengukur**, **hasil terakhir**, dan **risiko** yang belum terjawab simulasi.

## Cara mengukur

| Alat | Isi | Lokasi |
| --- | --- | --- |
| Bot "pemain rata-rata" | Menawar 1 tender/hari di 95% harga acuan, pesan kekurangan material, jawab event, pinjam saat kas < USD 1 jt, riset termurah & buka lokasi bila kas tetap > cadangan USD 15/30 jt. Tidak membangun gedung. | `src/engine/bot.ts` |
| Simulasi 3 tahun × 3 seed | Kewarasan angka (tanpa NaN/negatif mustahil), tidak bangkrut, kapal terserahkan, level ≥ 5. | `src/engine/__tests__/simulation.test.ts` |
| Bot "pemain baru" | Hanya kapal baru, harga acuan penuh (dan 90%), pesan kekurangan material — tanpa strategi lain. 40 seed. | dijalankan sekali saat balancing (skrip sementara) |
| E2E kapal pertama | Memainkan alur tutorial lewat UI pada 10x; estimasi waktu nyata = hari game (1x = 1 hari/detik) + 30 detik per keputusan. | `e2e/first-ship.spec.ts` |
| Performa | 10x dengan 500 objek bergerak (≥ 50 fps, GPU perangkat keras); tick engine dengan 20 proyek aktif (< 10 ms). | `e2e/performance.spec.ts`, `src/store/tickPerf.test.ts` |

## Target & hasil (2026-12-05)

### Kapal pertama (DoD M5: < 15 menit)

| Skenario | Hari game sampai kapal baru pertama diserahkan |
| --- | --- |
| Pemain baru, harga acuan 100% (40 seed) | min 99 · median 125 · p90 199 · maks 212 · gagal 0 |
| Pemain baru, harga 90% (40 seed) | min 99 · median 108 · p90 181 · maks 204 |
| Bot rata-rata (30 seed, campur repair) | median ±146 · p90 ±234 |
| E2E lewat UI (alur tutorial) | 99 hari + 2 keputusan → **±2,6 menit di 1x** |

Pada 1x (1 hari = 1 detik) kasus terburuk 212 hari ≈ 3,5 menit simulasi. Ditambah waktu membaca tutorial dan menimbang tawaran, sesi pertama diperkirakan **5–10 menit** — di bawah batas 15 menit. Tugboat (28.000 jam-orang) selesai ±88 hari dengan kru awal; tender ditutup 14 hari setelah terbit.

### Progres jangka panjang (bot rata-rata, 30 seed × 10 tahun, mode Karier)

| Tahun | Level (min–maks, median) | Valuasi USD jt (median) | Lokasi | Riset selesai | Pencapaian |
| --- | --- | --- | --- | --- | --- |
| 1 | 3–5 (4) | 21–30 (24) | 1 | 3 | 1–4 |
| 3 | 8–9 (8) | 29–44 (35) | 1 | 8 | 5–6 |
| 5 | 11–14 (12) | 38–60 (46) | 1–2 | 12 | 7–9 |
| 10 | 18–20 (20) | 37–98 (60) | 3–4 | 15 | 11–13 dari 18 |

- **Bangkrut: 0 dari 30** seed dalam 10 tahun.
- 10 tahun: 37–64 kapal baru dan 24–47 repair per seed.
- Target karier tercapai bot: 3 dari 7 (kapal pertama, level 5, galangan kedua). Bot tidak membangun dock M/L sehingga tidak bisa mengerjakan tanker/LNG — lihat risiko.

### Performa

- 10x, 500 objek bergerak (400 pekerja + 100 kendaraan), peta 48×64: **58,7 fps** pada Intel HD Graphics 520 (GPU integrated kelas bawah).
- Headless tanpa GPU (SwiftShader) hanya ±8 fps karena rasterisasi berjalan di CPU — uji fps otomatis di-skip pada lingkungan tanpa GPU (CI), dengan alasan tercatat.
- Tick engine: ±0,8 ms/hari pada galangan awal; lapisan tanah dirender sekali sebagai tekstur.

## Angka yang ditetapkan di M5

| Area | Nilai | Berkas |
| --- | --- | --- |
| Kurva XP | XP total level L = 300 × (L−1)^1,8 (L2 = 300, L5 ≈ 3.640, L10 ≈ 15.660, L20 ≈ 60.100) | `data/progression.ts` |
| Sumber XP | 100 XP per USD 1 jt kontrak (min. 50) +25% bila tepat waktu; 15 XP per tahap kapal baru; misi; pencapaian | `data/progression.ts`, `data/goals.ts` |
| Unlock gedung | L2 slipway M, bengkel pipa, lab QC, HRD · L3 listrik, cat, keuangan · L4 dock M, bengkel mesin, legal · L5 crane 200 t, server, R&D · L6 dock L · L10 dock XL | `data/progression.ts` |
| Unlock kapal (level/reputasi) | tugboat & crew boat 1/0 · OSV 2/10 · general cargo 4/20 · tanker & bulk 6/30 · container 8/40 · LNG 10/55 (+ riset LNG containment) | `data/ships.ts` |
| Lahan | 2 baris blok 16×16 awal; beli mulai L3, USD 2 jt × 1,5^n | `data/map.ts` |
| Lokasi | Surabaya L4/15 jt · Singapura L7/40 jt · Busan L10/60 jt · Rotterdam L13/80 jt · Houston L16/80 jt; 10 pekerja per peran produksi gratis | `data/locations.ts` |
| Riset | 15 node USD 1–12 jt, 45–180 hari; kecepatan = departemen R&D (0,5 hari riset/hari tanpa Pusat R&D) | `data/research.ts` |
| Misi | 2 singkat (30 hari) + 1 besar (90 hari); target & hadiah naik per level | `data/goals.ts` |
| Kesan galangan | Taman 3, pagar 1, tiang bendera 2, papan nama 6, patung jangkar 8, air mancur 10 (maks. 100) → peluang menang tender ≤ +10%, moral ≤ +5 | `data/facilities.ts` |
| Pajak | Laba bulan lalu (tanpa pinjaman/pajak) × tarif lokasi kantor pusat | `engine/finance.ts` |
| Sandbox | Kas USD 100 jt, tanpa target, tanpa bangkrut | `data/goals.ts` |

## Risiko & tindak lanjut

1. **Valuasi USD 1 miliar (target karier terakhir) belum terverifikasi.** Bot tidak membangun gedung, jadi valuasinya mendatar di USD 40–100 jt. Pemain yang membangun dock L/XL dan mengerjakan tanker/LNG seharusnya jauh lebih cepat, tetapi ini butuh playtest manual atau bot yang bisa membangun.
2. **Level naik cukup cepat di awal** (L4–5 di tahun pertama). Disengaja agar dock M dan crane 200 t cepat terbuka; bila playtest terasa terlalu mudah, naikkan eksponen kurva (1,8 → 2,0).
3. **Uji manual "tester baru"** belum dilakukan oleh manusia; angka < 15 menit di atas berasal dari bot dan E2E berwaktu.
