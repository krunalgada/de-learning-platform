import { test, expect } from '@playwright/test';

const SECTIONS = ['/start-here/', '/setup/', '/modules/', '/use-cases/', '/tracks/', '/glossary/'];

for (const path of SECTIONS) {
  test(`${path} has no placeholder text`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('main')).not.toContainText('Coming in a later update');
  });
}

test('modules page lists M00 to M16 in order', async ({ page }) => {
  await page.goto('/modules/');
  const sections = page.locator('[data-module-index]');
  await expect(sections).toHaveCount(17);
  const ids = await sections.evaluateAll((els) => els.map((e) => e.getAttribute('data-module-index')));
  expect(ids).toEqual(Array.from({ length: 17 }, (_, i) => `M${String(i).padStart(2, '0')}`));
});

test('modules page links M02 lessons and marks M16 as not written yet', async ({ page }) => {
  await page.goto('/modules/');
  const m02 = page.locator('[data-module-index="M02"]');
  await expect(m02.getByRole('link')).toHaveCount(4);
  await expect(m02.getByRole('link', { name: 'Your first commits' })).toHaveAttribute('href', /m02-git/);
  await expect(page.locator('[data-module-index="M16"]')).toContainText('Not written yet');
});

test('modules page shows M01 and M03 lesson links', async ({ page }) => {
  await page.goto('/modules/');
  await expect(page.locator('[data-module-index="M01"]').getByRole('link')).toHaveCount(6);
  const m03 = await page.locator('[data-module-index="M03"]').getByRole('link').count();
  expect(m03).toBe(2);
  await expect(page.locator('[data-module-index="M04"]').getByRole('link')).toHaveCount(4);
  await expect(page.locator('[data-module-index="M05"]').getByRole('link')).toHaveCount(19);
  await expect(page.locator('[data-module-index="M06"]').getByRole('link')).toHaveCount(4);
  await expect(page.locator('[data-module-index="M07"]').getByRole('link')).toHaveCount(12);
  await expect(page.locator('[data-module-index="M08"]').getByRole('link')).toHaveCount(15);
  await expect(page.locator('[data-module-index="M09"]').getByRole('link')).toHaveCount(17);
  await expect(page.locator('[data-module-index="M10"]').getByRole('link')).toHaveCount(25);
  await expect(page.locator('[data-module-index="M11"]').getByRole('link')).toHaveCount(14);
  await expect(page.locator('[data-module-index="M12"]').getByRole('link')).toHaveCount(21);
  await expect(page.locator('[data-module-index="M13"]').getByRole('link')).toHaveCount(25);
  await expect(page.locator('[data-module-index="M14"]').getByRole('link')).toHaveCount(28);
  await expect(page.locator('[data-module-index="M15"]').getByRole('link')).toHaveCount(35);
});
