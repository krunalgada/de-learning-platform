import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, cpSync, writeFileSync, readFileSync, unlinkSync, mkdirSync, symlinkSync, chmodSync } from 'node:fs';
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
afterEach(() => rmSync(work, { recursive: true, force: true, maxRetries: 20, retryDelay: 500 }));

describe('check.py core', () => {
  it('no argument: exit 2 with usage', () => {
    const r = py([], work);
    expect(r.code).toBe(2);
    expect(r.out).toContain('python check.py M03');
    expect(r.out).toContain('M01, M02, M03');
    expect(r.out).not.toMatch(/usage:|Traceback/);
  });

  it('unknown id M3: exit 2 and lists M01, M02, M03', () => {
    const r = py(['M3'], work);
    expect(r.code).toBe(2);
    expect(r.out).toContain('M01, M02, M03');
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
    expect(r.out).toContain('M01, M02, M03');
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

  it('missing file: FAIL, Next step line, exit 1, summary', () => {
    unlinkSync(join(work, 'm03-requirements/er-diagram.md'));
    const r = py(['M03-L02'], work);
    expect(r.out).toMatch(/\[FAIL\] er-diagram\.md exists/);
    expect(r.out).toContain('Next step: Put your entity relationship diagram');
    // The real M03-L02 rubric has a section, so check.py points back at the lesson step.
    expect(r.out).toMatch(/Re-read: M03-L02 Stage 1, step \d+/);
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

  it('hint prints as Next step; an optional section prints as Re-read', () => {
    cpSync(join(TEMPLATE, 'check.py'), join(work, 'check.py'));
    mkdirSync(join(work, 'checks'));
    cpSync(join(TEMPLATE, 'checks', 'names.json'), join(work, 'checks', 'names.json'));
    writeFileSync(
      join(work, 'checks', 'rubrics.json'),
      JSON.stringify({
        'M52-L01': {
          lessonId: 'M52-L01',
          title: 'Sections',
          checks: [
            { type: 'file_exists', id: 'a', label: 'with section', hint: 'Make it a.', path: 'a.md', section: 'M52 Stage 1, step 6' },
            { type: 'file_exists', id: 'b', label: 'no section', hint: 'Make it b.', path: 'b.md' },
          ],
          selfCheck: [],
        },
      }),
    );
    const r = spawnSync('python', [join(work, 'check.py'), 'M52'], { cwd: work, encoding: 'utf8' });
    expect(r.stdout).toContain('Next step: Make it a.');
    expect(r.stdout).toContain('Re-read: M52 Stage 1, step 6');
    expect(r.stdout).toContain('Next step: Make it b.');
    expect(r.stdout.match(/Re-read:/g)?.length).toBe(1);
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
    expect(r.stdout).toContain('Nothing was checked: get the latest check.py');
    expect(r.status).toBe(1);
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

describe('command_works', () => {
  function runCommand(check: Record<string, unknown>) {
    cpSync(join(TEMPLATE, 'check.py'), join(work, 'check.py'));
    mkdirSync(join(work, 'checks'), { recursive: true });
    cpSync(join(TEMPLATE, 'checks', 'names.json'), join(work, 'checks', 'names.json'));
    writeFileSync(
      join(work, 'checks', 'rubrics.json'),
      JSON.stringify({
        'M53-L01': {
          lessonId: 'M53-L01',
          title: 'Tools',
          checks: [{ type: 'command_works', id: 'tool', label: 'tool works', hint: 'Install it.', ...check }],
          selfCheck: [],
        },
      }),
    );
    let r = spawnSync('python', [join(work, 'check.py'), 'M53'], { cwd: work, encoding: 'utf8' });
    if (r.error) r = spawnSync('python3', [join(work, 'check.py'), 'M53'], { cwd: work, encoding: 'utf8' });
    return { code: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
  }

  it('fails with "took longer than N seconds" when the command is slow', () => {
    const r = runCommand({ command: ['python', '-c', 'import time; time.sleep(8)'], timeoutSeconds: 5 });
    expect(r.out).toContain('[FAIL]');
    expect(r.out).toContain('took longer than 5 seconds');
    expect(r.code).toBe(1);
  }, 30000);

  it('time limit also covers a child process that keeps running', () => {
    const code = "import subprocess,sys,time; subprocess.Popen([sys.executable,'-c','import time; time.sleep(20)']); time.sleep(20)";
    const t0 = Date.now();
    const r = runCommand({ command: ['python', '-c', code], timeoutSeconds: 5 });
    expect(Date.now() - t0).toBeLessThan(15000);
    expect(r.out).toContain('took longer than 5 seconds');
    expect(r.code).toBe(1);
  }, 30000);

  it('passes when the command runs and prints a version', () => {
    const r = runCommand({ command: ['python', '--version'] });
    expect(r.out).toMatch(/\[PASS\] tool works - version \d/);
    expect(r.code).toBe(0);
  });

  it('fails when the version is older than minVersion', () => {
    const r = runCommand({ command: ['python', '--version'], minVersion: '99' });
    expect(r.out).toContain('[FAIL]');
    expect(r.out).toContain('need 99 or newer');
    expect(r.code).toBe(1);
  });

  it('fails kindly when the tool is not installed', () => {
    const r = runCommand({ command: ['no-such-tool-fm', '--version'] });
    expect(r.out).toContain('cannot find no-such-tool-fm');
    expect(r.out).not.toContain('Traceback');
    expect(r.code).toBe(1);
  });

  it('fails with the exit code when the command fails', () => {
    const r = runCommand({ command: ['python', '-c', 'import sys; sys.exit(3)'] });
    expect(r.out).toContain('exit 3');
    expect(r.out).not.toContain('Traceback');
    expect(r.code).toBe(1);
  });

  it('passes when a shorter found version meets a longer minVersion', () => {
    const r = runCommand({ command: ['python', '--version'], minVersion: '3.0.0' });
    expect(r.out).toMatch(/\[PASS\] tool works - version \d/);
    expect(r.code).toBe(0);
  });

  it('passes with "works" when no version is needed', () => {
    const r = runCommand({ command: ['python', '-c', 'print(1)'] });
    expect(r.out).toContain('[PASS] tool works - works');
  });

  it('says "works" and not a version when the output has a number but no version was asked for', () => {
    const r = runCommand({ command: ['python', '-c', "print('1.2.3')"] });
    expect(r.out).toContain('[PASS] tool works - works');
    expect(r.out).not.toContain('version 1.2.3');
  });
});

describe('sql_defines kinds', () => {
  function runSql(sql: string, objects: { kind: string; name: string }[]) {
    cpSync(join(TEMPLATE, 'check.py'), join(work, 'check.py'));
    mkdirSync(join(work, 'checks'), { recursive: true });
    cpSync(join(TEMPLATE, 'checks', 'names.json'), join(work, 'checks', 'names.json'));
    writeFileSync(join(work, 'a.sql'), sql);
    writeFileSync(
      join(work, 'checks', 'rubrics.json'),
      JSON.stringify({
        'M54-L01': {
          lessonId: 'M54-L01',
          title: 'SQL',
          checks: [{ type: 'sql_defines', id: 'sql', label: 'sql objects', hint: 'Write them.', path: 'a.sql', objects }],
          selfCheck: [],
        },
      }),
    );
    let r = spawnSync('python', [join(work, 'check.py'), 'M54'], { cwd: work, encoding: 'utf8' });
    if (r.error) r = spawnSync('python3', [join(work, 'check.py'), 'M54'], { cwd: work, encoding: 'utf8' });
    return { code: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
  }
  const SQL = [
    'CREATE FUNCTION dbo.fn_x() RETURNS int AS BEGIN RETURN 1; END;',
    'GO',
    'CREATE OR ALTER TRIGGER dbo.tr_x ON dbo.orders AFTER INSERT AS BEGIN SET NOCOUNT ON; END;',
    'CREATE SEQUENCE dbo.seq_x START WITH 1;',
    'CREATE UNIQUE NONCLUSTERED INDEX ix_x ON dbo.orders (id);',
    'CREATE CLUSTERED COLUMNSTORE INDEX cci_y ON dbo.sales;',
    'CREATE INDEX [ix_z] ON dbo.orders (id);',
    "-- CREATE FUNCTION dbo.fn_commented() ...",
    "SELECT 'CREATE SEQUENCE dbo.seq_string';",
  ].join('\n');

  it.each([
    ['function', 'fn_x'],
    ['trigger', 'tr_x'],
    ['sequence', 'seq_x'],
    ['index', 'ix_x'],
    ['index', 'cci_y'],
    ['index', 'ix_z'],
  ])('PASS for %s %s', (kind, name) => {
    const r = runSql(SQL, [{ kind, name }]);
    expect(r.out).toContain('[PASS] sql objects');
    expect(r.code).toBe(0);
  });

  it('FAIL names the missing object', () => {
    const r = runSql(SQL, [{ kind: 'function', name: 'fn_missing' }]);
    expect(r.out).toContain('[FAIL]');
    expect(r.out).toContain('no CREATE for function fn_missing');
    expect(r.code).toBe(1);
  });

  it('ignores names inside comments and strings', () => {
    expect(runSql(SQL, [{ kind: 'function', name: 'fn_commented' }]).out).toContain('no CREATE for function fn_commented');
    expect(runSql(SQL, [{ kind: 'sequence', name: 'seq_string' }]).out).toContain('no CREATE for sequence seq_string');
  });
});

describe('sql_defines with a folder path', () => {
  function runFolder(files: Record<string, string>, objects: { kind: string; name: string }[], path = 'db') {
    cpSync(join(TEMPLATE, 'check.py'), join(work, 'check.py'));
    mkdirSync(join(work, 'checks'), { recursive: true });
    cpSync(join(TEMPLATE, 'checks', 'names.json'), join(work, 'checks', 'names.json'));
    for (const [rel, text] of Object.entries(files)) {
      mkdirSync(join(work, 'db', rel, '..'), { recursive: true });
      writeFileSync(join(work, 'db', rel), text);
    }
    const mk = (id: string) => ({ type: 'sql_defines', id, label: 'sql ' + id, hint: 'Write them.', path, objects });
    writeFileSync(
      join(work, 'checks', 'rubrics.json'),
      JSON.stringify({ 'M55-L01': { lessonId: 'M55-L01', title: 'SQL', checks: [mk('one'), mk('two')], selfCheck: [] } }),
    );
    let r = spawnSync('python', [join(work, 'check.py'), 'M55'], { cwd: work, encoding: 'utf8' });
    if (r.error) r = spawnSync('python3', [join(work, 'check.py'), 'M55'], { cwd: work, encoding: 'utf8' });
    return { code: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
  }
  const FILES = {
    'Tables/depots.sql': 'CREATE TABLE dbo.depots (id int);',
    'Views/deep/v_x.sql': 'CREATE VIEW dbo.v_x AS SELECT 1 AS a;',
    'Tables/notes.sql': '-- CREATE TABLE dbo.only_in_comment (id int)\nSELECT 1;',
    'bin/Debug/skip.sql': 'CREATE TABLE dbo.in_bin (id int);',
  };

  it('finds objects spread over several files, including sub-folders', () => {
    const r = runFolder(FILES, [{ kind: 'table', name: 'depots' }, { kind: 'view', name: 'v_x' }]);
    expect(r.out).toContain('[PASS] sql one');
    expect(r.out).toContain('found all 2 objects in db');
    expect(r.code).toBe(0);
  });
  it('FAIL names the folder and the missing object', () => {
    const r = runFolder(FILES, [{ kind: 'table', name: 'routes' }]);
    expect(r.out).toContain('no CREATE for table routes in db');
    expect(r.code).toBe(1);
  });
  it('ignores comments in each file and build output folders', () => {
    expect(runFolder(FILES, [{ kind: 'table', name: 'only_in_comment' }]).out).toContain('no CREATE for table only_in_comment in db');
    expect(runFolder(FILES, [{ kind: 'table', name: 'in_bin' }]).out).toContain('no CREATE for table in_bin in db');
  });
  it('a missing folder is reported once; the second check says needs <folder> first', () => {
    const r = runFolder({}, [{ kind: 'table', name: 'depots' }], 'nowhere');
    expect(r.out.match(/cannot find nowhere/g)?.length).toBe(1);
    expect(r.out).toContain('needs nowhere first');
  });
  it('an existing folder with a missing object does not hide the next check', () => {
    const r = runFolder(FILES, [{ kind: 'table', name: 'routes' }]);
    expect(r.out.match(/no CREATE for table routes/g)?.length).toBe(2);
    expect(r.out).not.toContain('needs db first');
  });
  it('a folder with no .sql files says so once instead of one line per object', () => {
    const r = runFolder({ 'readme.md': 'nothing here' }, [{ kind: 'table', name: 'a' }, { kind: 'table', name: 'b' }]);
    expect(r.out).toContain('no .sql files found in db');
    expect(r.out).not.toContain('no CREATE for');
  });
  it('does not follow a link (junction or symlink) out of the folder', () => {
    const outside = join(work, 'outside');
    mkdirSync(outside, { recursive: true });
    writeFileSync(join(outside, 'secret.sql'), 'CREATE TABLE dbo.linked (id int);');
    mkdirSync(join(work, 'db'), { recursive: true });
    try {
      symlinkSync(outside, join(work, 'db', 'link'), 'junction');
    } catch {
      return; // links not allowed on this machine: nothing to test
    }
    const r = runFolder({ 'Tables/depots.sql': 'CREATE TABLE dbo.depots (id int);' }, [{ kind: 'table', name: 'linked' }]);
    expect(r.out).toContain('no CREATE for table linked in db');
  });
});

describe('azure_cli (--online)', () => {
  const isWin = process.platform === 'win32';
  const online = {
    type: 'azure_cli',
    id: 'hns',
    label: 'Storage has hierarchical namespace',
    hint: 'Turn it on.',
    args: ['storage', 'account', 'show', '--name', '{{STORAGE}}'],
    query: 'isHnsEnabled',
    expect: true,
  };

  function setup(checks: Record<string, unknown>[]) {
    cpSync(join(TEMPLATE, 'check.py'), join(work, 'check.py'));
    mkdirSync(join(work, 'checks'), { recursive: true });
    cpSync(join(TEMPLATE, 'checks', 'names.json'), join(work, 'checks', 'names.json'));
    writeFileSync(
      join(work, 'checks', 'rubrics.json'),
      JSON.stringify({ 'M54-L01': { lessonId: 'M54-L01', title: 'Azure', checks, selfCheck: [] } }),
    );
  }

  function pythonExe() {
    for (const exe of ['python', 'python3']) {
      const r = spawnSync(exe, ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' });
      if (!r.error && r.status === 0) return r.stdout.trim();
    }
    throw new Error('python not found');
  }

  // The fake az is a small Python program, like the real one. It records the arguments it really
  // received (after cmd.exe and the C runtime have parsed them), prints stdout and stderr, and exits.
  const FAKE_AZ_PY = [
    'import json, os, sys, time',
    'opts = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "fakeaz.json")))',
    'with open(opts["argvFile"], "w") as f:',
    '    json.dump(sys.argv[1:], f)',
    'if opts.get("sleep"):',
    '    time.sleep(30)',
    'if opts.get("stdout"):',
    '    print(opts["stdout"])',
    'for e in opts.get("stderr", []):',
    '    print(e, file=sys.stderr)',
    'sys.exit(opts.get("code", 0))',
  ].join('\n');

  /**
   * A fake az that records its arguments, prints stdout, prints stderr (lines split on |) and exits with code.
   * On Windows, az.cmd has the same shape as the real MSI az.cmd: it runs python with %* inside a
   * parenthesized IF EXIST (...) ELSE (...) block, where an unquoted ")" would end the block.
   */
  function fakeAz(opts: { stdout?: string; stderr?: string; code?: number; sleep?: boolean }) {
    const bin = join(work, 'fakebin');
    mkdirSync(bin, { recursive: true });
    const argvFile = join(work, 'argv.json');
    const stderr = (opts.stderr ?? '').split('|').filter(Boolean);
    writeFileSync(join(bin, 'fakeaz.json'), JSON.stringify({ argvFile, stdout: opts.stdout, stderr, code: opts.code ?? 0, sleep: !!opts.sleep }));
    writeFileSync(join(bin, 'fakeaz.py'), FAKE_AZ_PY + '\n');
    const python = pythonExe();
    if (isWin) {
      const lines = [
        '@IF EXIST "%~dp0fakeaz.py" (',
        `  "${python}" "%~dp0fakeaz.py" %*`,
        ') ELSE (',
        `  "${python}" "%~dp0fakeaz.py" %*`,
        ')',
        '@exit /b %ERRORLEVEL%',
      ];
      writeFileSync(join(bin, 'az.cmd'), lines.join('\r\n') + '\r\n');
    } else {
      const f = join(bin, 'az');
      writeFileSync(f, `#!/bin/sh\nexec "${python}" "${join(bin, 'fakeaz.py')}" "$@"\n`);
      chmodSync(f, 0o755);
    }
    const list = (): string[] => JSON.parse(readFileSync(argvFile, 'utf8'));
    return { bin, list, argv: () => list().join(' ') };
  }

  /** Runs check.py with PATH set to pathDir only, so a real az on this machine is never found. */
  function run(args: string[], pathDir: string) {
    const env: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(process.env)) if (k.toLowerCase() !== 'path') env[k] = v;
    env.PATH = pathDir;
    const r = spawnSync(pythonExe(), [join(work, 'check.py'), ...args], { cwd: work, encoding: 'utf8', env });
    return { code: r.status, out: (r.stdout ?? '') + (r.stderr ?? '') };
  }

  it('PASS when az prints true and expect is true; calls az with --query and -o json', () => {
    setup([online]);
    const fake = fakeAz({ stdout: 'true' });
    const r = run(['M54', '--online'], fake.bin);
    expect(r.out).toMatch(/\[PASS\] Storage has hierarchical namespace/);
    expect(r.code).toBe(0);
    expect(fake.argv()).toMatch(/^storage account show --name \S+ --query isHnsEnabled -o json$/);
    expect(fake.argv()).not.toContain('{{');
  });

  it('FAIL "expected true, got false" when az prints false', () => {
    setup([online]);
    const r = run(['M54', '--online'], fakeAz({ stdout: 'false' }).bin);
    expect(r.out).toContain('[FAIL]');
    expect(r.out).toContain('expected true, got false');
    expect(r.out).toContain('Next step: Turn it on.');
    expect(r.code).toBe(1);
  });

  it('without --online: SKIPPED, nothing runs, summary says online checks skipped', () => {
    setup([online]);
    const fake = fakeAz({ stdout: 'true' });
    const r = run(['M54'], fake.bin);
    expect(r.out).toContain('[SKIPPED]');
    expect(r.out).toContain('online check: run python check.py M54 --online after az login');
    expect(r.out).toContain('online checks skipped');
    expect(r.out).not.toContain('get the latest check.py');
    expect(() => fake.argv()).toThrow();
    expect(r.code).toBe(0);
  });

  it('az missing from PATH: FAIL "Azure CLI not found (install it in M01)"', () => {
    setup([online]);
    mkdirSync(join(work, 'emptybin'));
    const r = run(['M54', '--online'], join(work, 'emptybin'));
    expect(r.out).toContain('[FAIL]');
    expect(r.out).toContain('Azure CLI not found (install it in M01)');
    expect(r.code).toBe(1);
  });

  it('not signed in: FAIL "not signed in: run az login"', () => {
    setup([online]);
    const r = run(['M54', '--online'], fakeAz({ stderr: "Please run 'az login' to setup account.", code: 1 }).bin);
    expect(r.out).toContain('not signed in: run az login');
    expect(r.code).toBe(1);
  });

  it('any other non-zero exit: FAIL with the first line of stderr', () => {
    setup([online]);
    const r = run(['M54', '--online'], fakeAz({ stderr: 'ResourceNotFound: no such account', code: 3 }).bin);
    expect(r.out).toContain('[FAIL]');
    expect(r.out).toContain('ResourceNotFound: no such account');
    expect(r.code).toBe(1);
  });

  it('refuses a write verb even if rubrics.json was edited by hand', () => {
    setup([{ ...online, args: ['storage', 'account', 'delete', '--name', 'x'] }]);
    const fake = fakeAz({ stdout: 'true' });
    const r = run(['M54', '--online'], fake.bin);
    expect(r.out).toContain('[FAIL]');
    expect(r.out).toContain('read-only');
    expect(() => fake.argv()).toThrow();
  });

  it('refuses a key-based flag in a hand-edited rubrics.json', () => {
    setup([{ ...online, args: ['storage', 'account', 'show', '--account-key', 'abc'] }]);
    const fake = fakeAz({ stdout: 'true' });
    const r = run(['M54', '--online'], fake.bin);
    expect(r.out).toContain('read-only');
    expect(() => fake.argv()).toThrow();
  });

  it('single-dash flag cannot hide a write verb (hand-edited rubrics.json)', () => {
    setup([{ ...online, args: ['group', 'delete', '-n', 'show'] }]);
    const fake = fakeAz({ stdout: 'true' });
    const r = run(['M54', '--online'], fake.bin);
    expect(r.out).toContain('read-only');
    expect(() => fake.argv()).toThrow();
  });

  it('refuses secret-returning reads such as storage account keys list', () => {
    setup([{ ...online, args: ['storage', 'account', 'keys', 'list', '--account-name', 'x'] }]);
    const fake = fakeAz({ stdout: 'true' });
    const r = run(['M54', '--online'], fake.bin);
    expect(r.out).toContain('read-only');
    expect(() => fake.argv()).toThrow();
  });

  it('refuses --account-key=abc, --auth-mode key and --query/-o inside args', { timeout: 60000 }, () => {
    for (const extra of [['--account-key=abc'], ['--auth-mode', 'key'], ['--query', 'x'], ['-o', 'tsv'], ['--debug']]) {
      setup([{ ...online, args: ['storage', 'account', 'show', ...extra] }]);
      const fake = fakeAz({ stdout: 'true' });
      const r = run(['M54', '--online'], fake.bin);
      expect(r.out, extra.join(' ')).toContain('read-only');
      expect(() => fake.argv()).toThrow();
    }
  });

  it('a name token that fills to a forbidden flag is refused without running az', () => {
    setup([online]);
    writeFileSync(join(work, 'learner.config.yml'), 'LEARNER: ab\nPROJECT: fm\nSS_STORAGE: --account-key\n');
    const fake = fakeAz({ stdout: 'true' });
    const r = run(['M54', '--online'], fake.bin);
    expect(r.out).toContain('[FAIL]');
    expect(r.out).toContain('read-only');
    expect(() => fake.argv()).toThrow();
  });

  const NAME_MESSAGE = 'a name in learner.config.yml contains a character check.py cannot pass to az safely';
  const RUBRIC_MESSAGE = 'this check in checks/rubrics.json is not allowed (get the latest check.py and checks folder)';

  it.each([['"a&b"'], ['"a b"'], ["'a\"b'"], ['a)b']])('a name like %s is refused without running az', (value) => {
    setup([online]);
    writeFileSync(join(work, 'learner.config.yml'), `LEARNER: ab\nPROJECT: fm\nSS_STORAGE: ${value}\n`);
    const fake = fakeAz({ stdout: 'true' });
    const r = run(['M54', '--online'], fake.bin);
    expect(r.out).toContain(NAME_MESSAGE);
    expect(r.out).not.toContain(RUBRIC_MESSAGE);
    expect(() => fake.argv()).toThrow();
  });

  it('a hand-edited rubrics.json with a cmd.exe special character or a non-ASCII character is refused', { timeout: 60000 }, () => {
    const bad = [
      { args: ['storage', 'account', 'show', '--name', 'a&b'] },
      { args: ['storage', 'account', 'show', '--name', 'x'], query: 'isHnsEnabled|x' },
      { args: ['storage', 'account', 'show', '--name', 'x'], query: 'a"b' },
      { args: ['storage', 'account', 'show', '--name', 'x'], query: 'isHnsé' },
      { args: ['storage', 'account', 'show', '--name', 'xé'] },
    ];
    for (const b of bad) {
      setup([{ ...online, ...b }]);
      const fake = fakeAz({ stdout: 'true' });
      const r = run(['M54', '--online'], fake.bin);
      expect(r.out, JSON.stringify(b)).toContain(RUBRIC_MESSAGE);
      expect(r.out).not.toContain(NAME_MESSAGE);
      expect(() => fake.argv()).toThrow();
    }
  });

  it('only the listed read-only commands run: webapp config appsettings list and search admin-key show are refused', () => {
    for (const args of [
      ['webapp', 'config', 'appsettings', 'list', '--name', 'x', '--resource-group', 'y'],
      ['search', 'admin-key', 'show', '--service-name', 'x', '--resource-group', 'y'],
      ['group', 'show', '--name', 'x'],
      ['storage', 'account', 'show', 'extra', '--name', 'x'],
    ]) {
      setup([{ ...online, args }]);
      const fake = fakeAz({ stdout: 'true' });
      const r = run(['M54', '--online'], fake.bin);
      expect(r.out, args.join(' ')).toContain('read-only');
      expect(() => fake.argv()).toThrow();
    }
  }, 60000);

  it('the allowed commands are the same list in check.py and the rubric schema', () => {
    const code = 'import importlib.util,sys,json\ns=importlib.util.spec_from_file_location("c",sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nprint(json.dumps(m.AZURE_ALLOWED_COMMANDS))';
    const r = spawnSync(pythonExe(), ['-c', code, join(TEMPLATE, 'check.py')], { encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
    const schema = readFileSync(join(__dirname, '..', '..', 'src', 'lib', 'rubric-schema.ts'), 'utf8');
    const list = schema.match(/AZURE_ALLOWED_COMMANDS = (\[[^\]]*\])/);
    expect(list).not.toBeNull();
    expect(JSON.parse(r.stdout)).toEqual(JSON.parse(list![1].replace(/'/g, '"').replace(/,\s*\]/, ']')));
  });

  describe('SwiftShip names (online checks look at the SwiftShip resources)', () => {
    const named = { ...online, args: ['storage', 'account', 'show', '--name', '{{STORAGE}}', '--resource-group', '{{RG}}'] };

    it('default config: az gets the SwiftShip storage account and resource group, never the FreshMart ones', () => {
      setup([named]);
      const fake = fakeAz({ stdout: 'true' });
      const r = run(['M54', '--online'], fake.bin);
      expect(r.out).toContain('[PASS]');
      expect(fake.list()).toContain('stssabdev');
      expect(fake.list()).toContain('rg-ss-dev');
      expect(fake.argv()).not.toMatch(/stfm|rg-fm/);
    });

    it('SS_STORAGE in learner.config.yml overrides the SwiftShip storage account name', () => {
      setup([named]);
      writeFileSync(join(work, 'learner.config.yml'), readFileSync(join(work, 'learner.config.yml'), 'utf8') + 'SS_STORAGE: stssxyzdev\n');
      const fake = fakeAz({ stdout: 'true' });
      run(['M54', '--online'], fake.bin);
      expect(fake.list()).toContain('stssxyzdev');
      expect(fake.list()).toContain('rg-ss-dev');
    });

    it('a FreshMart override (STORAGE: x) does not change the SwiftShip name', () => {
      setup([named]);
      writeFileSync(join(work, 'learner.config.yml'), readFileSync(join(work, 'learner.config.yml'), 'utf8') + 'STORAGE: stfmother\nRG: rg-fm-other\n');
      const fake = fakeAz({ stdout: 'true' });
      run(['M54', '--online'], fake.bin);
      expect(fake.list()).toContain('stssabdev');
      expect(fake.list()).toContain('rg-ss-dev');
      expect(fake.argv()).not.toMatch(/stfmother|rg-fm-other/);
    });

    it('path tokens in an offline check keep the FreshMart names', () => {
      setup([{ type: 'file_exists', id: 'p', label: 'path', hint: 'Make it.', path: '{{RG}}/notes.md' }, named]);
      mkdirSync(join(work, 'rg-fm-dev'));
      writeFileSync(join(work, 'rg-fm-dev', 'notes.md'), 'x');
      const fake = fakeAz({ stdout: 'true' });
      const r = run(['M54', '--online'], fake.bin);
      expect(r.out).toContain('found rg-fm-dev/notes.md');
      expect(fake.list()).toContain('rg-ss-dev');
    });
  });

  it('a query with ) and no space reaches az unchanged and PASSes (the real az.cmd runs %* inside a ( ) block)', () => {
    setup([
      {
        ...online,
        args: ['storage', 'fs', 'file', 'list', '--file-system', 'landing', '--path', 'rate_cards', '--recursive', 'true', '--account-name', '{{STORAGE}}', '--auth-mode', 'login'],
        query: 'length([?!isDirectory])',
        expect: 3,
      },
    ]);
    const fake = fakeAz({ stdout: '3' });
    const r = run(['M54', '--online'], fake.bin);
    expect(r.out).toMatch(/\[PASS\] Storage has hierarchical namespace - matches/);
    expect(r.code).toBe(0);
    expect(fake.list()).toEqual([
      'storage', 'fs', 'file', 'list', '--file-system', 'landing', '--path', 'rate_cards', '--recursive', 'true',
      '--account-name', 'stssabdev', '--auth-mode', 'login', '--query', 'length([?!isDirectory])', '-o', 'json',
    ]);
  });

  it("a query with spaces, quotes and backticks reaches az unchanged (M04-L03, M05-L03)", () => {
    for (const query of ['length(@) != `0`', "length([?endIpAddress=='255.255.255.255'])"]) {
      setup([{ ...online, args: ['sql', 'server', 'firewall-rule', 'list', '--server', 'x', '--resource-group', 'y'], query, expect: 0 }]);
      const fake = fakeAz({ stdout: '0' });
      const r = run(['M54', '--online'], fake.bin);
      expect(r.out, query).toContain('[PASS]');
      expect(fake.list().at(-3)).toBe(query);
    }
  });

  it('FAIL when az is slower than timeoutSeconds', () => {
    setup([{ ...online, timeoutSeconds: 5 }]);
    const r = run(['M54', '--online'], fakeAz({ stdout: 'true', sleep: true }).bin);
    expect(r.out).toContain('az took longer than 5 seconds');
    expect(r.code).toBe(1);
  }, 40000);

  it('FAIL when az prints something that is not JSON', () => {
    setup([online]);
    const r = run(['M54', '--online'], fakeAz({ stdout: 'not json at all' }).bin);
    expect(r.out).toContain('could not read the answer from az');
    expect(r.code).toBe(1);
  });

  it('az missing: the online check fails, an offline check in the same rubric still passes', () => {
    setup([{ type: 'file_exists', id: 'cfg', label: 'config is here', hint: 'Make it.', path: 'learner.config.yml' }, online]);
    mkdirSync(join(work, 'emptybin'));
    const r = run(['M54', '--online'], join(work, 'emptybin'));
    expect(r.out).toMatch(/\[PASS\] config is here/);
    expect(r.out).toMatch(/\[FAIL\] Storage has hierarchical namespace - Azure CLI not found/);
    expect(r.out).toContain('1 passed, 1 failed');
    expect(r.code).toBe(1);
  });

  it('reports the ERROR line, not an earlier WARNING line', () => {
    setup([online]);
    const r = run(['M54', '--online'], fakeAz({ stderr: 'WARNING: something minor|ERROR: the real problem', code: 1 }).bin);
    expect(r.out).toContain('the real problem');
    expect(r.out).not.toContain('something minor');
  });
});
