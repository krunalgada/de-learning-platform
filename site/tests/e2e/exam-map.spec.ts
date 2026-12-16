import { test, expect } from '@playwright/test';

const PAGE = '/exam-map/';
const EXAMS = ['DP-600', 'DP-700', 'DP-800'];

test('each exam has real skills and no coming-soon text', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByText('Exam data coming soon')).toHaveCount(0);
  for (const exam of EXAMS) {
    await expect(page.getByRole('heading', { name: exam, exact: true })).toBeVisible();
  }
  const counts = page.locator('.exam-counts');
  await expect(counts).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    const text = (await counts.nth(i).textContent()) ?? '';
    expect(Number(text.match(/(\d+) skills/)?.[1])).toBeGreaterThan(0);
  }
});

test('DP-700 skill rows show status, module name and Learn links', async ({ page }) => {
  await page.goto(PAGE);
  // M15 is being written, so the planned example is an M24 skill.
  const planned = page.locator('[id="DP-700-3.2.6"]');
  await expect(planned).toContainText('Planned');
  await expect(planned).toContainText(/M\d\d — \S/);
  // 3.2.6 has no Learn module, so the link is checked on 3.3.1 (it keeps its link once covered).
  const learn = page.locator('[id="DP-700-3.3.1"] a[href^="https://learn.microsoft.com/"]').first();
  await expect(learn).toHaveAttribute('href', /^https:\/\/learn\.microsoft\.com\//);
  await expect(page.locator('[id="DP-700-2.1.2"]')).toContainText('M09-L03');
  await expect(page.locator('[id="DP-700-2.2.2"]')).toContainText('M08-L07');
  await expect(page.locator('[id="DP-700-1.1.1"]')).toContainText('Covered');
});

test('anchor #DP-700-1.1.1 exists', async ({ page }) => {
  await page.goto(`${PAGE}#DP-700-1.1.1`);
  await expect(page.locator('[id="DP-700-1.1.1"]')).toHaveCount(1);
});

test('each exam ends with a collapsed Learn modules list with Lab badges', async ({ page }) => {
  await page.goto(PAGE);
  const lists = page.locator('details.exam-learn');
  await expect(lists).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    const d = lists.nth(i);
    await expect(d).not.toHaveAttribute('open', /.*/);
    await expect(d.locator('summary')).toContainText(/Microsoft Learn modules \(\d+\)/);
  }
  const dp700 = lists.nth(1);
  await dp700.locator('summary').click();
  const cicd = dp700.locator('li', { hasText: 'Implement continuous integration' });
  await expect(cicd.locator('.lab-badge')).toHaveText('Lab');
  await expect(cicd.getByRole('link').first()).toHaveAttribute('href', /^https:\/\/learn\.microsoft\.com\//);
});

test('approved mapping: no "Proposal awaiting review" note, study guide date still shown', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByText(/proposal awaiting/i)).toHaveCount(0);
  await expect(page.getByText('Study guide updated').first()).toBeVisible();
});

test('read-only skills show a text "Read-only walkthrough" badge, hands-on skills do not', async ({ page }) => {
  await page.goto(PAGE);
  const ro = page.locator('[id="DP-600-1.1.2"]');
  await expect(ro.locator('.delivery-badge')).toHaveText('Read-only walkthrough');
  await expect(ro).toContainText('M13-L13');
  await expect(page.locator('[id="DP-800-2.4.5"] .delivery-badge')).toHaveText('Read-only walkthrough');
  await expect(page.locator('[id="DP-700-1.1.1"] .delivery-badge')).toHaveCount(0);
  await expect(page.locator('details.exam-learn li', { hasText: 'Fabric IQ' }).first().locator('.delivery-badge')).toHaveText('Read-only walkthrough');
});

test('exam map does not overflow at 375px', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(PAGE);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await ctx.close();
});
