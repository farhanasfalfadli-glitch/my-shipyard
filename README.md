# My Shipyard

Game web strategi/tycoon galangan kapal: menangkan tender, bangun kapal baru di slipway dan dry dock, perbaiki kapal, kelola 22 departemen, dan kembangkan galanganmu ke 6 lokasi dunia. Dua bahasa (Indonesia & English), berjalan sepenuhnya di browser, dan disimpan otomatis di perangkatmu.

## Cara main

1. **Game Baru**: pilih nama perusahaan dan mode (**Karier** dengan target bertingkat, atau **Sandbox** bebas). Modal awal USD 20 jt di Batam.
2. **Tender**: pilih kontrak (mulai dari tugboat), tentukan harga dan waktu. Harga sedikit di bawah acuan menaikkan peluang menang.
3. **Gudang**: pesan material yang kurang. **Tenaga Kerja**: rekrut welder, fitter, dan lainnya.
4. **Galangan**: peta isometrik 3D. Bangun gedung, jalan, crane, dan utilitas (listrik, udara, K3). Klik gedung untuk membuka panelnya.
5. **Proyek**: pantau tahap kapal (steel cutting → keel laying → launching → outfitting → sea trial & serah terima) dan pembayaran bertahap.
6. Naikkan level galangan (1–20), riset teknologi, buka lokasi baru, dan jaga kas tetap positif.

Tutorial 7 langkah memandu kapal pertama (bisa dilewati).

| Pintasan | Fungsi |
| --- | --- |
| Spasi | Jeda / lanjut |
| 1 / 2 / 3 / 4 | Jeda / 1x / 3x / 10x |
| S | Simpan |
| Klik kanan + seret, panah | Geser peta |
| Roda mouse, + / − | Zoom |
| R | Putar gedung saat membangun |
| Esc | Batal |

Paling nyaman di desktop (minimal 1280×720).

## Menjalankan secara lokal

Butuh Node.js versi di `.nvmrc`.

```bash
npm ci
npm run dev        # http://localhost:5173
```

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run check` | Typecheck + lint + unit test + build (wajib lulus) |
| `npm run e2e` | Uji end-to-end Playwright (termasuk aksesibilitas WCAG AA & fps) |
| `npm run preview` | Menjalankan hasil build |
| `npm run deploy` | `check` lalu `wrangler deploy` (butuh login Cloudflare) |
| `npm run capture:title` | Perbarui gambar diam latar judul (`public/title-yard.jpg`) dari build terbaru |

## Deploy (Cloudflare Workers Static Assets)

Konfigurasi ada di `wrangler.jsonc` (mode assets-only, fallback SPA). Login dilakukan pemilik proyek sendiri:

```bash
npx wrangler login     # membuka browser untuk otorisasi akun Cloudflare
npm run deploy         # check lalu unggah dist/ → https://my-shipyard.<subdomain>.workers.dev
```

Deploy otomatis bisa diaktifkan dengan menghubungkan repo di dashboard Cloudflare (Workers Builds), atau GitHub Actions dengan secret `CLOUDFLARE_API_TOKEN` dan `CLOUDFLARE_ACCOUNT_ID`. Jangan pernah meng-commit token.

## Struktur

```
src/engine/   simulasi murni TypeScript (tick, tender, produksi, keuangan, event, RNG ber-seed)
src/data/     semua angka balancing
src/store/    Zustand: jembatan engine ↔ UI, simpan/muat
src/render/   PixiJS: peta isometrik, sprite pixel 3D dipanggang di CPU
src/ui/       layar & komponen React
src/i18n/     id.json, en.json
e2e/          Playwright
docs/         BRIEF, PLAN, DECISIONS, BALANCING
```

Semua grafis, ikon, dan suara dibuat dengan kode; tidak ada aset berhak cipta pihak ketiga.
