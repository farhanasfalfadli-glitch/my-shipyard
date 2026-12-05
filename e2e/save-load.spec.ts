import { expect, test } from '@playwright/test';

test('simpan → muat ulang halaman → muat menghasilkan game yang sama', async ({ page }) => {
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
  await tug.getByRole('button', { name: 'Kirim tawaran' }).click();

  // Jalankan waktu sampai pengumuman tender (auto-pause).
  await page.keyboard.press('4');
  await expect(page.getByText('DIJEDA')).toBeVisible({ timeout: 10_000 });

  // Kebijakan ikut tersimpan.
  await page.getByRole('button', { name: 'Departemen', exact: true }).click();
  await page.getByRole('radio', { name: /Kualitas/ }).check();

  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  const dialog = page.getByTestId('save-dialog');
  await dialog.getByRole('button', { name: 'Simpan di sini — Slot 1' }).click();
  await expect(dialog.getByText('Tersimpan di Slot 1')).toBeVisible();
  await dialog.getByRole('button', { name: 'Tutup' }).click();

  const date = await page.getByTestId('date').textContent();
  const cash = await page.getByTestId('cash').textContent();

  await page.reload();
  await page.getByRole('button', { name: 'Muat Game' }).click();
  await expect(page.getByTestId('slot-1')).toContainText('Nusantara Shipyard');
  await page.getByRole('button', { name: 'Muat — Slot 1' }).click();

  await expect(page.getByTestId('date')).toHaveText(date ?? '');
  await expect(page.getByTestId('cash')).toHaveText(cash ?? '');
  await expect(page.getByText('DIJEDA')).toBeVisible();
  await page.getByRole('button', { name: 'Departemen', exact: true }).click();
  await expect(page.getByRole('radio', { name: /Kualitas/ })).toBeChecked();

  // Save rusak tidak membuat crash.
  await page.evaluate(() => {
    localStorage.setItem('my-shipyard.save.2', '{rusak');
  });
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.getByTestId('slot-2')).toContainText('rusak');
  await page.getByRole('button', { name: 'Tutup' }).click();

  expect(errors).toEqual([]);
});
