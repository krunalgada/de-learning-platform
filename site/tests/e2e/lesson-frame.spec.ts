import { test, expect } from '@playwright/test';

const DEMO = '/about/lesson-components/';

test('WhereAmI highlights lakehouse-bronze', async ({ page }) => {
  await page.goto(DEMO);
  const map = page.locator('.where-am-i');
  await expect(map.locator('svg[role="img"] title')).toContainText('You are here: Bronze');
  const here = map.locator('.wai-node.is-here');
  await expect(here).toHaveCount(1);
  await expect(here).toHaveAttribute('data-node', 'lakehouse-bronze');
  await expect(here.locator('text', { hasText: 'You are here' })).toBeVisible();
});

test('lifecycle strip highlights the frontmatter phases', async ({ page }) => {
  await page.goto(DEMO);
  const strip = page.locator('.lifecycle');
  const current = strip.locator('[aria-current="step"]');
  await expect(current).toHaveText(['build', 'implement', 'ingest']);
  await expect(strip.locator('.lc-row')).toHaveCount(4);
  const reporting = strip.locator('[data-cycle="reporting"]');
  await expect(reporting).toHaveClass(/is-off/);
  await expect(reporting).toContainText('not in this lesson');
  await expect(strip.locator('[data-cycle="project"]')).toContainText('handover');
});

test('lifecycle strip does not overflow at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(DEMO);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
  const box = await page.locator('.lifecycle').boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
});

test('meta line and exam tag link to exam map anchor', async ({ page }) => {
  await page.goto(DEMO);
  await expect(page.locator('.lesson-meta')).toHaveText(
    '10 min · Free — this page only shows the lesson components · Last verified 2026-11-16',
  );
  const tag = page.locator('.exam-tag');
  await expect(tag).toHaveText('DP-700 · 1.1.3');
  await expect(tag).toHaveAttribute('href', '/exam-map/#DP-700-1.1.3');
});

test('QA answer hidden until clicked', async ({ page }) => {
  await page.goto(DEMO);
  const qa = page.locator('details.qa').first();
  await expect(qa.locator('summary')).toContainText('Question:');
  await expect(qa.locator('.qa-answer')).toBeHidden();
  await qa.locator('summary').click();
  await expect(qa.locator('.qa-answer')).toBeVisible();
});

test('asides render with their titles', async ({ page }) => {
  await page.goto(DEMO);
  for (const title of ['Cost', 'Cleanup first', 'Something went wrong?', 'Python in 2 minutes: Looping over rows']) {
    await expect(page.locator('.starlight-aside .starlight-aside__title', { hasText: title })).toHaveCount(1);
  }
});

test('non-lesson page (my-names) has no lesson frame', async ({ page }) => {
  await page.goto('/my-names/');
  await expect(page.locator('.lesson-frame')).toHaveCount(0);
  await expect(page.locator('.where-am-i, .lifecycle, .exam-tags')).toHaveCount(0);
  await expect(page.locator('h1')).toBeVisible();
});

test('WhereAmI labels are readable at 1280x800', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DEMO);
  const label = await page.locator('.wai-node:not(.is-here) text').first().boundingBox();
  expect(label!.height).toBeGreaterThanOrEqual(12);
  const marker = await page.locator('.wai-marker').boundingBox();
  expect(marker!.height).toBeGreaterThanOrEqual(11);
});

test('WhereAmI shows a text version at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(DEMO);
  await expect(page.locator('.where-am-i svg')).toBeHidden();
  await expect(page.locator('.wai-here')).toHaveText('You are here: Bronze');
  await expect(page.locator('.wai-list [aria-current="location"]')).toContainText('Bronze');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});

test('QA question renders `inline code` as <code>, with names substituted', async ({ page }) => {
  await page.goto(DEMO);
  const summary = page.locator('details.qa summary', { hasText: 'What does' });
  await expect(summary.locator('code')).toHaveCount(1);
  await expect(summary.locator('code')).toContainText('rg-fm-dev');
  expect(await summary.textContent()).not.toContain('`');
});

test('demo page shows the full lesson skeleton in order', async ({ page }) => {
  await page.goto(DEMO);
  const text = await page.locator('main .sl-markdown-content').innerText();
  const order = ['TL;DR', 'Why this matters', 'Stage 1', 'Stage 2', 'Stage 3', 'Cleanup first', 'The brief', 'Hints', 'How to submit', 'Stage 4', 'How the exam asks about this', 'Exam links'];
  let at = -1;
  for (const marker of order) {
    const next = text.indexOf(marker, at + 1);
    expect(next, `"${marker}" appears after the previous section`).toBeGreaterThan(at);
    at = next;
  }
  await expect(page.locator('.step')).toHaveCount(3);
  for (const step of await page.locator('.step').all()) await expect(step).toContainText('You should now see');
  await expect(page.locator('details.qa')).toHaveCount(7);
  await expect(page.locator('main a[href="/exam-map/"], main a[href^="/exam-map/#"]').last()).toBeVisible();
});

test('WhereAmI draws arrows between boxes and labels each row', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DEMO);
  const map = page.locator('.where-am-i');
  await expect(map.locator('.wai-edge')).toHaveCount(9);
  await expect(map.locator('.wai-edge[data-from="lakehouse-gold"][data-to="warehouse"]')).toHaveCount(1);
  await expect(map.locator('.wai-edge[data-from="eventhouse"][data-to="power-bi"]')).toHaveCount(1);
  expect(await map.locator('.wai-edge').first().getAttribute('marker-end')).toContain('url(#');
  for (const label of ['Sources & lakehouse', 'Serve & report', 'Build & ship']) {
    const el = map.locator('.wai-lane-label', { hasText: label });
    await expect(el).toBeVisible();
    expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(11);
  }
});

test('WhereAmI boxes in a row never touch (gap of at least 16 units)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DEMO);
  const gaps = await page.evaluate(() => {
    const svg = document.querySelector<SVGSVGElement>('.where-am-i svg')!;
    const rects = [...svg.querySelectorAll<SVGRectElement>('.wai-node rect')].map((r) => ({
      x: r.x.baseVal.value,
      y: r.y.baseVal.value,
      w: r.width.baseVal.value,
    }));
    const out: number[] = [];
    for (const a of rects) for (const b of rects) if (a !== b && a.y === b.y && b.x > a.x) out.push(b.x - (a.x + a.w));
    return out;
  });
  expect(gaps.length).toBeGreaterThan(0);
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(16);
});

test('WhereAmI text version groups nodes under lane labels at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(DEMO);
  await expect(page.locator('.wai-lane-title')).toHaveText(['Sources & lakehouse', 'Serve & report', 'Build & ship']);
  await expect(page.locator('.wai-text .wai-list')).toHaveCount(3);
  await expect(page.locator('.wai-text .wai-list').nth(1)).toContainText('Eventhouse');
});
