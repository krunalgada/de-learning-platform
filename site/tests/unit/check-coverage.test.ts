import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, copyFileSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// @ts-expect-error plain .mjs script without types
import { checkCoverage, checkExams, examCounts } from '../../scripts/check-coverage.mjs';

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

/** Like run(), but into a fresh tree (run() can only build one per test). */
function run2(coverage: string, lesson: string): Result {
  rmSync(root, { recursive: true, force: true });
  root = mkdtempSync(join(tmpdir(), 'check-coverage-'));
  return run(coverage, 'exam.yml', lesson);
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
  it('read-only delivery with a note is accepted and still counts as planned', () => {
    const r = run('coverage-read-only.yml');
    expect(r.errors).toEqual([]);
    expect(r.summary['DP-700']).toEqual({ covered: 1, planned: 2, excluded: 0 });
  });
  it('delivery other than hands-on or read-only names the key', () => {
    const r = run('coverage-bad-delivery.yml');
    expect(r.errors.some((e) => e.includes('DP-700:1.1.3') && e.includes('delivery'))).toBe(true);
  });
  it('empty note names the key', () => {
    const r = run('coverage-empty-note.yml');
    expect(r.errors.some((e) => e.includes('DP-700:1.1.3') && e.includes('note'))).toBe(true);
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
      "skills:\n  'DP-700:1.1.1': {status: covered, lessons: [M07-L01]}\n  'DP-700:1.1.2': {status: planned, module: M07}\n  'DP-700:1.1.3': {status: excluded, reason: x}\nlearnModules:\n  ingest-data-with-pipelines: {status: planned, module: M07}\n  made-up-module: {status: planned, module: M07}\n",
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
    expect(r.errors.some((e) => e.includes('M07-L01 tags unknown skill DP-700:9.9.9'))).toBe(true);
  });
  it('lesson tagging a skill whose entry is not covered is an error', () => {
    const r = run('coverage-ok.yml', 'exam.yml', 'lesson-tags-planned.mdx');
    expect(r.errors.some((e) => e.includes('M07-L01') && e.includes('DP-700:1.1.2') && e.includes('not covered'))).toBe(true);
  });
  it('lesson tagging a covered skill that does not list it is an error', () => {
    run('coverage-ok.yml');
    const examDir = join(root, 'exams');
    writeFileSync(join(root, 'docs', 'other.mdx'), '---\ntitle: Other\nlessonId: M07-L02\n---\n');
    writeFileSync(
      join(examDir, 'coverage.yml'),
      "skills:\n  'DP-700:1.1.1': {status: covered, lessons: [M07-L02]}\n  'DP-700:1.1.2': {status: planned, module: M07}\n  'DP-700:1.1.3': {status: excluded, reason: x}\nlearnModules:\n  ingest-data-with-pipelines: {status: planned, module: M07}\n  get-started-with-lakehouses: {status: planned, module: M07}\n",
    );
    const r: Result = checkCoverage(examDir, join(examDir, 'coverage.yml'), join(root, 'docs'));
    expect(r.errors.some((e) => e.includes('M07-L01') && e.includes('DP-700:1.1.1') && e.includes('does not list'))).toBe(true);
  });
  it('covered skill that lists a lesson which does not tag it is an error', () => {
    const r = run('coverage-ok.yml', 'exam.yml', 'lesson-tags-other.mdx');
    expect(r.errors.some((e) => e.includes('DP-700:1.1.1') && e.includes('M07-L01') && e.includes('does not tag'))).toBe(true);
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
  it('rejects planned module outside the course list', () => {
    const r = run('coverage-bad-module.yml');
    expect(r.errors.some((e) => e.includes('skill DP-700:1.1.2') && e.includes('M17') && e.includes('not a course module'))).toBe(true);
  });
  it('flags a shared module whose url differs', () => {
    const examDir = join(root, 'exams');
    mkdirSync(examDir);
    copyFileSync(join(FIXTURES, 'exam-shared-a.yml'), join(examDir, 'dp-600.yml'));
    copyFileSync(join(FIXTURES, 'exam-shared-b-diff.yml'), join(examDir, 'dp-800.yml'));
    const r = checkExams(examDir);
    const hits = r.errors.filter((e) => e.includes('get-started-with-lakehouses'));
    expect(hits).toHaveLength(1);
    expect(hits[0]).toContain('dp-600.yml');
    expect(hits[0]).toContain('dp-800.yml');
  });
  it('allows a shared module with the same title and url', () => {
    const examDir = join(root, 'exams');
    mkdirSync(examDir);
    copyFileSync(join(FIXTURES, 'exam-shared-a.yml'), join(examDir, 'dp-600.yml'));
    copyFileSync(join(FIXTURES, 'exam-shared-b-same.yml'), join(examDir, 'dp-800.yml'));
    expect(checkExams(examDir).errors).toEqual([]);
  });
  it('demo lesson tags must be real skills but are not coverage', () => {
    const r = run('coverage-planned-only.yml', 'exam.yml', 'lesson-demo-planned.mdx');
    expect(r.errors).toEqual([]);
    const r2 = run2('coverage-planned-only.yml', 'lesson-demo-unknown.mdx');
    expect(r2.errors.some((e) => e.includes('M99-L01 tags unknown skill DP-700:9.9.9'))).toBe(true);
  });
  it('covered entry may not list a demo lesson', () => {
    const r = run('coverage-demo-lesson.yml', 'exam.yml', 'lesson-demo-nomatch.mdx');
    expect(r.errors.some((e) => e.includes('M99-L01 is the site demo, not a course lesson'))).toBe(true);
  });
  it('accepts fetchErrors and still checks the rest', () => {
    const examDir = join(root, 'exams');
    mkdirSync(examDir);
    copyFileSync(join(FIXTURES, 'exam-fetch-errors.yml'), join(examDir, 'dp-700.yml'));
    const r = checkExams(examDir);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toContain('DP-700:1.1.2');
  });
  it('checkExams validates exam files without a coverage file', () => {
    const examDir = join(root, 'exams');
    mkdirSync(examDir);
    copyFileSync(join(FIXTURES, 'exam.yml'), join(examDir, 'dp-700.yml'));
    expect(checkExams(examDir)).toEqual({ errors: [], skills: 3, modules: 2 });
    writeFileSync(join(examDir, 'dp-700.yml'), 'exam: DP-700\ndomains:\n  - id: "1"\n    groups:\n      - id: "1.1"\n        skills:\n          - id: 1.1\n            summary: x\n            learnModules: []\nlearnModules: []\n');
    expect(checkExams(examDir).errors.some((e) => e.includes('quote'))).toBe(true);
  });
  it('counts a shared Learn module for every exam that lists it', () => {
    const examDir = join(root, 'exams');
    mkdirSync(examDir);
    copyFileSync(join(FIXTURES, 'exam-shared-a.yml'), join(examDir, 'dp-600.yml'));
    copyFileSync(join(FIXTURES, 'exam-shared-b-same.yml'), join(examDir, 'dp-800.yml'));
    const r = examCounts(examDir);
    expect(r.errors).toEqual([]);
    expect(r.perExam).toEqual({ 'DP-600': { skills: 1, modules: 1 }, 'DP-800': { skills: 1, modules: 1 } });
    expect(checkExams(examDir).modules).toBe(1);
  });
  it('does not read a file like dp-700xyml as an exam file', () => {
    const examDir = join(root, 'exams');
    mkdirSync(examDir);
    copyFileSync(join(FIXTURES, 'exam.yml'), join(examDir, 'dp-700xyml'));
    const r = checkExams(examDir);
    expect(r.skills).toBe(0);
    expect(r.errors.some((e) => e.includes('no exam files'))).toBe(true);
  });
});

describe('check:exams shape rules', () => {
  /** Writes the fixture exam with one text replacement applied, returns checkExams errors. */
  function withEdit(from: string | RegExp, to: string): string[] {
    const examDir = join(root, 'exams');
    mkdirSync(examDir);
    const text = readFileSync(join(FIXTURES, 'exam.yml'), 'utf8').replace(from, to);
    writeFileSync(join(examDir, 'dp-700.yml'), text);
    return checkExams(examDir).errors;
  }
  it('the fixture itself is clean', () => {
    expect(withEdit('zzz', 'zzz')).toEqual([]);
  });
  for (const field of ['title', 'skillsAsOf', 'studyGuideUrl', 'fetchedOn']) {
    it(`requires top-level ${field}`, () => {
      const e = withEdit(new RegExp(`^${field}:.*\r?\n`, 'm'), '');
      expect(e.some((x) => x.includes('dp-700.yml') && x.includes(field) && x.includes('required'))).toBe(true);
    });
  }
  it('domain id must be digits', () => {
    const e = withEdit("- id: '1'\n    name: Implement", "- id: 'A'\n    name: Implement");
    expect(e.some((x) => x.includes('domain A') && x.includes('digits'))).toBe(true);
  });
  it('group id must be <domain>.<n>', () => {
    const e = withEdit("id: '1.1'", "id: '1'");
    expect(e.some((x) => x.includes('group 1') && x.includes('<domain>.<n>'))).toBe(true);
  });
  it('skill id must be <group>.<n>', () => {
    const e = withEdit('id: 1.1.2', "id: '1.1'");
    expect(e.some((x) => x.includes('skill 1.1') && x.includes('<group>.<n>'))).toBe(true);
  });
  it('skill id must start with its group id', () => {
    const e = withEdit('id: 1.1.2', "id: '2.1.2'");
    expect(e.some((x) => x.includes('skill 2.1.2') && x.includes('start with group 1.1'))).toBe(true);
  });
  it('group id must start with its domain id', () => {
    const e = withEdit("id: '1.1'", "id: '2.1'");
    expect(e.some((x) => x.includes('group 2.1') && x.includes('start with domain 1'))).toBe(true);
  });
  it('skill ids must run in order with no gap', () => {
    const e = withEdit('id: 1.1.2', "id: '1.1.3'");
    expect(e.some((x) => x.includes('skill 1.1.3') && x.includes('expected 1.1.2'))).toBe(true);
  });
  it('domain ids must run in order', () => {
    const e = withEdit("- id: '1'\n    name: Implement", "- id: '2'\n    name: Implement");
    expect(e.some((x) => x.includes('domain 2') && x.includes('expected 1'))).toBe(true);
  });
  it('Learn module id must be a lowercase slug', () => {
    const e = withEdit(/id: get-started-with-lakehouses\r?\n/, 'id: Get_Started\n');
    expect(e.some((x) => x.includes('Get_Started') && x.includes('lowercase slug'))).toBe(true);
  });
  it('shared-module mismatch says which field differs', () => {
    const examDir = join(root, 'exams');
    mkdirSync(examDir);
    copyFileSync(join(FIXTURES, 'exam-shared-a.yml'), join(examDir, 'dp-600.yml'));
    copyFileSync(join(FIXTURES, 'exam-shared-b-diff.yml'), join(examDir, 'dp-800.yml'));
    const hit = checkExams(examDir).errors.find((e) => e.includes('get-started-with-lakehouses'))!;
    expect(hit).toContain('url differs');
    expect(hit).not.toContain('title differs');
  });
});
