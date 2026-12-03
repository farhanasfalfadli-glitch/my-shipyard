# My Shipyard — Game Design Brief & Prompt untuk Claude Code

Dec 3, 2026 · @zenri

## 1. Cara pakai + Prompt utama

My Shipyard dibangun sebagai web game single-player (browser, desktop-first) dengan simulasi berbasis giliran harian, tanpa backend di versi pertama, lalu di-deploy sebagai situs statis. Pilihan ini paling kecil risikonya untuk "deploy tanpa error": tidak ada server, database, atau kunci API yang bisa gagal.

Cara pakai dalam 4 langkah:

1. Buat folder kosong `my-shipyard`, buka Claude Code di folder itu.
2. Ekspor dokumen ini sebagai Markdown, simpan sebagai `docs/BRIEF.md` di folder tersebut.
3. Tempel prompt di bawah ke Claude Code sebagai pesan pertama.
4. Setelah tiap milestone selesai, cek game di browser (`npm run dev`), lalu balas "lanjut M2", "lanjut M3", dan seterusnya.

Prompt utama (salin utuh):

```markdown
Kamu adalah Lead Game Developer senior (10+ tahun, 20+ game rilis, jutaan pemain). Tugasmu: membangun game web "My Shipyard" — game strategi/tycoon di mana pemain memimpin perusahaan galangan kapal internasional yang membangun kapal baru (New Building) dan memperbaiki kapal (Repair & Maintenance).

SUMBER KEBENARAN
- Baca docs/BRIEF.md sampai habis sebelum menulis kode apa pun. Semua keputusan desain, angka balancing, stack, dan definisi selesai ada di sana.
- Jika brief tidak menjawab sesuatu, pilih opsi paling sederhana yang konsisten dengan brief, catat di docs/DECISIONS.md (tanggal, keputusan, alasan), lalu lanjut. Hanya bertanya padaku untuk hal yang tidak bisa dibatalkan (biaya, akun, domain, kredensial).

LANGKAH PERTAMA (sebelum coding)
1. Buat CLAUDE.md di root berisi ringkasan aturan kerja dari brief (stack, perintah, aturan kualitas, struktur folder).
2. Buat docs/PLAN.md: pecah milestone M0–M6 dari brief menjadi task kecil (masing-masing < 1 jam kerja) dengan checklist.
3. Tunjukkan PLAN.md padaku, lalu langsung kerjakan M0.

ATURAN KERJA (WAJIB)
- Kerjakan satu milestone pada satu waktu. Jangan mulai milestone berikutnya sebelum Definition of Done milestone sekarang lulus semua.
- Simulasi (src/engine) adalah TypeScript murni: tanpa React, tanpa DOM, tanpa Math.random() (pakai RNG ber-seed dari brief), tanpa Date.now() di logika game. Ini membuat game bisa dites dan di-replay.
- UI hanya membaca state dan mengirim action. Tidak ada logika bisnis di komponen React.
- Semua angka balancing ada di src/data/*.ts, bukan di-hardcode di logika.
- TypeScript strict, tanpa `any`, tanpa `@ts-ignore`.
- Setiap fitur engine baru wajib punya unit test.
- Sebelum menyatakan task selesai, jalankan dan pastikan lulus semua: npm run typecheck && npm run lint && npm run test && npm run build. Jika gagal, perbaiki akar masalahnya; jangan mematikan aturan lint, menghapus test, atau melewati pengecekan.
- Commit git kecil per task dengan pesan jelas (feat:, fix:, test:, chore:).
- Di akhir tiap milestone, laporkan: apa yang selesai, hasil 4 pengecekan, cara mencobanya, dan risiko/utang teknis.

DEPLOY
- Target: Cloudflare Workers Static Assets (situs statis, tanpa Worker script) sesuai bagian Deploy di brief.
- Jangan pernah meminta, menulis, atau commit token/password. Saat langkah login dibutuhkan, berhenti dan beri aku instruksi persis untuk menjalankannya sendiri.
- Deploy hanya setelah checklist "Deploy tanpa error" di brief lulus 100%.

Mulai sekarang: baca docs/BRIEF.md, buat CLAUDE.md dan docs/PLAN.md, lalu kerjakan M0.
```

Catatan: prompt sengaja pendek dan menunjuk ke brief. Claude Code bekerja paling akurat saat aturan ada di file yang bisa dibaca ulang (`CLAUDE.md`, `BRIEF.md`), bukan hanya di chat yang bisa terlupa saat percakapan panjang.

## 2. Visi game

Pemain mulai dengan satu galangan kecil di Batam dan modal USD 20 juta, lalu tumbuh menjadi grup galangan internasional dengan beberapa lokasi, dry dock besar, dan kontrak kapal LNG. Sesi pertama harus terasa "aku baru menyelesaikan kapal pertamaku" dalam 10–15 menit.

**Pitch satu kalimat:** City-builder + tycoon galangan kapal (bermain seperti My City/SimCity): pemain menata lahan galangan petak demi petak, membangun gedung semua departemen, lalu menjalankan perusahaan di mana setiap keputusan — tawar kontrak, jadwalkan dock, rekrut welder, ambil pinjaman — memengaruhi arus kas, reputasi, dan tenggat yang terus berjalan.

**Pilar desain** (setiap fitur harus memperkuat minimal satu):

1. **Kapasitas adalah raja.** Dock, slipway, dan tenaga kerja terbatas. Keputusan inti adalah kontrak mana yang diterima dan kapan dijadwalkan.
2. **Arus kas lebih penting dari laba.** Pembayaran New Building cair bertahap per milestone, biaya keluar tiap hari. Pemain bisa untung di atas kertas tapi bangkrut.
3. **Realisme yang ringan.** Istilah industri nyata (dry dock, keel laying, launching, sea trial, class survey) tanpa simulasi teknik yang rumit.
4. **Risiko yang bisa dibaca.** Keterlambatan, kecelakaan kerja, kenaikan harga baja selalu memberi tanda lebih dulu dan bisa dimitigasi.

**Target pemain:** pemain strategi/tycoon usia 18–45 (penggemar game seperti simulasi manajemen bisnis), plus orang industri maritim yang ingin "main kantor sendiri". Sesi 15–45 menit, bisa disimpan kapan saja.

**Ruang lingkup versi 1 (MVP):** single-player, satu perusahaan, offline di browser, bahasa Indonesia dan Inggris. **Di luar lingkup v1:** multiplayer, akun/login, pembelian dalam game, grafik 3D, aplikasi mobile native.

## 3. Fitur yang dimainkan: core loop, peta, departemen & sistem

Satu tick = satu hari game. Kecepatan: Pause, 1x (1 hari/detik), 3x, 10x. Game otomatis pause saat ada event penting atau tenggat tender habis. Semua angka di bawah adalah nilai awal balancing dan wajib tinggal di `src/data/`.

**Core loop:**

1. **Bangun & tata** — tempatkan gedung departemen, jalan, rel crane, dan utilitas di peta galangan (mode bangun ala My City).
2. **Cari kontrak** — Departemen Marketing membawa tender New Building dan Repair dari pemilik kapal di berbagai negara.
3. **Tawar** — Estimating menghitung biaya; pemain menentukan harga, durasi, dan penalti.
4. **Rencanakan** — Engineering membuat gambar, PPC menjadwalkan dock/slipway, Procurement memesan material.
5. **Produksi** — blok kapal mengalir dari gudang → fabrikasi → perakitan → dock, terlihat bergerak di peta; tangani event.
6. **Serahkan** — QA/QC lolos, sea trial, kapal berlayar pergi → pembayaran + reputasi + XP galangan.
7. **Kembangkan** — naik level, buka gedung dan lahan baru, riset, ekspansi ke lokasi internasional → tender lebih besar.

### 3.1 Peta galangan (gaya My City)

- **Peta petak isometrik** per lokasi, awal 48×32 petak, satu sisi berbatasan dengan laut. Lahan tambahan dibeli per blok 16×16 petak.
- **Mode bangun:** pilih gedung dari menu kategori, seret ke peta, putar, pindahkan, jual kembali (refund 50%), upgrade di tempat (level 1–5). Pratinjau petak hijau/merah saat tidak valid.
- **Aturan penempatan:** dock, slipway, dan dermaga outfitting wajib menyentuh garis air; gedung harus terhubung ke jalan; area produksi butuh jangkauan listrik dan udara bertekanan.
- **Jangkauan (coverage) seperti city-builder:** gardu listrik, kompresor, klinik, kantin, pos HSE, dan taman punya radius efek. Gedung di luar radius bekerja lebih lambat atau moral pekerja turun.
- **Aliran logistik:** jarak gudang → fabrikasi → area blok → dock memengaruhi kecepatan produksi. Tata letak yang rapi = galangan lebih produktif; inilah teka-teki utama mode bangun.
- **Hidup di peta:** pekerja berjalan, forklift dan truk membawa material, crane mengangkat blok, kapal tumbuh tahap demi tahap di dock, siklus siang-malam, cuaca terlihat.
- **Klik gedung** untuk membuka panel departemen: staf, level, output, upgrade, dan masalah aktif.
- **Level galangan 1–20** dari XP (kapal diserahkan, kontrak selesai, misi). Tiap level membuka gedung, dekorasi, atau ukuran kapal baru.
- **Misi harian & mingguan** (mis. "Selesaikan 2 repair minggu ini", "0 kecelakaan 30 hari") dan pencapaian, untuk rasa progres ala game kasual.
- **Dekorasi & citra:** taman, pagar, papan nama perusahaan, patung jangkar; menaikkan moral dan skor "kesan" saat pemilik kapal berkunjung.

### 3.2 Semua departemen galangan

Setiap departemen adalah gedung di peta dengan staf, level 1–5, dan efek yang terasa di permainan. Departemen yang lemah atau belum dibangun menjadi hambatan nyata.

| Departemen | Gedung di peta | Yang dimainkan | Efek jika lemah |
| --- | --- | --- | --- |
| Direksi (CEO Office) | Kantor pusat | Kebijakan perusahaan (fokus biaya/kualitas/kecepatan), target tahunan, rapat direksi bulanan | Bonus kebijakan hilang; level gedung lain dibatasi oleh level kantor pusat |
| Marketing & Sales | Kantor komersial | Pilih pasar target, kunjungi pemilik kapal, pameran maritim, kelola hubungan | Tender lebih sedikit dan lebih kecil |
| Estimating & Cost Control | Kantor estimasi | Hitung harga pokok tender, pantau biaya proyek vs anggaran | Estimasi meleset: rugi tersembunyi |
| Engineering & Design | Kantor desain | Basic/detail design, gambar kerja, persetujuan klasifikasi | Produksi menunggu gambar; revisi desain |
| PPC (Production Planning & Control) | Ruang kendali produksi | Jadwal dock/slipway (Gantt), prioritas proyek | Bentrok jadwal, dock menganggur |
| Procurement | Kantor pembelian | Pilih vendor (harga/kualitas/waktu kirim), kontrak harga tetap baja | Material telat dan lebih mahal |
| Warehouse & Logistics | Gudang, lapangan stok, armada forklift/truk | Kapasitas stok, rute material | Antrean material, produksi tersendat |
| Hull Construction | Bengkel potong & las, area panel, area blok | Fabrikasi pelat → panel → blok; robot welding dari riset | Progres lambung lambat |
| Outfitting (Piping & Machinery) | Bengkel pipa, dermaga outfitting | Pasang pipa, mesin, sistem kapal | Outfitting jadi bottleneck |
| Electrical & Instrumentation | Bengkel listrik | Kabel, panel, navigasi, otomasi | Sea trial gagal |
| Painting & Blasting | Gedung blasting & cat | Cat blok dan lambung, coating | Cacat cat, klaim garansi |
| Docking & Dock Master | Dry dock, slipway, dermaga | Docking/undocking kapal repair, jadwal pasang surut | Kapal repair antre, kontrak repair hilang |
| Repair & Machinery Workshop | Bengkel mesin | Overhaul mesin, propeller, poros | Repair mesin lambat |
| QA/QC | Lab & kantor QC | Inspeksi tiap tahap, NDT, uji tangki | Cacat lolos, reputasi turun |
| HSE | Pos HSE, pos P3K | Pelatihan K3, izin kerja, patroli | Kecelakaan, dock berhenti |
| Maintenance & Utility | Gardu listrik, kompresor, menara air, bengkel perawatan | Rawat crane dan mesin, jaringan utilitas | Crane rusak, area tanpa daya |
| HRD & Training Center | Kantor HRD, pusat pelatihan | Rekrut, gaji, kontrak, naikkan skill pekerja | Kekurangan tenaga ahli, turnover tinggi |
| Finance & Accounting | Kantor keuangan | Arus kas, pinjaman, penagihan pembayaran, pajak | Pembayaran tertunda, bunga lebih mahal |
| Legal & Insurance | Kantor legal | Klausul kontrak, asuransi galangan, klaim | Penalti dan klaim lebih berat |
| IT & Digital | Ruang server | ERP, sistem perencanaan, kembaran digital (riset) | Bonus efisiensi tidak aktif |
| R&D | Pusat riset | Menjalankan pohon riset (3.11) | Riset lebih lambat |
| General Affairs | Kantin, mes pekerja, klinik, pos keamanan, parkir | Fasilitas karyawan dan keamanan | Moral turun, pencurian material |

Kepala departemen bisa direkrut (nama dan wajah fiktif) dengan sifat unik, mis. "Hemat: biaya procurement −5%" atau "Perfeksionis: QC +10%, kecepatan −5%".

### 3.3 Kontrak & tender

- Tender baru muncul 2–4 per minggu, berlaku 14 hari. Tiap tender: pemilik kapal (perusahaan fiktif), negara, jenis kapal, ukuran, tenggat, harga acuan, penalti per hari terlambat, syarat minimum (reputasi, fasilitas, sertifikasi).
- Peluang menang = fungsi dari harga tawaran vs acuan, reputasi pemain, dan pesaing AI (3–5 galangan fiktif dengan kekuatan berbeda). Rumus ada di `src/engine/tender.ts` dan dites.
- Pemilik kapal punya hubungan (0–100) dengan pemain; menyerahkan tepat waktu menaikkannya dan membuka tender ulang.

### 3.4 Jenis kapal (data awal)

| Jenis | Durasi build (hari) | Harga acuan (USD juta) | Fasilitas minimum | Buka di level |
| --- | --- | --- | --- | --- |
| Tugboat | 90 | 4 | Slipway S | 1 |
| Crew boat / Ferry | 120 | 8 | Slipway S | 1 |
| Offshore Supply Vessel | 180 | 25 | Slipway M | 2 |
| General Cargo | 240 | 35 | Dock M | 2 |
| Tanker (MR) | 300 | 45 | Dock L | 3 |
| Bulk Carrier | 330 | 30 | Dock L | 3 |
| Container (feeder) | 360 | 40 | Dock L | 4 |
| LNG Carrier | 540 | 200 | Dock XL + riset LNG | 5 |

### 3.5 New Building

Tahapan tetap dengan pembayaran bertahap (persen dari nilai kontrak):

| Tahap | Porsi durasi | Pembayaran cair |
| --- | --- | --- |
| Kontrak ditandatangani | — | 10% |
| Steel cutting | 10% | 15% |
| Keel laying | 25% | 20% |
| Launching | 40% | 20% |
| Outfitting | 20% | — |
| Sea trial & delivery | 5% | 35% |

Progres harian = (pekerja ditugaskan × skill × efisiensi fasilitas) ÷ jam-orang yang dibutuhkan. Material (baja, mesin, elektronik) harus tersedia di gudang; kekurangan material menghentikan progres.

### 3.6 Repair & Maintenance

- Kontrak pendek (7–45 hari), margin tinggi, cair 50% di awal dan 50% saat selesai.
- Jenis: docking rutin & cat lambung, overhaul mesin, perbaikan kerusakan tabrakan, class survey (5 tahunan).
- Ada "temuan tambahan" acak saat kapal di dock: pemain bisa menawarkan pekerjaan tambahan (variation order) untuk pemasukan ekstra.
- Repair berebut dock dengan New Building: inilah ketegangan penjadwalan utama.

### 3.7 Gedung produksi & biaya bangun

Angka biaya untuk gedung produksi milik departemen di 3.2. Gedung kantor (Marketing, Engineering, Finance, dan lainnya) memakai satu rumus: level 1 USD 0,5 juta, biaya ×2 tiap naik level, biaya harian USD 300 × level.

| Gedung | Departemen | Ukuran | Biaya bangun (USD juta) | Waktu bangun (hari) | Biaya harian (USD) |
| --- | --- | --- | --- | --- | --- |
| Slipway | Docking & Dock Master | S / M | 3 / 8 | 60 / 90 | 1.500 / 3.000 |
| Dry dock | Docking & Dock Master | M / L / XL | 15 / 40 / 90 | 120 / 180 / 270 | 5.000 / 10.000 / 20.000 |
| Bengkel potong & las | Hull Construction | — | 5 | 60 | 2.000 |
| Crane | Maintenance & Utility | 50 t / 200 t | 2 / 7 | 30 / 60 | 500 / 1.200 |
| Gudang material | Warehouse & Logistics | — | 1,5 | 30 | 400 |

Crane dan bengkel menaikkan efisiensi produksi +10% s.d. +25%. Ukuran petak tiap gedung ditentukan di `src/data/buildings.ts`.

### 3.8 Lokasi internasional

Mulai di Batam (Indonesia). Ekspansi dibuka bertahap: Surabaya, Singapura, Busan (Korea), Rotterdam (Belanda), Houston (AS). Tiap lokasi beda upah, produktivitas, pajak, risiko cuaca, dan akses ke pasar tender regional.

### 3.9 Tenaga kerja

- Peran: Welder, Fitter, Electrician, Painter, Engineer, Project Manager, QA/QC, HSE Officer.
- Tiap kelompok punya jumlah, skill (1–5), gaji harian, moral (0–100).
- Lembur menaikkan progres +20% tapi menurunkan moral dan menaikkan risiko kecelakaan. Moral rendah → risiko mogok.
- HSE Officer menurunkan peluang kecelakaan; kecelakaan memotong reputasi dan bisa menghentikan dock 3–10 hari.

### 3.10 Keuangan

- Laporan: kas, pendapatan, biaya (gaji, material, fasilitas, bunga, penalti), laba bulanan, grafik arus kas 12 bulan.
- Pinjaman bank: 3 tier (bunga 6% / 9% / 14% per tahun), limit sesuai reputasi dan aset.
- Harga material berfluktuasi dengan random walk ber-seed (baja ±30%/tahun). Pemain bisa membeli kontrak harga tetap (hedging).
- **Kalah:** kas negatif 60 hari berturut-turut → bangkrut (game over, bisa load save). **Menang/sasaran:** mode Karier dengan target bertingkat (mis. "Serahkan kapal LNG pertama", "Valuasi USD 1 miliar") plus mode Sandbox tanpa akhir.

### 3.11 Reputasi & riset

- Reputasi 0–100 per wilayah (Asia, Eropa, Amerika). Naik dari serah tepat waktu, kualitas QC, dan nol kecelakaan; turun dari keterlambatan dan cacat.
- Pohon riset 12–15 node dalam 3 cabang: Produksi (modular block building, robot welding), Teknologi Kapal (dual-fuel, LNG containment, kapal listrik), Manajemen (ERP, lean, HSE). Riset butuh dana + waktu.

### 3.12 Event

Minimal 15 event bertabel di `src/data/events.ts`: musim badai, mogok kerja, lonjakan harga baja, inspeksi kelas gagal, pesanan ulang dari pemilik setia, kecelakaan crane, regulasi emisi IMO baru (membuka permintaan kapal ramah lingkungan), krisis pasar kargo. Tiap event: syarat muncul, peluang, 2–3 pilihan respons, dan efeknya.

## 4. Spesifikasi teknis

Arsitekturnya dipisah tegas: engine simulasi murni TypeScript yang deterministik, dan UI React yang hanya menampilkan state. Pemisahan ini yang membuat bug bisa direproduksi dan dites sebelum deploy.

### 4.1 Stack

| Lapisan | Pilihan | Alasan |
| --- | --- | --- |
| Bahasa | TypeScript (strict) | Bug tipe tertangkap sebelum runtime |
| Build | Vite | Cepat, output statis |
| UI | React | Ekosistem besar, cocok untuk UI dashboard |
| State | Zustand (+ Immer) | Ringan, mudah dihubungkan ke engine |
| Styling | Tailwind CSS | Konsisten, cepat |
| Grafik & peta | Recharts + PixiJS | Recharts untuk grafik keuangan; PixiJS (WebGL 2D) untuk peta isometrik city-builder yang lancar dengan ratusan objek bergerak |
| i18n | Kamus JSON sendiri (`id`, `en`) | Tanpa dependensi berat |
| Test unit | Vitest | Satu konfigurasi dengan Vite |
| Test E2E | Playwright | Smoke test di browser nyata |
| Lint/format | ESLint + Prettier | Gaya kode seragam |
| Runtime dev | Node.js LTS terbaru | Versi dikunci di `.nvmrc` dan `package.json` engines |

Gunakan versi stabil terbaru saat proyek dibuat dan kunci di `package-lock.json`. Jangan tambah dependensi di luar tabel tanpa catatan di `docs/DECISIONS.md`.

### 4.2 Struktur folder

```text
my-shipyard/
  CLAUDE.md
  docs/ BRIEF.md  PLAN.md  DECISIONS.md  BALANCING.md
  src/
    engine/        # TS murni: tick, tender, production, finance, workforce, events, rng
      __tests__/
    data/          # angka balancing: ships, facilities, locations, events, research
    store/         # Zustand: jembatan engine <-> UI, save/load
    render/        # PixiJS: peta isometrik, sprite, animasi, input mode bangun (hanya membaca state)
    ui/
      screens/     # Dashboard, Tenders, Shipyard, Projects, Workforce, Finance, Research, World
      components/  # tombol, kartu, tabel, modal, toast
    i18n/          # id.json, en.json
    main.tsx
  e2e/             # Playwright smoke tests
  public/
```

### 4.3 Model data inti

```ts
interface GameState {
  version: number;          // versi skema save
  seed: number;             // seed RNG
  day: number;              // hari sejak mulai
  company: { name: string; cash: number; reputation: Record<Region, number> };
  locations: Location[];    // galangan milik pemain
  facilities: Facility[];   // dock, slipway, crane, gudang
  map: Record<LocationId, { width: number; height: number; tiles: Tile[]; buildings: PlacedBuilding[] }>;
  departments: Record<DepartmentId, { level: number; head?: DepartmentHead; staff: number }>;
  progression: { level: number; xp: number; missions: Mission[]; achievements: string[] };
  workforce: WorkGroup[];   // per lokasi per peran
  projects: Project[];      // New Building & Repair aktif
  tenders: Tender[];        // papan tender
  competitors: Competitor[];
  inventory: Record<Material, number>;
  market: { steelPrice: number; demandIndex: Record<ShipType, number> };
  loans: Loan[];
  research: { done: string[]; active?: { id: string; daysLeft: number } };
  ledger: LedgerEntry[];    // riwayat keuangan, dipangkas ke 24 bulan
  log: GameEvent[];
}

// Engine: fungsi murni
function tick(state: GameState): GameState;
function applyAction(state: GameState, action: PlayerAction): GameState;
```

Semua uang disimpan sebagai bilangan bulat USD (tanpa desimal) agar tidak ada galat pembulatan.

### 4.4 RNG & determinisme

Pakai PRNG ber-seed (mis. mulberry32) yang state-nya disimpan di `GameState`. Test wajib: seed + urutan action yang sama → state akhir identik setelah 365 tick.

### 4.5 Save system

- 3 slot manual + 1 autosave (tiap 30 hari game) di `localStorage`, dalam JSON.
- Field `version` di setiap save; fungsi `migrate(save)` untuk menaikkan versi lama. Save yang rusak atau versi tak dikenal tidak boleh membuat game crash: tampilkan pesan dan tawarkan game baru.
- Ekspor/impor save sebagai file `.json` agar pemain bisa memindahkan progres.

### 4.6 Performa

10x speed harus tetap ≥ 50 fps dengan 20 proyek aktif dan 500 objek bergerak di peta. Engine tidak boleh menyentuh DOM; UI di-render ulang paling banyak sekali per tick.

## 5. UI/UX & art direction

Gaya visualnya "ruang kendali galangan": dashboard gelap bernuansa navy dan baja, aksen oranye keselamatan, dengan peta galangan isometrik bergaya kartun-semi-realistis yang hidup, seperti My City. Tidak memakai aset berhak cipta; semua ikon dan ilustrasi dibuat sendiri (SVG) atau dari pustaka ikon berlisensi terbuka.

**Layar utama:**

| Layar | Isi utama |
| --- | --- |
| Dashboard | Kas, reputasi, tanggal & kecepatan waktu, proyek berjalan, notifikasi |
| Tender | Daftar tender dengan filter, detail, form penawaran + estimasi peluang menang |
| Galangan | Layar utama game: peta isometrik, mode bangun, klik gedung untuk panel departemen, overlay jangkauan listrik/udara/HSE dan aliran logistik |
| Proyek | Timeline Gantt per dock, progres tahap, material kurang, risiko terlambat |
| Tenaga kerja | Rekrut/PHK per peran, gaji, moral, lembur |
| Keuangan | Grafik arus kas, laba rugi bulanan, pinjaman, harga material |
| Riset | Pohon riset 3 cabang |
| Dunia | Peta lokasi & pasar regional, pesaing |

**Aturan UX:**

- Top bar selalu terlihat: kas, tanggal, kontrol kecepatan, tombol simpan.
- Setiap angka uang diformat sesuai bahasa (USD 12,5 jt / USD 12.5M).
- Peringatan dini berwarna: kuning (risiko), merah (akan terlambat/kas habis < 30 hari).
- Tutorial interaktif 7 langkah di game baru (terima tender pertama → serahkan tugboat pertama), bisa dilewati.
- Tooltip untuk setiap istilah maritim (keel laying, sea trial, class survey).
- Pintasan keyboard: Spasi = pause, 1/2/3/4 = kecepatan, S = simpan.
- Layar minimal 1280×720; di layar lebih kecil tampilkan pesan "paling nyaman di desktop" tetapi tetap bisa dimainkan.
- Kontras teks memenuhi WCAG AA; semua tombol bisa dipakai lewat keyboard.

**Audio (opsional, M5):** ambience galangan dan bunyi notifikasi, dengan tombol mute yang diingat.

## 6. Roadmap milestone & Definition of Done

Tujuh milestone berurutan; tiap milestone menghasilkan game yang bisa dijalankan dan lulus `typecheck`, `lint`, `test`, `build`. Versi yang bisa dimainkan publik ada di akhir M4; M5–M6 adalah pemolesan dan rilis.

| Milestone | Isi | Definition of Done (selain 4 pengecekan wajib) |
| --- | --- | --- |
| M0 – Fondasi | Scaffold Vite+React+TS, ESLint, Prettier, Vitest, Playwright, Tailwind, i18n, CLAUDE.md, PLAN.md | `npm run dev` membuka layar judul; 1 unit test & 1 E2E test lulus; CI GitHub Actions hijau |
| M1 – Engine inti | GameState, RNG ber-seed, `tick`, waktu & kecepatan, keuangan dasar (gaji, biaya harian) | Test determinisme 365 tick lulus; kas berkurang sesuai biaya harian |
| M2 – Kontrak & produksi | Tender, penawaran, pesaing AI, New Building 6 tahap, Repair, material, pembayaran bertahap | Bisa menang tender tugboat dan menyerahkannya; uang cair sesuai tabel 3.5 (dites) |
| M3 – UI lengkap | Peta isometrik PixiJS + mode bangun (tempat, putar, pindah, jual), jalan, overlay jangkauan utilitas, 8 layar, top bar, notifikasi, Gantt proyek, grafik keuangan | Semua layar terhubung ke state; tidak ada error di console |
| M4 – Kedalaman | 22 departemen sebagai gedung (level 1–5, kepala departemen), aliran logistik di peta, fasilitas, tenaga kerja & moral, pinjaman, reputasi regional, 15 event, save/load + migrasi, kondisi kalah | Simulasi 3 tahun otomatis (bot sederhana) tanpa crash; save–load menghasilkan state identik |
| M5 – Konten & polish | Level galangan 1–20, misi harian/mingguan, pencapaian, dekorasi, animasi hidup di peta, riset, 6 lokasi, mode Karier & Sandbox, tutorial, tooltip, audio, balancing pass | Tester baru menyelesaikan kapal pertama < 15 menit; catatan balancing di `docs/BALANCING.md` |
| M6 – Rilis | Optimasi bundle, meta tag, favicon, halaman 404, deploy produksi | Checklist "Deploy tanpa error" (bagian 7) lulus 100%; URL produksi bisa dibuka |

Jika satu milestone terasa terlalu besar, Claude Code memecahnya di `docs/PLAN.md`, bukan melompati Definition of Done.

## 7. Testing, QA & deploy tanpa error

"Tanpa error" di sini berarti: tidak ada yang sampai ke produksi tanpa lulus pengecekan otomatis yang sama setiap kali, di lokal maupun di CI.

### 7.1 Script npm wajib

```json
{
  "dev": "vite",
  "build": "tsc -b && vite build",
  "preview": "vite preview",
  "typecheck": "tsc --noEmit",
  "lint": "eslint . --max-warnings 0",
  "test": "vitest run",
  "e2e": "playwright test",
  "check": "npm run typecheck && npm run lint && npm run test && npm run build"
}
```

### 7.2 Yang wajib dites

- **Unit (engine):** tender & peluang menang, progres produksi, pembayaran bertahap, penalti terlambat, gaji & biaya harian, bunga pinjaman, event, kondisi bangkrut, migrasi save.
- **Determinisme:** seed + action sama → state identik setelah 365 tick.
- **Simulasi panjang:** bot sederhana bermain 3 tahun game tanpa exception, kas tidak NaN, tidak ada angka negatif yang mustahil (stok, pekerja).
- **E2E smoke (Playwright):** buka game → game baru → terima tender → jalankan waktu → simpan → muat ulang halaman → load → state sama; tidak ada error di console.

### 7.3 CI

GitHub Actions di setiap push dan pull request: `npm ci`, `npm run check`, `npm run e2e`. Deploy hanya dari branch `main` yang CI-nya hijau.

### 7.4 Deploy

Hosting: **Cloudflare**, memakai Workers Static Assets dalam mode assets-only (tanpa Worker script, tanpa server). Konfigurasi di `wrangler.jsonc`:

```jsonc
{
  "name": "my-shipyard",
  "compatibility_date": "<tanggal hari proyek dibuat, YYYY-MM-DD>",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}
```

Perintah: `npm run build` lalu `npx wrangler deploy` (Wrangler dipasang sebagai devDependency, bukan global). Untuk deploy otomatis, hubungkan repo GitHub di dashboard Cloudflare (Workers Builds) atau pakai GitHub Actions dengan `CLOUDFLARE_API_TOKEN` dan `CLOUDFLARE_ACCOUNT_ID` sebagai GitHub Secrets. Login (`wrangler login`), pembuatan token, dan domain kustom dilakukan oleh pemilik proyek sendiri; Claude Code hanya menyiapkan konfigurasi dan instruksinya. Cloudflare Pages masih bisa dipakai, tetapi Cloudflare kini mengarahkan proyek baru ke Workers ([docs: Static Assets](https://developers.cloudflare.com/workers/static-assets/), [migrasi dari Pages](https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/)).

### 7.5 Checklist deploy tanpa error

- [ ] `npm ci` dari nol lalu `npm run check` lulus tanpa warning
- [ ] `npm run e2e` lulus
- [ ] `npm run preview` dibuka manual: game baru, main 1 tahun game, simpan, muat, ganti bahasa — tanpa error console
- [ ] Tidak ada `console.log`, `TODO` kritis, `any`, atau `@ts-ignore` tersisa
- [ ] Tidak ada secret/token di repo (cek `git log` dan `.env*` di `.gitignore`)
- [ ] Save lama dari versi sebelumnya masih bisa dimuat (test migrasi lulus)
- [ ] Ukuran bundle awal < 500 KB gzip; Lighthouse Performance ≥ 85 di desktop
- [ ] Judul halaman, favicon, meta description, dan halaman 404 terpasang
- [ ] Dites di Chrome, Firefox, Safari/Edge terbaru
- [ ] CI di `main` hijau, lalu npx wrangler deploy; URL workers.dev (atau domain kustom) dibuka, refresh di halaman dalam tidak 404, dan smoke test diulang di sana
- [ ] `docs/DECISIONS.md` dan `README.md` (cara main, cara menjalankan) diperbarui

**Pertanyaan terbuka untuk kamu:** nama perusahaan default pemain, apakah ingin domain sendiri (mis. myshipyard.id), dan apakah versi berikutnya butuh leaderboard online (yang berarti menambah backend seperti Supabase di v2).
