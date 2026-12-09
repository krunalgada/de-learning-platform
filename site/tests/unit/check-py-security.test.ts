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
  work = mkdtempSync(join(tmpdir(), 'check-py-sec-'));
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

const SQL = 'm13-security/sql';
const GOOD = {
  [`${SQL}/a.sql`]: [
    'CREATE SECURITY POLICY sec.store_policy ADD FILTER PREDICATE sec.fn_store_filter(store_id) ON dbo.orders WITH (STATE = ON);',
    'CREATE ROLE store_reader;',
    "CREATE CERTIFICATE cert_member_numbers WITH SUBJECT = N'x';",
    'CREATE SYMMETRIC KEY sk_member_numbers WITH ALGORITHM = AES_256 ENCRYPTION BY CERTIFICATE cert_member_numbers;',
    "CREATE COLUMN MASTER KEY CMK_contacts WITH (KEY_STORE_PROVIDER_NAME = N'MSSQL_CERTIFICATE_STORE', KEY_PATH = N'CurrentUser/My/ab');",
    "CREATE COLUMN ENCRYPTION KEY CEK_contacts WITH VALUES (COLUMN_MASTER_KEY = CMK_contacts, ALGORITHM = 'RSA_OAEP', ENCRYPTED_VALUE = 0x01);",
  ].join('\n'),
};
const KINDS = [
  ['security_policy', 'store_policy'],
  ['role', 'store_reader'],
  ['certificate', 'cert_member_numbers'],
  ['symmetric_key', 'sk_member_numbers'],
  ['column_master_key', 'CMK_contacts'],
  ['column_encryption_key', 'CEK_contacts'],
];
const sql = (kind: string, name: string) => ({ type: 'sql_defines', path: SQL, objects: [{ kind, name }] });

describe('check.py M13 sql kinds', () => {
  it.each(KINDS)('finds %s %s', (kind, name) => {
    expect(runCheck(GOOD, sql(kind, name))).toContain('[PASS]');
  });
  it.each(KINDS)('names a missing %s', (kind) => {
    const out = runCheck(GOOD, sql(kind, 'nothing_here'));
    expect(out).toContain('[FAIL]');
    expect(out).toContain(`no CREATE for ${kind} nothing_here`);
  });
  it('a commented-out role does not count', () => {
    expect(runCheck({ [`${SQL}/a.sql`]: '-- CREATE ROLE store_reader;\n' }, sql('role', 'store_reader'))).toContain('[FAIL]');
  });
  it('a role named like another role is not found by its prefix', () => {
    expect(runCheck({ [`${SQL}/a.sql`]: 'CREATE ROLE store_reader_old;\n' }, sql('role', 'store_reader'))).toContain('[FAIL]');
  });
});

const MASK = (name: string) => sql('mask', name);
const FORM_ALTER = { [`${SQL}/m.sql`]: "ALTER TABLE dbo.customer_contacts ALTER COLUMN email ADD MASKED WITH (FUNCTION = 'email()');\n" };
const FORM_CREATE = {
  [`${SQL}/m.sql`]: [
    'CREATE TABLE dbo.customer_contacts',
    '(',
    '    customer_id int NOT NULL,',
    "    email nvarchar(256) MASKED WITH (FUNCTION = 'email()') NOT NULL,",
    "    phone nvarchar(20) NOT NULL MASKED WITH (FUNCTION = 'partial(0,\"XXXXX XXX\",3)'),",
    '    date_of_birth date NOT NULL',
    ');',
  ].join('\n'),
};

describe('check.py kind mask', () => {
  it.each([
    ['ALTER COLUMN ... ADD MASKED WITH', FORM_ALTER, 'dbo.customer_contacts.email'],
    ['a table-qualified name', FORM_ALTER, 'customer_contacts.email'],
    ['a bare column name', FORM_ALTER, 'email'],
    ['a column definition', FORM_CREATE, 'customer_contacts.email'],
    ['a column definition after NOT NULL', FORM_CREATE, 'customer_contacts.phone'],
  ])('finds a mask from %s', (_n, files, name) => {
    expect(runCheck(files, MASK(name))).toContain('[PASS]');
  });
  it.each([
    ['a column without a mask (create form)', FORM_CREATE, 'customer_contacts.date_of_birth'],
    ['a column without a mask (alter form)', FORM_ALTER, 'customer_contacts.phone'],
    ['the same column in another table', FORM_ALTER, 'orders.email'],
    ['a column that does not exist', FORM_CREATE, 'customer_contacts.nothing'],
  ])('fails %s and names it', (_n, files, name) => {
    const out = runCheck(files, MASK(name));
    expect(out).toContain('[FAIL]');
    expect(out).toContain(`no MASKED WITH on ${name}`);
  });
  it('a mask in a comment does not count', () => {
    const files = { [`${SQL}/m.sql`]: "-- ALTER TABLE dbo.customer_contacts ALTER COLUMN email ADD MASKED WITH (FUNCTION = 'email()');\n" };
    expect(runCheck(files, MASK('email'))).toContain('[FAIL]');
  });
  it('a mask on another column in the same statement does not count for this one', () => {
    const files = { [`${SQL}/m.sql`]: "CREATE TABLE dbo.t (a int, b nvarchar(5) MASKED WITH (FUNCTION = 'default()'), c int);\n" };
    expect(runCheck(files, MASK('t.b'))).toContain('[PASS]');
    expect(runCheck(files, MASK('t.a'))).toContain('[FAIL]');
    expect(runCheck(files, MASK('t.c'))).toContain('[FAIL]');
  });
});

const M = 'm10-semantic-model/sm_sales.SemanticModel';
const lines = (...l: string[]) => l.join('\n') + '\n';
const ROLE = lines(
  "role 'Store manager'",
  '\tmodelPermission: read',
  '',
  '\ttablePermission Store =',
  '\t\t\tVAR u = USERPRINCIPALNAME ( )',
  '\t\t\tRETURN Store[region] = u',
  '',
  "\ttablePermission 'Region manager' = 'Region manager'[user_upn] = USERPRINCIPALNAME ( )",
  '',
  '\ttablePermission Product',
  '\t\tcolumnPermission unit_cost = none',
  '',
  '\ttablePermission Customer',
  '\t\tmetadataPermission: none',
);
const OTHER_ROLE = lines('role Reader', '\tmodelPermission: read', '', '\ttablePermission Sales = Sales[x] = 1');
const MODEL = { [`${M}/definition/roles/Store manager.tmdl`]: ROLE, [`${M}/definition/roles/Reader.tmdl`]: OTHER_ROLE, [`${M}/definition/model.tmdl`]: 'model Model\n' };
const tmdl = (extra: Record<string, unknown>) => ({ type: 'tmdl_defines', path: M, ...extra });

describe('check.py tmdl_defines roles, role_filters and ols', () => {
  it('finds roles, filters and OLS entries (names compare as SM6 does)', () => {
    const out = runCheck(MODEL, tmdl({
      roles: ['Store manager', 'reader', 'store_manager'],
      role_filters: { 'Store manager': ['Store', 'Region manager'], Reader: ['sales'] },
      ols: { 'Store manager': ['Product[unit_cost]', 'product[Unit cost]', 'Customer'] },
    }));
    expect(out).toContain('[PASS]');
  });
  it('a role with no members still counts, and the roles key alone is a check', () => {
    expect(runCheck(MODEL, tmdl({ roles: ['Store manager'] }))).toContain('[PASS]');
  });
  it('names a missing role', () => {
    const out = runCheck(MODEL, tmdl({ roles: ['Depot manager'] }));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('no role Depot manager');
  });
  it('names a table the role does not filter', () => {
    const out = runCheck(MODEL, tmdl({ role_filters: { 'Store manager': ['Product', 'Calendar'] } }));
    expect(out).toContain('role Store manager has no filter on Product');
    expect(out).toContain('role Store manager has no filter on Calendar');
  });
  it('a table with only a column permission has no row filter', () => {
    expect(runCheck(MODEL, tmdl({ role_filters: { 'Store manager': ['Product'] } }))).toContain('[FAIL]');
  });
  it('names a filter or OLS check on a role that does not exist', () => {
    expect(runCheck(MODEL, tmdl({ role_filters: { Nobody: ['Store'] } }))).toContain('no role Nobody');
    expect(runCheck(MODEL, tmdl({ ols: { Nobody: ['Product[unit_cost]'] } }))).toContain('no role Nobody');
  });
  it('names an OLS target the role does not hide (wrong column, other role, a table that is only filtered)', () => {
    const out = runCheck(MODEL, tmdl({ ols: { 'Store manager': ['Product[product_name]', 'Store'], Reader: ['Product[unit_cost]'] } }));
    expect(out).toContain('role Store manager does not hide Product[product_name]');
    expect(out).toContain('role Store manager does not hide Store');
    expect(out).toContain('role Reader does not hide Product[unit_cost]');
  });
  it('a columnPermission that is not none does not hide the column', () => {
    const files = { ...MODEL, [`${M}/definition/roles/Store manager.tmdl`]: ROLE.replace('unit_cost = none', 'unit_cost = read') };
    expect(runCheck(files, tmdl({ ols: { 'Store manager': ['Product[unit_cost]'] } }))).toContain('does not hide Product[unit_cost]');
  });
  it('reads a columnPermission with a metadataPermission line under it', () => {
    const files = { ...MODEL, [`${M}/definition/roles/Store manager.tmdl`]: lines('role R', '\ttablePermission Product', '\t\tcolumnPermission unit_cost', '\t\t\tmetadataPermission: none') };
    expect(runCheck(files, tmdl({ ols: { R: ['Product[unit_cost]'] } }))).toContain('[PASS]');
  });
});

describe('rubric schema: the new kinds and tmdl_defines keys', () => {
  const rubric = (check: Record<string, unknown>) =>
    rubricSchema.safeParse({ lessonId: 'M13-L16', title: 'T', checks: [{ id: 'a', label: 'l', hint: 'h', ...check }], selfCheck: [] });

  it('accepts every new sql kind and mask', () => {
    for (const [kind, name] of [...KINDS, ['mask', 'customer_contacts.email']]) expect(rubric(sql(kind, name)).success).toBe(true);
  });
  it('rejects an unknown kind', () => {
    expect(rubric(sql('login', 'x')).success).toBe(false);
  });
  it('accepts roles, role_filters and ols alone', () => {
    expect(rubric(tmdl({ roles: ['Store manager'] })).success).toBe(true);
    expect(rubric(tmdl({ role_filters: { 'Store manager': ['Store'] } })).success).toBe(true);
    expect(rubric(tmdl({ ols: { 'Store manager': ['Product[unit_cost]'] } })).success).toBe(true);
  });
  it('still rejects a tmdl_defines with nothing to check, and a wrongly shaped filter list', () => {
    const r = rubric(tmdl({ roles: [], role_filters: {}, ols: {} }));
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('tmdl_defines needs at least one thing to check');
    expect(rubric(tmdl({ role_filters: { 'Store manager': 'Store' } })).success).toBe(false);
  });
});
