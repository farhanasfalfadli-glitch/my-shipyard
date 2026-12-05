import { expect, test } from '@playwright/test';

// Pakai GPU mesin (headless default memakai SwiftShader = GPU emulasi CPU, tidak representatif).
test.use({
  launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] },
});

/**
 * Brief §7: 10x tetap ≥ 50 fps dengan ±500 objek bergerak di peta.
 * Sandbox: rekrut ±1.300 pekerja (→ 400 sprite pekerja) dan pesan banyak material (→ kendaraan).
 */
test('peta galangan ≥ 50 fps pada 10x dengan ±500 objek bergerak', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const gpu = String(
    await page.evaluate(`(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'none';
    })()`),
  );
  test.skip(/SwiftShader|none/i.test(gpu), `Tidak ada GPU perangkat keras (${gpu})`);
  await page.getByRole('button', { name: 'Game Baru' }).click();
  await page.getByRole('radio', { name: /Sandbox/ }).check();
  await page.getByRole('button', { name: 'Mulai' }).click();
  await page.getByRole('button', { name: 'Lewati tutorial' }).click();

  const nav = page.getByRole('navigation');
  await nav.getByRole('button', { name: 'Tenaga Kerja', exact: true }).click();
  for (const role of ['Welder', 'Fitter', 'Electrician', 'Painter']) {
    // Maksimal 100 per aksi.
    await page.getByRole('spinbutton', { name: `Jumlah ${role}` }).fill('100');
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: `Rekrut ${role}` }).click();
  }

  await nav.getByRole('button', { name: 'Gudang', exact: true }).click();
  const paint = page.locator('tr', { hasText: 'Cat' }).getByRole('button');
  for (let i = 0; i < 50; i++) await paint.click();

  await nav.getByRole('button', { name: 'Galangan', exact: true }).click();
  const host = page.getByTestId('yard-canvas');
  await expect(host).toHaveAttribute('data-moving', /^(4[5-9]\d|500)$/, { timeout: 15_000 });

  await page.keyboard.press('4');
  // Diukur di halaman (string agar tidak butuh tipe DOM di proyek e2e).
  const fps = Number(
    await page.evaluate(`new Promise((resolve) => {
      let frames = 0;
      const start = performance.now();
      const frame = () => {
        frames++;
        const elapsed = performance.now() - start;
        if (elapsed < 4000) requestAnimationFrame(frame);
        else resolve((frames * 1000) / elapsed);
      };
      requestAnimationFrame(frame);
    })`),
  );
  test.info().annotations.push({
    type: 'fps',
    description: `${fps.toFixed(1)} fps @10x, ${String(await host.getAttribute('data-moving'))} objek bergerak, ${gpu}`,
  });
  expect(fps).toBeGreaterThanOrEqual(50);
});
