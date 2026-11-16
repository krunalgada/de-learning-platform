import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, cpSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
// @ts-expect-error plain .mjs helper, no type declarations
import { buildSamples } from '../../../evaluation/samples/build-samples.mjs';

const ROOT = join(__dirname, '..', '..', '..');
const TEMPLATE = join(ROOT, 'learner-template');
const rubrics = JSON.parse(readFileSync(join(TEMPLATE, 'checks', 'rubrics.json'), 'utf8'));

let out: string;
let good: string;
let broken: string;

function py(args: string[], cwd: string) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, [join(TEMPLATE, 'check.py'), ...args], { cwd, encoding: 'utf8' });
    if (!r.error) return { code: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
  }
  throw new Error('python not found');
}

/** The label that check.py prints for a check id. */
function label(lesson: string, id: string): string {
  const c = rubrics[lesson].checks.find((x: { id: string }) => x.id === id);
  if (!c) throw new Error('no check ' + id);
  return c.label;
}
const failLine = (text: string, lesson: string, id: string) => text.includes('[FAIL] ' + label(lesson, id));

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'samples-'));
  ({ good, broken } = await buildSamples(out));
}, 60_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('repo layout (one template, two repos)', () => {
  it('template has no freshmart/ or swiftship/ folders; module folders sit at the root', () => {
    expect(existsSync(join(TEMPLATE, 'freshmart'))).toBe(false);
    expect(existsSync(join(TEMPLATE, 'swiftship'))).toBe(false);
    expect(existsSync(join(TEMPLATE, 'm03-requirements', 'README.md'))).toBe(true);
  });
  it('M02 keeps only the four Git checks', () => {
    const ids = rubrics['M02-L01'].checks.map((c: { id: string }) => c.id);
    expect(ids).toEqual(['min-commits', 'feature-branch-merged', 'has-merge', 'conflict-resolved']);
  });
  it('good sample keeps module files at the repo root', () => {
    expect(existsSync(join(good, 'm03-requirements', 'er-diagram.md'))).toBe(true);
    expect(existsSync(join(good, 'swiftship'))).toBe(false);
  });
});

describe('good sample', () => {
  it('has a real Git history with a merge and a resolved conflict', () => {
    expect(existsSync(join(good, '.git'))).toBe(true);
  });
  it.each(['M02', 'M03'])('check.py %s passes everything', (m) => {
    const r = py([m], good);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
    expect(r.code).toBe(0);
  }, 60_000);
});

describe('broken sample', () => {
  it('M02 fails every planted Git mistake', () => {
    const r = py(['M02'], broken);
    expect(r.code).toBe(1);
    for (const id of ['min-commits', 'feature-branch-merged', 'has-merge', 'conflict-resolved']) {
      expect(failLine(r.out, 'M02-L01', id), id + '\n' + r.out).toBe(true);
    }
  }, 60_000);

  it('M03 fails every planted diagram mistake', () => {
    const r = py(['M03'], broken);
    expect(r.code).toBe(1);
    for (const id of ['context-diagram-exists', 'er-entities', 'er-relationships', 'er-keys', 'context-actors']) {
      expect(failLine(r.out, 'M03-L01', id), id + '\n' + r.out).toBe(true);
    }
    expect(r.out).toContain('PARCEL has no PK');
    expect(r.out).toContain('ROUTE is not in your ER diagram');
    expect(r.out).toContain('[PASS] ' + label('M03-L01', 'er-diagram-exists'));
  }, 60_000);
});

describe('folder without Git', () => {
  it('Git checks FAIL with the M02 hint while file checks still run', () => {
    const plain = join(out, 'plain');
    cpSync(good, plain, { recursive: true });
    rmSync(join(plain, '.git'), { recursive: true, force: true });
    expect(existsSync(join(plain, '.git'))).toBe(false);
    const r = py(['M02'], plain);
    expect(r.code).toBe(1);
    for (const id of ['min-commits', 'feature-branch-merged', 'has-merge', 'conflict-resolved']) {
      expect(failLine(r.out, 'M02-L01', id), id + '\n' + r.out).toBe(true);
    }
    expect(r.out).toContain('This folder is not a Git repo yet - see M02 Stage 1');
    expect(r.out).not.toContain('Traceback');
  }, 60_000);
});

// ---------------------------------------------------------------- extra git scenarios
function g(repo: string, args: string[], allowFail = false) {
  const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
  if (!allowFail && r.status !== 0) throw new Error('git ' + args.join(' ') + ': ' + r.stderr + r.stdout);
  return r;
}
function mkRepo(name: string): string {
  const d = join(out, name);
  mkdirSync(d, { recursive: true });
  g(d, ['-c', 'init.defaultBranch=main', 'init']);
  g(d, ['config', 'user.name', 'T']);
  g(d, ['config', 'user.email', 't@example.com']);
  g(d, ['config', 'commit.gpgsign', 'false']);
  g(d, ['config', 'core.autocrlf', 'false']);
  writeFileSync(join(d, 'learner.config.yml'), 'PROJECT: fm\n');
  return d;
}
function save(d: string, msg: string, files: Record<string, string>) {
  for (const [p, t] of Object.entries(files)) writeFileSync(join(d, p), t);
  g(d, ['add', '-A']);
  g(d, ['commit', '-m', msg]);
}
const lineOf = (text: string, id: string) =>
  text.split('\n').find((l) => l.includes(label('M02-L01', id))) ?? '';

/** main and a feature branch both change README.md; merge; resolve how asked. */
function conflictRepo(name: string, how: 'ours' | 'theirs' | 'blend' | 'clean', branch = 'feature/add-depots') {
  const d = mkRepo(name);
  save(d, 'base', { 'README.md': 'status: start\nother: x\n' });
  g(d, ['checkout', '-b', branch]);
  save(d, 'feature work', how === 'clean' ? { 'depots.md': 'd\n' } : { 'README.md': 'status: depots\nother: x\n' });
  g(d, ['checkout', 'main']);
  save(d, 'main work', { 'README.md': 'status: routes\nother: x\n' });
  const m = g(d, ['merge', '--no-ff', branch, '-m', "Merge branch '" + branch + "'"], true);
  if (how === 'clean') return d;
  expect(m.status).not.toBe(0);
  if (how === 'ours') g(d, ['checkout', '--ours', 'README.md']);
  else if (how === 'theirs') g(d, ['checkout', '--theirs', 'README.md']);
  else writeFileSync(join(d, 'README.md'), 'status: both\nother: x\n');
  g(d, ['add', 'README.md']);
  g(d, ['commit', '-m', "Merge branch '" + branch + "'"]);
  return d;
}

describe('git_conflict_resolved', () => {
  it.each(['ours', 'theirs', 'blend'] as const)('conflict resolved with %s PASSES', (how) => {
    const r = py(['M02'], conflictRepo('c-' + how, how));
    expect(lineOf(r.out, 'conflict-resolved'), r.out).toContain('[PASS]');
  }, 60_000);
  it('a clean merge with no conflict FAILS', () => {
    const r = py(['M02'], conflictRepo('c-clean', 'clean'));
    expect(lineOf(r.out, 'conflict-resolved'), r.out).toContain('[FAIL]');
  }, 60_000);
});

describe('git_branch_merged and merge count wording', () => {
  it('matches a GitHub pull-request merge subject', () => {
    const d = mkRepo('gh');
    save(d, 'base', { 'README.md': 'a\n' });
    g(d, ['checkout', '-b', 'zzz']);
    save(d, 'w', { 'x.md': 'x\n' });
    g(d, ['checkout', 'main']);
    g(d, ['merge', '--no-ff', 'zzz', '-m', 'Merge pull request #1 from someone/feature/add-depots']);
    g(d, ['branch', '-D', 'zzz']);
    const r = py(['M02'], d);
    expect(lineOf(r.out, 'feature-branch-merged'), r.out).toContain('[PASS]');
  }, 60_000);
  it('merge message without the branch name: reason says to keep the default first line', () => {
    const d = mkRepo('plainmsg');
    save(d, 'base', { 'README.md': 'a\n' });
    g(d, ['checkout', '-b', 'feature/depots']);
    save(d, 'w', { 'x.md': 'x\n' });
    g(d, ['checkout', 'main']);
    g(d, ['merge', '--no-ff', 'feature/depots', '-m', 'Add depots so routes can be planned']);
    g(d, ['branch', '-D', 'feature/depots']);
    const r = py(['M02'], d);
    const line = r.out.split('\n').find((l) => l.includes('[FAIL] ' + label('M02-L01', 'feature-branch-merged'))) ?? '';
    expect(line, r.out).toContain("Your merge commit's first line does not name the branch");
    expect(line).toContain("Merge branch 'feature/...'");
    expect(lineOf(r.out, 'has-merge'), r.out).toContain('[PASS]');
  }, 60_000);
  it('fast-forward merge: reasons suggest git merge --no-ff', () => {
    const d = mkRepo('ff');
    save(d, 'base', { 'README.md': 'a\n' });
    g(d, ['checkout', '-b', 'feature/x']);
    save(d, 'w', { 'x.md': 'x\n' });
    g(d, ['checkout', 'main']);
    g(d, ['merge', '--ff-only', 'feature/x']);
    const r = py(['M02'], d);
    for (const id of ['feature-branch-merged', 'has-merge']) {
      expect(lineOf(r.out, id), r.out).toContain('[FAIL]');
      expect(lineOf(r.out, id), r.out).toContain('git merge --no-ff');
    }
  }, 60_000);
});

describe('Git trust and missing-file output', () => {
  /** Runs a python snippet that imports check.py with git faked to fail with the given stderr. */
  function fake(stderr: string, folder: string) {
    const code = [
      'import importlib.util, subprocess, sys, pathlib',
      'spec = importlib.util.spec_from_file_location("check", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
      'def fake(*a, **k): return subprocess.CompletedProcess(a, 128, "", sys.argv[2])',
      'm.subprocess.run = fake',
      'print(m.check_git_min_commits({"count": 1}, pathlib.Path(sys.argv[3]), {}))',
    ].join('\n');
    const r = spawnSync('python', ['-c', code, join(TEMPLATE, 'check.py'), stderr, folder], { encoding: 'utf8' });
    return (r.stdout ?? '') + (r.stderr ?? '');
  }
  it('dubious ownership: tells the learner how to trust the folder', () => {
    const o = fake("fatal: detected dubious ownership in repository at 'C:/x'", out);
    expect(o).toContain('Git does not trust this folder yet');
    expect(o).toContain('git config --global --add safe.directory');
    expect(o).not.toContain('not a Git repo yet');
  });
  it('other git errors still say not a Git repo yet', () => {
    expect(fake('fatal: not a git repository', out)).toContain('not a Git repo yet');
  });
  it('a fresh M03 run reports each missing file once; dependents say needs <path> first', () => {
    const d = mkRepo('fresh');
    const r = py(['M03'], d);
    expect(r.code).toBe(1);
    expect(r.out.match(/cannot find m03-requirements\/er-diagram\.md/g)?.length).toBe(1);
    expect(r.out).toContain('[FAIL] ' + label('M03-L01', 'er-entities') + ' - needs m03-requirements/er-diagram.md first');
    expect(r.out).toContain('[FAIL] ' + label('M03-L01', 'context-actors') + ' - needs m03-requirements/context-diagram.md first');
    expect(r.out.match(/Next step:/g)?.length).toBe(3);
  }, 60_000);
});

describe('git missing from PATH', () => {
  it('Git checks FAIL with the M02 hint, file checks still run', () => {
    const py0 = spawnSync('python', ['-c', 'import sys;print(sys.executable)'], { encoding: 'utf8' }).stdout.trim();
    const empty = join(out, 'emptybin');
    mkdirSync(empty, { recursive: true });
    const d = join(out, 'nogit');
    cpSync(good, d, { recursive: true });
    const env = { ...process.env, PATH: empty, Path: empty };
    const r = spawnSync(py0, [join(TEMPLATE, 'check.py'), 'M02'], { cwd: d, encoding: 'utf8', env });
    const text = (r.stdout ?? '') + (r.stderr ?? '');
    expect(r.status).toBe(1);
    expect(text).toContain('This folder is not a Git repo yet - see M02 Stage 1');
    expect(text).not.toContain('Traceback');
  }, 60_000);
});
