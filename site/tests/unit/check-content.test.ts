import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain .mjs script without types
import { checkContent } from '../../scripts/check-content.mjs';

type Problem = { file: string; problem: string };
const FIXTURES = join(__dirname, '..', 'fixtures', 'content');
let dir: string;

function run(...names: string[]): Problem[] {
  for (const n of names) copyFileSync(join(FIXTURES, n), join(dir, n));
  return checkContent(dir);
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'check-content-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('checkContent', () => {
  it('accepts a valid lesson', () => {
    expect(run('valid-lesson.mdx')).toEqual([]);
  });
  it('names the missing field', () => {
    const p = run('missing-fields.mdx');
    expect(p.some((x) => x.problem.includes('costNote'))).toBe(true);
  });
  it('flags an unknown token', () => {
    const p = run('typo-token.mdx');
    expect(p.some((x) => x.problem.includes('RGG'))).toBe(true);
  });
  it('flags duplicate lessonId', () => {
    const p = run('duplicate-id-a.mdx', 'duplicate-id-b.mdx');
    expect(p.some((x) => x.problem.includes('duplicate lessonId M00-L01'))).toBe(true);
  });
  it('flags stages out of order', () => {
    const p = run('stages-out-of-order.mdx');
    expect(p.some((x) => x.problem.includes('Stage'))).toBe(true);
  });
  it('flags escaped token braces', () => {
    const p = run('escaped-token.mdx');
    expect(p.some((x) => x.problem.includes('inline code'))).toBe(true);
  });
});
