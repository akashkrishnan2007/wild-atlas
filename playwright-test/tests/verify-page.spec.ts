import { test, expect } from '@playwright/test';

test('homepage loads and shows seeded places', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  const failedRequests: string[] = [];
  page.on('requestfailed', (req) => {
    failedRequests.push(`${req.method()} ${req.url()} - ${req.failure()?.errorText}`);
  });

  const response = await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded', timeout: 60000 });
  expect(response?.status()).toBe(200);

  // UI chrome
  await expect(page.getByText(/Search a place/i).first()).toBeVisible({ timeout: 30000 });
  await expect(page.getByText(/Filters/i).first()).toBeVisible();

  // Wait for the client-side places fetch to resolve (5 seeded places)
  await expect(page.getByText(/\b5 verified places\b/i).first()).toBeVisible({ timeout: 45000 });

  // List should include a seeded place name (Aliyar Dam Viewpoint)
  const bodyText = await page.locator('body').innerText();
  expect(bodyText.toLowerCase()).toContain('aliyar');

  console.log('--- CONSOLE ERRORS ---');
  console.log(consoleErrors.length === 0 ? 'none' : consoleErrors.join('\n'));
  console.log('--- FAILED REQUESTS ---');
  console.log(failedRequests.length === 0 ? 'none' : failedRequests.join('\n'));

  await page.screenshot({ path: 'home-verify.png', fullPage: false });
});
