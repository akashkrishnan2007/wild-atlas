import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 1100 } });
test.setTimeout(150_000);

test('selected place preview finds hidden gems with social links', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.goto('http://localhost:3000/map?town=anaimalai', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });

  await expect(page.getByText(/verified places/i).first()).toBeVisible({ timeout: 60_000 });

  const placeCard = page.getByRole('button', { name: /Aliyar Dam Viewpoint/i }).first();
  await expect(placeCard).toBeVisible({ timeout: 30_000 });
  await placeCard.click();

  const finder = page.getByRole('region', { name: /Hidden spots near Aliyar Dam Viewpoint/i });
  await expect(finder).toBeVisible({ timeout: 30_000 });
  await expect(finder.getByText(/HIDDEN GEM/i).first()).toBeVisible({ timeout: 45_000 });
  await expect(finder.getByText(/Scanning field index/i)).toHaveCount(0, { timeout: 45_000 });

  // The panel ranks nearby tourism hidden spots, not the selected place itself.
  await expect(finder.getByRole('heading', { name: /Puthuthottam|Topslip|Siruvani/i }).first()).toBeVisible({
    timeout: 30_000,
  });
  await expect(finder.getByText(/Aliyar Dam Viewpoint/i)).toHaveCount(0);

  await page.screenshot({ path: 'hidden-spots-verify.png' });

  // The in-card search filters the hidden-gem list by tourism intent. The
  // default list has several spots; "waterfall" should leave only Siruvani.
  const search = finder.getByRole('searchbox');
  await search.fill('waterfall');
  await expect(finder.getByRole('heading', { name: /^Siruvani Falls$/i })).toBeVisible({
    timeout: 45_000,
  });
  await expect(finder.getByRole('heading', { name: /^(Topslip|Puthuthottam)$/i })).toHaveCount(0, {
    timeout: 45_000,
  });
  await expect(finder.getByText(/Scanning field index/i)).toHaveCount(0, { timeout: 45_000 });

  // Each hidden spot carries a social-media link with thumbnail/title.
  const socialLink = finder
    .locator('a[href*="youtube.com"], a[href*="instagram.com"], a[href*="facebook.com"]')
    .first();
  await expect(socialLink).toBeVisible({ timeout: 45_000 });
  const href = await socialLink.getAttribute('href');
  expect(href).toMatch(/(youtube\.com|instagram\.com|facebook\.com)/i);

  const [popup] = await Promise.all([
    page.waitForEvent('popup', { timeout: 30_000 }),
    socialLink.click(),
  ]);
  expect(popup.url()).toMatch(/(youtube\.com|instagram\.com|facebook\.com)/i);
  await popup.close();

  await page.screenshot({ path: 'hidden-spots-search.png' });

  console.log('--- CONSOLE ERRORS ---');
  console.log(consoleErrors.length ? consoleErrors.join('\n') : 'none');
  expect(consoleErrors).toEqual([]);
});
