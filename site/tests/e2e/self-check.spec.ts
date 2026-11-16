import { test, expect } from '@playwright/test';

const DEMO = '/about/lesson-components/';

test('shows the tick list with collapsed FreshMart examples', async ({ page }) => {
  await page.goto(DEMO);
  const box = page.locator('.self-check');
  await expect(box.getByRole('heading', { name: 'Check your own work' })).toBeVisible();
  await expect(box.locator('input[type=checkbox]')).toHaveCount(2);
  await expect(box.locator('.self-check-count')).toHaveText('0 of 2');
  const details = box.locator('details');
  await expect(details).toHaveCount(2);
  await expect(details.first().locator('summary')).toHaveText('What good looks like');
  await expect(details.first()).not.toHaveAttribute('open', '');
  // The list sits inside Stage 3 (SwiftShip scope).
  await expect(page.locator('.swiftship-scope .self-check')).toHaveCount(1);
  // The demo rubric has no checks, so no script command is shown.
  await expect(box).not.toContainText('check.py');
});

test('ticking updates the count and survives reload', async ({ page }) => {
  await page.goto(DEMO);
  const box = page.locator('.self-check');
  await box.getByLabel('Is the demo page short enough to read in one go?').check();
  await expect(box.locator('.self-check-count')).toHaveText('1 of 2');
  await page.reload();
  await expect(box.getByLabel('Is the demo page short enough to read in one go?')).toBeChecked();
  await expect(box.locator('.self-check-count')).toHaveText('1 of 2');
  await box.getByLabel('Is the demo page short enough to read in one go?').uncheck();
  await expect(box.locator('.self-check-count')).toHaveText('0 of 2');
});

test('works when storage is blocked', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.addInitScript(() => {
    const boom = () => {
      throw new Error('blocked');
    };
    Storage.prototype.getItem = boom;
    Storage.prototype.setItem = boom;
  });
  await page.goto(DEMO);
  const box = page.locator('.self-check');
  await box.getByLabel('Does each step ask you to do only one thing?').check();
  await expect(box.locator('.self-check-count')).toHaveText('1 of 2');
  const ours = errors.filter((e) => (e.stack ?? '').includes('/_astro/'));
  expect(ours).toEqual([]);
});

test('fits at 375px with no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(DEMO);
  await page.locator('.self-check').scrollIntoViewIfNeeded();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
