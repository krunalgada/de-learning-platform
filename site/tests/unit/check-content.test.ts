import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain .mjs script without types
import { checkContent } from '../../scripts/check-content.mjs';

type Problem = { file: string; problem: string };
const FIXTURES = join(__dirname, '..', 'fixtures', 'content');
let dir: string;
const dirs: string[] = [];

function run(...names: string[]): Problem[] {
  const yamlDir = mkdtempSync(join(tmpdir(), 'check-content-yaml-'));
  dirs.push(yamlDir);
  for (const n of names) copyFileSync(join(FIXTURES, n), join(n.endsWith('.yaml') ? yamlDir : dir, n));
  return checkContent(dir, [yamlDir]);
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'check-content-'));
});
afterEach(() => {
  for (const d of [dir, ...dirs.splice(0)]) rmSync(d, { recursive: true, force: true });
});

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
  it('accepts tokens in code, including a # comment line inside a code fence', () => {
    expect(run('valid-lesson.mdx')).toEqual([]);
  });
  it('rejects a token in the title', () => {
    const p = run('token-in-title.mdx');
    expect(p.some((x) => x.problem.includes('not in titles, headings or frontmatter'))).toBe(true);
  });
  it('rejects a token in a Markdown heading', () => {
    const p = run('token-in-heading.mdx');
    expect(p.some((x) => x.problem.includes('not in titles, headings or frontmatter'))).toBe(true);
  });
  it('flags an unknown token in a flow YAML file', () => {
    const p = run('flow-typo.yaml');
    expect(p.some((x) => x.file.includes('flow-typo.yaml') && x.problem.includes('RGG'))).toBe(true);
  });
  it('flags escaped braces in a flow YAML file', () => {
    const p = run('flow-escaped.yaml');
    expect(p.some((x) => x.file.includes('flow-escaped.yaml') && x.problem.includes('escaped token braces'))).toBe(true);
  });
  it('accepts known tokens in YAML text', () => {
    expect(run('flow-ok.yaml')).toEqual([]);
  });
  it('requires whereAmI', () => {
    const p = run('no-whereami.mdx');
    expect(p.some((x) => x.problem.includes('whereAmI'))).toBe(true);
  });
  it('flags a duplicate Step id within one lesson', () => {
    const p = run('duplicate-step.mdx');
    expect(p.some((x) => x.problem.includes('duplicate Step id create-rg'))).toBe(true);
  });
});
