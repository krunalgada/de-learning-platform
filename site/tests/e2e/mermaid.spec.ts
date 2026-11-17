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

test('every FreshMart pack diagram renders without a Mermaid syntax error', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/use-cases/freshmart/diagrams/');
  const figures = page.locator('.mermaid-figure');
  await expect(figures).toHaveCount(6);
  await expect(page.locator('.mermaid-figure pre.mermaid svg')).toHaveCount(6);
  // Mermaid draws a "Syntax error in text" picture instead of throwing.
  await expect(page.locator('.mermaid-figure')).not.toContainText(['Syntax error']);
  expect(errors).toEqual([]);
});
