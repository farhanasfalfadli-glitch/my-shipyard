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
