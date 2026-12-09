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
  work = mkdtempSync(join(tmpdir(), 'check-py-ai-'));
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

const SQL = 'm12-gen-ai/sql';
const GOOD = {
  [`${SQL}/a.sql`]: [
    "IF SCHEMA_ID('ai') IS NULL EXEC('CREATE SCHEMA ai');",
    'CREATE EXTERNAL MODEL embed_model WITH (x = 1);',
    'CREATE VECTOR INDEX vix_a ON dbo.product_reviews (embedding);',
    'CREATE FULLTEXT INDEX ON dbo.product_reviews (clean_text) KEY INDEX pk;',
  ].join('\n'),
};
const KINDS = [
  ['schema', 'ai'],
  ['external_model', 'embed_model'],
  ['vector_index', 'vix_a'],
  ['fulltext_index', 'product_reviews'],
];
const sql = (kind: string, name: string) => ({ type: 'sql_defines', path: SQL, objects: [{ kind, name }] });

describe('check.py new sql kinds', () => {
  it.each(KINDS)('finds %s %s', (kind, name) => {
    expect(runCheck(GOOD, sql(kind, name))).toContain('[PASS]');
  });
  it.each(KINDS)('names a missing %s', (kind) => {
    const out = runCheck(GOOD, sql(kind, 'nothing_here'));
    expect(out).toContain('[FAIL]');
    expect(out).toContain(`no CREATE for ${kind} nothing_here`);
  });
  it('a commented-out schema does not count', () => {
    expect(runCheck({ [`${SQL}/a.sql`]: "-- EXEC('CREATE SCHEMA ai');\n" }, sql('schema', 'ai'))).toContain('[FAIL]');
  });
});

const FILE = 'm12-gen-ai/dab/dab-config.json';
const CONFIG = JSON.stringify({ runtime: { rest: { path: '/api' }, cache: { enabled: true } }, 'a/b': [{ n: 20 }] });
const json = (keys: Record<string, unknown>[]) => ({ type: 'json_has', path: FILE, keys });

describe('check.py json_has', () => {
  it('passes pointers that exist and values that match, with ~1 and an array index', () => {
    const out = runCheck(
      { [FILE]: CONFIG },
      json([{ pointer: '/runtime/rest/path', equals: '/api' }, { pointer: '/runtime/cache/enabled', equals: true }, { pointer: '/a~1b/0/n', equals: 20 }, { pointer: '/runtime' }]),
    );
    expect(out).toContain('[PASS]');
  });
  it('names a missing pointer', () => {
    const out = runCheck({ [FILE]: CONFIG }, json([{ pointer: '/runtime/graphql/path' }]));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('nothing at /runtime/graphql/path');
  });
  it.each([
    ['another value', { pointer: '/runtime/rest/path', equals: '/rest' }],
    ['1 for true', { pointer: '/runtime/cache/enabled', equals: 1 }],
  ])('fails %s', (_n, key) => {
    const out = runCheck({ [FILE]: CONFIG }, json([key]));
    expect(out).toContain('[FAIL]');
    expect(out).toContain(`${key.pointer} is not`);
  });
  it('fails invalid JSON, naming the pointer', () => {
    const out = runCheck({ [FILE]: '{ "runtime": ' }, json([{ pointer: '/runtime' }]));
    expect(out).toContain('is not valid JSON');
    expect(out).toContain('/runtime');
  });
  it('fails a missing file', () => {
    expect(runCheck({}, json([{ pointer: '/runtime' }]))).toContain(`cannot find ${FILE}`);
  });
});

describe('rubric schema: json_has and the new sql kinds', () => {
  const rubric = (check: Record<string, unknown>) =>
    rubricSchema.safeParse({ lessonId: 'M12-L18', title: 'T', checks: [{ id: 'a', label: 'l', hint: 'h', ...check }], selfCheck: [] });

  it('accepts them', () => {
    expect(rubric(json([{ pointer: '/runtime/rest/path', equals: '/api' }])).success).toBe(true);
    for (const [kind, name] of KINDS) expect(rubric(sql(kind, name)).success).toBe(true);
  });
  it('rejects json_has with no keys', () => {
    const r = rubric(json([]));
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('json_has needs at least one key to check');
  });
});
