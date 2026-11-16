import { test, expect } from '@playwright/test';

const DEMO = '/about/lesson-components/';

test('tick persists after reload', async ({ page }) => {
  await page.goto(DEMO);
  const first = page.locator('.step').first();
  await first.getByLabel('Done').check();
  await page.reload();
  await expect(page.locator('.step').first().getByLabel('Done')).toBeChecked();
  await expect(page.locator('.step').nth(1).getByLabel('Done')).not.toBeChecked();
});

test('focus mode shows one step and advances on tick', async ({ page }) => {
  await page.goto(DEMO);
  const toggle = page.getByRole('button', { name: 'Focus mode' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.step:visible')).toHaveCount(3);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.step:visible')).toHaveCount(1);
  const firstId = await page.locator('.step:visible').getAttribute('data-step-id');
  await page.locator('.step:visible').getByLabel('Done').check();
  await expect(page.locator('.step:visible')).toHaveCount(1);
  expect(await page.locator('.step:visible').getAttribute('data-step-id')).not.toBe(firstId);
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.locator('.step:visible')).toHaveCount(1);
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText('All steps done')).toBeVisible();
  await expect(page.locator('.step:visible')).toHaveCount(3);
  // Non-step content stays visible.
  await expect(page.getByRole('heading', { name: /Stage 2/ })).toBeVisible();
});

test('focus mode setting persists across pages', async ({ page }) => {
  await page.goto(DEMO);
  await page.getByRole('button', { name: 'Focus mode' }).click();
  await page.goto('/my-names/');
  await expect(page.getByRole('button', { name: 'Focus mode' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto(DEMO);
  await expect(page.locator('.step:visible')).toHaveCount(1);
});

test('focus mode is reachable from the mobile menu at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(DEMO);
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Focus mode' }).click();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('.step:visible')).toHaveCount(1);
});
