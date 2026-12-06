import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Brief §5: kontras WCAG AA, semua tombol bisa dipakai lewat keyboard. */
const SCREENS = [
  'Dashboard',
  'Tender',
  'Galangan',
  'Proyek',
  'Departemen',
  'Gudang',
  'Tenaga Kerja',
  'Keuangan',
  'Riset',
  'Dunia',
];

async function audit(page: Page, where: string): Promise<string[]> {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // Kartu tutorial melayang tidak termasuk layar yang sedang diperiksa.
    .exclude('[data-testid="tutorial"]')
    .analyze();
  return result.violations.map(
    (v) =>
      `${where} · ` +
      `${v.id}: ${v.help} (${String(v.nodes.length)}) → ${v.nodes[0]?.target.join(' ') ?? ''}`,
  );
}

test('layar judul & semua layar game memenuhi WCAG AA (axe)', async ({ page }) => {
  test.setTimeout(120_000);
  const found: string[] = [];
  await page.goto('/');
  found.push(...(await audit(page, 'judul')));
  await page.getByRole('button', { name: 'Game Baru' }).click();
  found.push(...(await audit(page, 'form game baru')));
  await page.getByRole('button', { name: 'Mulai' }).click();
  const nav = page.getByRole('navigation');
  for (const name of SCREENS) {
    await nav.getByRole('button', { name, exact: true }).click();
    await page.waitForTimeout(400);
    found.push(...(await audit(page, name)));
  }
  expect(found, 'pelanggaran WCAG AA').toEqual([]);
});

test('bisa memulai game dan berpindah layar hanya dengan keyboard', async ({ page }) => {
  await page.goto('/');
  const focusOn = async (name: string | RegExp) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const label = await page.evaluate<string>('document.activeElement?.textContent ?? ""');
      if (typeof name === 'string' ? label.trim() === name : name.test(label)) return;
    }
    throw new Error(`tidak bisa fokus ke ${String(name)} dengan Tab`);
  };
  await focusOn('Game Baru');
  await page.keyboard.press('Enter');
  await focusOn('Mulai');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('date')).toBeVisible();
  await focusOn('Riset');
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('navigation').getByRole('button', { name: 'Riset', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
});

test('alamat yang tidak dikenal menampilkan halaman 404 dengan tautan pulang', async ({ page }) => {
  await page.goto('/kapal/tidak-ada');
  await expect(page.getByRole('heading', { name: 'Halaman tidak ditemukan' })).toBeVisible();
  await expect(page).toHaveTitle(/404/);
  await page.getByRole('link', { name: 'Kembali ke My Shipyard' }).click();
  await expect(page.getByRole('button', { name: 'Game Baru' })).toBeVisible();
});
