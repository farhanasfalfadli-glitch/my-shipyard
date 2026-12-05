import { expect, test } from '@playwright/test';

test('tawar tender tugboat, lihat proyek & gudang, tanpa error console', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Game Baru' }).click();
  await page.getByRole('button', { name: 'Mulai' }).click();

  await page.getByRole('button', { name: 'Tender', exact: true }).click();
  const tug = page
    .getByTestId('tender')
    .filter({ hasText: 'Samudra Lines' })
    .filter({ hasText: 'Tugboat' })
    .first();
  await tug.getByRole('button', { name: 'Tawar' }).click();
  await expect(tug.getByTestId('win-chance')).toHaveText(/\d+%/);
  await tug.getByRole('button', { name: 'Kirim tawaran' }).click();
  await expect(tug.getByText(/Tawaranmu:/)).toBeVisible();

  // Jalankan waktu sampai tender ditutup (auto-pause saat pengumuman).
  await page.keyboard.press('4');
  await expect(page.getByText('DIJEDA')).toBeVisible({ timeout: 10_000 });
  await expect(
    page.getByText(/(Menang|Kalah) tender Tugboat dari Samudra Lines/).first(),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Proyek', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Proyek/ }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Gudang', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Gudang Material' })).toBeVisible();

  expect(errors).toEqual([]);
});
