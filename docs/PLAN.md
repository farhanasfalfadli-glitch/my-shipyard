# PLAN — My Shipyard

Milestone M0–M6 dari `docs/BRIEF.md` §6, dipecah menjadi task < 1 jam. Tiap task selesai hanya jika `npm run check` lulus dan sudah di-commit. Milestone selesai hanya jika Definition of Done (DoD) lulus semua.

---

## M0 – Fondasi
DoD: `npm run dev` membuka layar judul; 1 unit test & 1 E2E test lulus; CI GitHub Actions hijau.

- [x] M0.1 `git init`, salin brief ke `docs/BRIEF.md`, `CLAUDE.md`, `docs/PLAN.md`, `docs/DECISIONS.md`
- [x] M0.2 `package.json` (script wajib §7.1, engines), `.nvmrc`, `.gitignore`, `.editorconfig`
- [x] M0.3 Vite + React + TypeScript strict (`tsconfig` app/node, `noUncheckedIndexedAccess`)
- [x] M0.4 Tailwind CSS v4 + tema warna "ruang kendali" (navy/baja/oranye keselamatan)
- [x] M0.5 ESLint (flat, type-aware, 0 warning) + Prettier
- [x] M0.6 i18n: `id.json`, `en.json`, `t()`, `formatMoney()`, pilihan bahasa diingat
- [x] M0.7 Layar judul (Game Baru / Muat / Bahasa) — tombol belum aktif
- [x] M0.8 Vitest + unit test i18n/formatMoney
- [x] M0.9 Playwright + E2E: layar judul tampil, ganti bahasa, tanpa error console
- [x] M0.10 GitHub Actions CI: `npm ci`, `npm run check`, `npm run e2e`
- [x] M0.11 CI hijau di GitHub (run 47125036778, 2026-12-03)

## M1 – Engine inti
DoD: test determinisme 365 tick lulus; kas berkurang sesuai biaya harian.

- [x] M1.1 `engine/rng.ts` mulberry32, state RNG serializable + test distribusi & reproduksi
- [x] M1.2 `engine/types.ts`: `GameState` sesuai §4.3 (tipe Region, ShipType, Material, dll.)
- [x] M1.3 `data/` awal: `locations.ts` (6 lokasi, Batam aktif), `economy.ts`, `roles.ts`, `facilities.ts`, `market.ts`, `time.ts`
- [x] M1.4 `engine/newGame.ts`: `createNewGame(seed, companyName)` + test
- [x] M1.5 `engine/finance.ts`: biaya harian (gaji + fasilitas), ledger, pemangkasan 24 bulan + test
- [x] M1.6 `engine/tick.ts` (hari+1, biaya, harga baja random walk, peringatan kas, tutup buku bulanan) + `engine/actions.ts` (rekrut/PHK/ganti nama) + test
- [x] M1.7 Test determinisme: seed + action sama → state identik setelah 365 tick
- [x] M1.8 `store/gameStore.ts` (Zustand+Immer): loop waktu Pause/1x/3x/10x, auto-pause
- [x] M1.9 Layar Dashboard minimal + top bar (kas, tanggal, kecepatan) + pintasan Spasi/1–4

## M2 – Kontrak & produksi
DoD: bisa menang tender tugboat dan menyerahkannya; uang cair sesuai tabel 3.5 (dites).

- [x] M2.1 `data/ships.ts` (tabel 3.4) + `data/contracts.ts` (tahap & persentase 3.5, repair 50/50)
- [x] M2.2 `data/owners.ts` + `data/competitors.ts` (fiktif)
- [x] M2.3 Generator tender (2–4/minggu, berlaku 14 hari) + test
- [x] M2.4 Rumus peluang menang (`engine/tender.ts`) + pesaing AI + test
- [x] M2.5 Action tawar/terima/tolak tender + resolusi tender + test
- [x] M2.6 Material & inventori + pemesanan + test (random walk baja di M1; hedging dipindah ke M4.7)
- [x] M2.7 Produksi New Building: 6 tahap, progres harian, berhenti tanpa material + test
- [x] M2.8 Pembayaran bertahap 10/15/20/20/35 + penalti terlambat + test
- [x] M2.9 Repair: kontrak 7–45 hari, 50/50, temuan tambahan & variation order + test
- [x] M2.10 Alokasi dock/slipway (repair vs NB berebut) + test
- [x] M2.11 Hubungan pemilik kapal (0–100) + test
- [x] M2.12 Test skenario: menang tender tugboat → serahkan → total uang cair = 100% kontrak
- [x] M2.13 UI sementara: tab Tender (form tawaran + peluang menang), Proyek, Gudang + E2E

## M3 – UI lengkap
DoD: semua layar terhubung ke state; tidak ada error di console.

- [x] M3.1 Pasang PixiJS; `render/IsoMap`: grid isometrik 48×32, laut di satu sisi, kamera pan/zoom
- [x] M3.2 Ukuran petak & biaya gedung di `data/facilities.ts` + `data/map.ts` (rumus gedung kantor departemen di M4.1)
- [x] M3.3 Engine penempatan: valid/invalid (garis air, jalan, tumpang tindih) + test
- [x] M3.4 Mode bangun: pilih, pratinjau hijau/merah, tempat, putar
- [x] M3.5 Pindah, jual (refund 50%), upgrade di tempat
- [x] M3.6 Jalan + konektivitas + test
- [x] M3.7 Jangkauan utilitas (listrik, udara, HSE) + overlay + test
- [x] M3.8 Shell aplikasi: navigasi 8 layar (+ Gudang), top bar selalu terlihat, tombol simpan (aktif di M4.11)
- [x] M3.9 Layar Tender (filter, detail, estimasi peluang)
- [x] M3.10 Layar Proyek + Gantt per dock
- [x] M3.11 Layar Keuangan (Recharts arus kas, laba rugi, harga material)
- [x] M3.12 Layar Tenaga Kerja, Riset, Dunia (kerangka terhubung state)
- [x] M3.16 DoD diverifikasi di browser + E2E `screens.spec.ts` (2026-12-04)
- [x] M3.13 Notifikasi/toast + peringatan kuning/merah
- [x] M3.14 Panel gedung saat diklik
- [x] M3.15 E2E: kunjungi semua layar tanpa error console

## M4 – Kedalaman
DoD: simulasi 3 tahun otomatis (bot sederhana) tanpa crash; save–load menghasilkan state identik.

- [x] M4.1 `data/departments.ts`: 22 departemen, efek per level + test efek
- [x] M4.2 Level gedung dibatasi level kantor pusat + test
- [x] M4.3 Kepala departemen (fiktif) dengan sifat + rekrut + test
- [x] M4.4 Aliran logistik: jarak gudang→fabrikasi→blok→dock memengaruhi kecepatan + test
- [x] M4.5 Tenaga kerja: rekrut/PHK, skill, moral, lembur, mogok + test
- [x] M4.6 HSE & kecelakaan (dock berhenti 3–10 hari) + test
- [x] M4.7 Pinjaman 3 tier, limit, bunga harian + hedging harga baja (kontrak harga tetap) + test
- [x] M4.8 Reputasi per wilayah + test
- [x] M4.9 `data/events.ts` 15 event + mesin event (syarat, peluang, pilihan, efek) + test
- [x] M4.10 Kondisi kalah: kas negatif 60 hari + test
- [x] M4.11 Save/load: 3 slot + autosave 30 hari, `migrate()`, save rusak tidak crash + test
- [x] M4.12 Ekspor/impor save `.json`
- [x] M4.13 Bot sederhana + test simulasi 3 tahun (tanpa exception, tanpa NaN, tanpa negatif mustahil)
- [x] M4.14 Test save→load→state identik; E2E simpan/muat ulang halaman
- [x] M4.15 UI untuk departemen, pekerja, pinjaman, event (modal pilihan)
- [x] M4.16 DoD: simulasi bot 3 tahun × 3 seed lulus; save→load identik (unit + E2E reload) (2026-12-04)

## M5 – Konten & polish
DoD: tester baru menyelesaikan kapal pertama < 15 menit; catatan balancing di `docs/BALANCING.md`.

- [x] M5.1 Level galangan 1–20 + XP (serah kapal, tahap, misi, pencapaian) + unlock gedung/kapal/lokasi per level + test
- [x] M5.2 Lahan tambahan per blok 16×16 (dibeli, butuh level) + test
- [x] M5.3 Statistik perusahaan, misi singkat & besar, pencapaian + test
- [x] M5.4 Dekorasi (pagar, tiang bendera, papan nama, patung jangkar, air mancur) & skor kesan + test
- [x] M5.5 Riset: 15 node, 3 cabang (Produksi, Teknologi Kapal, Manajemen) + test
- [x] M5.6 6 lokasi: ekspansi, peta & tenaga kerja per lokasi, proyek per lokasi, pasar regional, pajak, cuaca + test
- [x] M5.7 Mode Karier (target bertingkat) & Sandbox + test
- [x] M5.8 Save v3 + migrasi v2→v3 + test
- [x] M5.9 UI: level/XP, misi & pencapaian, riset, dunia/ekspansi, lahan, pemilih lokasi, mode di game baru
- [x] M5.10 Tutorial interaktif 7 langkah (bisa dilewati) + test langkah
- [x] M5.11 Tooltip istilah maritim
- [x] M5.12 Audio opsional (Web Audio, tanpa aset) + mute diingat; pintasan S = simpan
- [x] M5.13 Animasi peta: pekerja, forklift/truk, crane, kapal tumbuh, siang-malam, cuaca
- [x] M5.14 Uji performa: 10x, 20 proyek, 500 objek ≥ 50 fps
- [x] M5.15 Balancing pass dengan bot + `docs/BALANCING.md`
- [x] M5.16 Playtest kapal pertama < 15 menit: E2E berwaktu ±2,6 menit di 1x (uji manual oleh pemilik masih disarankan)

## M5.5 – Revisi visual (permintaan pemilik)

Gaya peta pixel-art isometrik 3D orisinal (bukan salinan game lain), diputuskan dari contoh `mockups/pixel-yard-3d.html`.

- [x] V1 Rasterizer sprite 3D (`render/raster.ts`): z-buffer, cahaya per permukaan, bayangan jatuh, oklusi kontak, garis siluet, lapisan lampu malam + test
- [x] V2 Model semua 36 fasilitas + versi konstruksi, kapal 6 tahap di slipway/dok, jib crane 16 sudut, pekerja/forklift/truk (`render/models.ts`) + test
- [x] V3 Bank sprite (dipanggang sekali per kunci, skala nearest) dan tekstur petak tanah bertaut rapat
- [x] V4 Renderer: tanah bertekstur, dinding dermaga, potongan diorama di tepi peta, sprite gedung diurut kedalaman
- [x] V5 Malam: adegan ditint gelap-biru, jendela/lampu/genangan cahaya tetap menyala + test
- [x] V6 Uji ulang: `npm run check`, E2E, uji fps 500 objek

## M6 – Rilis
DoD: checklist "Deploy tanpa error" (§7.5) lulus 100%; URL produksi bisa dibuka.

- [x] M6.1 Optimasi bundle (code splitting PixiJS/Recharts), < 500 KB gzip awal (±140 KB gzip awal)
- [x] M6.2 Meta tag (OG/Twitter), favicon, halaman 404, judul
- [x] M6.3 Pemeriksaan WCAG AA (axe, 12 layar) & navigasi keyboard (E2E)
- [x] M6.4 `wrangler.jsonc` + wrangler devDependency + README (`wrangler deploy --dry-run` OK)
- [x] M6.5 Checklist §7.5 (2026-12-06): `npm ci` bersih + `check` (170 tes, 0 warning); E2E 10/10; preview 1 tahun game di 10x (48 dtk, 12 kejadian) → simpan → muat identik → ganti bahasa, 0 error/warning console; tanpa `console.log`/`any`/`@ts-ignore`/TODO/secret; test migrasi lulus; bundle awal ±140 KB gzip; Lighthouse desktop 100/100/100/100; Chromium, Edge (lokal), Firefox & WebKit (CI run 47654921138) lulus
- [ ] M6.6 Pemilik: `npx wrangler login` & deploy (instruksi diberikan), smoke test di URL produksi
