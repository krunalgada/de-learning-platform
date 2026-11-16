import { test, expect, type Page } from '@playwright/test';

const DEMO = '/about/lesson-components/';
const live = (page: Page) => page.locator('.flow-live');

test('Next advances and Back returns', async ({ page }) => {
  await page.goto(DEMO);
  await expect(live(page)).toContainText('Order 1042 is saved');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(live(page)).toContainText('A copy of order 1042');
  await expect(page.getByText('Step 2 of 6')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(live(page)).toContainText('Order 1042 is saved');
});

test('Back disabled on step 1, Next disabled on last step, Replay returns to step 1', async ({ page }) => {
  await page.goto(DEMO);
  const back = page.getByRole('button', { name: 'Back' });
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await expect(back).toBeDisabled();
  for (let i = 0; i < 5; i++) await next.click();
  await expect(page.getByText('Step 6 of 6')).toBeVisible();
  await expect(next).toBeDisabled();
  await page.getByRole('button', { name: 'Replay' }).click();
  await expect(page.getByText('Step 1 of 6')).toBeVisible();
});

test('nothing changes without a click', async ({ page }) => {
  await page.goto(DEMO);
  await page.waitForTimeout(3000);
  await expect(page.getByText('Step 1 of 6')).toBeVisible();
  await expect(live(page)).toContainText('Order 1042 is saved');
});

test('diagram is accessible and highlights with a class', async ({ page }) => {
  await page.goto(DEMO);
  const svg = page.locator('svg.flow-svg');
  await expect(svg).toHaveAttribute('role', 'img');
  await expect(svg.locator('title')).toHaveText(/FreshMart order/);
  await expect(svg.locator('text', { hasText: 'Azure SQL' })).toBeVisible();
  await expect(svg.locator('.flow-node.is-active')).toHaveCount(1);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(svg.locator('.flow-node.is-active')).toHaveCount(2);
});

test('reduced motion steps without animation', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(DEMO);
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await next.click();
  await expect(page.getByText('Step 2 of 6')).toBeVisible();
  await next.click();
  await expect(page.getByText('Step 3 of 6')).toBeVisible();
  const dur = await page.locator('.flow-token').evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(dur).toBe('0s');
  await ctx.close();
});

test('works without JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(DEMO);
  await expect(page.locator('.flow-narration li:visible')).toHaveCount(6);
  await ctx.close();
});

test('token travels to the connector end and never covers labels', async ({ page }) => {
  await page.goto(DEMO);
  const circle = page.locator('.flow-token circle');
  const centre = async () => {
    const t = await circle.boundingBox();
    if (!t) throw new Error('no token box');
    return { x: t.x + t.width / 2, y: t.y + t.height / 2 };
  };
  const overlaps = async (label: string) => {
    const t = await circle.boundingBox();
    const l = await page.locator('svg.flow-svg .flow-node text', { hasText: label }).boundingBox();
    if (!t || !l) throw new Error('missing bounding box');
    return t.x < l.x + l.width && t.x + t.width > l.x && t.y < l.y + l.height && t.y + t.height > l.y;
  };
  expect(await overlaps('Azure SQL')).toBe(false);

  await page.getByRole('button', { name: 'Next', exact: true }).click();
  // Wait until the token stops moving (no fixed sleep).
  await expect
    .poll(async () => {
      const a = await centre();
      await page.waitForTimeout(100);
      const b = await centre();
      return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    })
    .toBeLessThan(0.5);

  // End point of the Azure SQL -> ADLS Gen2 connector, in page coordinates.
  const end = await page.locator('.flow-edge[data-from="azure-sql"][data-to="adls"]').evaluate((el) => {
    const l = el as SVGLineElement;
    const m = l.getScreenCTM()!;
    const p = new DOMPoint(l.x2.baseVal.value, l.y2.baseVal.value).matrixTransform(m);
    return { x: p.x, y: p.y };
  });
  const c = await centre();
  expect(Math.abs(c.x - end.x)).toBeLessThanOrEqual(3);
  expect(Math.abs(c.y - end.y)).toBeLessThanOrEqual(3); // on the line: same y as the horizontal connector
  expect(await overlaps('ADLS Gen2')).toBe(false);
});

test('keyboard focus stays inside the flow when Next / Back become disabled', async ({ page }) => {
  await page.goto(DEMO);
  const inFlow = () =>
    page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      return { tag: a?.tagName ?? '', inside: !!a?.closest('.flow'), label: a?.textContent?.trim() ?? '' };
    });
  await page.getByRole('button', { name: 'Next', exact: true }).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('Enter');
  await expect(page.getByText('Step 6 of 6')).toBeVisible();
  let a = await inFlow();
  expect(a.tag).toBe('BUTTON');
  expect(a.inside).toBe(true);
  expect(a.label).toBe('Replay');
  // Replay returns to step 1; Back is disabled there, so go forward then back with the keyboard.
  await page.keyboard.press('Enter');
  await expect(page.getByText('Step 1 of 6')).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Back' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Step 1 of 6')).toBeVisible();
  a = await inFlow();
  expect(a.tag).toBe('BUTTON');
  expect(a.inside).toBe(true);
  expect(a.label).toBe('Next');
});
