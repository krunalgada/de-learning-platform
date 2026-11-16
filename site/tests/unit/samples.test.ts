import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, cpSync } from 'node:fs';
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
    expect(r.out).toContain('[PASS] README.md exists');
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
    expect(r.out).toContain('[PASS] README.md exists');
    expect(r.out).not.toContain('Traceback');
  }, 60_000);
});
