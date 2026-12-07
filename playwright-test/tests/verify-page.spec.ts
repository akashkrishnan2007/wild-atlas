import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 1100 } });

test('landing page server-renders the sourced corpus and ledger', async ({ page }) => {
  const response = await page.goto('http://localhost:3000', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });
  expect(response?.status()).toBe(200);

  // The landing page is server-rendered. The headline, ledger and a real
  // dossier must be visible even before client hydration.
  const html = (await response?.text()) ?? '';
  expect(html).toContain('Dossiers, not pins.');
  expect(html).toContain('THE LEDGER');
  expect(html.toLowerCase()).toContain('published dossiers');

  await expect(page.getByRole('heading', { name: 'Dossiers, not pins.' })).toBeVisible();
  await expect(page.getByText(/published dossiers/i).first()).toBeVisible();
  await expect(page.getByText('THE LEDGER')).toBeVisible();
  await expect(page.getByText(/Last source review/i)).toBeVisible();

  // The page must show named dossiers from the actual corpus, not a placeholder.
  const bodyText = await page.locator('body').innerText();
  expect(bodyText.toLowerCase()).toMatch(/siruvani|valparai|aliyar|topslip/);

  // The honest ledger is explicit about the 11-record corpus.
  expect(bodyText).toContain('Not 150. These exact ones.');

  await page.getByRole('link', { name: /Open the atlas/i }).click();
  await expect(page).toHaveURL(/\/map/);
  await expect(page.getByText(/published dossiers/i).first()).toBeVisible({
    timeout: 45_000,
  });
});
