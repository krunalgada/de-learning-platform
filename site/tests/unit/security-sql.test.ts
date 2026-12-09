import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * M13 Azure SQL security T-SQL is tested code (Plan 14 Task 2, rulings SG5, SG10, SG11).
 * FreshMart reference:   evaluation/reference/freshmart/m13-security/sql/**.sql
 * Stage snapshots:       evaluation/reference/freshmart/stages/<lessonId>/m13-security/**.sql
 * SwiftShip answers:     evaluation/reference/swiftship/m13-security/sql/**.sql (checked when present, Task 3)
 * The warehouse scripts of M13 (m09-warehouse/13-16) are linted by warehouse-sql.test.ts.
 */
const SITE = join(__dirname, '..', '..');
const REF = join(SITE, '..', 'evaluation', 'reference');

type Company = 'freshmart' | 'swiftship';

/** The M05 tables a script may name, read from the reference project so the list cannot drift. */
function m05Tables(company: Company): string[] {
  const dir = join(REF, company, 'm05-source-db', 'Tables');
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.sql')).map((f) => `dbo.${f.slice(0, -4)}`) : [];
}

/** SG5: the fixed course names (plus the contacts table, which both companies share). */
const SG5: Record<Company, string[]> = {
  freshmart: ['dbo.customer_contacts', 'sec.store_managers', 'sec.fn_store_filter', 'sec.store_policy'],
  swiftship: ['dbo.customer_contacts', 'sec.depot_managers', 'sec.fn_depot_filter', 'sec.depot_policy'],
};
const NAMES = (company: Company) => new Set([...SG5[company], ...m05Tables(company)]);

/** The only grantees: the SG5 roles and the managers group token. */
const GRANTEES = ['store_reader', 'depot_reader', 'customer_service', '{{MANAGERS_GROUP}}'];

const COMMENTS_RE = /('(?:[^']|'')*')|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g;
/** Comments out, strings kept. */
const noComments = (sql: string) => sql.replace(/\r\n/g, '\n').replace(COMMENTS_RE, (_m, s) => s ?? ' ');
/** Comments and string contents out. */
const noStrings = (sql: string) => noComments(sql).replace(/'(?:[^']|'')*'/g, "''");
const batches = (code: string) => code.split(/^\s*GO\s*$/im);

const CREATES = /\bCREATE\s+(TABLE|ROLE|USER|CERTIFICATE|SYMMETRIC\s+KEY|MASTER\s+KEY)\b/gi;
const GUARD = /\bIF\s+(?:NOT\s+EXISTS\s*\(|OBJECT_ID\s*\()/i;
const IS_MEMBER = /IS_MEMBER\s*\(\s*N?'db_owner'\s*\)\s*=\s*1/i;
const DROP_POLICY_GUARDED = /\bIF\s+EXISTS\s*\((?:[^()]|\([^()]*\))*\)\s*DROP\s+SECURITY\s+POLICY\s+([\w.[\]]+)/gi;

/** One problem string per rule broken. An empty array means the script follows every rule. */
function problems(sql: string, company: Company, isCheck = false): string[] {
  const out: string[] = [];
  const text = noComments(sql);
  const code = noStrings(sql);

  const known = NAMES(company);
  for (const m of code.matchAll(/(?<![\w.])(dbo|sec)\.(\w+)/gi)) {
    const name = `${m[1]}.${m[2]}`.toLowerCase();
    if (!known.has(name)) out.push(`unknown name ${name}`);
  }

  for (const batch of batches(code)) {
    // A guard counts only for the CREATE it precedes: look back to the last `;` or the last CREATE.
    let previous = 0;
    for (const m of batch.matchAll(CREATES)) {
      const from = Math.max(previous, batch.lastIndexOf(';', m.index) + 1);
      previous = m.index + m[0].length;
      if (!GUARD.test(batch.slice(from, m.index))) out.push(`CREATE ${m[1].replace(/\s+/g, ' ').toUpperCase()} is not guarded`);
    }
  }
  for (const m of code.matchAll(/\bCREATE\s+(?!OR\s+ALTER\b)(PROCEDURE|PROC|FUNCTION|VIEW)\b/gi)) out.push(`${m[1].toUpperCase()} must use CREATE OR ALTER`);

  // A security policy is created only after the same policy was dropped under IF EXISTS.
  const dropped = [...code.matchAll(DROP_POLICY_GUARDED)].map((m) => ({ name: m[1].toLowerCase(), at: m.index }));
  for (const m of code.matchAll(/\bDROP\s+SECURITY\s+POLICY\b/gi)) {
    if (!dropped.some((d) => m.index >= d.at && m.index < d.at + 400 && code.slice(d.at, m.index + m[0].length).match(/DROP\s+SECURITY\s+POLICY$/i))) {
      out.push('DROP SECURITY POLICY must sit inside IF EXISTS');
    }
  }
  for (const m of code.matchAll(/\bCREATE\s+SECURITY\s+POLICY\s+([\w.[\]]+)/gi)) {
    if (!dropped.some((d) => d.name === m[1].toLowerCase() && d.at < m.index)) out.push(`CREATE SECURITY POLICY ${m[1]} needs IF EXISTS ... DROP SECURITY POLICY before it`);
  }

  // No password, login or secret anywhere.
  if (/\bCREATE\s+LOGIN\b/i.test(code)) out.push('CREATE LOGIN is not allowed');
  if (/\bPASSWORD\b/i.test(code)) out.push('PASSWORD is not allowed');
  if (/\bIDENTIFIED\s+BY\b/i.test(code)) out.push('IDENTIFIED BY is not allowed');
  if (/\bSECRET\s*=/i.test(code)) out.push('SECRET = is not allowed');
  if (/\bTRUNCATE\b/i.test(code)) out.push('TRUNCATE is not allowed');
  if (/\bDROP\s+TABLE\b/i.test(code)) out.push('DROP TABLE is not allowed');

  for (const m of code.matchAll(/\bCREATE\s+USER\b[^;]*/gi)) {
    if (!/\bFROM\s+EXTERNAL\s+PROVIDER\b/i.test(m[0])) out.push('CREATE USER must be FROM EXTERNAL PROVIDER');
  }

  // A predicate function is schema-bound and always lets the db_owner members through.
  for (const batch of batches(noComments(sql))) {
    const fn = /\bCREATE\s+(?:OR\s+ALTER\s+)?FUNCTION\s+([\w.[\]]+)/i.exec(batch);
    if (!fn) continue;
    if (!/\bWITH\s+SCHEMABINDING\b/i.test(batch)) out.push(`function ${fn[1]} must be WITH SCHEMABINDING`);
    if (!IS_MEMBER.test(batch)) out.push(`function ${fn[1]} must contain IS_MEMBER('db_owner') = 1`);
  }

  // GRANT, DENY and REVOKE go only to the SG5 roles or the managers group.
  for (const m of code.matchAll(/\b(GRANT|DENY|REVOKE)\b([^;]*)/gi)) {
    if (/^\s+OPTION\b/i.test(m[2]) || /\bWITH\s*$/i.test(code.slice(Math.max(0, m.index - 6), m.index))) continue; // WITH GRANT OPTION
    const to = /[\s\S]*\b(?:TO|FROM)\s+([\w[\]{}, .@-]+?)\s*$/i.exec(m[2]);
    if (!to) {
      out.push(`${m[1].toUpperCase()} has no TO or FROM`);
      continue;
    }
    for (const who of to[1].split(',').map((w) => w.trim().replace(/^\[|\]$/g, ''))) {
      if (!GRANTEES.includes(who)) out.push(`${m[1].toUpperCase()} to ${who} is not allowed: only ${GRANTEES.join(', ')}`);
    }
  }

  // Masks: email(), partial(...) or default() only.
  for (const m of text.matchAll(/\bMASKED\s+WITH\b\s*(\([^)]*\)\s*\)|\([^)]*\))?/gi)) {
    const full = /^MASKED\s+WITH\s*\(\s*FUNCTION\s*=\s*'(email\(\)|default\(\)|partial\([^')]*\))'\s*\)/i.exec(text.slice(m.index));
    if (!full) out.push('MASKED WITH must be FUNCTION = email(), partial(...) or default()');
  }

  // The readable member number goes only after it was encrypted, and only under a COL_LENGTH guard.
  for (const m of text.matchAll(/\bDROP\s+COLUMN\s+member_number\b/gi)) {
    const before = text.slice(0, m.index);
    const stmt = before.slice(Math.max(before.lastIndexOf(';'), before.search(/(^|\n)\s*GO\s*(\n|$)(?![\s\S]*(^|\n)\s*GO\s*(\n|$))/i), 0));
    if (!/\bCOL_LENGTH\s*\(/i.test(stmt)) out.push('member_number may be dropped only under a COL_LENGTH guard');
    if (!/\bUPDATE\b[\s\S]*\bENCRYPTBYKEY\b/i.test(before)) out.push('member_number may be dropped only after the UPDATE that encrypts it');
  }

  if (isCheck) {
    for (const m of code.matchAll(/\b(INSERT|UPDATE|DELETE|MERGE|CREATE|ALTER|DROP|GRANT|DENY)\b/gi)) out.push(`a check file only reads: ${m[1].toUpperCase()}`);
  }
  return out;
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

const bad = (sql: string, isCheck = false) => problems(sql, 'freshmart', isCheck);

describe('security T-SQL lint (fixtures)', () => {
  const GOOD = [
    "IF SCHEMA_ID('sec') IS NULL EXEC('CREATE SCHEMA sec');",
    'GO',
    "IF OBJECT_ID(N'sec.store_managers', N'U') IS NULL CREATE TABLE sec.store_managers (user_upn nvarchar(256) NOT NULL);",
    'GO',
    "IF EXISTS (SELECT 1 FROM sys.security_policies WHERE name = N'store_policy') DROP SECURITY POLICY sec.store_policy;",
    'GO',
    'CREATE OR ALTER FUNCTION sec.fn_store_filter (@store_id int) RETURNS TABLE WITH SCHEMABINDING AS',
    "RETURN (SELECT 1 AS passes WHERE IS_MEMBER('db_owner') = 1 OR EXISTS (SELECT 1 FROM dbo.stores AS s WHERE s.store_id = @store_id));",
    'GO',
    'CREATE SECURITY POLICY sec.store_policy ADD FILTER PREDICATE sec.fn_store_filter(store_id) ON dbo.orders WITH (STATE = ON);',
    "IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'g') CREATE USER [{{MANAGERS_GROUP}}] FROM EXTERNAL PROVIDER;",
    "IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'r') CREATE ROLE store_reader;",
    'GRANT SELECT ON dbo.stores TO store_reader;',
    'DENY SELECT ON dbo.customers TO store_reader;',
    'GRANT SELECT ON SCHEMA::dbo TO [{{MANAGERS_GROUP}}];',
    "ALTER TABLE dbo.customer_contacts ALTER COLUMN email ADD MASKED WITH (FUNCTION = 'email()');",
    "ALTER TABLE dbo.customer_contacts ALTER COLUMN phone ADD MASKED WITH (FUNCTION = 'partial(0,\"XXXXX XXX\",3)');",
    "ALTER TABLE dbo.customer_contacts ALTER COLUMN x ADD MASKED WITH (FUNCTION = 'default()');",
  ].join('\n');

  it('passes a good script', () => {
    expect(bad(GOOD)).toEqual([]);
  });
  it('ignores comments and words inside strings', () => {
    expect(bad("-- TRUNCATE dbo.nothing\nSELECT N'drop table dbo.x, CREATE LOGIN, PASSWORD';")).toEqual([]);
  });

  it.each([
    ['an unknown name', 'SELECT * FROM dbo.reviews;', 'unknown name dbo.reviews'],
    ['an unknown sec name', 'SELECT * FROM sec.region_managers;', 'unknown name sec.region_managers'],
    ['an unguarded table', 'CREATE TABLE sec.store_managers (a int);', 'CREATE TABLE is not guarded'],
    ['an unguarded role', 'CREATE ROLE store_reader;', 'CREATE ROLE is not guarded'],
    ['an unguarded user', 'CREATE USER [x] FROM EXTERNAL PROVIDER;', 'CREATE USER is not guarded'],
    ['an unguarded certificate', "CREATE CERTIFICATE cert_member_numbers WITH SUBJECT = N'x';", 'CREATE CERTIFICATE is not guarded'],
    ['an unguarded symmetric key', 'CREATE SYMMETRIC KEY sk_member_numbers WITH ALGORITHM = AES_256 ENCRYPTION BY CERTIFICATE c;', 'CREATE SYMMETRIC KEY is not guarded'],
    ['an unguarded master key', 'CREATE MASTER KEY;', 'CREATE MASTER KEY is not guarded'],
    ['a guard in an earlier batch only', "IF OBJECT_ID('x') IS NULL PRINT 1;\nGO\nCREATE MASTER KEY;", 'CREATE MASTER KEY is not guarded'],
    ['a plain CREATE FUNCTION', 'CREATE FUNCTION sec.fn_store_filter () RETURNS TABLE WITH SCHEMABINDING AS RETURN (SELECT IS_MEMBER(\'db_owner\') = 1);', 'FUNCTION must use CREATE OR ALTER'],
    [
      'a policy with no drop before it',
      'CREATE SECURITY POLICY sec.store_policy ADD FILTER PREDICATE sec.fn_store_filter(store_id) ON dbo.orders;',
      'CREATE SECURITY POLICY sec.store_policy needs IF EXISTS ... DROP SECURITY POLICY before it',
    ],
    ['a drop that is not under IF EXISTS', 'DROP SECURITY POLICY sec.store_policy;', 'DROP SECURITY POLICY must sit inside IF EXISTS'],
    ['a SQL login', "CREATE LOGIN bob WITH PASSWORD = 'x';", 'CREATE LOGIN is not allowed'],
    ['a password', "IF NOT EXISTS (SELECT 1) CREATE USER x WITH PASSWORD = 'y';", 'PASSWORD is not allowed'],
    ['IDENTIFIED BY', "CREATE CREDENTIAL IDENTIFIED BY 'x';", 'IDENTIFIED BY is not allowed'],
    ['a secret', "WITH IDENTITY = 'x', SECRET = 'abc'", 'SECRET = is not allowed'],
    ['TRUNCATE', 'TRUNCATE TABLE dbo.orders;', 'TRUNCATE is not allowed'],
    ['DROP TABLE', 'DROP TABLE dbo.orders;', 'DROP TABLE is not allowed'],
    ['a user that is not external', "IF NOT EXISTS (SELECT 1) CREATE USER [x] WITHOUT LOGIN;", 'CREATE USER must be FROM EXTERNAL PROVIDER'],
    [
      'a function without SCHEMABINDING',
      "CREATE OR ALTER FUNCTION sec.fn_store_filter () RETURNS TABLE AS RETURN (SELECT 1 AS p WHERE IS_MEMBER('db_owner') = 1);",
      'function sec.fn_store_filter must be WITH SCHEMABINDING',
    ],
    [
      'a function without the db_owner pass',
      'CREATE OR ALTER FUNCTION sec.fn_store_filter () RETURNS TABLE WITH SCHEMABINDING AS RETURN (SELECT 1 AS p);',
      "function sec.fn_store_filter must contain IS_MEMBER('db_owner') = 1",
    ],
    ['a grant to PUBLIC', 'GRANT SELECT ON dbo.stores TO PUBLIC;', 'GRANT to PUBLIC is not allowed: only store_reader, depot_reader, customer_service, {{MANAGERS_GROUP}}'],
    ['a grant to one person', 'GRANT SELECT ON dbo.stores TO [manager.ab@example.com];', 'GRANT to manager.ab@example.com is not allowed: only store_reader, depot_reader, customer_service, {{MANAGERS_GROUP}}'],
    ['a deny to another role', 'DENY SELECT ON dbo.customers TO db_datareader;', 'DENY to db_datareader is not allowed: only store_reader, depot_reader, customer_service, {{MANAGERS_GROUP}}'],
    ['a second grantee in the list', 'GRANT SELECT ON dbo.stores TO store_reader, public;', 'GRANT to public is not allowed: only store_reader, depot_reader, customer_service, {{MANAGERS_GROUP}}'],
    ['a revoke from a person', 'REVOKE SELECT ON dbo.stores FROM [x@y.com];', 'REVOKE to x@y.com is not allowed: only store_reader, depot_reader, customer_service, {{MANAGERS_GROUP}}'],
    ['a random mask', "ALTER TABLE dbo.customer_contacts ALTER COLUMN email ADD MASKED WITH (FUNCTION = 'random(1, 5)');", 'MASKED WITH must be FUNCTION = email(), partial(...) or default()'],
    ['a mask with no function', 'ALTER TABLE dbo.customer_contacts ALTER COLUMN email ADD MASKED WITH;', 'MASKED WITH must be FUNCTION = email(), partial(...) or default()'],
    [
      'a drop of member_number with no guard',
      "UPDATE dbo.customer_contacts SET e = ENCRYPTBYKEY(k, member_number);\nALTER TABLE dbo.customer_contacts DROP COLUMN member_number;",
      'member_number may be dropped only under a COL_LENGTH guard',
    ],
    [
      'a drop of member_number before the encrypt',
      "IF COL_LENGTH(N'dbo.customer_contacts', N'member_number') IS NOT NULL ALTER TABLE dbo.customer_contacts DROP COLUMN member_number;",
      'member_number may be dropped only after the UPDATE that encrypts it',
    ],
  ])('fails %s', (_name, sql, message) => {
    expect(bad(sql)).toContain(message);
  });

  it('passes the drop of member_number after the encrypt and under a guard', () => {
    const sql = [
      "UPDATE dbo.customer_contacts SET member_number_enc = ENCRYPTBYKEY(@key, member_number) WHERE member_number_enc IS NULL;",
      'GO',
      "IF COL_LENGTH(N'dbo.customer_contacts', N'member_number') IS NOT NULL",
      '    ALTER TABLE dbo.customer_contacts DROP COLUMN member_number;',
    ].join('\n');
    expect(bad(sql)).toEqual([]);
  });
  it('accepts a drop with the guard in the same batch even without a semicolon between', () => {
    const sql = "UPDATE t SET e = ENCRYPTBYKEY(k, member_number);\nGO\nIF COL_LENGTH(N'dbo.t', N'member_number') IS NOT NULL AND NOT EXISTS (SELECT 1) ALTER TABLE dbo.customer_contacts DROP COLUMN member_number;";
    expect(bad(sql)).toEqual([]);
  });
  it('a check file may only read', () => {
    expect(bad('SELECT 1 FROM dbo.stores;', true)).toEqual([]);
    for (const w of ['INSERT', 'UPDATE', 'DELETE', 'MERGE', 'CREATE', 'ALTER', 'DROP', 'GRANT', 'DENY']) {
      expect(bad(`${w} x;`, true)).toContain(`a check file only reads: ${w}`);
    }
  });
  it('knows the SwiftShip names and rejects FreshMart names there', () => {
    expect(problems('SELECT * FROM sec.depot_managers;', 'swiftship')).toEqual([]);
    expect(problems('SELECT * FROM sec.store_managers;', 'swiftship')).toEqual(['unknown name sec.store_managers']);
  });
});

describe.each(['freshmart', 'swiftship'] as Company[])('%s m13-security SQL', (company) => {
  const files = [
    ...walk(join(REF, company, 'm13-security')),
    ...walk(join(REF, company, 'stages')).filter((f) => /[\\/]m13-security[\\/]/.test(f)),
  ].filter((f) => f.endsWith('.sql'));

  it('has the scripts', () => {
    expect(files.length).toBeGreaterThanOrEqual(10);
  });
  it('every script passes the lint', () => {
    const found = files.flatMap((f) =>
      problems(readFileSync(f, 'utf8'), company, /[\\/]sql[\\/]checks[\\/]/.test(f)).map((p) => `${relative(REF, f)}: ${p}`),
    );
    expect(found).toEqual([]);
  });
});

describe('FreshMart security scripts use the values of m13-expected.json', () => {
  const expected = JSON.parse(readFileSync(join(SITE, 'public', 'datasets', 'm13-expected.json'), 'utf8')).freshmart;
  const read = (f: string) => readFileSync(join(REF, 'freshmart', 'm13-security', 'sql', f), 'utf8');

  it('the test region is in the row-security script and its check', () => {
    expect(read('18-row-security.sql')).toContain(`N'${expected.test_region}'`);
    expect(read('checks/18-rows.sql')).toContain(`N'${expected.test_region}'`);
  });
  it('the masks give the masked examples', () => {
    const sql = read('19-masks.sql');
    expect(sql).toContain("FUNCTION = 'email()'");
    const partial = /partial\((\d+),"([^"]*)",(\d+)\)/.exec(sql)!;
    const [, prefix, padding, suffix] = partial;
    const { phone, masked_phone, email, masked_email } = expected.contacts.example;
    expect(phone.slice(0, Number(prefix)) + padding + (Number(suffix) ? phone.slice(-Number(suffix)) : '')).toBe(masked_phone);
    // email(): the first letter, then XXX@XXXX.com
    expect(email[0] + 'XXX@XXXX.com').toBe(masked_email);
  });
  it('the contacts table matches the seed columns', () => {
    const table = read('19-contacts-table.sql');
    for (const column of ['customer_id', 'email', 'phone', 'date_of_birth', 'member_number']) expect(table).toContain(column);
    expect(readFileSync(join(SITE, 'public', 'datasets', 'freshmart', 'sql', 'm13', 'customer_contacts.sql'), 'utf8')).toContain(
      'AS v (customer_id, email, phone, date_of_birth, member_number)',
    );
  });
});

describe('SwiftShip security scripts use the values of m13-expected.json', () => {
  const expected = JSON.parse(readFileSync(join(SITE, 'public', 'datasets', 'm13-expected.json'), 'utf8')).swiftship;
  const read = (f: string) => readFileSync(join(REF, 'swiftship', 'm13-security', 'sql', f), 'utf8');

  it('the test area is in the row-security script and its check', () => {
    expect(read('18-row-security.sql')).toContain(`N'${expected.test_area}'`);
    expect(read('checks/18-rows.sql')).toContain(`N'${expected.test_area}'`);
  });
  it('the masks give the masked examples', () => {
    const sql = read('19-masks.sql');
    expect(sql).toContain("FUNCTION = 'email()'");
    const [, prefix, padding, suffix] = /partial\((\d+),"([^"]*)",(\d+)\)/.exec(sql)!;
    const { phone, masked_phone, email, masked_email } = expected.contacts.example;
    expect(phone.slice(0, Number(prefix)) + padding + (Number(suffix) ? phone.slice(-Number(suffix)) : '')).toBe(masked_phone);
    expect(email[0] + 'XXX@XXXX.com').toBe(masked_email);
  });
  it('the contacts table matches the seed columns', () => {
    const table = read('19-contacts-table.sql');
    for (const column of ['customer_id', 'email', 'phone', 'date_of_birth', 'member_number']) expect(table).toContain(column);
    expect(readFileSync(join(SITE, 'public', 'datasets', 'swiftship', 'sql', 'm13', 'customer_contacts.sql'), 'utf8')).toContain(
      'AS v (customer_id, email, phone, date_of_birth, member_number)',
    );
  });
});
