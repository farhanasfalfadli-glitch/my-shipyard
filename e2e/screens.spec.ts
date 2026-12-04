import { expect, test } from '@playwright/test';

test('semua layar bisa dibuka tanpa error console; galangan bisa membangun', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Game Baru' }).click();
  await page.getByRole('button', { name: 'Mulai' }).click();
  await page.keyboard.press('4'); // 10x: biarkan ledger & log terisi
  await page.waitForTimeout(1500);
  await page.keyboard.press('Space');

  const nav = page.getByRole('navigation');
  const open = (name: string) => nav.getByRole('button', { name, exact: true }).click();

  await open('Tender');
  await expect(page.getByRole('group', { name: 'Filter tender' })).toBeVisible();
  await page.getByRole('button', { name: 'Repair', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Repair', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await open('Galangan');
  const canvas = page.getByTestId('yard-canvas');
  await expect(canvas.locator('canvas')).toBeVisible();
  // Mode bangun: status berganti, Esc kembali ke mode pilih.
  await page.getByRole('button', { name: /Taman/ }).click();
  await expect(page.getByText(/Tempatkan Taman/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Klik gedung untuk membuka panelnya.')).toBeVisible();
  await page.getByRole('button', { name: 'Listrik', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Listrik', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await open('Proyek');
  await expect(page.getByTestId('gantt')).toBeVisible();

  await open('Gudang');
  await expect(page.getByRole('heading', { name: 'Gudang Material' })).toBeVisible();

  await open('Tenaga Kerja');
  const welder = page.getByTestId('workforce-row').first();
  const before = await welder.locator('td').nth(1).textContent();
  await page.getByRole('button', { name: 'Rekrut Welder' }).click();
  await expect(welder.locator('td').nth(1)).not.toHaveText(before ?? '');

  await open('Keuangan');
  await expect(page.getByTestId('cashflow-chart').locator('svg').first()).toBeVisible();
  await expect(page.getByTestId('pnl')).toContainText('Gaji');
  await expect(page.getByTestId('loan-tier')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Hedging harga baja' })).toBeVisible();

  await open('Departemen');
  await expect(page.getByTestId('dept-row')).toHaveCount(22);

  await open('Riset');
  await expect(page.getByText('Tidak ada riset berjalan.')).toBeVisible();

  await open('Dunia');
  await expect(page.getByText('Straitline Marine')).toBeVisible();

  await open('Dashboard');
  await expect(page.getByTestId('log')).toBeVisible();

  expect(errors).toEqual([]);
});
