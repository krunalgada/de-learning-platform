import { test, expect, type Page } from '@playwright/test';

const LESSON = '/modules/m02-git/l01-first-commits/';

async function saveNames(page: Page, values: Record<string, string>) {
  await page.goto('/my-names/');
  for (const [token, value] of Object.entries(values)) {
    await page.locator(`#field-${token}`).fill(value);
  }
  await page.locator('#names-save').click();
}

test('M02-L01 prints the FreshMart repo name in Stage 1 and the SwiftShip one in Stage 3', async ({ page }) => {
  await saveNames(page, { PROJECT: 'fmx', SS_PROJECT: 'ssx' });
  await page.goto(LESSON);

  const stage1 = page.locator('.step', { hasText: 'fmx-data-platform' });
  await expect(stage1.first()).toBeVisible();
  await expect(page.locator('main')).not.toContainText('{{REPO}}');

  const swiftship = page.locator('.swiftship-scope');
  await expect(swiftship).toContainText('ssx-data-platform');
  await expect(swiftship).not.toContainText('fmx-data-platform');

  // Stage 1 steps outside the SwiftShip block must never show the SwiftShip name.
  const outside = page.locator('.step:not(.swiftship-scope .step)');
  await expect(outside.filter({ hasText: 'ssx-data-platform' })).toHaveCount(0);
});
