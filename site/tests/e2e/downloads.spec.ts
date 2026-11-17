import { test, expect } from '@playwright/test';

test('learner template zip downloads and contains check.py', async ({ request }) => {
  const res = await request.get('/downloads/learner-template.zip');
  expect(res.status()).toBe(200);
  const body = await res.body();
  expect(body.subarray(0, 2).toString('latin1')).toBe('PK');
  expect(body.includes(Buffer.from('check.py'))).toBe(true);
  expect(body.includes(Buffer.from('checks/rubrics.json'))).toBe(true);
});
