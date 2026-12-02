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
  it('flags a lessonId that does not start with the lesson module', () => {
    const p = run('lessonid-wrong-module.mdx');
    expect(p.some((x) => x.problem.includes('lessonId M01-L01') && x.problem.includes('module M00'))).toBe(true);
  });
  it('flags a module that is not in MODULE_NAMES', () => {
    const p = run('unknown-module.mdx');
    expect(p.some((x) => x.problem.includes('module M77') && x.problem.includes('modules.ts'))).toBe(true);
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
  it('requires a TL;DR and names the lesson', () => {
    const p = run('no-tldr.mdx');
    expect(p.some((x) => x.problem.includes('TL;DR') && x.problem.includes('M00-L01'))).toBe(true);
  });
  it('requires "You should now see" in every Step, naming lesson and step', () => {
    const p = run('step-no-see.mdx');
    expect(p.some((x) => x.problem.includes('M00-L01') && x.problem.includes('create-rg') && x.problem.includes('You should now see'))).toBe(true);
  });
  it('flags a token in Stage 3 outside <SwiftShip>', () => {
    const p = run('stage3-token-outside.mdx');
    expect(p.some((x) => x.problem.includes('Stage 3 is SwiftShip: wrap it in <SwiftShip> so names use the SwiftShip project code'))).toBe(true);
  });
  it('accepts Stage 3 tokens inside <SwiftShip>', () => {
    expect(run('valid-lesson.mdx').filter((x) => x.problem.includes('Stage 3'))).toEqual([]);
  });
  it('flags a hard-coded region and resource name in an M04+ lesson', () => {
    const p = run('hardcoded-name.mdx');
    expect(p.some((x) => x.problem.includes('uksouth') && x.problem.includes('{{REGION}}'))).toBe(true);
    expect(p.some((x) => x.problem.includes('rg-fm-dev') && x.problem.includes('{{RG}}'))).toBe(true);
  });
  it('does not flag plain prose like "UK South" in an M04+ lesson', () => {
    expect(run('valid-m04.mdx')).toEqual([]);
  });
  it('also flags the test and prod names, and reports exactly the four in the fixture', () => {
    const p = run('hardcoded-name.mdx');
    expect(p.some((x) => x.problem.includes('rg-fm-test'))).toBe(true);
    expect(p.some((x) => x.problem.includes('sql-fm-ab-prod') && x.problem.includes('{{SQL_SERVER}}'))).toBe(true);
    expect(p.length).toBe(4);
  });
  it('leaves M00-M03 lessons alone', () => {
    expect(run('hardcoded-name-m00.mdx')).toEqual([]);
  });
  it('flags a literal storage account name (stfm... or stss...) in an M06 lesson', () => {
    const p = run('hardcoded-storage-m06.mdx');
    expect(p.some((x) => x.problem.includes('stfmkrunal1') && x.problem.includes('{{STORAGE}}'))).toBe(true);
    expect(p.some((x) => x.problem.includes('stssabc9') && x.problem.includes('{{STORAGE}}'))).toBe(true);
    expect(p.length).toBe(2);
  });
  it('accepts the {{STORAGE}} token and the bare prefix in an M06 lesson', () => {
    expect(run('valid-m06.mdx')).toEqual([]);
  });
  it('flags a literal Fabric workspace or lakehouse name (ws-fm, ws-ss, lh_fm, lh_ss and variants) in an M07 lesson', () => {
    const p = run('hardcoded-fabric-m07.mdx');
    for (const lit of ['ws-fm-sandbox', 'ws-ss-ab-test', 'ws-ss']) {
      expect(p.some((x) => x.problem.includes(`"${lit}"`) && x.problem.includes('{{WORKSPACE}}')), lit).toBe(true);
    }
    for (const lit of ['lh_fm', 'lh_ss_prod', 'lh_fm_test']) {
      expect(p.some((x) => x.problem.includes(`"${lit}"`) && x.problem.includes('{{LAKEHOUSE}}')), lit).toBe(true);
    }
    expect(p.length).toBe(6);
  });
  it('accepts the {{WORKSPACE}} and {{LAKEHOUSE}} tokens and bare prefixes in an M07 lesson', () => {
    expect(run('valid-m07.mdx')).toEqual([]);
  });
  it('flags a literal warehouse name (wh_fm, wh_ss and variants) in an M09 lesson and accepts {{WAREHOUSE}}', () => {
    const p = run('hardcoded-warehouse-m09.mdx');
    for (const lit of ['wh_fm', 'wh_ss_prod']) {
      expect(p.some((x) => x.problem.includes(`"${lit}"`) && x.problem.includes('{{WAREHOUSE}}')), lit).toBe(true);
    }
    expect(p.length).toBe(2);
  });
});
