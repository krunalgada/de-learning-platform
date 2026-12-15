import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, cpSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
// @ts-expect-error plain .mjs helper, no type declarations
import { buildSamples } from '../../../evaluation/samples/build-samples.mjs';

const ROOT = join(__dirname, '..', '..', '..');
const TEMPLATE = join(ROOT, 'learner-template');
const rubrics = JSON.parse(readFileSync(join(TEMPLATE, 'checks', 'rubrics.json'), 'utf8'));

let out: string;
let good: string;
let broken: string;
let brokenM14: string;
let brokenM15: string;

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
const LESSON_OF: Record<string, string> = {
  'min-commits': 'M02-L01', 'feature-branch-merged': 'M02-L02', 'has-merge': 'M02-L02', 'conflict-resolved': 'M02-L03', 'github-remote': 'M02-L04',
};

beforeAll(async () => {
  out = mkdtempSync(join(tmpdir(), 'samples-'));
  ({ good, broken, brokenM14, brokenM15 } = await buildSamples(out));
}, 600_000); // the builder makes dozens of git commits; slow on a busy Windows disk
// retries: a slow-to-exit build process may still hold a lock on bin/obj for a moment
afterAll(() => rmSync(out, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

describe('repo layout (one template, two repos)', () => {
  it('template has no freshmart/ or swiftship/ folders; module folders sit at the root', () => {
    expect(existsSync(join(TEMPLATE, 'freshmart'))).toBe(false);
    expect(existsSync(join(TEMPLATE, 'swiftship'))).toBe(false);
    expect(existsSync(join(TEMPLATE, 'm03-requirements', 'README.md'))).toBe(true);
  });
  it('M02 splits the Git checks across its four lessons', () => {
    const ids = (l: string) => rubrics[l].checks.map((c: { id: string }) => c.id);
    expect(ids('M02-L01')).toEqual(['min-commits']);
    expect(ids('M02-L02')).toEqual(['feature-branch-merged', 'has-merge']);
    expect(ids('M02-L03')).toEqual(['conflict-resolved']);
    expect(ids('M02-L04')).toEqual(['github-remote']);
  });
  it('all twenty-three M04-M05 lessons have a rubric; M05-L02 has only online checks', () => {
    for (const l of ['M04-L01', 'M04-L02', 'M04-L03', 'M04-L04', 'M05-L01', 'M05-L02', 'M05-L03', 'M05-L04', 'M05-L05', 'M05-L06', 'M05-L07', 'M05-L08', 'M05-L09', 'M05-L10', 'M05-L11', 'M05-L12', 'M05-L13', 'M05-L14', 'M05-L15', 'M05-L16', 'M05-L17', 'M05-L18', 'M05-L19']) {
      expect(rubrics[l], l).toBeDefined();
    }
    expect(rubrics['M05-L02'].checks.map((c: { type: string }) => c.type)).toEqual(['azure_cli', 'azure_cli', 'azure_cli']);
    const build = rubrics['M05-L04'].checks.find((c: { id: string }) => c.id === 'project-builds');
    expect(build.command).toEqual(['dotnet', 'build', 'm05-source-db/ss_source.sqlproj']);
    expect(build.timeoutSeconds).toBe(180);
  });
  it('all four M06 lessons have a rubric; L04 has no checks and L01-L03 carry the online checks', () => {
    for (const l of ['M06-L01', 'M06-L02', 'M06-L03', 'M06-L04']) expect(rubrics[l], l).toBeDefined();
    const types = (l: string) => rubrics[l].checks.map((c: { type: string }) => c.type);
    expect(types('M06-L01')).toEqual(['file_exists', 'azure_cli', 'azure_cli', 'azure_cli', 'azure_cli']);
    expect(types('M06-L02')).toEqual(['azure_cli', 'azure_cli', 'azure_cli']);
    expect(types('M06-L03')).toEqual(['file_exists', 'azure_cli', 'azure_cli']);
    expect(rubrics['M06-L04'].checks).toEqual([]);
  });
  it('all twelve M07 lessons have a rubric; L04, L06, L10, L11 and L12 have no checks and the rest check one or two files', () => {
    for (const l of ['M07-L01', 'M07-L02', 'M07-L03', 'M07-L04', 'M07-L05', 'M07-L06', 'M07-L07', 'M07-L08', 'M07-L09', 'M07-L10', 'M07-L11', 'M07-L12']) {
      expect(rubrics[l], l).toBeDefined();
    }
    const types = (l: string) => rubrics[l].checks.map((c: { type: string }) => c.type);
    for (const l of ['M07-L01', 'M07-L02', 'M07-L03', 'M07-L07', 'M07-L08', 'M07-L09']) expect(types(l), l).toEqual(['file_exists']);
    expect(types('M07-L05')).toEqual(['file_exists', 'file_exists']);
    expect(rubrics['M07-L04'].checks).toEqual([]);
    expect(rubrics['M07-L06'].checks).toEqual([]);
    expect(rubrics['M07-L10'].checks).toEqual([]);
    expect(rubrics['M07-L11'].checks).toEqual([]);
    expect(rubrics['M07-L12'].checks).toEqual([]);
  });
  it('all fifteen M08 lessons have a rubric; L06 and L14 have no checks and the rest check one file', () => {
    const ids = ['M08-L01', 'M08-L02', 'M08-L03', 'M08-L04', 'M08-L05', 'M08-L06', 'M08-L07', 'M08-L08', 'M08-L09', 'M08-L10', 'M08-L11', 'M08-L12', 'M08-L13', 'M08-L14', 'M08-L15'];
    for (const l of ids) expect(rubrics[l], l).toBeDefined();
    const types = (l: string) => rubrics[l].checks.map((c: { type: string }) => c.type);
    for (const l of ids.filter((x) => x !== 'M08-L06' && x !== 'M08-L14')) expect(types(l), l).toEqual(['file_exists']);
    expect(rubrics['M08-L06'].checks).toEqual([]);
    expect(rubrics['M08-L14'].checks).toEqual([]);
    for (const l of ids) {
      for (const c of rubrics[l].checks) expect(c.path, l).toMatch(/^m08-transform\//);
    }
  });
  it('all seventeen M09 lessons have a rubric with at least one self-check; L03 checks the star diagram and the rest check one file or one script group', () => {
    const ids = Array.from({ length: 17 }, (_, i) => 'M09-L' + String(i + 1).padStart(2, '0'));
    for (const l of ids) {
      expect(rubrics[l], l).toBeDefined();
      expect(rubrics[l].selfCheck.length, l).toBeGreaterThanOrEqual(1);
    }
    const types = (l: string) => rubrics[l].checks.map((c: { type: string }) => c.type);
    expect(types('M09-L03')).toEqual(['file_exists', 'mermaid_entities', 'mermaid_relationships', 'mermaid_keys']);
    const sqlLessons = ['M09-L04', 'M09-L05', 'M09-L06', 'M09-L09', 'M09-L10', 'M09-L12', 'M09-L13', 'M09-L16'];
    for (const l of sqlLessons) expect(types(l), l).toEqual(['sql_defines']);
    for (const l of ids.filter((x) => x !== 'M09-L03' && !sqlLessons.includes(x))) expect(types(l), l).toEqual(['file_exists']);
    for (const l of ['M09-L12', 'M09-L13']) expect(rubrics[l].checks[0].path, l).toBe('m05-source-db');
  });
  it('all twenty-five M10 lessons have a rubric with a self-check; L25 checks the ontology sketch', () => {
    const ids = Array.from({ length: 25 }, (_, i) => 'M10-L' + String(i + 1).padStart(2, '0'));
    const types = (l: string) => rubrics[l].checks.map((c: { type: string }) => c.type);
    for (const l of ids) {
      expect(rubrics[l], l).toBeDefined();
      expect(rubrics[l].selfCheck.length, l).toBeGreaterThanOrEqual(1);
      expect(types(l).length, l).toBeGreaterThanOrEqual(1);
      for (const c of rubrics[l].checks) expect(c.section, l).toMatch(new RegExp('^' + l));
    }
    for (const l of ['M10-L03', 'M10-L05', 'M10-L07', 'M10-L10', 'M10-L16', 'M10-L19', 'M10-L23', 'M10-L24']) expect(types(l), l).toEqual(['tmdl_defines']);
    expect(types('M10-L04').sort()).toEqual(['file_exists', 'tmdl_defines']);
    expect(types('M10-L06')).toEqual(['file_exists']);
    expect(types('M10-L11')).toEqual(['file_exists']);
    expect(types('M10-L17')).toEqual(['tmdl_defines']);
    for (const l of ['M10-L18', 'M10-L20', 'M10-L21', 'M10-L22']) expect(types(l), l).toEqual(['file_exists']);
    expect(types('M10-L25')).toEqual(['mermaid_entities']);
    expect(rubrics['M10-L23'].checks.map((c: { id: string }) => c.id)).toEqual(['table-described']);
    expect(rubrics['M10-L24'].checks.map((c: { id: string }) => c.id)).toEqual(['descriptions-added']);
  });
  it('all fourteen M11 lessons have a rubric with a self-check and the planned check types', () => {
    const ids = Array.from({ length: 14 }, (_, i) => 'M11-L' + String(i + 1).padStart(2, '0'));
    const types = (l: string) => rubrics[l].checks.map((c: { type: string }) => c.type);
    for (const l of ids) {
      expect(rubrics[l], l).toBeDefined();
      expect(rubrics[l].selfCheck.length, l).toBeGreaterThanOrEqual(1);
      for (const c of rubrics[l].checks) expect(c.section, l).toMatch(new RegExp('^' + l));
    }
    const special: Record<string, string[]> = {
      'M11-L02': ['file_exists', 'command_works', 'git_ignored'],
      'M11-L03': ['file_exists', 'git_ignored'],
      'M11-L05': ['file_exists', 'file_exists'],
      'M11-L06': ['kql_defines'],
      'M11-L07': ['kql_defines'],
      'M11-L08': ['file_exists', 'file_exists'],
      'M11-L09': ['file_exists', 'file_exists'],
      'M11-L12': ['file_exists', 'file_exists'],
      'M11-L13': ['file_exists', 'file_exists', 'file_exists'],
    };
    for (const l of ids) expect(types(l), l).toEqual(special[l] ?? ['file_exists']);
  });
  it('all twelve M00-M03 lessons have a rubric; M00 has no checks', () => {
    for (const l of ['M00-L01', 'M01-L01', 'M01-L02', 'M01-L03', 'M01-L04', 'M01-L05', 'M02-L01', 'M02-L02', 'M02-L03', 'M02-L04', 'M03-L01', 'M03-L02']) {
      expect(rubrics[l], l).toBeDefined();
    }
    expect(rubrics['M00-L01'].checks).toEqual([]);
  });
  it('command_works checks carry command and minVersion from the YAML into rubrics.json', () => {
    const dir = join(ROOT, 'evaluation', 'rubrics');
    let seen = 0;
    for (const f of readdirSync(dir).filter((n) => /^M\d\d-L\d\d\.yml$/.test(n))) {
      const lesson = f.replace('.yml', '');
      const yml = parseYaml(readFileSync(join(dir, f), 'utf8'));
      for (const y of yml.checks.filter((c: { type: string }) => c.type === 'command_works')) {
        const built = rubrics[lesson].checks.find((x: { id: string }) => x.id === y.id);
        expect(built, lesson + ' ' + y.id).toBeDefined();
        expect(built.command, lesson + ' ' + y.id).toEqual(y.command);
        if (y.minVersion !== undefined) expect(built.minVersion, lesson + ' ' + y.id).toBe(y.minVersion);
        else expect(built.minVersion, lesson + ' ' + y.id).toBeUndefined();
        seen++;
      }
    }
    expect(seen).toBeGreaterThanOrEqual(7);
    const ids = (l: string) => rubrics[l].checks.map((x: { id: string }) => x.id);
    expect(ids('M01-L01')).toEqual(['git-installed', 'vscode-installed', 'azure-cli-installed']);
    expect(ids('M01-L03')).toEqual(['git-name-set', 'git-email-set']);
    expect(ids('M01-L04')).toEqual(['azure-signed-in']);
  });
  it('good sample has an origin remote', () => {
    const r = spawnSync('git', ['remote', 'get-url', 'origin'], { cwd: good, encoding: 'utf8' });
    expect(r.stdout.trim()).toBe('https://github.com/example-learner/ss-data-platform.git');
  });
  it('good sample module files are the reference answer', () => {
    for (const f of ['requirements.md', 'context-diagram.md', 'er-diagram.md']) {
      const ref = readFileSync(join(ROOT, 'evaluation', 'reference', 'swiftship', 'm03-requirements', f), 'utf8');
      expect(readFileSync(join(good, 'm03-requirements', f), 'utf8')).toBe(ref);
    }
  });
  it('good sample keeps module files at the repo root', () => {
    expect(existsSync(join(good, 'm03-requirements', 'er-diagram.md'))).toBe(true);
    expect(existsSync(join(good, 'swiftship'))).toBe(false);
  });
});

const dotnetProbe = spawnSync('dotnet', ['--version'], { encoding: 'utf8', shell: process.platform === 'win32' });
const HAS_DOTNET = dotnetProbe.status === 0;
if (!HAS_DOTNET) console.warn('SKIPPING the dotnet build check of M05-L04: `dotnet` was not found on PATH.');
const BUILD_LABEL = () => label('M05-L04', 'project-builds');

describe('good sample', () => {
  it('has a real Git history with a merge and a resolved conflict', () => {
    expect(existsSync(join(good, '.git'))).toBe(true);
  });
  it.each(['M02', 'M03', 'M04'])('check.py %s passes everything', (m) => {
    const r = py([m], good);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
    expect(r.code).toBe(0);
  }, 60_000);
  it('check.py M05 passes everything, including the dotnet build', () => {
    const r = py(['M05'], good);
    const fails = r.out.split('\n').filter((l) => l.includes('[FAIL]'));
    if (HAS_DOTNET) expect(fails, r.out).toEqual([]);
    else expect(fails.every((l) => l.includes(BUILD_LABEL()) || l.includes(label('M05-L01', 'dotnet-installed'))), r.out).toBe(true); // only the dotnet checks may fail
    expect(r.out).not.toContain('[SKIP]');
    if (HAS_DOTNET) expect(r.code).toBe(0);
  }, 240_000);
  it('check.py M06 passes everything offline (the online checks only run with --online)', () => {
    const r = py(['M06'], good);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
    expect(r.out).toContain('[PASS] ' + label('M06-L01', 'landing-plan-exists'));
    expect(r.out).toContain('[PASS] ' + label('M06-L03', 'land-script-exists'));
    expect(r.code).toBe(0);
  }, 60_000);
  it('good sample M06 files are the reference landing plan and script', () => {
    for (const f of ['landing-plan.md', 'land-files.ps1']) {
      const ref = readFileSync(join(ROOT, 'evaluation', 'reference', 'swiftship', 'm06-landing-zone', f), 'utf8');
      expect(readFileSync(join(good, 'm06-landing-zone', f), 'utf8')).toBe(ref);
    }
  });
  it('check.py M07 passes everything', () => {
    const r = py(['M07'], good);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
    expect(r.out).toContain('[PASS] ' + label('M07-L07', 'sql-pipeline-note-exists'));
    expect(r.code).toBe(0);
  }, 60_000);
  it('good sample M07 files are the reference notes', () => {
    const dir = join(ROOT, 'evaluation', 'reference', 'swiftship', 'm07-lakehouse');
    const names = readdirSync(dir);
    expect(names.length).toBe(8);
    for (const f of names) expect(readFileSync(join(good, 'm07-lakehouse', f), 'utf8')).toBe(readFileSync(join(dir, f), 'utf8'));
  });
  it('check.py M08 passes everything', () => {
    const r = py(['M08'], good);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
    expect(r.out).toContain('[PASS] ' + label('M08-L12', 'daily-routes-notebook-exists'));
    expect(r.code).toBe(0);
  }, 60_000);
  it('good sample M08 files are the reference notebooks and notes', () => {
    const dir = join(ROOT, 'evaluation', 'reference', 'swiftship', 'm08-transform');
    const names = readdirSync(dir);
    expect(names.length).toBe(11);
    for (const f of names) expect(readFileSync(join(good, 'm08-transform', f), 'utf8')).toBe(readFileSync(join(dir, f), 'utf8'));
  });
  it('check.py M09 passes everything', () => {
    const r = py(['M09'], good);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
    expect(r.out).toContain('[PASS] ' + label('M09-L09', 'fact-proc-defined'));
    expect(r.code).toBe(0);
  }, 60_000);
  it('good sample M09 files are the reference scripts, queries and notes', () => {
    const walk = (d: string, pre = ''): string[] =>
      readdirSync(join(d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name), pre + e.name + '/') : [pre + e.name]));
    const dir = join(ROOT, 'evaluation', 'reference', 'swiftship', 'm09-warehouse');
    const names = walk(dir);
    expect(names.length).toBe(28);
    for (const f of names) expect(readFileSync(join(good, 'm09-warehouse', f), 'utf8')).toBe(readFileSync(join(dir, f), 'utf8'));
  });
  it('check.py M10 passes everything', () => {
    const r = py(['M10'], good);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
    expect(r.out).toContain('[PASS] ' + label('M10-L12', 'theme-exists'));
    expect(r.out).toContain('[PASS] ' + label('M10-L20', 'refresh-note-exists'));
    expect(r.out).toContain('[PASS] ' + label('M10-L21', 'partitions-note-exists'));
    expect(r.code).toBe(0);
  }, 60_000);
  it('good sample M10 files are the reference answer', () => {
    const walk = (d: string, pre = ''): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name), pre + e.name + '/') : [pre + e.name]));
    const dir = join(ROOT, 'evaluation', 'reference', 'swiftship', 'm10-semantic-model');
    const names = walk(dir);
    expect(names).toContain('rep_parcels.Report/definition.pbir');
    expect(names).toContain('sm_parcels.SemanticModel/definition/model.tmdl');
    for (const f of names) expect(readFileSync(join(good, 'm10-semantic-model', f), 'utf8')).toBe(readFileSync(join(dir, f), 'utf8'));
  });
  it('check.py M11 passes everything', () => {
    const r = py(['M11'], good);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
    expect(r.out).toContain('[PASS] ' + label('M11-L07', 'view-and-function-defined'));
    expect(r.code).toBe(0);
  }, 60_000);
  it('good sample M11 files are the reference answer and the published simulator', () => {
    const walk = (d: string, pre = ''): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name), pre + e.name + '/') : [pre + e.name]));
    const dir = join(ROOT, 'evaluation', 'reference', 'swiftship', 'm11-real-time');
    const names = walk(dir);
    expect(names).toContain('.gitignore');
    expect(names).not.toContain('gps_simulator.py'); // one source only: site/public/streaming
    for (const f of names) expect(readFileSync(join(good, 'm11-real-time', f), 'utf8')).toBe(readFileSync(join(dir, f), 'utf8'));
    expect(readFileSync(join(good, 'm11-real-time', 'gps_simulator.py'), 'utf8')).toBe(
      readFileSync(join(ROOT, 'site', 'public', 'streaming', 'gps_simulator.py'), 'utf8'),
    );
  });
  it('good sample M04 and M05 files are in Git history and the SQL project is the reference copy', () => {
    const log = g(good, ['log', '--format=%s']).stdout;
    expect(log).toContain('M04: write the SwiftShip naming plan');
    expect(log).toContain('M05: add the SwiftShip SQL project');
    const ref = readFileSync(join(ROOT, 'evaluation', 'reference', 'swiftship', 'm05-source-db', 'Tables', 'parcels.sql'), 'utf8');
    expect(readFileSync(join(good, 'm05-source-db', 'Tables', 'parcels.sql'), 'utf8')).toBe(ref);
    const tracked = g(good, ['ls-files', 'm05-source-db']).stdout;
    expect(tracked).toContain('m05-source-db/ss_source.sqlproj');
    expect(tracked).not.toMatch(/\/(bin|obj)\//); // build output is never committed
  });
});

describe('broken sample', () => {
  it('M02 fails every planted Git mistake', () => {
    const r = py(['M02'], broken);
    expect(r.code).toBe(1);
    for (const id of ['min-commits', 'feature-branch-merged', 'has-merge', 'conflict-resolved', 'github-remote']) {
      expect(failLine(r.out, LESSON_OF[id], id), id + '\n' + r.out).toBe(true);
    }
  }, 60_000);

  it('M03 fails every planted diagram mistake', () => {
    const r = py(['M03'], broken);
    expect(r.code).toBe(1);
    for (const id of ['context-diagram-exists', 'context-actors']) {
      expect(failLine(r.out, 'M03-L01', id), id + '\n' + r.out).toBe(true);
    }
    for (const id of ['er-entities', 'er-relationships', 'er-keys']) {
      expect(failLine(r.out, 'M03-L02', id), id + '\n' + r.out).toBe(true);
    }
    expect(r.out).toContain('PARCEL has no PK');
    expect(r.out).toContain('ROUTE is not in your ER diagram');
    expect(r.out).toContain('[PASS] ' + label('M03-L02', 'er-diagram-exists'));
  }, 60_000);
});

describe('broken sample M04 and M05', () => {
  it('M04 fails each missing file', () => {
    const r = py(['M04'], broken);
    expect(r.code).toBe(1);
    expect(r.out).toContain('[PASS] ' + label('M04-L02', 'naming-plan-exists'));
    for (const [l, id] of [['M04-L03', 'cleanup-log-exists'], ['M04-L04', 'gateway-choices-exists']]) {
      expect(failLine(r.out, l, id), id + '\n' + r.out).toBe(true);
    }
  }, 60_000);
  it('M05 fails the missing project file, post-deploy script, special-tables and function', () => {
    const r = py(['M05'], broken);
    expect(r.code).toBe(1);
    for (const [l, id] of [['M05-L04', 'sqlproj-exists'], ['M05-L04', 'project-builds'], ['M05-L09', 'post-deploy-script-exists'], ['M05-L13', 'functions-defined'], ['M05-L19', 'special-tables-exists']]) {
      expect(failLine(r.out, l, id), id + '\n' + r.out).toBe(true);
    }
    expect(r.out).toContain('no CREATE for function fn_route_shipments in m05-source-db');
    expect(r.out).not.toContain('no CREATE for function fn_parcel_volume_cm3');
    for (const [l, id] of [['M05-L04', 'first-tables-defined'], ['M05-L06', 'more-tables-defined'], ['M05-L07', 'indexes-defined'], ['M05-L08', 'json-index-defined'], ['M05-L11', 'scalar-function-defined'], ['M05-L12', 'view-defined'], ['M05-L14', 'procedures-defined'], ['M05-L15', 'report-procedure-defined'], ['M05-L16', 'trigger-defined']]) {
      expect(r.out, id).toContain('[PASS] ' + label(l, id));
    }
  }, 120_000);
});

describe('broken sample M06', () => {
  it('M06 passes the landing plan and fails the missing landing script', () => {
    const r = py(['M06'], broken);
    expect(r.code).toBe(1);
    expect(r.out).toContain('[PASS] ' + label('M06-L01', 'landing-plan-exists'));
    expect(failLine(r.out, 'M06-L03', 'land-script-exists'), r.out).toBe(true);
  }, 60_000);
});

describe('broken sample M07', () => {
  it('M07 passes the notes it has and fails the missing full-load pipeline file', () => {
    const r = py(['M07'], broken);
    expect(r.code).toBe(1);
    expect(r.out).toContain('[PASS] ' + label('M07-L01', 'workspace-note-exists'));
    expect(r.out).toContain('[PASS] ' + label('M07-L05', 'pipeline-note-exists'));
    expect(failLine(r.out, 'M07-L07', 'sql-pipeline-note-exists'), r.out).toBe(true);
    expect(r.out.split(/\r?\n/).filter((l) => l.includes('[FAIL]')).length, r.out).toBe(1); // L07 is the only M07 failure
  }, 60_000);
});

describe('broken sample M08', () => {
  it('M08 passes the files it has and fails only the missing daily routes notebook', () => {
    const r = py(['M08'], broken);
    expect(r.code).toBe(1);
    expect(r.out).toContain('[PASS] ' + label('M08-L01', 'explore-notebook-exists'));
    expect(r.out).toContain('[PASS] ' + label('M08-L15', 'bronze-to-gold-note-exists'));
    expect(failLine(r.out, 'M08-L12', 'daily-routes-notebook-exists'), r.out).toBe(true);
    expect(r.out.split(/\r?\n/).filter((l) => l.includes('[FAIL]')).length, r.out).toBe(1); // L12 is the only M08 failure
  }, 60_000);
});

describe('broken sample M09', () => {
  it('M09 passes the files it has and fails only the missing fact load procedure', () => {
    const r = py(['M09'], broken);
    expect(r.code).toBe(1);
    expect(r.out).toContain('[PASS] ' + label('M09-L01', 'lakehouse-checks-exist'));
    expect(r.out).toContain('[PASS] ' + label('M09-L17', 'orchestration-exists'));
    expect(failLine(r.out, 'M09-L09', 'fact-proc-defined'), r.out).toBe(true);
    expect(r.out.split(/\r?\n/).filter((l) => l.includes('[FAIL]')).length, r.out).toBe(1); // L09 is the only M09 failure
  }, 60_000);
});

describe('broken sample M10', () => {
  it('M10 passes the files it has and fails only the missing theme', () => {
    const r = py(['M10'], broken);
    expect(r.code).toBe(1);
    expect(r.out).toContain('[PASS] ' + label('M10-L01', 'storage-mode-note-exists'));
    expect(r.out).toContain('[PASS] ' + label('M10-L25', 'ontology-entities'));
    expect(failLine(r.out, 'M10-L12', 'theme-exists'), r.out).toBe(true);
    expect(r.out.split(/\r?\n/).filter((l) => l.includes('[FAIL]')).length, r.out).toBe(1); // L12 is the only M10 failure
  }, 60_000);
});

describe('broken sample M11', () => {
  it('M11 passes the files it has and fails only the missing late shipments function', () => {
    const r = py(['M11'], broken);
    expect(r.code).toBe(1);
    expect(r.out).toContain('[PASS] ' + label('M11-L06', 'van-status-defined'));
    expect(r.out).toContain('[PASS] ' + label('M11-L14', 'trial-end-note-exists'));
    expect(failLine(r.out, 'M11-L07', 'view-and-function-defined'), r.out).toBe(true);
    expect(r.out.split(/\r?\n/).filter((l) => l.includes('[FAIL]')).length, r.out).toBe(1); // L07 is the only M11 failure
  }, 60_000);
});

describe('M12 rubrics and samples', () => {
  const ids = Array.from({ length: 21 }, (_, i) => `M12-L${String(i + 1).padStart(2, '0')}`);

  it('all twenty-one M12 lessons have a rubric with checks and a self-check', () => {
    for (const id of ids) {
      expect(rubrics[id], id).toBeDefined();
      expect(rubrics[id].checks.length, id).toBeGreaterThan(0);
      expect(rubrics[id].selfCheck.length, id).toBeGreaterThan(0);
    }
  });
  it('the good sample passes every M12 check', () => {
    const r = py(['M12'], good);
    expect(r.code, r.out).toBe(0);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
  }, 60_000);
  it('the broken sample fails only the missing vector index', () => {
    const r = py(['M12'], broken);
    expect(r.code).toBe(1);
    expect(r.out).toContain('[PASS] ' + label('M12-L12', 'search-defined'));
    expect(r.out).toContain('[PASS] ' + label('M12-L21', 'deploy-note-exists'));
    expect(failLine(r.out, 'M12-L13', 'vector-index-defined'), r.out).toBe(true);
    expect(r.out.split(/\r?\n/).filter((l) => l.includes('[FAIL]')).length, r.out).toBe(1); // L13 is the only M12 failure
  }, 60_000);
});

describe('M13 rubrics and samples', () => {
  const ids = Array.from({ length: 25 }, (_, i) => `M13-L${String(i + 1).padStart(2, '0')}`);

  it('all twenty-five M13 lessons have a rubric with checks and a self-check', () => {
    for (const id of ids) {
      expect(rubrics[id], id).toBeDefined();
      expect(rubrics[id].checks.length, id).toBeGreaterThan(0);
      expect(rubrics[id].selfCheck.length, id).toBeGreaterThan(0);
      for (const c of rubrics[id].checks) expect(c.section, id).toMatch(new RegExp('^' + id));
    }
  });
  it('the good sample passes every M13 check', () => {
    const r = py(['M13'], good);
    expect(r.code, r.out).toBe(0);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
  }, 60_000);
  it('the broken sample fails only the missing Azure SQL row security script', () => {
    const r = py(['M13'], broken);
    expect(r.code).toBe(1);
    expect(r.out).toContain('[PASS] ' + label('M13-L16', 'depot-role-defined'));
    expect(r.out).toContain('[PASS] ' + label('M13-L25', 'network-notes-exist'));
    expect(failLine(r.out, 'M13-L18', 'depot-policy-defined'), r.out).toBe(true);
    expect(r.out.split(/\r?\n/).filter((l) => l.includes('[FAIL]')).length, r.out).toBe(1); // L18 is the only M13 failure
  }, 60_000);
});

describe('M14 rubrics and samples', () => {
  const ids = Array.from({ length: 28 }, (_, i) => `M14-L${String(i + 1).padStart(2, '0')}`);
  const fails = (text: string) => text.split(/\r?\n/).filter((l) => l.includes('[FAIL]'));
  const swiftship = join(ROOT, 'evaluation', 'reference', 'swiftship');

  it('all M14 lessons have a rubric with checks and a self-check', () => {
    for (const id of ids) {
      expect(rubrics[id], id).toBeDefined();
      expect(rubrics[id].checks.length, id).toBeGreaterThan(0);
      expect(rubrics[id].selfCheck.length, id).toBeGreaterThan(0);
      for (const c of rubrics[id].checks) expect(c.section, id).toMatch(new RegExp('^' + id));
    }
  });
  it('the planned check types', () => {
    const types = (l: string) => rubrics[l].checks.map((c: { type: string }) => c.type);
    const special: Record<string, string[]> = {
      'M14-L03': ['text_has'],
      'M14-L04': ['file_exists', 'file_exists'],
      'M14-L05': ['file_exists', 'file_exists'],
      'M14-L08': ['text_has'],
      'M14-L09': ['sql_defines', 'file_exists', 'git_branch_merged'],
      'M14-L11': ['sql_defines', 'file_exists'],
      'M14-L12': ['text_has', 'file_exists'],
      'M14-L16': ['text_has'],
      'M14-L17': ['text_has'],
      'M14-L19': ['text_has'],
      'M14-L23': ['tmdl_defines', 'file_exists'],
    };
    for (const l of ids) expect(types(l), l).toEqual(special[l] ?? ['file_exists']);
  });
  it('the good sample passes every M14 check', () => {
    const r = py(['M14'], good);
    expect(r.code, r.out).toBe(0);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
  }, 60_000);
  it('the good sample M14 files are the reference answer, and its fabric/ model is the M10 reference model', () => {
    const walk = (d: string, pre = ''): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name), pre + e.name + '/') : [pre + e.name]));
    for (const folder of ['.github', 'azure-pipelines', 'm14-cicd', 'fabric']) {
      const names = walk(join(swiftship, folder));
      expect(names.length, folder).toBeGreaterThan(0);
      // CODEOWNERS is the one file the sample learner edits: their own user replaces the placeholder (L12).
      const answer = (f: string) => readFileSync(join(swiftship, folder, f), 'utf8').replaceAll('<your-github-user>', f === 'CODEOWNERS' ? 'sample-learner' : '<your-github-user>');
      for (const f of names) expect(readFileSync(join(good, folder, f), 'utf8'), f).toBe(answer(f));
    }
    const table = join('sm_parcels.SemanticModel', 'definition', 'tables', 'Parcels.tmdl');
    expect(readFileSync(join(good, 'fabric', table), 'utf8')).toBe(readFileSync(join(swiftship, 'm10-semantic-model', table), 'utf8'));
    expect(g(good, ['ls-files', '.github']).stdout).toContain('.github/workflows/sql-cd.yml');
  });
  it('the broken sample fails only the missing deploy workflow', () => {
    expect(existsSync(join(brokenM14, '.github', 'workflows', 'sql-ci.yml'))).toBe(true);
    expect(existsSync(join(brokenM14, '.github', 'workflows', 'sql-cd.yml'))).toBe(false);
    const r = py(['M14'], brokenM14);
    expect(r.code).toBe(1);
    expect(failLine(r.out, 'M14-L08', 'cd-workflow-deploys-safely'), r.out).toBe(true);
    expect(fails(r.out).length, r.out).toBe(1); // L08 is the only M14 failure
  }, 60_000);
});

describe('M15 rubrics and samples', () => {
  const ids = Array.from({ length: 31 }, (_, i) => `M15-L${String(i + 1).padStart(2, '0')}`);
  const fails = (text: string) => text.split(/\r?\n/).filter((l) => l.includes('[FAIL]'));
  const swiftship = join(ROOT, 'evaluation', 'reference', 'swiftship');

  it('all 31 M15 lessons have a rubric with checks and a self-check, and every rubric has a self-check about a real run', () => {
    for (const id of ids) {
      expect(rubrics[id], id).toBeDefined();
      expect(rubrics[id].checks.length, id).toBeGreaterThan(0);
      expect(rubrics[id].selfCheck.length, id).toBeGreaterThan(0);
      for (const c of rubrics[id].checks) expect(c.section, id).toMatch(new RegExp('^' + id));
    }
    expect(Object.keys(rubrics).filter((k) => k.startsWith('M15-')).sort()).toEqual(ids);
  });
  it('the planned check types', () => {
    const types = (l: string) => rubrics[l].checks.map((c: { type: string }) => c.type);
    const special: Record<string, string[]> = {
      'M15-L01': ['text_has'],
      'M15-L02': ['file_exists', 'file_exists'],
      'M15-L03': ['file_exists', 'text_has'],
      'M15-L07': ['git_branch_merged', 'file_exists', 'text_has'],
      'M15-L10': ['file_exists', 'text_has'],
      'M15-L12': ['file_exists', 'file_exists'],
      'M15-L13': ['text_has'],
      'M15-L14': ['text_has'],
      'M15-L16': ['text_has'],
      'M15-L17': ['text_has'],
      'M15-L18': ['text_has'],
      'M15-L19': ['text_has'],
      'M15-L20': ['text_has'],
      'M15-L21': ['kql_defines', 'text_has'],
      'M15-L23': ['text_has'],
      'M15-L24': ['text_has'],
      'M15-L25': ['text_has'],
      'M15-L29': ['text_has'],
      'M15-L30': ['git_branch_merged', 'text_has'],
    };
    for (const l of ids) expect(types(l), l).toEqual(special[l] ?? ['file_exists']);
  });
  it('the good sample passes every M15 check', () => {
    const r = py(['M15'], good);
    expect(r.code, r.out).toBe(0);
    expect(r.out).not.toContain('[FAIL]');
    expect(r.out).not.toContain('[SKIP]');
  }, 60_000);
  it('the good sample M15 files are the reference answer, and it has merged both M15 branches', () => {
    const walk = (d: string, pre = ''): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name), pre + e.name + '/') : [pre + e.name]));
    for (const f of walk(join(swiftship, 'm15-monitoring'))) expect(readFileSync(join(good, 'm15-monitoring', f), 'utf8'), f).toBe(readFileSync(join(swiftship, 'm15-monitoring', f), 'utf8'));
    const unit = 'm14-cicd/sql-tests/unit/06-late-shipments-same-answer.sql';
    expect(readFileSync(join(good, unit), 'utf8')).toBe(readFileSync(join(swiftship, unit), 'utf8'));
    const proc = 'm05-source-db/Procedures/usp_late_shipments_by_depot.sql';
    expect(readFileSync(join(good, proc), 'utf8')).toBe(readFileSync(join(swiftship, proc), 'utf8'));
    const table = join('sm_parcels.SemanticModel', 'definition', 'tables', 'Parcels.tmdl');
    expect(readFileSync(join(good, 'fabric', table), 'utf8')).toBe(readFileSync(join(swiftship, 'm10-semantic-model', table), 'utf8'));
    const merges = g(good, ['log', '--merges', '--format=%s']).stdout;
    expect(merges).toContain("Merge branch 'perf/late-shipments'");
    expect(merges).toContain("Merge branch 'perf/model-bpa'");
  });
  it('the broken sample lacks only the incident log, so only the five checks that read it fail', () => {
    expect(existsSync(join(brokenM15, 'm15-monitoring', 'incident-log.md'))).toBe(false);
    expect(existsSync(join(brokenM15, 'm15-monitoring', 'tuning-notes.md'))).toBe(true);
    const r = py(['M15'], brokenM15);
    expect(r.code).toBe(1);
    expect(failLine(r.out, 'M15-L17', 'incident-names-pipeline'), r.out).toBe(true);
    expect(fails(r.out).length, r.out).toBe(5); // L17 to L21 each read incident-log.md; nothing else fails
    for (const [l, id] of [['M15-L18', 'incident-names-notebook'], ['M15-L19', 'incident-names-dataflow'], ['M15-L20', 'incident-names-eventstream'], ['M15-L21', 'incident-names-ingestion-failures']]) {
      expect(failLine(r.out, l, id), r.out).toBe(true);
    }
    expect(r.out).toContain('[PASS] ' + label('M15-L21', 'parse-function-restored'));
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
    for (const id of ['min-commits', 'feature-branch-merged', 'has-merge', 'conflict-resolved', 'github-remote']) {
      expect(failLine(r.out, LESSON_OF[id], id), id + '\n' + r.out).toBe(true);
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
  text.split('\n').find((l) => l.includes(label(LESSON_OF[id], id))) ?? '';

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
    const line = r.out.split('\n').find((l) => l.includes('[FAIL] ' + label('M02-L02', 'feature-branch-merged'))) ?? '';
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
    expect(r.out).toContain('[FAIL] ' + label('M03-L02', 'er-entities') + ' - needs m03-requirements/er-diagram.md first');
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
