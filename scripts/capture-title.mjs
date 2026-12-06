// Membuat public/title-yard.jpg: gambar diam latar layar judul untuk perangkat tanpa GPU.
// Pakai renderer game sendiri dengan GPU mesin ini. Jalankan: npm run build && npm run capture:title
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const PORT = 4175;
const server = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);
try {
  const browser = await chromium.launch({
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'],
  });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  for (let i = 0; i < 40; i++) {
    try {
      await page.goto(`http://localhost:${PORT}/`);
      break;
    } catch {
      await page.waitForTimeout(500);
    }
  }
  console.log(
    'GPU:',
    await page.evaluate(`(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'none';
    })()`),
  );
  const backdrop = page.locator('[data-testid="title-backdrop"][data-live="true"]');
  await backdrop.waitFor({ state: 'attached', timeout: 20_000 });
  await page.waitForSelector('[data-testid="title-backdrop"][data-ready="true"]', {
    timeout: 30_000,
  });
  // Siang hari, setelah pekerja & truk menyebar di jalan.
  await page.waitForTimeout(3000);
  await page.addStyleTag({
    content: 'main > :not([data-testid="title-backdrop"]) { visibility: hidden !important; }',
  });
  await backdrop.screenshot({ path: 'public/title-yard.jpg', type: 'jpeg', quality: 74 });
  await browser.close();
  console.log('public/title-yard.jpg diperbarui');
} finally {
  server.kill();
}
