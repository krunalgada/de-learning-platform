import { test, expect } from '@playwright/test';

const DEMO = '/about/lesson-components/';

test('tick persists after reload', async ({ page }) => {
  await page.goto(DEMO);
  const first = page.locator('.step').first();
  await first.getByLabel('Done').check();
  await page.reload();
  await expect(page.locator('.step').first().getByLabel('Done')).toBeChecked();
  await expect(page.locator('.step').nth(1).getByLabel('Done')).not.toBeChecked();
});

test('focus mode shows one step and advances on tick', async ({ page }) => {
  await page.goto(DEMO);
  const toggle = page.getByRole('button', { name: 'Focus mode' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.step:visible')).toHaveCount(3);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.step:visible')).toHaveCount(1);
  const firstId = await page.locator('.step:visible').getAttribute('data-step-id');
  await page.locator('.step:visible').getByLabel('Done').check();
  await expect(page.locator('.step:visible')).toHaveCount(1);
  expect(await page.locator('.step:visible').getAttribute('data-step-id')).not.toBe(firstId);
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.locator('.step:visible')).toHaveCount(1);
  await page.getByRole('button', { name: 'Next step' }).click();
  await expect(page.getByText('All steps done')).toBeVisible();
  await expect(page.locator('.step:visible')).toHaveCount(3);
  // Non-step content stays visible.
  await expect(page.getByRole('heading', { name: /Stage 2/ })).toBeVisible();
});

test('focus mode setting persists across pages', async ({ page }) => {
  await page.goto(DEMO);
  await page.getByRole('button', { name: 'Focus mode' }).click();
  await page.goto('/my-names/');
  // No steps on this page, so the button is hidden; the setting itself is kept.
  await expect(page.getByRole('button', { name: 'Focus mode' })).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('delp:focus'))).toBe('true');
  await page.goto(DEMO);
  await expect(page.locator('.step:visible')).toHaveCount(1);
});

test('focus mode is reachable from the mobile menu at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(DEMO);
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Focus mode' }).click();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('.step:visible')).toHaveCount(1);
});

test('focus mode button is hidden on pages with no steps', async ({ page }) => {
  await page.goto('/my-names/');
  await expect(page.getByRole('button', { name: 'Focus mode' })).toBeHidden();
  await page.goto(DEMO);
  await expect(page.getByRole('button', { name: 'Focus mode' })).toBeVisible();
});

test('focus mode keeps keyboard focus on the page while advancing', async ({ page }) => {
  await page.goto(DEMO);
  const active = () =>
    page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      return {
        tag: a?.tagName ?? '',
        inStep: a?.closest('.step')?.getAttribute('data-step-id') ?? null,
        text: a?.textContent?.trim().slice(0, 40) ?? '',
        cls: a?.className ?? '',
      };
    });
  await page.getByRole('button', { name: 'Focus mode' }).focus();
  await page.keyboard.press('Enter');
  const firstId = await page.locator('.step:visible').getAttribute('data-step-id');

  // Tick Done with the keyboard on step 1.
  await page.locator('.step:visible').getByLabel('Done').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.step:visible')).toHaveCount(1);
  const secondId = await page.locator('.step:visible').getAttribute('data-step-id');
  expect(secondId).not.toBe(firstId);
  let a = await active();
  expect(a.tag).not.toBe('BODY');
  expect(a.inStep).toBe(secondId);
  expect(a.tag).toBe('H3');

  // Tab to Done of step 2 and tick it.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(page.locator('.step:visible')).toHaveCount(1);
  a = await active();
  expect(a.tag).not.toBe('BODY');
  expect(a.inStep).not.toBe(secondId);

  // Tab on to the Next step button -> Enter finishes the lesson.
  // The last step now holds a code block, so its Copy button comes first: Copy -> Done box -> Next step.
  for (let i = 0; i < 3 && (await active()).text !== 'Next step'; i++) await page.keyboard.press('Tab');
  expect((await active()).text).toBe('Next step');
  await page.keyboard.press('Enter');
  await expect(page.getByText('All steps done')).toBeVisible();
  a = await active();
  expect(a.tag).not.toBe('BODY');
  expect(a.text).toBe('All steps done');
});

test('Done checkbox is described by its step title', async ({ page }) => {
  await page.goto(DEMO);
  const step = page.locator('.step').first();
  const describedBy = await step.getByLabel('Done').getAttribute('aria-describedby');
  expect(describedBy).toBeTruthy();
  await expect(page.locator(`[id="${describedBy}"]`)).toHaveText('Create the resource group');
});
