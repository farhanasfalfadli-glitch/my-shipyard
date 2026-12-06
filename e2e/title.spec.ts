import { expect, test } from '@playwright/test';

test('layar judul tampil, bahasa bisa diganti, tanpa error console', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');

  await expect(page).toHaveTitle('My Shipyard');
  await expect(page.getByRole('heading', { level: 1, name: 'My Shipyard' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Game Baru' })).toBeVisible();
  await expect(page.getByText('USD 20 jt')).toBeVisible();

  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: 'New Game' })).toBeVisible();
  await expect(page.getByText('USD 20M')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  // Pilihan bahasa diingat setelah muat ulang.
  await page.reload();
  await expect(page.getByRole('button', { name: 'New Game' })).toBeVisible();

  expect(errors).toEqual([]);
});

test('menu judul: galangan hidup di latar & "Lanjutkan" memuat simpanan terakhir', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByTestId('title-backdrop')).toHaveAttribute('data-ready', 'true', {
    timeout: 20_000,
  });
  await expect(page.getByRole('button', { name: /Lanjutkan/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Game Baru' }).click();
  await page.getByRole('button', { name: 'Mulai' }).click();
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  const dialog = page.getByTestId('save-dialog');
  await dialog.getByRole('button', { name: 'Simpan di sini — Slot 1' }).click();
  await dialog.getByRole('button', { name: 'Tutup' }).click();
  await page.getByRole('button', { name: 'Menu utama' }).click();

  const resume = page.getByRole('button', { name: /Lanjutkan/ });
  await expect(resume).toContainText('Nusantara Shipyard');
  await resume.click();
  await expect(page.getByTestId('date')).toHaveText('1 Jan 2027');
});
