import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, cpSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { rubricSchema } from '../../src/lib/rubric-schema';

const TEMPLATE = join(__dirname, '..', '..', '..', 'learner-template');
let work: string;

/** Runs one check through a copy of check.py with a one-lesson rubrics file. */
function runCheck(files: Record<string, string>, check: Record<string, unknown>) {
  cpSync(join(TEMPLATE, 'check.py'), join(work, 'check.py'));
  mkdirSync(join(work, 'checks'), { recursive: true });
  cpSync(join(TEMPLATE, 'checks', 'names.json'), join(work, 'checks', 'names.json'));
  writeFileSync(join(work, 'learner.config.yml'), 'PROJECT: fm\n');
  writeFileSync(
    join(work, 'checks', 'rubrics.json'),
    JSON.stringify({
      'M60-L01': { lessonId: 'M60-L01', title: 'T', checks: [{ id: 'c', label: 'the check', hint: 'Try again.', ...check }], selfCheck: [] },
    }),
  );
  for (const [p, text] of Object.entries(files)) {
    mkdirSync(dirname(join(work, p)), { recursive: true });
    writeFileSync(join(work, p), text);
  }
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, [join(work, 'check.py'), 'M60'], { cwd: work, encoding: 'utf8' });
    if (!r.error) return (r.stdout ?? '') + (r.stderr ?? '');
  }
  throw new Error('python not found');
}

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'check-py-cicd-'));
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

const WORKFLOW = '.github/workflows/sql-ci.yml';
const GOOD = { [WORKFLOW]: 'name: sql-ci\r\non:\r\n  Pull_Request:\r\njobs:\r\n  build:\r\n    steps:\r\n      - run: dotnet build x.sqlproj\r\n' };
const check = (patterns: string[], path = WORKFLOW) => ({ type: 'text_has', path, patterns });

describe('check.py text_has', () => {
  it('passes when every pattern is found, without caring about case, matching line by line', () => {
    expect(runCheck(GOOD, check(['^\\s*pull_request:', 'dotnet\\s+build', '^jobs:$']))).toContain('[PASS]');
  });
  it('names only the missing pattern', () => {
    const out = runCheck(GOOD, check(['^\\s*pull_request:', 'azure/login']));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('nothing matches: azure/login');
    expect(out).not.toContain('pull_request:');
  });
  it('says the file is missing', () => {
    const out = runCheck({}, check(['x']));
    expect(out).toContain('[FAIL]');
    expect(out).toContain(`cannot find ${WORKFLOW}`);
  });
  it('fills name tokens in a pattern with the SwiftShip names, not the FreshMart ones', () => {
    const file = { 'a.txt': 'Initial Catalog=sqldb-ss-test;\n' };
    expect(runCheck(file, check(['Catalog={{SQL_DB_TEST}};'], 'a.txt'))).toContain('[PASS]');
    expect(runCheck({ 'a.txt': 'rg-ss-dev\n' }, check(['{{RG}}'], 'a.txt'))).toContain('[PASS]');
    expect(runCheck({ 'a.txt': 'rg-fm-dev\n' }, check(['{{RG}}'], 'a.txt'))).toContain('[FAIL]');
  });
  it('takes an SS_ override from learner.config.yml, as plain text and not as regex', () => {
    const config = { 'learner.config.yml': 'PROJECT: fm\nSS_WORKSPACE_TEST: Parcels (test) v1.0\n' };
    const pattern = check(['{{WORKSPACE_TEST}}'], 'a.txt');
    expect(runCheck({ ...config, 'a.txt': 'Parcels (test) v1.0\n' }, pattern)).toContain('[PASS]');
    expect(runCheck({ ...config, 'a.txt': 'Parcels test v1x0\n' }, pattern)).toContain('[FAIL]');
    expect(runCheck({ ...config, 'a.txt': 'ws-ss-test\n' }, pattern)).toContain('[FAIL]');
  });
  it('reads a CODEOWNERS line', () => {
    const owners = { '.github/CODEOWNERS': '# owners\n/m05-source-db/ @someone\n' };
    expect(runCheck(owners, check(['^/m05-source-db/\\s+@\\S+'], '.github/CODEOWNERS'))).toContain('[PASS]');
    expect(runCheck(owners, check(['^/azure-pipelines/\\s+@\\S+'], '.github/CODEOWNERS'))).toContain('[FAIL]');
  });
});

describe('rubric schema text_has', () => {
  const rubric = (extra: Record<string, unknown>) => ({
    lessonId: 'M14-L03',
    title: 'T',
    checks: [{ id: 'c', label: 'l', hint: 'h', type: 'text_has', path: 'a.yml', ...extra }],
    selfCheck: [],
  });
  it('accepts a path and ASCII patterns', () => {
    expect(rubricSchema.safeParse(rubric({ patterns: ['^on:', 'pull_request'] })).success).toBe(true);
  });
  it.each([
    ['no patterns', {}],
    ['an empty list', { patterns: [] }],
    ['a non-ASCII pattern', { patterns: ['café'] }],
    ['a broken regex', { patterns: ['(unclosed'] }],
  ])('rejects %s', (_n, extra) => {
    expect(rubricSchema.safeParse(rubric(extra)).success).toBe(false);
  });
});
