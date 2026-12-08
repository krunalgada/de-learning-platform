import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, cpSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { rubricSchema } from '../../src/lib/rubric-schema';

const TEMPLATE = join(__dirname, '..', '..', '..', 'learner-template');
let work: string;

function write(files: Record<string, string>) {
  for (const [p, text] of Object.entries(files)) {
    mkdirSync(dirname(join(work, p)), { recursive: true });
    writeFileSync(join(work, p), text);
  }
}

const git = (...args: string[]) => {
  const r = spawnSync('git', args, { cwd: work, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
};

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
  write(files);
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, [join(work, 'check.py'), 'M60'], { cwd: work, encoding: 'utf8' });
    if (!r.error) return (r.stdout ?? '') + (r.stderr ?? '');
  }
  throw new Error('python not found');
}

const K = 'm11-real-time/kql';
const GOOD = {
  [`${K}/03-vans.kql`]: [
    '.create-merge table VanStatus (event_id: string)',
    '',
    '.create-or-alter function ParseVanPings() {',
    '    VanPings',
    '}',
    '',
    '.alter table VanStatus policy update',
    '```[{"Source": "VanPings"}]```',
    '',
  ].join('\n'),
  [`${K}/more/04-view.kql`]: '.create-or-alter materialized-view with (folder = "a(b)") PingsPerRoute5m on table VanStatus {\n  VanStatus\n}\n',
};
const EVERYTHING = {
  tables: ['VanStatus'],
  functions: ['ParseVanPings'],
  materialized_views: ['PingsPerRoute5m'],
  update_policies: ['VanStatus'],
};
const kql = (extra: Record<string, unknown>) => ({ type: 'kql_defines', path: K, ...extra });

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'check-py-kql-'));
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

describe('check.py kql_defines', () => {
  it('passes a good folder, reading files in sub-folders', () => {
    expect(runCheck(GOOD, kql(EVERYTHING))).toContain('[PASS]');
  });
  it('names a missing function', () => {
    const out = runCheck(GOOD, kql({ functions: ['ParseVanPings', 'LateShipments'] }));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('no function LateShipments');
    expect(out).not.toContain('no function ParseVanPings');
  });
  it('.create table still counts as the table', () => {
    expect(runCheck({ [`${K}/a.kql`]: '.create table VanStatus (a: int)\n' }, kql({ tables: ['VanStatus'] }))).toContain('[PASS]');
  });
  it('a commented-out command does not count', () => {
    const out = runCheck({ [`${K}/a.kql`]: '// .create-merge table VanStatus (a: int)\n' }, kql({ tables: ['VanStatus'] }));
    expect(out).toContain('no table VanStatus');
  });
  it('a policy on the wrong table fails', () => {
    const out = runCheck(GOOD, kql({ update_policies: ['VanPings'] }));
    expect(out).toContain('no update policy on VanPings');
  });
  it('names in another case match', () => {
    const out = runCheck(GOOD, kql({ tables: ['vanstatus'], functions: ['PARSEVANPINGS'], materialized_views: ['pingsperroute5m'], update_policies: ['VANSTATUS'] }));
    expect(out).toContain('[PASS]');
  });
  it('a missing folder says so', () => {
    expect(runCheck({}, kql({ tables: ['VanStatus'] }))).toContain(`no folder at ${K}`);
  });
});

describe('check.py git_ignored', () => {
  const ENV = 'm11-real-time/.env';
  const check = { type: 'git_ignored', path: ENV };

  it('passes an ignored, untracked file, even when it does not exist', () => {
    git('init', '-q');
    expect(runCheck({ 'm11-real-time/.gitignore': '.env\n' }, check)).toContain('[PASS]');
    write({ [ENV]: 'A=1\n' });
    expect(runCheck({}, check)).toContain('[PASS]');
  });
  it('fails a tracked file with the git rm --cached message', () => {
    git('init', '-q');
    write({ [ENV]: 'A=1\n', 'm11-real-time/.gitignore': '.env\n' });
    git('add', '-f', ENV);
    const out = runCheck({}, check);
    expect(out).toContain('[FAIL]');
    expect(out).toContain('remove it from Git with git rm --cached, then commit');
  });
  it('fails a file that is not ignored', () => {
    git('init', '-q');
    const out = runCheck({ [ENV]: 'A=1\n' }, check);
    expect(out).toContain('[FAIL]');
    expect(out).toContain('is not ignored');
  });
  it('fails outside a Git repo', () => {
    expect(runCheck({}, check)).toContain('not a Git repo yet');
  });
});

describe('rubric schema: kql_defines and git_ignored', () => {
  const rubric = (check: Record<string, unknown>) =>
    rubricSchema.safeParse({ lessonId: 'M11-L06', title: 'T', checks: [{ id: 'a', label: 'l', hint: 'h', ...check }], selfCheck: [] });

  it('accepts both types', () => {
    expect(rubric(kql(EVERYTHING)).success).toBe(true);
    expect(rubric({ type: 'git_ignored', path: 'm11-real-time/.env' }).success).toBe(true);
  });
  it.each([
    ['no keys', {}],
    ['only empty keys', { tables: [], functions: [] }],
  ])('rejects kql_defines with %s', (_n, extra) => {
    const r = rubric(kql(extra));
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('kql_defines needs at least one thing to check');
  });
});
