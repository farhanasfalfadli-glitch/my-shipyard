import { expect, test, type Page } from '@playwright/test';

/**
 * DoD M5: pemain baru menyelesaikan kapal pertama < 15 menit.
 * Memainkan alur tutorial lewat UI saja (tawar → material → tunggu → serahkan) pada 10x,
 * lalu memperkirakan waktu nyata di 1x (1 hari game = 1 detik) + waktu berpikir per keputusan.
 */
const THINK_SECONDS_PER_DECISION = 30;
const LIMIT_MINUTES = 15;

async function answerEventIfAny(page: Page): Promise<boolean> {
  const modal = page.getByTestId('event-modal');
  if (!(await modal.isVisible())) return false;
  await modal.getByRole('button').first().click();
  return true;
}

test('kapal pertama lewat alur tutorial, estimasi < 15 menit', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Game Baru' }).click();
  await page.getByRole('button', { name: 'Mulai' }).click();
  const tutorial = page.getByTestId('tutorial');
  await expect(tutorial).toContainText('Langkah 1 dari 7');

  const nav = page.getByRole('navigation');
  const dateText = async () => (await page.getByTestId('date').textContent()) ?? '';
  const startDate = await dateText();
  let decisions = 0;
  const started = Date.now();

  while (!(await tutorial.textContent())?.includes('Kapal pertama selesai')) {
    expect(Date.now() - started, 'kapal pertama tidak selesai dalam batas uji').toBeLessThan(
      200_000,
    );
    if (await answerEventIfAny(page)) {
      decisions++;
      continue;
    }
    const text = (await tutorial.textContent()) ?? '';
    if (text.includes('Ikuti tender pertama') || text.includes('Menangkan kontrak')) {
      await nav.getByRole('button', { name: 'Tender', exact: true }).click();
      const pending = await page.getByText(/Tawaranmu:/).count();
      if (pending === 0) {
        await page.getByRole('button', { name: 'Kapal baru', exact: true }).click();
        const card = page
          .getByTestId('tender')
          .filter({ has: page.getByRole('button', { name: 'Tawar' }) })
          .filter({ hasText: /Tugboat|Crew boat/ })
          .first();
        if ((await card.count()) > 0) {
          await card.getByRole('button', { name: 'Tawar' }).click();
          await card.getByRole('button', { name: 'Kirim tawaran' }).click();
          decisions++;
        }
      }
    } else {
      await nav.getByRole('button', { name: 'Gudang', exact: true }).click();
      const orderAll = page.getByRole('button', { name: /Pesan semua kekurangan/ });
      if ((await orderAll.count()) > 0 && (await orderAll.isEnabled())) {
        await orderAll.click();
        decisions++;
      }
    }
    // Jalankan 10x sampai auto-pause (hasil tender, event) atau 2 detik berlalu.
    await page.keyboard.press('4');
    await page.waitForTimeout(2000);
    await page.keyboard.press('Space');
    if ((await page.getByText('DIJEDA').count()) === 0) await page.keyboard.press('Space');
  }

  const endDate = await dateText();
  const days = await page.evaluate(
    ([a, b]) => {
      const parse = (s: string) => {
        const months = [
          'Jan',
          'Feb',
          'Mar',
          'Apr',
          'Mei',
          'Jun',
          'Jul',
          'Agu',
          'Sep',
          'Okt',
          'Nov',
          'Des',
        ];
        const [d, m, y] = s.split(' ');
        return Date.UTC(Number(y), months.indexOf(m ?? ''), Number(d));
      };
      return Math.round((parse(b ?? '') - parse(a ?? '')) / 86_400_000);
    },
    [startDate, endDate],
  );
  const minutes = (days + decisions * THINK_SECONDS_PER_DECISION) / 60;
  test.info().annotations.push({
    type: 'first-ship',
    description: `${String(days)} hari game, ${String(decisions)} keputusan → ±${minutes.toFixed(1)} menit di 1x`,
  });
  expect(minutes).toBeLessThan(LIMIT_MINUTES);
});
