import { test, expect } from '@playwright/test';

const PAGE = '/exam-map/';

test('DP-700 fixture skills show with statuses', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByRole('heading', { name: 'DP-700', exact: true })).toBeVisible();
  const covered = page.locator('[id="DP-700-1.1.1"]');
  await expect(covered).toContainText('Covered');
  await expect(covered.getByRole('link', { name: 'M99-L01' })).toHaveAttribute('href', '/about/lesson-components/');
  await expect(page.locator('[id="DP-700-1.1.2"]')).toContainText('Planned');
  await expect(page.locator('[id="DP-700-1.1.2"]')).toContainText('M07');
  await expect(page.locator('[id="DP-700-1.1.3"]')).toContainText('Excluded');
  await expect(page.locator('.exam-counts').first()).toContainText('3 skills');
});

test('anchor #DP-700-1.1.1 exists and exams without data say so', async ({ page }) => {
  await page.goto(`${PAGE}#DP-700-1.1.1`);
  await expect(page.locator('[id="DP-700-1.1.1"]')).toHaveCount(1);
  await expect(page.getByText('Exam data coming soon')).toHaveCount(2);
});

test('exam map does not overflow at 375px', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(PAGE);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await ctx.close();
});
