import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 1100 } });
test.setTimeout(90_000);

test('base town deep link and inline social panel under selected place', async ({
  page,
  context,
}) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto('http://localhost:3000/map?town=anaimalai', {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  expect(page.url()).toContain('town=anaimalai');

  // The base-town chip reflects the URL parameter
  await expect(page.getByText(/Base:\s*Anaimalai/i).first()).toBeVisible({ timeout: 30000 });
  await expect(page.getByText(/published dossiers/i).first()).toBeVisible({ timeout: 45000 });

  // Select a sourced place that has indexed social posts
  const card = page.getByRole('button', { name: /Aliyar Dam Viewpoint/i }).first();
  await expect(card).toBeVisible({ timeout: 30000 });
  await card.click();

  const panelHeading = page.getByText(/Social exploration/i).first();
  await expect(panelHeading).toBeVisible({ timeout: 30000 });

  // Aliyar Dam has indexed YouTube coverage as well as field signals.
  const socialLinks = page.locator(
    'a[href*="youtube.com"], a[href*="instagram.com"], a[href*="facebook.com"]',
  );
  await expect(socialLinks.first()).toBeVisible({ timeout: 20000 });
  const firstHref = await socialLinks.first().getAttribute('href');
  expect(firstHref).toMatch(/(youtube\.com|instagram\.com|facebook\.com)/i);

  // Panel is inserted directly below the selected card in the scroll list.
  // Retry briefly because PlaceSocialMediaPanel smoothly scrolls into view ~140ms after mount.
  await expect(async () => {
    const cardBox = await card.boundingBox();
    const panelBox = await panelHeading.boundingBox();
    expect(cardBox).not.toBeNull();
    expect(panelBox).not.toBeNull();
    if (cardBox && panelBox) {
      expect(panelBox.y).toBeGreaterThan(cardBox.y + cardBox.height - 2);
    }
  }).toPass({ timeout: 5000 });

  // Clicking a post opens the social media page in a new tab
  const [socialPage] = await Promise.all([
    context.waitForEvent('page'),
    socialLinks.first().click(),
  ]);
  await socialPage.waitForLoadState('domcontentloaded').catch(() => {});
  expect(socialPage.url()).toMatch(/(youtube\.com|instagram\.com|facebook\.com)/i);
  await socialPage.close();

  console.log('--- CONSOLE ERRORS ---');
  console.log(consoleErrors.length === 0 ? 'none' : consoleErrors.join('\n'));

  await page.screenshot({ path: 'social-panel-verify.png', fullPage: false });
});
