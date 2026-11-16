import { test, expect, type Page } from '@playwright/test';

const DEMO = '/about/lesson-components/';

async function saveNames(page: Page, values: Record<string, string>) {
  await page.goto('/my-names/');
  for (const [token, value] of Object.entries(values)) {
    await page.locator(`#field-${token}`).fill(value);
  }
  await page.locator('#names-save').click();
}

test('shows defaults with an example-names note', async ({ page }) => {
  await page.goto(DEMO);
  const main = page.locator('main');
  await expect(main).toContainText('rg-fm-dev');
  await expect(main).not.toContainText('{{RG}}');
  const note = page.locator('.names-note');
  await expect(note).toBeVisible();
  await expect(note).toContainText(/these are example names/i);
  await expect(note.locator('a[href="/my-names/"]')).toBeVisible();
});

test('saved names update code blocks', async ({ page }) => {
  await saveNames(page, { LEARNER: 'kp', PROJECT: 'ss' });
  await page.goto(DEMO);
  await expect(page.locator('pre[data-language="bash"]')).toContainText('rg-ss-dev');
  await expect(page.locator('main')).toContainText('stsskpdev');
  await expect(page.locator('.step').nth(1).locator('p code .name-token', { hasText: 'stsskpdev' })).toBeVisible();
  await expect(page.locator('.names-note')).toHaveCount(0);
  const token = page.locator('.name-token').first();
  await expect(token).toBeVisible();
  const bg = await token.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgba(0, 0, 0, 0)');
});

test('tokens split across highlight spans are substituted', async ({ page }) => {
  await saveNames(page, { PROJECT: 'ss' });
  await page.goto(DEMO);
  for (const lang of ['sql', 'powershell']) {
    const code = page.locator(`pre[data-language="${lang}"]`);
    await expect(code).not.toContainText('{{');
    await expect(code).toContainText(lang === 'sql' ? 'sqldb-ss-dev' : 'rg-ss-dev');
  }
  await expect(page.locator('pre[data-language="sql"]')).toContainText("name = 'sqldb-ss-dev'");
});

test('copy button copies substituted text', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await saveNames(page, { LEARNER: 'kp', PROJECT: 'ss' });
  await page.goto(DEMO);
  await page.locator('.expressive-code button[data-code]').first().click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('--name rg-ss-dev');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).not.toContain('{{');
});

test('invalid input is rejected', async ({ page }) => {
  await saveNames(page, { LEARNER: 'kp' });
  await page.reload();
  await page.locator('#field-LEARNER').fill('KP');
  await expect(page.locator('[data-error-for="LEARNER"]')).toBeVisible();
  await expect(page.locator('#names-save')).toBeDisabled();
  await page.reload();
  await expect(page.locator('#field-LEARNER')).toHaveValue('kp');
});

test('derived override is validated', async ({ page }) => {
  await page.goto('/my-names/');
  await page.locator('summary', { hasText: 'Advanced' }).click();
  await page.locator('#field-STORAGE').fill('a'.repeat(25));
  await expect(page.locator('[data-error-for="STORAGE"]')).toContainText('24');
  await expect(page.locator('#names-save')).toBeDisabled();
  await page.reload();
  await page.locator('summary', { hasText: 'Advanced' }).click();
  await expect(page.locator('#field-STORAGE')).toHaveValue('');
});

test('works when storage is blocked', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.addInitScript(() => {
    const boom = () => {
      throw new Error('blocked');
    };
    Storage.prototype.getItem = boom;
    Storage.prototype.setItem = boom;
  });
  await page.goto(DEMO);
  await expect(page.locator('main')).toContainText('rg-fm-dev');
  // Starlight's own inline theme/sidebar scripts also hit the blocked storage; only our bundled code must stay quiet.
  const ours = errors.filter((e) => (e.stack ?? '').includes('/_astro/'));
  expect(ours).toEqual([]);
});

test('Stage 3 (SwiftShip) uses the SwiftShip project code, Stage 1 the FreshMart one', async ({ page }) => {
  await page.goto(DEMO);
  const scope = page.locator('.swiftship-scope');
  await expect(scope).toHaveCount(1);
  await expect(scope).toContainText('rg-ss-dev');
  await expect(scope).not.toContainText('rg-fm-dev');
  await expect(page.locator('.step').first()).toContainText('rg-fm-dev');
  await expect(page.locator('.step').first()).not.toContainText('rg-ss-dev');
});

test('saved PROJECT and SS_PROJECT show in Stage 1 and Stage 3 respectively', async ({ page }) => {
  await saveNames(page, { PROJECT: 'abc', SS_PROJECT: 'xyz' });
  await page.goto(DEMO);
  await expect(page.locator('.step').first()).toContainText('rg-abc-dev');
  await expect(page.locator('.swiftship-scope')).toContainText('rg-xyz-dev');
  await expect(page.locator('.swiftship-scope')).not.toContainText('rg-abc-dev');
  await expect(page.locator('.swiftship-scope')).toContainText('stxyzabdev');
});

test('a names change made on another page refreshes both scopes in place', async ({ page, context }) => {
  await page.goto(DEMO);
  const other = await context.newPage();
  await saveNames(other, { PROJECT: 'abc', SS_PROJECT: 'xyz' });
  await expect(page.locator('.step').first()).toContainText('rg-abc-dev');
  await expect(page.locator('.swiftship-scope')).toContainText('rg-xyz-dev');
});

test('SwiftShip project code is on the My Names form', async ({ page }) => {
  await page.goto('/my-names/');
  await expect(page.locator('#field-SS_PROJECT')).toBeVisible();
  await page.locator('#field-SS_PROJECT').fill('XYZ');
  await expect(page.locator('[data-error-for="SS_PROJECT"]')).toBeVisible();
});
