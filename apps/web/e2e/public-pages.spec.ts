import { expect, test } from '@playwright/test';

for (const path of ['/', '/terms', '/privacy', '/refunds', '/login', '/register']) {
  test(`${path} opens without an error and fits the screen`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      // The website asks who is logged in, and 401 is the right answer for a visitor.
      if (message.type() === 'error' && !message.text().includes('401')) errors.push(message.text());
    });
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response!.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(errors).toEqual([]);

    const tooWide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(tooWide).toBe(0);
  });
}
