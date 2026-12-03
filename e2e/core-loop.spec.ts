import { expect, test } from '@playwright/test';

test('game baru → waktu berjalan, kas berkurang, Spasi menjeda', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Game Baru' }).click();
  await page.getByLabel('Nama perusahaan').fill('PT Uji E2E');
  await page.getByRole('button', { name: 'Mulai' }).click();

  const date = page.getByTestId('date');
  const cash = page.getByTestId('cash');
  await expect(page.getByText('PT Uji E2E')).toBeVisible();
  await expect(date).toHaveText('1 Jan 2027');
  await expect(cash).toHaveText('USD 20 jt');
  await expect(page.getByText('DIJEDA')).toBeVisible();

  await page.keyboard.press('4'); // 10x
  await expect(date).not.toHaveText('1 Jan 2027');
  await expect(cash).not.toHaveText('USD 20 jt');

  await page.keyboard.press('Space');
  await expect(page.getByText('DIJEDA')).toBeVisible();
  const pausedDate = await date.textContent();
  await page.waitForTimeout(500);
  await expect(date).toHaveText(pausedDate ?? '');

  await page.getByRole('button', { name: 'Menu utama' }).click();
  await expect(page.getByRole('button', { name: 'Game Baru' })).toBeVisible();

  expect(errors).toEqual([]);
});
