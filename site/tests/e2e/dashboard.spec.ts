import { test, expect } from '@playwright/test';

const DEMO = '/about/lesson-components/';

test('tick on demo lesson shows on dashboard as 1 of 3', async ({ page }) => {
  await page.goto(DEMO);
  await page.locator('.step').first().getByLabel('Done').check();
  await page.goto('/');
  const demo = page.locator('[data-module="M99"]');
  await expect(demo.getByRole('heading', { name: 'Site demo' })).toBeVisible();
  await expect(demo.locator('[data-module-label]')).toHaveText('1 of 3 steps');
  await expect(demo.locator('li [data-lesson-label]')).toHaveText('1 of 3 steps');
  await expect(demo.locator('progress')).toHaveJSProperty('value', 1);
});

test('start here link shows when nothing visited, continue link after a visit', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Start here' }).first()).toHaveAttribute('href', '/start-here/');
  await page.goto(DEMO);
  await page.goto('/');
  const cont = page.locator('[data-continue]');
  await expect(cont).toHaveAttribute('href', DEMO);
  await expect(cont).toContainText('Continue where you left off');
});

test('dashboard lists the four life cycles', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.dash-cycles dt')).toHaveText([
    'Project',
    'Software development',
    'Data engineering',
    'Reporting',
  ]);
});

test('sidebar order matches', async ({ page }) => {
  await page.goto('/');
  const labels = await page
    .locator('nav[aria-label="Main"] ul.top-level > li')
    .evaluateAll((items) =>
      items.map((li) => (li.querySelector(':scope > details > summary, :scope > a') as HTMLElement).innerText),
    );
  expect(labels.map((l) => l.trim())).toEqual([
    'Start here',
    'Setup',
    'Modules',
    'Use cases',
    'Tracks',
    'Exam map',
    'My names',
    'Glossary',
    'About',
  ]);
});

test('section index pages read "Overview" in the sidebar', async ({ page }) => {
  await page.goto('/');
  for (const dir of ['start-here', 'setup', 'modules', 'use-cases', 'tracks', 'glossary']) {
    await expect(page.locator(`nav[aria-label="Main"] a[href="/${dir}/"]`)).toHaveText('Overview');
  }
});
