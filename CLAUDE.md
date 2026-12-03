# CLAUDE.md — My Shipyard

Game web strategi/tycoon galangan kapal (city-builder + manajemen). Sumber kebenaran: `docs/BRIEF.md`. Rencana kerja: `docs/PLAN.md`. Keputusan di luar brief: `docs/DECISIONS.md`.

## Stack
TypeScript strict · Vite · React · Zustand (+Immer) · Tailwind CSS v4 · Recharts + PixiJS (M3) · i18n JSON sendiri (`id`, `en`) · Vitest · Playwright · ESLint + Prettier · Node LTS (lihat `.nvmrc`). Dependensi baru di luar tabel brief wajib dicatat di `docs/DECISIONS.md`.

## Perintah
| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server dev Vite |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint, 0 warning |
| `npm run test` | Vitest (unit) |
| `npm run build` | `tsc -b && vite build` |
| `npm run e2e` | Playwright smoke test |
| `npm run check` | typecheck + lint + test + build |

## Aturan kualitas (wajib)
- Satu milestone pada satu waktu; jangan lanjut sebelum Definition of Done lulus.
- `src/engine` = TypeScript murni: tanpa React, DOM, `Math.random()`, `Date.now()`. RNG ber-seed (mulberry32) yang state-nya ada di `GameState`.
- Engine: `tick(state)` dan `applyAction(state, action)` adalah fungsi murni.
- UI hanya membaca state & mengirim action; tidak ada logika bisnis di komponen React.
- Semua angka balancing di `src/data/*.ts`.
- Uang = bilangan bulat USD.
- Tanpa `any`, tanpa `@ts-ignore`, jangan mematikan aturan lint, jangan hapus/skip test.
- Fitur engine baru wajib punya unit test.
- Sebelum task selesai: `npm run check` lulus. Commit kecil per task (`feat:`, `fix:`, `test:`, `chore:`, `docs:`).
- Jangan pernah menulis/commit token, password, atau secret. Login Cloudflare dilakukan pemilik proyek.

## Struktur folder
```
src/engine/      TS murni (tick, tender, production, finance, workforce, events, rng) + __tests__/
src/data/        angka balancing
src/store/       Zustand: jembatan engine <-> UI, save/load
src/render/      PixiJS: peta isometrik (hanya membaca state)
src/ui/screens/  8 layar; src/ui/components/ komponen umum
src/i18n/        id.json, en.json
e2e/             Playwright
docs/            BRIEF, PLAN, DECISIONS, BALANCING
```

## Deploy
Cloudflare Workers Static Assets (assets-only), config `wrangler.jsonc`, `npm run build` lalu `npx wrangler deploy`. Hanya setelah checklist brief §7.5 lulus 100%.
