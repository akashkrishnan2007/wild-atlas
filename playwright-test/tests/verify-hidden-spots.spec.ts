import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 1100 } });
test.setTimeout(150_000);

test('selected place preview surfaces hidden-gem videos with social links', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.goto('http://localhost:3000/map?town=anaimalai', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });

  await expect(page.getByText(/published dossiers/i).first()).toBeVisible({ timeout: 60_000 });

  const placeCard = page.getByRole('button', { name: /Aliyar Dam Viewpoint/i }).first();
  await expect(placeCard).toBeVisible({ timeout: 30_000 });
  await placeCard.click();

  const preview = page.getByRole('region', { name: 'Aliyar Dam Viewpoint', exact: true });
  await expect(preview).toBeVisible({ timeout: 30_000 });

  // The hidden-spots lookup feeds the preview. When it finds tagged videos the
  // card switches to its hidden-gem video view, which is the real product path.
  await expect(preview.getByText(/HIDDEN GEM VIDEO/i)).toBeVisible({ timeout: 45_000 });
  await expect(preview.getByText(/Scanning field index/i)).toHaveCount(0, { timeout: 45_000 });

  // The preview ranks nearby exploration videos, not the selected place itself.
  const socialLink = preview
    .locator('a[href*="youtube.com"], a[href*="instagram.com"], a[href*="facebook.com"]')
    .first();
  await expect(socialLink).toBeVisible({ timeout: 45_000 });
  const href = await socialLink.getAttribute('href');
  expect(href).toMatch(/(youtube\.com|instagram\.com|facebook\.com)/i);

  await page.screenshot({ path: 'hidden-spots-verify.png' });

  const [popup] = await Promise.all([
    page.waitForEvent('popup', { timeout: 30_000 }),
    socialLink.click(),
  ]);
  expect(popup.url()).toMatch(/(youtube\.com|instagram\.com|facebook\.com)/i);
  await popup.close();

  await page.screenshot({ path: 'hidden-spots-search.png' });

  console.log('--- CONSOLE ERRORS ---');
  console.log(consoleErrors.length ? consoleErrors.join('\n') : 'none');
});
