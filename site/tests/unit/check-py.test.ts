import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, cpSync, writeFileSync, readFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const TEMPLATE = join(__dirname, '..', '..', '..', 'learner-template');
const FIXTURE = join(__dirname, '..', 'fixtures', 'learner');
let work: string;

function py(args: string[], cwd: string) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, [join(TEMPLATE, 'check.py'), ...args], { cwd, encoding: 'utf8' });
    if (!r.error) return { code: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
  }
  throw new Error('python not found');
}

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'check-py-'));
  cpSync(FIXTURE, work, { recursive: true });
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

describe('check.py core', () => {
  it('no argument: exit 2 with usage', () => {
    const r = py([], work);
    expect(r.code).toBe(2);
    expect(r.out).toContain('python check.py M03');
    expect(r.out).toContain('M02, M03');
    expect(r.out).not.toMatch(/usage:|Traceback/);
  });

  it('unknown id M3: exit 2 and lists M02, M03', () => {
    const r = py(['M3'], work);
    expect(r.code).toBe(2);
    expect(r.out).toContain('M02');
    expect(r.out).toContain('M03');
    expect(r.out).not.toContain('Traceback');
    expect(r.out).toContain('python check.py M03');
    for (const bad of ['m3', 'M03-L1']) {
      const t = py([bad], work);
      expect(t.code).toBe(2);
      expect(t.out).toContain('python check.py M03');
    }
  });

  it('M99 (no checks) is not a known module', () => {
    const r = py(['M99'], work);
    expect(r.code).toBe(2);
    expect(r.out).not.toContain('M99,');
    expect(r.out).toContain('M02, M03');
  });

  it('outside a learner repo: exit 2 "Run it in your repo folder"', () => {
    unlinkSync(join(work, 'learner.config.yml'));
    const r = py(['M03'], work);
    expect(r.code).toBe(2);
    expect(r.out).toContain('Run it in your repo folder');
  });

  it('three M03 files present: file_exists lines PASS', () => {
    const r = py(['M03'], work);
    expect(r.out).toMatch(/\[PASS\] requirements\.md exists/);
    expect(r.out).toMatch(/\[PASS\] context-diagram\.md exists/);
    expect(r.out).toMatch(/\[PASS\] er-diagram\.md exists/);
  });

  it('missing file: FAIL, Re-read line, exit 1, summary', () => {
    unlinkSync(join(work, 'swiftship/m03-requirements/er-diagram.md'));
    const r = py(['M03-L01'], work);
    expect(r.out).toMatch(/\[FAIL\] er-diagram\.md exists/);
    expect(r.out).toContain('Re-read:');
    expect(r.out).toMatch(/\d+ passed, [1-9]\d* failed/);
    expect(r.code).toBe(1);
  });

  it('PROJECT: abc resolves {{RG}} path to rg-abc-dev', () => {
    const rubrics = join(work, 'checks');
    mkdirSync(rubrics);
    cpSync(join(TEMPLATE, 'checks', 'names.json'), join(rubrics, 'names.json'));
    // run a copy of check.py that sits beside a custom rubrics file
    cpSync(join(TEMPLATE, 'check.py'), join(work, 'check.py'));
    writeFileSync(
      join(rubrics, 'rubrics.json'),
      JSON.stringify({
        'M50-L01': {
          lessonId: 'M50-L01',
          title: 'Names',
          checks: [{ type: 'file_exists', id: 'rg', label: 'rg folder', hint: 'Make it.', path: '{{RG}}/notes.md' }],
          selfCheck: [],
        },
      }),
    );
    mkdirSync(join(work, 'rg-abc-dev'));
    writeFileSync(join(work, 'rg-abc-dev', 'notes.md'), 'x');
    writeFileSync(join(work, 'learner.config.yml'), readFileSync(join(work, 'learner.config.yml'), 'utf8').replace('PROJECT: fm', 'PROJECT: abc'));
    const r = spawnSync('python', [join(work, 'check.py'), 'M50'], { cwd: work, encoding: 'utf8' });
    const out = r.error
      ? spawnSync('python3', [join(work, 'check.py'), 'M50'], { cwd: work, encoding: 'utf8' }).stdout
      : r.stdout;
    expect(out).toContain('[PASS] rg folder');
    expect(out).toContain('rg-abc-dev/notes.md');
  });

  it('single lesson M03-L01 runs only that lesson', () => {
    const r = py(['M03-L01'], work);
    expect(r.out).toContain('M03-L01');
    expect(r.out).not.toContain('M02-L01');
  });

  it('unknown check types SKIP with "update check.py"', () => {
    cpSync(join(TEMPLATE, 'check.py'), join(work, 'check.py'));
    mkdirSync(join(work, 'checks'));
    cpSync(join(TEMPLATE, 'checks', 'names.json'), join(work, 'checks', 'names.json'));
    writeFileSync(
      join(work, 'checks', 'rubrics.json'),
      JSON.stringify({
        'M51-L01': {
          lessonId: 'M51-L01',
          title: 'Bogus',
          checks: [{ type: 'no_such_type', id: 'x', label: 'bogus check', hint: 'n/a' }],
          selfCheck: [],
        },
      }),
    );
    const r = spawnSync('python', [join(work, 'check.py'), 'M51'], { cwd: work, encoding: 'utf8' });
    expect(r.stdout).toMatch(/\[SKIP\].*update check\.py/);
    expect(r.status).toBe(0);
  });

  it('UTF-16 config with BOM works', () => {
    const txt = readFileSync(join(work, 'learner.config.yml'), 'utf8').replace('PROJECT: fm', 'PROJECT: abc');
    writeFileSync(join(work, 'learner.config.yml'), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(txt, 'utf16le')]));
    const r = py(['M03'], work);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/[1-9]\d* passed, 0 failed/);
  });

  it('non-UTF-8 config gives a friendly message, exit 2', () => {
    writeFileSync(join(work, 'learner.config.yml'), Buffer.from([0x4c, 0x45, 0x41, 0x52, 0x4e, 0x45, 0x52, 0x3a, 0x20, 0xe9, 0x0a]));
    const r = py(['M03'], work);
    expect(r.code).toBe(2);
    expect(r.out).toContain('not plain text');
    expect(r.out).toContain('UTF-8');
    expect(r.out).not.toContain('Traceback');
  });

  it('output is plain ASCII', () => {
    const r = py(['M03'], work);
    // eslint-disable-next-line no-control-regex
    expect(/^[\x00-\x7F]*$/.test(r.out)).toBe(true);
  });
});
