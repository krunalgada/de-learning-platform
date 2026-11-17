import { test, expect } from '@playwright/test';

test('mermaid diagram renders and re-renders on theme change', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/about/lesson-components/');
  await expect(page.locator('.mermaid-figure svg').first()).toBeVisible();
  await expect(page.locator('.mermaid-figure details').first()).toContainText('erDiagram');
  await page.evaluate(() => {
    const el = document.documentElement;
    el.dataset.theme = el.dataset.theme === 'dark' ? 'light' : 'dark';
  });
  await expect(page.locator('.mermaid-figure svg').first()).toBeVisible();
  expect(errors).toEqual([]);
});
