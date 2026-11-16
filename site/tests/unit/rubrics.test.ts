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
  });
  it('names.json derives the RG template and includes SS_PROJECT', () => {
    expect(cli().status).toBe(0);
    const names = JSON.parse(readFileSync(join(out, 'names.json'), 'utf8'));
    expect(names.derivedTemplates.RG).toBe('rg-{{PROJECT}}-{{ENV}}');
    expect(names.baseDefaults.SS_PROJECT).toBe('ss');
  });
});
