import { test, expect, type Page } from '@playwright/test';

const DEMO = '/about/lesson-components/';
const card = (page: Page, name: string) => page.locator('.compare-card', { hasText: name });
const answer = (page: Page, question: string, text: string) =>
  page.locator('fieldset.compare-question', { hasText: question }).getByLabel(text).check();
const live = (page: Page) => page.locator('.compare-live');

test('cards show name, summary, good for and watch out', async ({ page }) => {
  await page.goto(DEMO);
  await expect(page.locator('.compare-card')).toHaveCount(3);
  const physical = card(page, 'Physical model');
  await expect(physical).toContainText('Good for');
  await expect(physical).toContainText('Watch out');
  await expect(physical).toContainText('CREATE TABLE');
  await expect(page.locator('.compare-card.is-pick')).toHaveCount(0);
});

test('answering all questions highlights the expected card; changing an answer moves it', async ({ page }) => {
  await page.goto(DEMO);
  await answer(page, 'store manager', 'The exact setup of each table in Azure SQL');
  await expect(page.locator('.compare-card.is-pick')).toHaveCount(0);
  await expect(live(page)).toContainText('2 questions left');
  await answer(page, 'CREATE TABLE statements', 'Exact column types, keys and indexes for Azure SQL');
  await answer(page, 'order date column', 'A picture with only the big ideas');
  await expect(page.locator('.compare-card.is-pick')).toHaveCount(1);
  await expect(card(page, 'Physical model')).toHaveClass(/is-pick/);
  await expect(card(page, 'Physical model').getByText('Fits your answers')).toBeVisible();
  await expect(card(page, 'Conceptual model').getByText('Fits your answers')).toBeHidden();
  await expect(live(page)).toContainText('Physical model');
  await expect(card(page, 'Physical model').locator('.compare-why')).toContainText('CREATE TABLE');
  expect(await card(page, 'Physical model').locator('.compare-why li').count()).toBeGreaterThan(0);

  await answer(page, 'store manager', 'A simple picture of customers, orders and products');
  await expect(card(page, 'Conceptual model')).toHaveClass(/is-pick/);
  await expect(card(page, 'Physical model')).not.toHaveClass(/is-pick/);
  await expect(page.locator('.compare-card.is-pick')).toHaveCount(1);
});

test('a tie highlights every tied card and says so', async ({ page }) => {
  await page.goto(DEMO);
  await answer(page, 'store manager', 'A simple picture of customers, orders and products');
  await answer(page, 'CREATE TABLE statements', 'Exact column types, keys and indexes for Azure SQL');
  await answer(page, 'order date column', 'The list of tables, columns and links');
  await expect(page.locator('.compare-card.is-pick')).toHaveCount(3);
  await expect(live(page)).toContainText('tie');
});

test('picker is keyboard accessible', async ({ page }) => {
  await page.goto(DEMO);
  const q = page.locator('fieldset.compare-question').first();
  await expect(q.locator('legend')).toBeVisible();
  await q.getByRole('radio').first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(q.getByRole('radio').nth(1)).toBeChecked();
});

test('no horizontal overflow at 375px, cards stack', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(DEMO);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const top = await card(page, 'Conceptual model').boundingBox();
  const next = await card(page, 'Logical model').boundingBox();
  expect(next!.y).toBeGreaterThanOrEqual(top!.y + top!.height - 1);
  await ctx.close();
});

test('works without JavaScript: cards stay, picker hidden', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(DEMO);
  await expect(page.locator('.compare-card:visible')).toHaveCount(3);
  await expect(page.locator('.compare-picker')).toBeHidden();
  await ctx.close();
});
