import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, copyFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain .mjs script without types
import { checkCoverage } from '../../scripts/check-coverage.mjs';

type Result = { errors: string[]; summary: Record<string, { covered: number; planned: number; excluded: number }> };
const FIXTURES = join(__dirname, '..', 'fixtures', 'coverage');
let root: string;

/** Builds a temp tree with the fixture exam, the named coverage fixture and the demo lesson. */
function run(coverage: string, exam = 'exam.yml', lesson = 'lesson.mdx'): Result {
  const examDir = join(root, 'exams');
  const docsDir = join(root, 'docs');
  mkdirSync(examDir);
  mkdirSync(docsDir);
  copyFileSync(join(FIXTURES, exam), join(examDir, 'dp-700.yml'));
  copyFileSync(join(FIXTURES, lesson), join(docsDir, 'lesson.mdx'));
  const coverageFile = join(examDir, 'coverage.yml');
  copyFileSync(join(FIXTURES, coverage), coverageFile);
  return checkCoverage(examDir, coverageFile, docsDir);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'check-coverage-'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('checkCoverage', () => {
  it('all accounted: no errors and summary counts', () => {
    const r = run('coverage-ok.yml');
    expect(r.errors).toEqual([]);
    expect(r.summary['DP-700']).toEqual({ covered: 1, planned: 1, excluded: 1 });
  });
  it('missing skill entry names DP-700:1.1.3', () => {
    const r = run('coverage-missing-skill.yml');
    expect(r.errors.some((e) => e.includes('DP-700:1.1.3'))).toBe(true);
  });
  it('covered lesson id not found names the lesson', () => {
    const r = run('coverage-bad-lesson.yml');
    expect(r.errors.some((e) => e.includes('M42-L09') && e.includes('DP-700:1.1.1'))).toBe(true);
  });
  it('excluded without reason is an error', () => {
    const r = run('coverage-no-reason.yml');
    expect(r.errors.some((e) => e.includes('DP-700:1.1.3') && e.includes('reason'))).toBe(true);
  });
  it('planned without module is an error', () => {
    const r = run('coverage-no-module.yml');
    expect(r.errors.some((e) => e.includes('DP-700:1.1.2') && e.includes('module'))).toBe(true);
  });
  it('entry for a skill that is in no exam file is an error', () => {
    const r = run('coverage-unknown-skill.yml');
    expect(r.errors.some((e) => e.includes('unknown skill DP-700:9.9.9'))).toBe(true);
  });
  it('missing Learn module entry names the module', () => {
    const examDir = join(root, 'exams');
    const r = run('coverage-ok.yml');
    expect(r.errors).toEqual([]);
    writeFileSync(
      join(examDir, 'coverage.yml'),
      "skills:\n  'DP-700:1.1.1': {status: covered, lessons: [M99-L01]}\n  'DP-700:1.1.2': {status: planned, module: M07}\n  'DP-700:1.1.3': {status: excluded, reason: x}\nlearnModules:\n  ingest-data-with-pipelines: {status: planned, module: M07}\n  made-up-module: {status: planned, module: M07}\n",
    );
    const r2: Result = checkCoverage(examDir, join(examDir, 'coverage.yml'), join(root, 'docs'));
    expect(r2.errors.some((e) => e.includes('get-started-with-lakehouses'))).toBe(true);
    expect(r2.errors.some((e) => e.includes('unknown Learn module made-up-module'))).toBe(true);
  });
  it('malformed YAML is reported as an error line, not a crash', () => {
    const r = run('coverage-malformed.yml');
    expect(r.errors.length).toBeGreaterThan(0);
    expect(r.errors[0]).toContain('coverage.yml');
  });
  it('exam file with a bad shape names the file', () => {
    writeFileSync(join(root, 'bad.yml'), 'exam: DP-700\ndomains: nope\n');
    const r = run('coverage-ok.yml', 'exam.yml');
    expect(r.errors).toEqual([]);
    const examDir = join(root, 'exams');
    copyFileSync(join(root, 'bad.yml'), join(examDir, 'dp-700.yml'));
    const r2: Result = checkCoverage(examDir, join(examDir, 'coverage.yml'), join(root, 'docs'));
    expect(r2.errors.some((e) => e.includes('dp-700.yml') && e.includes('domains'))).toBe(true);
  });
  it('lesson tag matching a covered skill is fine', () => {
    const r = run('coverage-ok.yml');
    expect(r.errors).toEqual([]);
  });
  it('lesson tagging a skill that is in no exam file is an error', () => {
    const r = run('coverage-ok.yml', 'exam.yml', 'lesson-tags-unknown.mdx');
    expect(r.errors.some((e) => e.includes('M99-L01 tags unknown skill DP-700:9.9.9'))).toBe(true);
  });
  it('lesson tagging a skill whose entry is not covered is an error', () => {
    const r = run('coverage-ok.yml', 'exam.yml', 'lesson-tags-planned.mdx');
    expect(r.errors.some((e) => e.includes('M99-L01') && e.includes('DP-700:1.1.2') && e.includes('not covered'))).toBe(true);
  });
  it('lesson tagging a covered skill that does not list it is an error', () => {
    run('coverage-ok.yml');
    const examDir = join(root, 'exams');
    writeFileSync(join(root, 'docs', 'other.mdx'), '---\ntitle: Other\nlessonId: M99-L02\n---\n');
    writeFileSync(
      join(examDir, 'coverage.yml'),
      "skills:\n  'DP-700:1.1.1': {status: covered, lessons: [M99-L02]}\n  'DP-700:1.1.2': {status: planned, module: M07}\n  'DP-700:1.1.3': {status: excluded, reason: x}\nlearnModules:\n  ingest-data-with-pipelines: {status: planned, module: M07}\n  get-started-with-lakehouses: {status: planned, module: M07}\n",
    );
    const r: Result = checkCoverage(examDir, join(examDir, 'coverage.yml'), join(root, 'docs'));
    expect(r.errors.some((e) => e.includes('M99-L01') && e.includes('DP-700:1.1.1') && e.includes('does not list'))).toBe(true);
  });
  it('covered skill that lists a lesson which does not tag it is an error', () => {
    const r = run('coverage-ok.yml', 'exam.yml', 'lesson-tags-other.mdx');
    expect(r.errors.some((e) => e.includes('DP-700:1.1.1') && e.includes('M99-L01') && e.includes('does not tag'))).toBe(true);
  });
  it('a numeric skill id suggests quoting', () => {
    writeFileSync(join(root, 'num.yml'), 'exam: DP-700\ndomains:\n  - id: "1"\n    groups:\n      - id: "1.1"\n        skills:\n          - id: 1.1\n            summary: x\n            learnModules: []\nlearnModules: []\n');
    const r = run('coverage-ok.yml');
    expect(r.errors).toEqual([]);
    const examDir = join(root, 'exams');
    copyFileSync(join(root, 'num.yml'), join(examDir, 'dp-700.yml'));
    const r2: Result = checkCoverage(examDir, join(examDir, 'coverage.yml'), join(root, 'docs'));
    expect(r2.errors.some((e) => e.includes('quote') && e.includes("id: '1.1'"))).toBe(true);
  });
  it('an exam file that failed to load does not add unknown-skill noise', () => {
    writeFileSync(join(root, 'bad.yml'), 'exam: DP-700\ndomains: nope\n');
    run('coverage-ok.yml');
    const examDir = join(root, 'exams');
    copyFileSync(join(root, 'bad.yml'), join(examDir, 'dp-700.yml'));
    const r2: Result = checkCoverage(examDir, join(examDir, 'coverage.yml'), join(root, 'docs'));
    expect(r2.errors.some((e) => e.includes('unknown skill'))).toBe(false);
    expect(r2.errors.some((e) => e.includes('dp-700.yml'))).toBe(true);
  });
  it('summary has per-domain counts with the domain weight', () => {
    const r = run('coverage-ok.yml');
    expect(r.domains['DP-700']).toEqual([
      { id: '1', name: 'Implement and manage an analytics solution', weight: '30-35%', covered: 1, planned: 1, excluded: 1 },
    ]);
  });
});
