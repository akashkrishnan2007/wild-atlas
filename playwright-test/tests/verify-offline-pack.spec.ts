import { expect, test } from '@playwright/test';

/**
 * S17/S18 acceptance: a downloaded pack must reopen a dossier after a cold
 * start with the network disabled. Run against a production build because the
 * service worker is not registered in development.
 */
test('downloaded Trip Pack reopens a dossier offline', async ({ page, context }) => {
  await page.goto('http://localhost:3000/trip/coimbatore-valparai');

  const download = page.getByRole('button', { name: /Download Pack/i }).first();
  await expect(download).toBeEnabled({ timeout: 30_000 });

  const tripResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/trips') && response.request().method() === 'POST',
    { timeout: 30_000 },
  );
  await download.click();
  expect([200, 201]).toContain((await tripResponse).status());

  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          try {
            const packs = JSON.parse(localStorage.getItem('wild-atlas-offline-packs') || '{}');
            const pack = packs['coimbatore-valparai'];
            return Boolean(pack?.dossiers && Object.keys(pack.dossiers).length > 0);
          } catch {
            return false;
          }
        }),
      { timeout: 90_000 },
    )
    .toBe(true);

  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          if (!('serviceWorker' in navigator)) return false;
          const cacheNames = await caches.keys();
          const shell = cacheNames.find((name) => name.endsWith('-shell'));
          if (!shell) return false;
          const cache = await caches.open(shell);
          const keys = await cache.keys();
          return keys.some((key) => key.url.includes('/place/valparai'));
        }),
      { timeout: 30_000 },
    )
    .toBe(true);

  await context.setOffline(true);
  try {
    await page.goto('http://localhost:3000/place/valparai');
    await expect(page.getByRole('heading', { name: 'Valparai', level: 1 })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(/OFFLINE MODE/i).first()).toBeVisible();
    await expect(page.getByText(/Showing cached coimbatore-valparai Trip Pack/i)).toBeVisible();
    await expect(page.getByText(/Sourced ·/i).first()).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
