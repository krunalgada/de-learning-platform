import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse } from 'yaml';
import { rubricSchema } from '../../src/lib/rubric-schema';
// @ts-expect-error plain .mjs script without types
import { loadRubrics } from '../../scripts/build-rubrics.mjs';

const FIXTURES = join(__dirname, '..', 'fixtures', 'rubrics');
const SCRIPT = join(__dirname, '..', '..', 'scripts', 'build-rubrics.mjs');
let out: string;

beforeEach(() => {
  out = mkdtempSync(join(tmpdir(), 'build-rubrics-'));
});
afterEach(() => rmSync(out, { recursive: true, force: true }));

function cli(...args: string[]) {
  return spawnSync(process.execPath, [SCRIPT, '--src', join(FIXTURES, 'valid'), '--out', out, ...args], { encoding: 'utf8' });
}

describe('rubricSchema', () => {
  it('parses a valid fixture', () => {
    const data = parse(readFileSync(join(FIXTURES, 'valid', 'M01-L01.yml'), 'utf8'));
    expect(rubricSchema.safeParse(data).success).toBe(true);
  });
  it('rejects a duplicate check id and names it', () => {
    const data = parse(readFileSync(join(FIXTURES, 'dup-id', 'M01-L01.yml'), 'utf8'));
    const r = rubricSchema.safeParse(data);
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('readme-exists');
  });
  it('rejects a selfCheck id that is not kebab-case', () => {
    const data = parse(readFileSync(join(FIXTURES, 'bad-selfcheck', 'M01-L01.yml'), 'utf8'));
    expect(rubricSchema.safeParse(data).success).toBe(false);
  });
});

describe('rubricSchema text rules', () => {
  const base = () => parse(readFileSync(join(FIXTURES, 'valid', 'M01-L01.yml'), 'utf8'));
  it('accepts an optional section', () => {
    const d = base();
    d.checks[0].section = 'M03 Stage 1, step 6';
    expect(rubricSchema.safeParse(d).success).toBe(true);
  });
  it.each(['title', 'label', 'hint', 'section'])('rejects non-ASCII in %s', (field) => {
    const d = base();
    if (field === 'title') d.title = 'Demo – lesson';
    else d.checks[0][field] = 'bad – dash';
    const r = rubricSchema.safeParse(d);
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('ASCII');
  });
  it('rejects {{ in selfCheck question and goodExample', () => {
    for (const f of ['question', 'goodExample']) {
      const d = base();
      d.selfCheck[0][f] = 'Is {{SS_PROJECT}} named well?';
      const r = rubricSchema.safeParse(d);
      expect(r.success, f).toBe(false);
      expect(JSON.stringify(r.error?.issues)).toContain('{{');
    }
  });
  it('real rubrics never list answers: hints name no entity, actor or relationship pair', () => {
    const { rubrics, errors } = loadRubrics(join(__dirname, '..', '..', '..', 'evaluation', 'rubrics'));
    expect(errors).toEqual([]);
    for (const id of ['er-entities', 'er-relationships', 'er-keys']) {
      const hint = rubrics['M03-L02'].checks.find((c: { id: string }) => c.id === id).hint as string;
      for (const w of ['CUSTOMER', 'SHIPMENT', 'PARCEL', 'DEPOT', 'ROUTE']) expect(hint, id).not.toContain(w);
    }
    const actors = rubrics['M03-L01'].checks.find((c: { id: string }) => c.id === 'context-actors').hint as string;
    for (const w of ['Customer', 'Depot', 'Carrier', 'Fuel', 'manager', 'Finance']) expect(actors).not.toContain(w);
  });
  it('all M00-M03 rubrics exist and have at least two selfCheck items; any section is ASCII and starts with its lessonId', () => {
    const { rubrics, errors } = loadRubrics(join(__dirname, '..', '..', '..', 'evaluation', 'rubrics'));
    expect(errors).toEqual([]);
    const lessons = ['M00-L01', 'M01-L01', 'M01-L02', 'M01-L03', 'M01-L04', 'M01-L05', 'M02-L01', 'M02-L02', 'M02-L03', 'M02-L04', 'M03-L01', 'M03-L02'];
    for (const l of lessons) {
      expect(rubrics[l], l).toBeDefined();
      for (const c of rubrics[l].checks) {
        if (c.section === undefined) continue;
        expect(c.section, l + ' ' + c.id).toMatch(/^[ -~]+$/);
        expect(c.section.startsWith(l), l + ' ' + c.id + ' section: ' + c.section).toBe(true);
      }
      expect(rubrics[l].selfCheck.length, l).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('command_works schema', () => {
  const withCheck = (c: Record<string, unknown>) => {
    const d = parse(readFileSync(join(FIXTURES, 'valid', 'M01-L01.yml'), 'utf8'));
    d.checks = [{ id: 'git-works', label: 'Git works', hint: 'Install Git.', type: 'command_works', ...c }];
    return rubricSchema.safeParse(d);
  };
  it('accepts a command with an optional minVersion', () => {
    expect(withCheck({ command: ['git', '--version'] }).success).toBe(true);
    expect(withCheck({ command: ['git', '--version'], minVersion: '2.38' }).success).toBe(true);
  });
  it('accepts timeoutSeconds from 5 to 600 and rejects values outside', () => {
    expect(withCheck({ command: ['az', '--version'], timeoutSeconds: 5 }).success).toBe(true);
    expect(withCheck({ command: ['az', '--version'], timeoutSeconds: 600 }).success).toBe(true);
    expect(withCheck({ command: ['az', '--version'], timeoutSeconds: 1000 }).success).toBe(false);
    expect(withCheck({ command: ['az', '--version'], timeoutSeconds: 4 }).success).toBe(false);
    expect(withCheck({ command: ['az', '--version'], timeoutSeconds: 10.5 }).success).toBe(false);
  });
  it('accepts every sql_defines object kind and rejects an unknown one', () => {
    const sql = (kind: string) => {
      const d = parse(readFileSync(join(FIXTURES, 'valid', 'M01-L01.yml'), 'utf8'));
      d.checks = [{ id: 'sql-x', label: 'SQL', hint: 'Write it.', type: 'sql_defines', path: 'a.sql', objects: [{ kind, name: 'x' }] }];
      return rubricSchema.safeParse(d).success;
    };
    for (const k of ['table', 'view', 'procedure', 'function', 'trigger', 'sequence', 'index']) expect(sql(k)).toBe(true);
    expect(sql('database')).toBe(false);
  });
  it('rejects an empty command', () => {
    expect(withCheck({ command: [] }).success).toBe(false);
  });
  it('rejects a non-ASCII command', () => {
    expect(withCheck({ command: ['gït', '--version'] }).success).toBe(false);
  });
  it('rejects a minVersion that is not dotted numbers', () => {
    expect(withCheck({ command: ['git', '--version'], minVersion: 'v2' }).success).toBe(false);
  });
});

describe('azure_cli schema', () => {
  const withCheck = (c: Record<string, unknown>) => {
    const d = parse(readFileSync(join(FIXTURES, 'valid', 'M01-L01.yml'), 'utf8'));
    d.checks = [{ id: 'sa-hns', label: 'Storage', hint: 'Fix it.', type: 'azure_cli', query: 'isHnsEnabled', expect: true, ...c }];
    return rubricSchema.safeParse(d);
  };
  const show = ['storage', 'account', 'show', '--name', '{{STORAGE}}', '--resource-group', '{{RG}}'];
  it('accepts a read-only show command with name tokens', () => {
    expect(withCheck({ args: show }).success).toBe(true);
    expect(withCheck({ args: ['storage', 'fs', 'exists', '--name', 'landing', '--account-name', '{{STORAGE}}', '--auth-mode', 'login'], expect: 'x', timeoutSeconds: 300 }).success).toBe(true);
  });
  it('accepts each allowed command and nothing else', () => {
    for (const c of [
      'storage account show',
      'storage account blob-service-properties show',
      'storage fs exists',
      'storage fs file list',
      'sql db show',
      'sql server ad-only-auth get',
      'sql server firewall-rule list',
      'consumption budget list',
    ]) {
      expect(withCheck({ args: [...c.split(' '), '--name', 'x'] }).success, c).toBe(true);
    }
    for (const c of ['webapp config appsettings list', 'search admin-key show', 'group show', 'group exists', 'storage account show extra', 'account show']) {
      expect(withCheck({ args: [...c.split(' '), '--name', 'x'] }).success, c).toBe(false);
    }
  });
  it.each(['&', '|', '^', '%', '<', '>', '"'])('rejects %s in args and in the query', (ch) => {
    const a = withCheck({ args: ['storage', 'account', 'show', '--name', `a${ch}b`] });
    expect(a.success).toBe(false);
    expect(JSON.stringify(a.error?.issues)).toContain('cmd.exe');
    const q = withCheck({ args: show, query: `isHns${ch}Enabled` });
    expect(q.success).toBe(false);
    expect(JSON.stringify(q.error?.issues)).toContain('cmd.exe');
  });
  it('accepts the real queries, with brackets, quotes, backticks and !', () => {
    for (const query of ['length([?!isDirectory])', 'length(@) != `0`', "length([?endIpAddress=='255.255.255.255'])"]) {
      expect(withCheck({ args: show, query }).success, query).toBe(true);
    }
  });
  it('rejects write verbs', () => {
    expect(withCheck({ args: ['storage', 'account', 'delete', '--name', 'x'] }).success).toBe(false);
    expect(withCheck({ args: ['storage', 'fs', 'file', 'upload', '--path', 'x'] }).success).toBe(false);
  });
  it('rejects key-based access flags', () => {
    for (const bad of ['--account-key', '--sas-token', '--connection-string']) {
      expect(withCheck({ args: [...show, bad, 'v'] }).success, bad).toBe(false);
    }
    expect(withCheck({ args: [...show, '--auth-mode', 'key'] }).success).toBe(false);
    expect(withCheck({ args: [...show, '--auth-mode', 'login'] }).success).toBe(true);
  });
  it('a single-dash flag cannot hide a write verb', () => {
    expect(withCheck({ args: ['group', 'delete', '-n', 'show'] }).success).toBe(false);
    expect(withCheck({ args: ['sql', 'db', 'show', '-n', 'x'] }).success).toBe(true);
  });
  it('rejects secret-returning reads', () => {
    expect(withCheck({ args: ['storage', 'account', 'keys', 'list', '--account-name', 'x'] }).success).toBe(false);
    expect(withCheck({ args: ['account', 'get-access-token'] }).success).toBe(false);
    expect(withCheck({ args: ['keyvault', 'secret', 'show', '--name', 'x'] }).success).toBe(false);
    expect(withCheck({ args: ['storage', 'account', 'show', '--name', 'KEYS'] }).success).toBe(false);
  });
  it('rejects --account-key=abc and --query, --output, -o, --debug, --verbose inside args', () => {
    expect(withCheck({ args: [...show, '--account-key=abc'] }).success).toBe(false);
    for (const f of ['--query', '--output', '-o', '--debug', '--verbose']) {
      expect(withCheck({ args: [...show, f, 'x'] }).success, f).toBe(false);
    }
  });
  it('rejects timeoutSeconds outside 5-300', () => {
    expect(withCheck({ args: show, timeoutSeconds: 1000 }).success).toBe(false);
    expect(withCheck({ args: show, timeoutSeconds: 4 }).success).toBe(false);
  });
  it('rejects empty args and a non-ASCII query', () => {
    expect(withCheck({ args: [] }).success).toBe(false);
    expect(withCheck({ args: show, query: 'gït' }).success).toBe(false);
  });
});

describe('schema and check.py agree', () => {
  it('every check type in the schema has a check.py handler, and the other way round', () => {
    const schema = readFileSync(join(__dirname, '..', '..', 'src', 'lib', 'rubric-schema.ts'), 'utf8');
    const types = [...schema.matchAll(/type:\s*z\.literal\('([a-z_]+)'\)/g)].map((m) => m[1]).sort();
    const checkPy = join(__dirname, '..', '..', '..', 'learner-template', 'check.py');
    const code = 'import importlib.util,sys,json\ns=importlib.util.spec_from_file_location("c",sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nprint(json.dumps(sorted(m.CHECKS)))';
    const r = spawnSync('python', ['-c', code, checkPy], { encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
    expect(types.length).toBeGreaterThan(5);
    expect(JSON.parse(r.stdout)).toEqual(types);
  });
});

describe('loadRubrics', () => {
  it('loads a valid folder keyed by lessonId', () => {
    const r = loadRubrics(join(FIXTURES, 'valid'));
    expect(r.errors).toEqual([]);
    expect(Object.keys(r.rubrics)).toEqual(['M01-L01']);
  });
  it('names the file for an unknown check type', () => {
    const r = loadRubrics(join(FIXTURES, 'unknown-type'));
    expect(r.errors.join('\n')).toContain('M01-L01.yml');
  });
  it('names the duplicate id', () => {
    const r = loadRubrics(join(FIXTURES, 'dup-id'));
    expect(r.errors.join('\n')).toContain('readme-exists');
  });
});

describe('build-rubrics CLI', () => {
  it('--check exits 1 when stale and 0 after a build', () => {
    const stale = cli('--check');
    expect(stale.status).toBe(1);
    expect(stale.stderr + stale.stdout).toContain('run npm run build:rubrics');
    expect(cli().status).toBe(0);
    expect(cli('--check').status).toBe(0);
    writeFileSync(join(out, 'rubrics.json'), '{}\n');
    expect(cli('--check').status).toBe(1);
  }, 60_000); // four CLI runs; 5 s was too short under load (flaked in Plan 6)
  it('names.json derives the RG template and includes SS_PROJECT', () => {
    expect(cli().status).toBe(0);
    const names = JSON.parse(readFileSync(join(out, 'names.json'), 'utf8'));
    expect(names.derivedTemplates.RG).toBe('rg-{{PROJECT}}-{{ENV}}');
    expect(names.baseDefaults.SS_PROJECT).toBe('ss');
  }, 30_000);
});
