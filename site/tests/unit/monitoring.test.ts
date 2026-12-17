import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

/**
 * Monitoring and tuning code is tested code (Plan 16 Task 2).
 * FreshMart reference: evaluation/reference/freshmart/m15-monitoring/ (sql, scripts, kql, nb_table_health, warehouse),
 * the rewritten procedure in m05-source-db/, its unit test in m14-cicd/sql-tests/unit/ and the model fix in m10-semantic-model/.
 * SwiftShip answers (Task 3) join the same rules. Each rule is a function that returns problems, with fixtures that fail.
 */

const ROOT = join(__dirname, '..', '..', '..');
const REF = join(ROOT, 'evaluation', 'reference');
const FM = join(REF, 'freshmart');
const M15 = join(FM, 'm15-monitoring');
const expected = JSON.parse(readFileSync(join(ROOT, 'site', 'public', 'datasets', 'm15-expected.json'), 'utf8'));

const read = (f: string) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}
const files = (folder: string, ext: string) => walk(join(M15, folder)).filter((f) => f.endsWith(ext)).sort();

/** SQL without comments; with `strings` false the text inside quotes is emptied too. */
const code = (sql: string, strings = true) =>
  sql.replace(/(N?'(?:[^']|'')*')|--[^\n]*|\/\*[\s\S]*?\*\//g, (_m, s) => (s === undefined ? ' ' : strings ? s : "''"));
/** Whitespace squashed, comments out: two texts that differ only in layout compare equal. */
const squash = (text: string) => code(text).replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- Azure SQL concurrency and tuning scripts

const READ_ONLY = /^(02|03|04|05|06)-/; // plus 26- in warehouse/
const ONLY_EXEC = /^dbo\.usp_top_customers_by_region\b/i;

/** The Review Focus rules for every file under m15-monitoring/sql/. */
/** `pennyChange` is the one change 08-window-a.sql may make: FreshMart adds 0.01 to a price, SwiftShip adds 1 to a distance in km. */
function sqlProblems(name: string, sql: string, pennyChange = '0\\.01'): string[] {
  const c = code(sql, false);
  const problems: string[] = [];
  const add = (re: RegExp, message: string) => {
    if (re.test(c)) problems.push(message);
  };
  add(/\bCOMMIT\b/i, 'a demo never commits');
  add(/\bKILL\b/i, 'a demo never uses KILL: end the blocker with ROLLBACK in its own window');
  add(/\bREAD_COMMITTED_SNAPSHOT\s+OFF\b/i, 'row versioning stays on');
  add(/\bAUTOMATIC_TUNING\b[\s\S]{0,120}?\bCREATE_INDEX\s*=\s*ON\b/i, 'automatic index creation stays off');
  add(/\bALTER\s+PROC(EDURE)?\b/i, 'no ALTER PROCEDURE outside the project');
  add(/\bCREATE\s+(UNIQUE\s+)?(CLUSTERED\s+|NONCLUSTERED\s+)?(COLUMNSTORE\s+)?INDEX\b/i, 'no CREATE INDEX outside the project');
  add(/\b(TRUNCATE|DROP\s+TABLE)\b/i, 'never TRUNCATE or DROP TABLE');

  const begin = c.search(/\bBEGIN\s+TRAN(SACTION)?\b/i);
  const rollback = c.toUpperCase().lastIndexOf('ROLLBACK');
  const tableVariableFile = name.startsWith('06-same-answer');
  for (const m of c.matchAll(/\b(UPDATE|INSERT|DELETE|MERGE)\b/gi)) {
    const rest = c.slice(m.index! + m[0].length);
    if (tableVariableFile && /^\s+INTO\s+@/i.test(rest)) continue;
    if (begin < 0 || m.index! < begin || rollback < m.index!) problems.push(`${m[1].toUpperCase()} outside BEGIN TRAN ... ROLLBACK`);
    if (/^(INSERT|DELETE|MERGE)$/i.test(m[1])) problems.push(`${m[1].toUpperCase()} in a demo: only no-op updates are allowed`);
  }
  for (const m of c.matchAll(/\bUPDATE\s+[\w.]+\s+SET\s+(\w+)\s*=\s*([^;]*?)\s*(?:WHERE|;|$)/gi)) {
    const same = new RegExp(`^${m[1]}$`, 'i').test(m[2].trim());
    const penny = name === '08-window-a.sql' && new RegExp(`^${m[1]}\\s*\\+\\s*${pennyChange}$`, 'i').test(m[2].trim());
    if (!same && !penny) problems.push(`UPDATE sets ${m[1]} to something other than itself`);
  }
  return problems;
}

/** Files that only read: no write, no DDL, no EXEC except the report procedure. */
function readOnlyProblems(sql: string, allowTableVariable = false, onlyExec: RegExp = ONLY_EXEC): string[] {
  const c = code(sql, false);
  const problems: string[] = [];
  for (const m of c.matchAll(/\b(INSERT|UPDATE|DELETE|MERGE|ALTER|CREATE|DROP|TRUNCATE)\b(\s+INTO\s+@)?/gi)) {
    if (allowTableVariable && m[1].toUpperCase() === 'INSERT' && m[2]) continue;
    problems.push(`${m[1].toUpperCase()} in a read-only file`);
  }
  for (const m of c.matchAll(/\bEXEC(?:UTE)?\s+([\w.@]+)/gi)) {
    if (!onlyExec.test(m[1])) problems.push(`EXEC ${m[1]} in a read-only file`);
  }
  return problems;
}

/** The window scripts end each window with a check that no transaction is left open. */
function windowProblems(name: string, sql: string): string[] {
  const c = code(sql, false);
  const problems: string[] = [];
  if (!/IF\s+@@TRANCOUNT\s*>\s*0\s+ROLLBACK\b/i.test(c)) problems.push('no IF @@TRANCOUNT > 0 ROLLBACK');
  if (!/SELECT\s+@@TRANCOUNT\b/i.test(c)) problems.push('no SELECT @@TRANCOUNT check');
  if ((/-window-b/.test(name) || /^10-window/.test(name)) && /\bWITH\s*\(\s*READCOMMITTEDLOCK|\bUPDATE\b/i.test(c) && !/\bSET\s+LOCK_TIMEOUT\s+\d+/i.test(c)) {
    problems.push('a window that waits needs SET LOCK_TIMEOUT so the wait cannot last for ever');
  }
  return problems;
}

/** Every CREATE EVENT SESSION has a matching DROP EVENT SESSION in the same folder. */
function eventSessionProblems(sqlFiles: Record<string, string>): string[] {
  const problems: string[] = [];
  const creates = Object.entries(sqlFiles).flatMap(([f, s]) => [...code(s).matchAll(/\bCREATE\s+EVENT\s+SESSION\s+(\w+)\s+ON\s+(\w+)/gi)].map((m) => ({ f, name: m[1], on: m[2], sql: code(s) })));
  const drops = Object.values(sqlFiles).flatMap((s) => [...code(s).matchAll(/\bDROP\s+EVENT\s+SESSION\s+(\w+)/gi)].map((m) => m[1].toLowerCase()));
  for (const c of creates) {
    if (!/^DATABASE$/i.test(c.on)) problems.push(`${c.f}: the session must be ON DATABASE`);
    if (!/database_xml_deadlock_report/.test(c.sql)) problems.push(`${c.f}: it must record database_xml_deadlock_report`);
    if (!/package0\.ring_buffer/.test(c.sql)) problems.push(`${c.f}: it must write to package0.ring_buffer`);
    if (!/STARTUP_STATE\s*=\s*OFF/i.test(c.sql)) problems.push(`${c.f}: STARTUP_STATE must be OFF`);
    if (!drops.includes(c.name.toLowerCase())) problems.push(`${c.f}: no DROP EVENT SESSION ${c.name} file`);
  }
  return problems;
}

/** True when any SELECT list, at any depth, holds a bracketed SELECT: a subquery run once per outer row. */
function hasCorrelatedSubquery(sql: string): boolean {
  const c = code(sql);
  for (const select of c.matchAll(/\bSELECT\b/gi)) {
    let depth = 0;
    let end = c.length;
    for (let i = select.index! + 6; i < c.length; i++) {
      if (c[i] === '(') depth++;
      else if (c[i] === ')' && --depth < 0) {
        end = i;
        break;
      } else if (depth === 0 && /^FROM\b/i.test(c.slice(i, i + 5)) && /\W/.test(c[i - 1] ?? ' ')) {
        end = i;
        break;
      }
    }
    if (/\(\s*SELECT\b/i.test(c.slice(select.index! + 6, end))) return true;
  }
  return false;
}

/** The text between `SET NOCOUNT ON;` and the final `END;` of the procedure. */
function procedureBody(sql: string): string {
  const c = code(sql);
  const start = c.search(/\bSET\s+NOCOUNT\s+ON\s*;/i);
  const m = /\bSET\s+NOCOUNT\s+ON\s*;/i.exec(c);
  const end = c.lastIndexOf('END');
  return start < 0 || !m ? '' : c.slice(start + m[0].length, end);
}
/** The rewrite file after its DECLARE lines. */
function rewriteBody(sql: string): string {
  return code(sql).replace(/\bDECLARE\s+@\w+\s+[\w()]+\s*=\s*[^;]+;/gi, ' ');
}

describe('concurrency script rules (fixtures)', () => {
  const GOOD = 'BEGIN TRAN;\nUPDATE dbo.products SET unit_price = unit_price WHERE product_id = 1;\nIF @@TRANCOUNT > 0 ROLLBACK TRAN;\nSELECT @@TRANCOUNT;\n';
  it('passes a rolled-back no-op update, and the one penny change in 08-window-a.sql only', () => {
    expect(sqlProblems('09-window-a.sql', GOOD)).toEqual([]);
    const penny = GOOD.replace('unit_price = unit_price', 'unit_price = unit_price + 0.01');
    expect(sqlProblems('08-window-a.sql', penny)).toEqual([]);
    expect(sqlProblems('09-window-a.sql', penny).join()).toContain('something other than itself');
  });
  it.each([
    ['a COMMIT', GOOD.replace('IF @@TRANCOUNT > 0 ROLLBACK TRAN;', 'COMMIT;\nROLLBACK;'), 'never commits'],
    ['a KILL', GOOD + 'KILL 55;', 'never uses KILL'],
    ['an update with no transaction', 'UPDATE dbo.products SET unit_price = unit_price WHERE product_id = 1;\nROLLBACK;', 'outside BEGIN TRAN'],
    ['an update with no rollback', 'BEGIN TRAN;\nUPDATE dbo.products SET unit_price = unit_price WHERE product_id = 1;', 'outside BEGIN TRAN'],
    ['a real change', GOOD.replace('unit_price = unit_price', 'unit_price = 9.99'), 'something other than itself'],
    ['a delete', 'BEGIN TRAN;\nDELETE FROM dbo.products;\nROLLBACK;', 'only no-op updates'],
    ['row versioning turned off', 'ALTER DATABASE CURRENT SET READ_COMMITTED_SNAPSHOT OFF;', 'row versioning stays on'],
    ['automatic index tuning', 'ALTER DATABASE CURRENT SET AUTOMATIC_TUNING (CREATE_INDEX = ON);', 'automatic index creation'],
    ['an ALTER PROCEDURE', 'ALTER PROCEDURE dbo.usp_top_customers_by_region AS SELECT 1;', 'no ALTER PROCEDURE'],
    ['a CREATE INDEX', 'CREATE NONCLUSTERED INDEX ix_x ON dbo.orders (store_id);', 'no CREATE INDEX'],
    ['a TRUNCATE', 'TRUNCATE TABLE dbo.orders;', 'never TRUNCATE'],
  ])('rejects %s', (_name, sql, message) => {
    expect(sqlProblems('09-window-a.sql', sql).join(), sql).toContain(message);
  });
  it('ignores a COMMIT or UPDATE that is only in a comment or a string', () => {
    expect(sqlProblems('09-window-a.sql', GOOD + "-- COMMIT and UPDATE here are words\nSELECT 'KILL';")).toEqual([]);
  });
  it('windows: need the TRANCOUNT ending, and a waiting window needs a lock timeout', () => {
    expect(windowProblems('09-window-b.sql', 'SET LOCK_TIMEOUT 1000;\nBEGIN TRAN;\nUPDATE dbo.products SET unit_price = unit_price;\nIF @@TRANCOUNT > 0 ROLLBACK TRAN;\nSELECT @@TRANCOUNT;')).toEqual([]);
    expect(windowProblems('09-window-b.sql', 'BEGIN TRAN;\nUPDATE dbo.products SET unit_price = unit_price;\nROLLBACK;').join()).toContain('no SELECT @@TRANCOUNT');
    expect(windowProblems('09-window-b.sql', 'BEGIN TRAN;\nUPDATE dbo.products SET unit_price = unit_price;\nIF @@TRANCOUNT > 0 ROLLBACK TRAN;\nSELECT @@TRANCOUNT;').join()).toContain('LOCK_TIMEOUT');
  });
  it('event session: ON DATABASE, deadlock report, ring buffer, off at start, and a drop file', () => {
    const create = 'CREATE EVENT SESSION deadlocks ON DATABASE ADD EVENT sqlserver.database_xml_deadlock_report ADD TARGET package0.ring_buffer WITH (STARTUP_STATE = OFF);';
    const drop = 'DROP EVENT SESSION deadlocks ON DATABASE;';
    expect(eventSessionProblems({ a: create, b: drop })).toEqual([]);
    expect(eventSessionProblems({ a: create }).join()).toContain('no DROP EVENT SESSION deadlocks');
    expect(eventSessionProblems({ a: create.replace('ON DATABASE', 'ON SERVER'), b: drop }).join()).toContain('ON DATABASE');
    expect(eventSessionProblems({ a: create.replace('STARTUP_STATE = OFF', 'STARTUP_STATE = ON'), b: drop }).join()).toContain('STARTUP_STATE');
    expect(eventSessionProblems({ a: create.replace('package0.ring_buffer', 'package0.event_file'), b: drop }).join()).toContain('ring_buffer');
  });
});

describe('read-only script rules (fixtures)', () => {
  it('passes a SELECT, the report call and a table variable fill in the compare file only', () => {
    expect(readOnlyProblems('SET STATISTICS IO ON;\nEXEC dbo.usp_top_customers_by_region @region = N\'North\';\nSELECT 1;')).toEqual([]);
    expect(readOnlyProblems('DECLARE @t TABLE (a int);\nINSERT INTO @t EXEC dbo.usp_top_customers_by_region @region = N\'North\';', true)).toEqual([]);
  });
  it.each([
    ['an insert', 'INSERT INTO dbo.orders (order_id) VALUES (1);'],
    ['an update', 'UPDATE dbo.products SET unit_price = unit_price;'],
    ['a create', 'CREATE VIEW dbo.v AS SELECT 1 AS x;'],
    ['a drop', 'DROP VIEW dbo.v;'],
    ['another EXEC', 'EXEC sp_who2;'],
  ])('rejects %s', (_name, sql) => {
    expect(readOnlyProblems(sql).length, sql).toBeGreaterThan(0);
  });
  it('a table variable fill is not allowed in a file that is not the compare file', () => {
    expect(readOnlyProblems('DECLARE @t TABLE (a int);\nINSERT INTO @t SELECT 1;').length).toBeGreaterThan(0);
  });
});

describe('rewrite rules (fixtures)', () => {
  const OLD = readFileSync(join(FM, 'stages', 'M05-L15', 'Procedures', 'usp_top_customers_by_region.sql'), 'utf8');
  it('sees the subquery in the SELECT list of the old procedure and not in the rewrite', () => {
    expect(hasCorrelatedSubquery(OLD)).toBe(true);
    expect(hasCorrelatedSubquery('SELECT c.customer_id, SUM(l.quantity) AS q FROM dbo.customers AS c JOIN dbo.orders AS o ON o.customer_id = c.customer_id GROUP BY c.customer_id')).toBe(false);
    expect(hasCorrelatedSubquery('SELECT c.customer_id, (SELECT COUNT(*) FROM dbo.orders AS o WHERE o.customer_id = c.customer_id) AS n FROM dbo.customers AS c')).toBe(true);
  });
  it('a subquery in the WHERE clause is not a correlated subquery in the SELECT list', () => {
    expect(hasCorrelatedSubquery('SELECT c.customer_id FROM dbo.customers AS c WHERE c.customer_id IN (SELECT customer_id FROM dbo.orders)')).toBe(false);
  });
});

describe('FreshMart M15 Azure SQL scripts', () => {
  const sqlDir = join(M15, 'sql');
  const sql = files('sql', '.sql');
  const names = sql.map((f) => basename(f));

  it('has exactly the course files', () => {
    expect(names).toEqual([
      '02-config.sql', '03-plan.sql', '04-missing-indexes.sql', '04-top-queries.sql', '05-query-store.sql', '05-tuning-recommendations.sql',
      '06-same-answer.sql', '06-top-customers-rewrite.sql',
      '08-check-isolation.sql', '08-window-a.sql', '08-window-b-snapshot.sql', '08-window-b.sql',
      '09-find-blocking.sql', '09-window-a.sql', '09-window-b.sql',
      '10-deadlock-session.sql', '10-drop-session.sql', '10-read-deadlocks.sql', '10-window-a.sql', '10-window-b.sql',
    ]);
  });
  it('every file follows the concurrency and tuning rules', () => {
    for (const f of sql) expect(sqlProblems(basename(f), read(f)), basename(f)).toEqual([]);
  });
  it('the diagnosis files only read', () => {
    for (const f of sql.filter((f) => READ_ONLY.test(basename(f)))) {
      expect(readOnlyProblems(read(f), basename(f) === '06-same-answer.sql'), basename(f)).toEqual([]);
    }
    for (const f of ['08-check-isolation.sql', '09-find-blocking.sql', '10-read-deadlocks.sql']) expect(readOnlyProblems(read(join(sqlDir, f))), f).toEqual([]);
  });
  it('each window file rolls back, checks @@TRANCOUNT and, where it waits, sets a lock timeout', () => {
    for (const f of sql.filter((f) => /^(08|09|10)-window/.test(basename(f)))) expect(windowProblems(basename(f), read(f)), basename(f)).toEqual([]);
  });
  it('the only value change is 0.01 in 08-window-a.sql, on product_a', () => {
    const a = read(join(sqlDir, '08-window-a.sql'));
    expect(a).toContain(`SET unit_price = unit_price + 0.01 WHERE product_id = ${expected.freshmart.concurrency.product_a};`);
    const others = sql.filter((f) => basename(f) !== '08-window-a.sql').map((f) => code(read(f))).join('\n');
    expect(others).not.toMatch(/\+\s*0\.01/);
  });
  it('the demos touch the two fixed products of m15-expected.json, in opposite order in L12', () => {
    const { product_a: a, product_b: b } = expected.freshmart.concurrency;
    const order = (f: string) => [...code(read(join(sqlDir, f))).matchAll(/product_id = (\d+)/g)].map((m) => Number(m[1]));
    expect(order('10-window-a.sql')).toEqual([a, b]);
    expect(order('10-window-b.sql')).toEqual([b, a]);
    for (const f of ['09-window-a.sql', '09-window-b.sql']) expect(order(f)).toEqual([a]);
  });
  it('the isolation file reads the two settings L09 names', () => {
    const c = read(join(sqlDir, '08-check-isolation.sql'));
    expect(c).toContain('is_read_committed_snapshot_on');
    expect(c).toContain('snapshot_isolation_state_desc');
  });
  it('the deadlock session has a drop file', () => {
    expect(eventSessionProblems(Object.fromEntries(sql.map((f) => [basename(f), read(f)])))).toEqual([]);
    expect(read(join(sqlDir, '10-deadlock-session.sql'))).toMatch(/CREATE EVENT SESSION deadlocks ON DATABASE/);
  });
  it('the config file reads the four things of MO3 and the plan file turns on STATISTICS IO', () => {
    const c = read(join(sqlDir, '02-config.sql'));
    for (const w of ['ServiceObjective', 'sys.dm_user_db_resource_governance', 'sys.database_scoped_configurations', 'sys.dm_db_resource_stats']) expect(c).toContain(w);
    expect(read(join(sqlDir, '03-plan.sql'))).toContain('SET STATISTICS IO, TIME ON;');
    expect(read(join(sqlDir, '03-plan.sql'))).toContain(`@region = N'${expected.freshmart.top_customers.region}', @top_n = ${expected.freshmart.top_customers.top_n}`);
  });
  it('the DMV files read the plan cache, the missing index views, Query Store and the tuning advisor', () => {
    for (const [f, words] of [
      ['04-top-queries.sql', ['sys.dm_exec_query_stats', 'sys.dm_exec_sql_text', 'total_logical_reads']],
      ['04-missing-indexes.sql', ['sys.dm_db_missing_index_details', 'sys.dm_db_missing_index_groups', 'sys.dm_db_missing_index_group_stats']],
      ['05-query-store.sql', ['sys.database_query_store_options', 'sys.query_store_query_text', 'sys.query_store_query', 'sys.query_store_plan', 'sys.query_store_runtime_stats']],
      ['05-tuning-recommendations.sql', ['sys.dm_db_tuning_recommendations']],
      ['09-find-blocking.sql', ['blocking_session_id', 'wait_type', 'sys.dm_tran_locks', 'sys.dm_exec_input_buffer']],
    ] as const) {
      for (const w of words) expect(read(join(sqlDir, f)), `${f} ${w}`).toContain(w);
    }
  });
});

describe('the rewritten procedure and its tests', () => {
  const proc = read(join(FM, 'm05-source-db', 'Procedures', 'usp_top_customers_by_region.sql'));
  const rewrite = read(join(M15, 'sql', '06-top-customers-rewrite.sql'));
  const same = read(join(M15, 'sql', '06-same-answer.sql'));

  it('is set-based: no subquery in the SELECT list, still calls dbo.fn_line_total, one GROUP BY', () => {
    expect(hasCorrelatedSubquery(proc)).toBe(false);
    expect(code(proc)).toContain('dbo.fn_line_total(');
    expect(code(proc).match(/\bGROUP\s+BY\b/gi)).toHaveLength(1);
  });
  it('keeps the name, the parameters and the columns of the old procedure', () => {
    const c = code(proc);
    expect(c).toMatch(/CREATE\s+PROCEDURE\s+dbo\.usp_top_customers_by_region\s+@region\s+nvarchar\(20\),\s+@top_n\s+int\s*=\s*5\s+AS/i);
    expect(c).toMatch(/SELECT\s+TOP\s*\(@top_n\)\s+c\.customer_id,\s+c\.first_name,\s+SUM\(dbo\.fn_line_total\(l\.quantity,\s*l\.unit_price\)\)\s+AS\s+total_spent/i);
  });
  it('adds no index and no new object (the objects test is unchanged)', () => {
    expect(code(proc)).not.toMatch(/\bINDEX\b/i);
    expect(existsSync(join(FM, 'm05-source-db', 'Indexes', 'ix_orders_customer_id.sql'))).toBe(false); // the existing index lives in orders.sql
  });
  it('the body after SET NOCOUNT ON equals the ad hoc query of L06 (parameters become variables)', () => {
    expect(squash(procedureBody(proc))).toBe(squash(rewriteBody(rewrite)));
  });
  it('the compare file runs the same query, and compares in both directions with EXCEPT', () => {
    expect(squash(same)).toContain(squash(rewriteBody(rewrite)));
    expect((code(same).match(/\bEXCEPT\b/gi) ?? []).length).toBe(2);
  });
  it('the ad hoc query uses the region and the top number of m15-expected.json', () => {
    const t = expected.freshmart.top_customers;
    for (const text of [rewrite, same]) {
      expect(text).toContain(`DECLARE @region nvarchar(20) = N'${t.region}';`);
      expect(text).toMatch(new RegExp(`DECLARE @top_n\\s+int = ${t.top_n};`));
    }
  });
  it('the old text is kept as the stage snapshot of M05-L15 and is the correlated version', () => {
    const old = join(FM, 'stages', 'M05-L15', 'Procedures', 'usp_top_customers_by_region.sql');
    expect(hasCorrelatedSubquery(read(old))).toBe(true);
    expect(code(read(old))).toContain('dbo.fn_line_total(');
  });

  const unit = read(join(FM, 'm14-cicd', 'sql-tests', 'unit', '06-top-customers-same-answer.sql'));
  it('the unit test follows CD6: THROW 50100, BEGIN TRAN first, ends with ROLLBACK, no COMMIT', () => {
    const c = code(unit, false);
    expect(c).toMatch(/\bTHROW\s+50100\b/);
    expect(c.search(/\bBEGIN\s+TRAN/i)).toBeLessThan(c.search(/\bEXEC\b/i));
    expect(c).toMatch(/\bROLLBACK\s*;\s*$/);
    expect(c).not.toMatch(/\bCOMMIT\b/i);
  });
  it('the unit test uses the inputs of m15-expected.json and reads every price from dbo.products', () => {
    const u = expected.freshmart.unit_test;
    expect(unit).toContain(`customer_id = ${u.customer_id}`);
    expect(unit).toContain(`VALUES (${u.customer_id}, `);
    for (const [i, line] of u.lines.entries()) {
      expect(unit).toContain(`SELECT unit_price FROM dbo.products WHERE product_id = ${line.product_id}`);
      expect(unit).toContain(`(@order_${'ab'[i]}, 1, ${line.product_id}, ${line.quantity}, @price_${line.product_id})`);
      expect(unit).toContain(`dbo.fn_line_total(${line.quantity}, @price_${line.product_id})`);
    }
    expect(unit.match(new RegExp(`VALUES \\(@order_[ab], ${u.store_id}, ${u.customer_id},`, 'g'))).toHaveLength(2);
    expect(code(unit, false)).not.toMatch(/unit_price\s*(=|<>|<|>)\s*\d/);
    expect(unit).toContain('@region = N\'North\'');
  });
});

// ---------------------------------------------------------------- PowerShell

const scriptCode = (text: string) => text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
const CATEGORIES = ['Errors', 'Deadlocks', 'Blocks', 'Timeouts', 'QueryStoreRuntimeStatistics', 'QueryStoreWaitStatistics'];

function sendProblems(text: string): string[] {
  const c = scriptCode(text);
  const problems: string[] = [];
  const count = (re: RegExp) => (c.match(re) ?? []).length;
  if (count(/az monitor log-analytics workspace create\b/g) !== 1) problems.push('must make exactly one workspace');
  if (count(/az monitor diagnostic-settings create\b/g) !== 1) problems.push('must make exactly one diagnostic setting');
  if (!/az monitor log-analytics workspace show\b[^\n]*--query id/.test(c)) problems.push('the workspace must be looked up with show --query id');
  if (!/az sql db show\b[^\n]*--query id/.test(c)) problems.push('the database id must come from show --query id');
  const guard = (show: string, create: string) => c.search(new RegExp(show)) >= 0 && c.search(new RegExp(show)) < c.search(new RegExp(create));
  if (!guard('az monitor log-analytics workspace show', 'az monitor log-analytics workspace create')) problems.push('the workspace is made without looking first');
  if (!guard('az monitor diagnostic-settings show', 'az monitor diagnostic-settings create')) problems.push('the setting is made without looking first');
  const listed = [...c.matchAll(/@\(([^)]*Errors[^)]*)\)/g)][0]?.[1].match(/"(\w+)"/g)?.map((s) => s.replace(/"/g, ''));
  if (JSON.stringify(listed) !== JSON.stringify(CATEGORIES)) problems.push(`the categories must be ${CATEGORIES.join(', ')}`);
  if (!/"category":"Basic"/.test(c)) problems.push('the Basic metric is missing');
  if (/--retention-time\s+(?!30\b)\d+/.test(c) || !/--retention-time 30\b/.test(c)) problems.push('retention is 30 days');
  if (/get-shared-keys|--storage-account|-AccountKey|primarySharedKey|--event-hub|--export-to-resource-specific|--force/i.test(c)) problems.push('uses a key, a second destination or --force');
  return problems;
}
function stopProblems(text: string, sendText: string): string[] {
  const c = scriptCode(text);
  const problems: string[] = [];
  const count = (re: RegExp) => (c.match(re) ?? []).length;
  if (count(/az monitor diagnostic-settings delete\b/g) !== 1) problems.push('must delete exactly one diagnostic setting');
  if (count(/az monitor log-analytics workspace delete\b/g) !== 1) problems.push('must delete exactly one workspace');
  if (c.search(/diagnostic-settings delete/) > c.search(/workspace delete/)) problems.push('the setting goes before the workspace');
  if (!/workspace delete[^\n]*--yes/.test(c)) problems.push('the delete must not ask');
  if (/--force|purge/i.test(c)) problems.push('a plain delete only (soft delete): no --force, no purge');
  const params = (t: string) => [...scriptCode(t).matchAll(/\$(\w+)\s*(?:=\s*"[^"]*")?\s*[,)]/g)].map((m) => m[1]).filter((p) => /^[A-Z]/.test(p));
  const defaultName = (t: string) => t.match(/\$SettingName\s*=\s*"([^"]+)"/)?.[1];
  if (defaultName(text) !== defaultName(sendText)) problems.push('the setting name differs from 11-send-logs.ps1');
  if (JSON.stringify(params(text).slice(0, 4)) !== JSON.stringify(params(sendText).slice(0, 4))) problems.push('the parameters differ from 11-send-logs.ps1');
  if (/get-shared-keys|-AccountKey|primarySharedKey/i.test(c)) problems.push('uses a key');
  return problems;
}

describe('Log Analytics scripts (fixtures)', () => {
  const send = read(join(M15, 'scripts', '11-send-logs.ps1'));
  const stop = read(join(M15, 'scripts', '12-stop-logs.ps1'));

  it('the real scripts pass', () => {
    expect(sendProblems(send)).toEqual([]);
    expect(stopProblems(stop, send)).toEqual([]);
  });
  it.each([
    ['a second workspace', send.replace('$found = az', 'az monitor log-analytics workspace create --workspace-name x\n$found = az'), 'exactly one workspace'],
    ['an unguarded setting', send.replace(/az monitor diagnostic-settings show/g, 'az monitor diagnostic-setting list'), 'without looking first'],
    ['a missing category', send.replace('"Timeouts", ', ''), 'the categories must be'],
    ['a shared key', send + '\naz monitor log-analytics workspace get-shared-keys', 'a key'],
    ['a storage account destination', send.replace('--workspace $workspaceId', '--storage-account st1'), 'second destination'],
    ['a longer retention', send.replace('--retention-time 30', '--retention-time 730'), 'retention is 30 days'],
  ])('send script: rejects %s', (_name, text, message) => {
    expect(sendProblems(text).join(), text.slice(0, 40)).toContain(message);
  });
  it.each([
    ['no setting delete', stop.replace('diagnostic-settings delete', 'diagnostic-settings show'), 'exactly one diagnostic setting'],
    ['no workspace delete', stop.replace('workspace delete', 'workspace show'), 'exactly one workspace'],
    ['a forced delete', stop.replace('--yes', '--yes --force true'), 'no --force'],
    ['a different setting name', stop.replace('"diag-to-log"', '"other"'), 'setting name differs'],
    ['the workspace first', stop.replace('diagnostic-settings delete', 'TEMP').replace('workspace delete', 'diagnostic-settings delete').replace('TEMP', 'workspace delete'), 'the setting goes before'],
  ])('stop script: rejects %s', (_name, text, message) => {
    expect(stopProblems(text, send).join()).toContain(message);
  });
  it('the scripts make the names the lessons give: diag-to-log, 30 days, resource ids and no key', () => {
    expect(send).toContain('"diag-to-log"');
    expect(send).toContain('--retention-time 30');
    expect(scriptCode(send)).not.toMatch(/primarySharedKey|get-shared-keys/i);
  });
});

// ---------------------------------------------------------------- KQL

const stripKql = (text: string) => text.replace(/\r\n/g, '\n').replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\/\/[^\n]*/g, (_m, str) => str ?? '');
const commandLines = (text: string) => stripKql(text).split('\n').map((l) => l.trim()).filter((l) => l.startsWith('.'));

const EVENTHOUSE_COMMANDS = [
  /^\.create-or-alter\s+function\s+ParseTillEvents\(\)/,
  /^\.show\s+ingestion\s+failures\b/,
  /^\.show\s+queries\b/,
  /^\.show\s+table\s+\w+\s+policy\s+(ingestionbatching|caching)\s*$/,
  /^\.alter\s+table\s+\w+\s+policy\s+(ingestionbatching|caching)\b/,
];
const LOG_TABLES = ['AzureDiagnostics'];
const MONITOR_TABLES = ['ItemJobEventLogs', 'SemanticModelLogs', 'EventStreamErrorMetrics', 'EventStreamDiagnosticLogs'];

/** The `.create-or-alter function ParseTillEvents() { ... }` text of a file, layout squashed. */
function parseFunction(text: string, name = 'ParseTillEvents'): string {
  const m = new RegExp(`\\.create-or-alter function ${name}\\(\\) \\{[\\s\\S]*?\\n\\}`).exec(stripKql(text));
  return m ? m[0].replace(/\s+/g, ' ').trim() : '';
}

function queryFolderProblems(text: string, tables: string[]): string[] {
  const c = stripKql(text);
  const problems = commandLines(text).map((l) => `control command not allowed here: ${l.split(/\s+/)[0]}`);
  const first = c.split(/\n\s*\n/).filter((q) => q.trim()).map((q) => q.trim().split(/[\s|]/)[0]);
  for (const t of first) if (!tables.includes(t)) problems.push(`unknown table ${t}`);
  return problems;
}
function eventhouseProblems(text: string, parse = 'ParseTillEvents'): string[] {
  const allowed = EVENTHOUSE_COMMANDS.map((r, i) => (i === 0 ? new RegExp(`^\\.create-or-alter\\s+function\\s+${parse}\\(\\)`) : r));
  return commandLines(text).filter((l) => !allowed.some((r) => r.test(l))).map((l) => `command not allowed: ${l.split(/\s+/).slice(0, 2).join(' ')}`);
}

describe('KQL folder rules (fixtures)', () => {
  it('log-analytics and workspace-monitoring: queries only, known tables', () => {
    expect(queryFolderProblems('// c\nAzureDiagnostics\n| where Category == "Errors"', LOG_TABLES)).toEqual([]);
    expect(queryFolderProblems('.show tables', LOG_TABLES).join()).toContain('control command');
    expect(queryFolderProblems('Perf | take 1', LOG_TABLES)).toEqual(['unknown table Perf']);
    expect(queryFolderProblems('ItemJobEventLogs | take 1', MONITOR_TABLES)).toEqual([]);
  });
  it('eventhouse: only the course commands', () => {
    expect(eventhouseProblems('.show ingestion failures\n| take 1')).toEqual([]);
    expect(eventhouseProblems('.alter table TillEvents policy ingestionbatching\n```{}```')).toEqual([]);
    expect(eventhouseProblems('.alter table TillEvents policy caching hot = 7d')).toEqual([]);
    for (const c of ['.drop table TillEvents', '.set-or-append TillEvents <| X', '.alter table TillSales policy update\n```[]```', '.alter table TillEvents policy retention\n```{}```', '.clear table TillEvents data']) {
      expect(eventhouseProblems(c).join(), c).toContain('command not allowed');
    }
  });
});

describe('FreshMart M15 KQL', () => {
  const m11 = read(join(FM, 'm11-real-time', 'kql', '03-till-sales.kql'));

  it('has exactly the course files', () => {
    const list = (d: string) => readdirSync(join(M15, 'kql', d)).sort();
    expect(list('log-analytics')).toEqual(['01-errors.kql', '02-deadlocks.kql', '03-top-queries.kql']);
    expect(list('workspace-monitoring')).toEqual(['01-jobs.kql', '02-semantic-model.kql', '03-failures.kql', '04-eventstream-errors.kql']);
    expect(list('eventhouse')).toEqual([
      '21-break-parse.kql', '21-ingestion-failures.kql', '21-null-quantity.kql', '21-restore-parse.kql',
      '28-batching-policy.kql', '28-compare-queries.kql', '28-restore-policy.kql', '28-show-policy.kql',
    ]);
  });
  it('log-analytics reads AzureDiagnostics only, with no control command', () => {
    for (const f of files('kql/log-analytics', '.kql')) expect(queryFolderProblems(read(f), LOG_TABLES), basename(f)).toEqual([]);
  });
  it('workspace-monitoring reads the monitoring tables only, with no control command', () => {
    for (const f of files('kql/workspace-monitoring', '.kql')) expect(queryFolderProblems(read(f), MONITOR_TABLES), basename(f)).toEqual([]);
  });
  it('eventhouse files use only the allowed commands', () => {
    for (const f of files('kql/eventhouse', '.kql')) expect(eventhouseProblems(read(f)), basename(f)).toEqual([]);
  });
  it('21-restore-parse.kql holds the ParseTillEvents function of M11 exactly', () => {
    const m11Function = parseFunction(m11);
    expect(m11Function).toContain('.create-or-alter function ParseTillEvents()');
    expect(parseFunction(read(join(M15, 'kql', 'eventhouse', '21-restore-parse.kql')))).toBe(m11Function);
  });
  it('21-break-parse.kql differs from it only by one added projected column', () => {
    const broken = parseFunction(read(join(M15, 'kql', 'eventhouse', '21-break-parse.kql')));
    const m11Function = parseFunction(m11);
    expect(broken).not.toBe(m11Function);
    expect(broken.match(/, extra_column = 1/g)).toHaveLength(1);
    expect(broken.replace(', extra_column = 1', '')).toBe(m11Function);
  });
  it('the check query filters run_id', () => {
    const q = stripKql(read(join(M15, 'kql', 'eventhouse', '21-null-quantity.kql')));
    expect(q).toMatch(/\brun_id\s*==\s*"M15-L23"/);
    expect(q).toContain('isnull(toint(quantity))');
  });
  it('the policy file sets a batching time of 10 seconds or more, and the show file shows both policies', () => {
    const policy = read(join(M15, 'kql', 'eventhouse', '28-batching-policy.kql'));
    expect(policy).toMatch(/\.alter table TillEvents policy ingestionbatching/);
    const span = /"MaximumBatchingTimeSpan":\s*"00:00:(\d\d)"/.exec(policy);
    expect(span && Number(span[1])).toBeGreaterThanOrEqual(10);
    const show = read(join(M15, 'kql', 'eventhouse', '28-show-policy.kql'));
    expect(show).toContain('.show table TillEvents policy ingestionbatching');
    expect(show).toContain('.show table TillEvents policy caching');
  });
  it('28-restore-policy.kql puts the Fabric default batching policy back', () => {
    const restore = read(join(M15, 'kql', 'eventhouse', '28-restore-policy.kql'));
    expect(restore).toMatch(/\.alter table TillEvents policy ingestionbatching/);
    expect(restore).toContain('"MaximumBatchingTimeSpan": "00:05:00"');
    expect(restore).toContain('"MaximumNumberOfItems": 500');
    expect(restore).toContain('"MaximumRawDataSizeMB": 1024');
  });
  it('the compare file has the two pairs and the .show queries call', () => {
    const c = stripKql(read(join(M15, 'kql', 'eventhouse', '28-compare-queries.kql')));
    expect(c).toContain('contains "B1"');
    expect(c).toContain('has "B1"');
    expect(c).toContain('.show queries');
    expect(c.search(/summarize[^\n]*\n\|\s*where hour/)).toBeGreaterThan(-1); // filter last
    expect(c.search(/TillSales\n\| where till_ts > ago\(1d\)\n\| summarize/)).toBeGreaterThan(-1); // filter first
  });
});

// ---------------------------------------------------------------- notebook cells

const FM_T5: Record<string, string[]> = { bronze: ['till_events', 'orders', 'order_lines', 'products', 'stores', 'customers'], silver: ['orders', 'sales_lines', 'order_lines'], gold: ['daily_store_sales', 'product_promo_sales'] };
const SS_T5: Record<string, string[]> = { bronze: ['van_pings', 'shipments', 'parcels', 'routes', 'depots', 'customers'], silver: ['shipments', 'parcels', 'parcel_shipments'], gold: ['daily_route_shipments', 'parcel_surcharges'] };
const NB_ALLOWED = /^(DESCRIBE\s+DETAIL|DESCRIBE\s+HISTORY|OPTIMIZE|VACUUM|SELECT)\b/i;

function tableHealthProblems(text: string, T5: Record<string, string[]> = FM_T5): string[] {
  const problems: string[] = [];
  if (!text.replace(/^﻿/, '').startsWith('%%sql')) problems.push('a .sql cell must start with %%sql');
  const c = code(text);
  if (/retentionDurationCheck/i.test(c)) problems.push('never turn off the retention check');
  for (const m of c.matchAll(/\bRETAIN\s+(\d+)\s+HOURS?\b/gi)) if (Number(m[1]) < 168) problems.push(`RETAIN ${m[1]} HOURS is under 168`);
  if (/\bRETAIN\s+\d+\s+(?!HOURS?\b)\w+/i.test(c)) problems.push('RETAIN must be written in HOURS');
  for (const stmt of c.replace(/^\s*%%sql/, '').split(';').map((s) => s.trim()).filter(Boolean)) {
    if (!NB_ALLOWED.test(stmt)) problems.push(`statement not allowed: ${stmt.split(/\s+/).slice(0, 2).join(' ')}`);
  }
  for (const m of c.matchAll(/\b(bronze|silver|gold)\.(\w+)/g)) if (!T5[m[1]].includes(m[2])) problems.push(`unknown table ${m[1]}.${m[2]}`);
  return problems;
}

describe('nb_table_health rules (fixtures)', () => {
  it('passes the four statements and the default VACUUM', () => {
    for (const s of ['DESCRIBE DETAIL gold.daily_store_sales', 'DESCRIBE HISTORY silver.orders', 'OPTIMIZE gold.daily_store_sales VORDER', 'VACUUM silver.orders', 'VACUUM silver.orders RETAIN 168 HOURS', 'SELECT COUNT(*) FROM silver.orders']) {
      expect(tableHealthProblems(`%%sql\n${s};\n`), s).toEqual([]);
    }
  });
  it.each([
    ['a short retention', '%%sql\nVACUUM silver.orders RETAIN 1 HOURS;', 'under 168'],
    ['the retention check off', "%%sql\nSET spark.databricks.delta.retentionDurationCheck.enabled = false;", 'retention check'],
    ['a DELETE', '%%sql\nDELETE FROM silver.orders;', 'statement not allowed'],
    ['a DROP', '%%sql\nDROP TABLE silver.orders;', 'statement not allowed'],
    ['an unknown table', '%%sql\nDESCRIBE DETAIL gold.daily_sales;', 'unknown table gold.daily_sales'],
    ['no %%sql', 'VACUUM silver.orders;', '%%sql'],
    ['retention in days', '%%sql\nVACUUM silver.orders RETAIN 7 DAYS;', 'HOURS'],
  ])('rejects %s', (_name, sql, message) => {
    expect(tableHealthProblems(sql).join(), sql).toContain(message);
  });
});

describe('FreshMart nb_table_health', () => {
  const cells = files('nb_table_health', '.sql');
  it('has the four cells, numbered', () => {
    expect(cells.map((f) => basename(f))).toEqual(['01-describe.sql', '02-optimize.sql', '03-vacuum.sql', '04-describe-stream.sql']);
  });
  it('every cell follows the rules', () => {
    for (const f of cells) expect(tableHealthProblems(read(f)), basename(f)).toEqual([]);
  });
  it('the cells describe the partitioned gold table, optimize it with V-Order, vacuum silver.orders and describe the stream table', () => {
    const text = (n: string) => code(read(join(M15, 'nb_table_health', n))).replace(/\s+/g, ' ').trim();
    expect(text('01-describe.sql')).toBe('%%sql DESCRIBE DETAIL gold.daily_store_sales;');
    expect(text('02-optimize.sql')).toBe('%%sql OPTIMIZE gold.daily_store_sales VORDER;');
    expect(text('03-vacuum.sql')).toBe('%%sql VACUUM silver.orders;');
    expect(text('04-describe-stream.sql')).toBe('%%sql DESCRIBE DETAIL bronze.till_events;');
  });
  it('the notebook cell M15-L26 improves does not read the table early any more, and the old one is the stage snapshot', () => {
    const now = read(join(FM, 'm08-transform', 'nb_silver_sales_lines', '02-read.py'));
    const old = read(join(FM, 'stages', 'M08-L11', 'm08-transform', 'nb_silver_sales_lines', '02-read.py'));
    expect(old).toContain('lines.count()');
    expect(now).not.toMatch(/\.count\(\)|\.collect\(\)|\.show\(|display\(/);
    expect(now.replace(/^#.*$/gm, '').replace(/lines\.count\(\)\n?/, '').trim()).toBe(old.replace(/^#.*$/gm, '').replace(/lines\.count\(\)\n?/, '').trim());
  });
});

// ---------------------------------------------------------------- warehouse

/** The extra rules for m15-monitoring/warehouse/: read only, and every label starts with m15-. */
function m15WarehouseProblems(sql: string): string[] {
  const c = code(sql, false);
  const problems: string[] = [];
  for (const m of c.matchAll(/\b(INSERT|UPDATE|DELETE|MERGE|ALTER|CREATE|DROP|TRUNCATE|EXEC(?:UTE)?|GRANT|DENY)\b/gi)) problems.push(`${m[1].toUpperCase()} in a read-only file`);
  for (const m of code(sql).matchAll(/\bLABEL\s*=\s*'([^']*)'/gi)) if (!m[1].startsWith('m15-')) problems.push(`label ${m[1]} must start with m15-`);
  return problems;
}

describe('m15 warehouse rules (fixtures)', () => {
  it('passes a labelled select and a query insights select', () => {
    expect(m15WarehouseProblems("SELECT region FROM rpt.v_sales OPTION (LABEL = 'm15-x');")).toEqual([]);
    expect(m15WarehouseProblems("SELECT TOP (10) label FROM queryinsights.exec_requests_history WHERE label LIKE 'm15-%';")).toEqual([]);
  });
  it.each([
    ['a write', 'UPDATE dim.store SET region = region;', 'read-only'],
    ['a label without the prefix', "SELECT 1 OPTION (LABEL = 'sales');", 'must start with m15-'],
    ['an EXEC', 'EXEC etl.usp_load_fact_sales;', 'read-only'],
  ])('rejects %s', (_name, sql, message) => {
    expect(m15WarehouseProblems(sql).join()).toContain(message);
  });
});

describe('FreshMart m15-monitoring/warehouse', () => {
  it('has exactly the course files, all read only', () => {
    const f = files('warehouse', '.sql');
    expect(f.map((x) => basename(x))).toEqual(['26-labelled-queries.sql', '26-live-activity.sql', '26-query-insights.sql', '27-rewrite.sql']);
    for (const x of f) expect(m15WarehouseProblems(read(x)), basename(x)).toEqual([]);
  });
  it('the labelled queries and the rewrite carry m15- labels, and the insights file reads those labels', () => {
    for (const n of ['26-labelled-queries.sql', '27-rewrite.sql']) expect(read(join(M15, 'warehouse', n))).toMatch(/OPTION \(LABEL = 'm15-/);
    const insights = read(join(M15, 'warehouse', '26-query-insights.sql'));
    for (const w of ['queryinsights.exec_requests_history', 'queryinsights.long_running_queries', 'queryinsights.frequently_run_queries', "LIKE 'm15-%'"]) expect(insights).toContain(w);
    const live = read(join(M15, 'warehouse', '26-live-activity.sql'));
    for (const w of ['sys.dm_exec_connections', 'sys.dm_exec_sessions', 'sys.dm_exec_requests']) expect(live).toContain(w);
  });
});

// ---------------------------------------------------------------- the SwiftShip tables the shared numbers rely on (Task 1 review)

describe('SwiftShip concurrency routes and unit test shape (MO4, Task 1 review)', () => {
  const ss = join(REF, 'swiftship', 'm05-source-db');
  it('the two fixed routes exist, and no trigger touches the routes table', () => {
    const post = read(join(ss, 'Scripts', 'PostDeployment.sql'));
    const c = expected.swiftship.concurrency;
    for (const id of [c.route_a, c.route_b]) expect(post).toMatch(new RegExp(`\\(${id}, \\d+, \\d+, \\d+\\)`));
    const triggers = walk(join(ss, 'Triggers')).map((f) => read(f));
    expect(triggers).toHaveLength(1);
    expect(code(triggers[0])).toMatch(/ON\s+dbo\.shipments/i);
    expect(code(triggers[0])).not.toMatch(/dbo\.routes/i);
  });
  it('the unit test routes both start at the depot (depot 9: routes 1 and 28)', () => {
    const post = read(join(ss, 'Scripts', 'PostDeployment.sql'));
    const u = expected.swiftship.unit_test;
    for (const s of u.shipments) expect(post).toMatch(new RegExp(`\\(${s.route_id}, ${u.depot_id}, \\d+, \\d+\\)`));
    expect(code(read(join(ss, 'Tables', 'shipments.sql')))).toMatch(/route_id\s+int\s+NOT\s+NULL/i);
  });
});

// ---------------------------------------------------------------- SwiftShip answers (Plan 16 Task 3)
// The same rules as FreshMart, with SwiftShip names: routes instead of products (a distance in km instead of a price),
// usp_late_shipments_by_depot, VanPings and ParseVanPings, gold.daily_route_shipments, rpt.v_parcels.
// Files that name no company are copies of FreshMart's, and a test says so.

const SS_REF = join(REF, 'swiftship');
const SS15 = join(SS_REF, 'm15-monitoring');
const ssFiles = (folder: string, ext: string) => walk(join(SS15, folder)).filter((f) => f.endsWith(ext)).sort();
const ssExpected = expected.swiftship;
const ONLY_EXEC_SS = /^dbo\.usp_late_shipments_by_depot\b/i;
const sameAsFreshMart = (folder: string, name: string) => expect(read(join(SS15, folder, name)), `${folder}/${name}`).toBe(read(join(M15, folder, name)));

describe('SwiftShip M15 Azure SQL scripts', () => {
  const sqlDir = join(SS15, 'sql');
  const sql = ssFiles('sql', '.sql');

  it('has exactly the course files, the report ones with SwiftShip names', () => {
    expect(sql.map((f) => basename(f))).toEqual([
      '02-config.sql', '03-plan.sql', '04-missing-indexes.sql', '04-top-queries.sql', '05-query-store.sql', '05-tuning-recommendations.sql',
      '06-late-shipments-rewrite.sql', '06-same-answer.sql',
      '08-check-isolation.sql', '08-window-a.sql', '08-window-b-snapshot.sql', '08-window-b.sql',
      '09-find-blocking.sql', '09-window-a.sql', '09-window-b.sql',
      '10-deadlock-session.sql', '10-drop-session.sql', '10-read-deadlocks.sql', '10-window-a.sql', '10-window-b.sql',
    ]);
  });
  it('the files that name no table are the FreshMart files, unchanged', () => {
    for (const f of ['02-config.sql', '04-missing-indexes.sql', '04-top-queries.sql', '05-tuning-recommendations.sql', '08-check-isolation.sql', '09-find-blocking.sql', '10-deadlock-session.sql', '10-drop-session.sql', '10-read-deadlocks.sql']) sameAsFreshMart('sql', f);
  });
  it('every file follows the concurrency and tuning rules (the one change is +1 km)', () => {
    for (const f of sql) expect(sqlProblems(basename(f), read(f), '1'), basename(f)).toEqual([]);
    expect(sqlProblems('08-window-a.sql', 'BEGIN TRAN;\nUPDATE dbo.routes SET distance_km = distance_km + 1 WHERE route_id = 1;\nROLLBACK;', '1')).toEqual([]);
    expect(sqlProblems('09-window-a.sql', 'BEGIN TRAN;\nUPDATE dbo.routes SET distance_km = distance_km + 1 WHERE route_id = 1;\nROLLBACK;', '1').join()).toContain('something other than itself');
    expect(sqlProblems('08-window-a.sql', 'BEGIN TRAN;\nUPDATE dbo.routes SET distance_km = 999 WHERE route_id = 1;\nROLLBACK;', '1').join()).toContain('something other than itself');
  });
  it('the diagnosis files only read', () => {
    for (const f of sql.filter((f) => READ_ONLY.test(basename(f)))) {
      expect(readOnlyProblems(read(f), basename(f) === '06-same-answer.sql', ONLY_EXEC_SS), basename(f)).toEqual([]);
    }
    for (const f of ['08-check-isolation.sql', '09-find-blocking.sql', '10-read-deadlocks.sql']) expect(readOnlyProblems(read(join(sqlDir, f)), false, ONLY_EXEC_SS), f).toEqual([]);
  });
  it('each window file rolls back, checks @@TRANCOUNT and, where it waits, sets a lock timeout', () => {
    for (const f of sql.filter((f) => /^(08|09|10)-window/.test(basename(f)))) expect(windowProblems(basename(f), read(f)), basename(f)).toEqual([]);
  });
  it('the only value change is 1 km in 08-window-a.sql, on route_a', () => {
    const a = read(join(sqlDir, '08-window-a.sql'));
    expect(a).toContain(`SET distance_km = distance_km + 1 WHERE route_id = ${ssExpected.concurrency.route_a};`);
    const others = sql.filter((f) => basename(f) !== '08-window-a.sql').map((f) => code(read(f))).join('\n');
    expect(others).not.toMatch(/distance_km\s*\+/);
    expect(others).not.toMatch(/\bdbo\.(shipments|parcels|customers|depots)\b[^;]*\bSET\b/i);
  });
  it('the demos touch the two fixed routes of m15-expected.json, in opposite order in L12, and nothing else', () => {
    const { route_a: a, route_b: b } = ssExpected.concurrency;
    const order = (f: string) => [...code(read(join(sqlDir, f))).matchAll(/route_id = (\d+)/g)].map((m) => Number(m[1]));
    expect(order('10-window-a.sql')).toEqual([a, b]);
    expect(order('10-window-b.sql')).toEqual([b, a]);
    for (const f of ['08-window-a.sql', '08-window-b.sql', '08-window-b-snapshot.sql', '09-window-a.sql', '09-window-b.sql']) {
      const ids = order(f);
      expect(ids.length, f).toBeGreaterThan(0);
      expect(new Set(ids), f).toEqual(new Set([a]));
    }
    for (const f of sql) expect(code(read(f)), basename(f)).not.toMatch(/\bproducts\b|unit_price/);
  });
  it('the deadlock session has a drop file', () => {
    expect(eventSessionProblems(Object.fromEntries(sql.map((f) => [basename(f), read(f)])))).toEqual([]);
  });
  it('the plan file runs the report for the depot of m15-expected.json with STATISTICS IO on', () => {
    const plan = read(join(sqlDir, '03-plan.sql'));
    expect(plan).toContain('SET STATISTICS IO, TIME ON;');
    expect(plan).toContain(`EXEC dbo.usp_late_shipments_by_depot @depot_id = ${ssExpected.late_shipments.depot_id};`);
    expect(read(join(sqlDir, '05-query-store.sql'))).toContain("OBJECT_ID(N'dbo.usp_late_shipments_by_depot')");
  });
});

describe('the SwiftShip rewritten procedure and its tests', () => {
  const proc = read(join(SS_REF, 'm05-source-db', 'Procedures', 'usp_late_shipments_by_depot.sql'));
  const rewrite = read(join(SS15, 'sql', '06-late-shipments-rewrite.sql'));
  const same = read(join(SS15, 'sql', '06-same-answer.sql'));
  const d = ssExpected.late_shipments.depot_id;

  it('is set-based: no subquery in the SELECT list, one JOIN and one GROUP BY, no index', () => {
    expect(hasCorrelatedSubquery(proc)).toBe(false);
    expect(code(proc).match(/\bGROUP\s+BY\b/gi)).toHaveLength(1);
    expect(code(proc).match(/\bJOIN\b/gi)).toHaveLength(1);
    expect(code(proc)).not.toMatch(/\bINDEX\b/i);
  });
  it('keeps the name, the parameter and the columns of the old procedure', () => {
    const c = code(proc);
    expect(c).toMatch(/CREATE\s+PROCEDURE\s+dbo\.usp_late_shipments_by_depot\s+@depot_id\s+int\s+AS/i);
    expect(c).toMatch(/SELECT\s+r\.route_id,\s+r\.to_depot_id,\s+COUNT\(\*\)\s+AS\s+late_shipments\s+FROM\s+dbo\.routes\s+AS\s+r/i);
    expect(c).toMatch(/ORDER\s+BY\s+late_shipments\s+DESC,\s+r\.route_id/i);
    expect(c).toMatch(/s\.status\s*=\s*N'delivered'/);
    expect(c).toMatch(/CAST\(s\.delivered_ts\s+AS\s+date\)\s*>\s*s\.promised_date/);
  });
  it('the body after SET NOCOUNT ON equals the ad hoc query of L06 (the parameter becomes a variable)', () => {
    expect(squash(procedureBody(proc))).toBe(squash(rewriteBody(rewrite)));
  });
  it('the compare file runs the same query and compares in both directions with EXCEPT', () => {
    expect(squash(same)).toContain(squash(rewriteBody(rewrite)));
    expect((code(same).match(/\bEXCEPT\b/gi) ?? []).length).toBe(2);
  });
  it('the ad hoc query uses the depot of m15-expected.json', () => {
    for (const text of [rewrite, same]) expect(text).toContain(`DECLARE @depot_id int = ${d};`);
  });
  it('a subquery per route is what the old procedure did (fixture) and the rewrite is not that', () => {
    const OLD = 'SELECT x.route_id FROM (SELECT r.route_id, (SELECT COUNT(*) FROM dbo.shipments AS s WHERE s.route_id = r.route_id) AS late_shipments FROM dbo.routes AS r) AS x';
    expect(hasCorrelatedSubquery(OLD)).toBe(true);
    expect(hasCorrelatedSubquery(rewriteBody(rewrite))).toBe(false);
  });

  const unit = read(join(SS_REF, 'm14-cicd', 'sql-tests', 'unit', '06-late-shipments-same-answer.sql'));
  const u = ssExpected.unit_test;
  it('the unit test follows CD6: THROW 50100, BEGIN TRAN first, ends with ROLLBACK, no COMMIT', () => {
    const c = code(unit, false);
    expect(c).toMatch(/\bTHROW\s+50100\b/);
    expect(c.search(/\bBEGIN\s+TRAN/i)).toBeLessThan(c.search(/\bEXEC\b/i));
    expect(c).toMatch(/\bROLLBACK\s*;\s*$/);
    expect(c).not.toMatch(/\bCOMMIT\b/i);
  });
  it('the unit test uses the inputs of m15-expected.json and compares with the report before the shipments existed', () => {
    expect(unit).toContain(`customer_id = ${u.customer_id}`);
    expect(unit).toContain(`VALUES (${u.customer_id}, `);
    expect((unit.match(new RegExp(`@depot_id = ${u.depot_id};`, 'g')) ?? []).length).toBe(2);
    for (const [i, s] of u.shipments.entries()) {
      const id = `@shipment_${'ab'[i]}`;
      expect(unit).toContain(`VALUES (${id}, ${u.customer_id}, ${s.route_id}, `);
      expect(unit).toContain(`VALUES (@parcel_${'ab'[i]}, ${id}, ${s.weight_kg.toFixed(1)}, `);
      expect(unit).toContain(`WHERE route_id = ${s.route_id})`);
    }
    // both routes start at the depot, and the shipments are delivered after the promised date (late)
    const post = read(join(SS_REF, 'm05-source-db', 'Scripts', 'PostDeployment.sql'));
    for (const s of u.shipments) expect(post).toMatch(new RegExp(`\\(${s.route_id}, ${u.depot_id}, \\d+, \\d+\\)`));
    expect(unit).toMatch(/promised_date[\s\S]*'2026-12-03'[\s\S]*'2026-12-05T/);
    expect(unit).toContain('INSERT INTO @before');
    expect(unit).toContain('INSERT INTO @after');
  });
});

describe('SwiftShip Log Analytics scripts', () => {
  const send = read(join(SS15, 'scripts', '11-send-logs.ps1'));
  const stop = read(join(SS15, 'scripts', '12-stop-logs.ps1'));
  it('the scripts pass the same rules as FreshMart (they are the same files)', () => {
    sameAsFreshMart('scripts', '11-send-logs.ps1');
    sameAsFreshMart('scripts', '12-stop-logs.ps1');
    expect(sendProblems(send)).toEqual([]);
    expect(stopProblems(stop, send)).toEqual([]);
  });
});

describe('SwiftShip M15 KQL', () => {
  const m11 = read(join(SS_REF, 'm11-real-time', 'kql', '03-van-status.kql'));
  const eh = (n: string) => read(join(SS15, 'kql', 'eventhouse', n));

  it('has exactly the course files', () => {
    const list = (d: string) => readdirSync(join(SS15, 'kql', d)).sort();
    expect(list('log-analytics')).toEqual(['01-errors.kql', '02-deadlocks.kql', '03-top-queries.kql']);
    expect(list('workspace-monitoring')).toEqual(['01-jobs.kql', '02-semantic-model.kql', '03-failures.kql', '04-eventstream-errors.kql']);
    expect(list('eventhouse')).toEqual([
      '21-break-parse.kql', '21-ingestion-failures.kql', '21-null-lat.kql', '21-restore-parse.kql',
      '28-batching-policy.kql', '28-compare-queries.kql', '28-restore-policy.kql', '28-show-policy.kql',
    ]);
  });
  it('the Log Analytics and workspace monitoring queries name no company: they are FreshMart\'s files', () => {
    for (const f of ssFiles('kql/log-analytics', '.kql')) sameAsFreshMart('kql/log-analytics', basename(f));
    for (const f of ssFiles('kql/workspace-monitoring', '.kql')) sameAsFreshMart('kql/workspace-monitoring', basename(f));
  });
  it('eventhouse files use only the allowed commands, with the SwiftShip function', () => {
    for (const f of ssFiles('kql/eventhouse', '.kql')) expect(eventhouseProblems(read(f), 'ParseVanPings'), basename(f)).toEqual([]);
    expect(eventhouseProblems('.create-or-alter function ParseTillEvents() {\n}', 'ParseVanPings').join()).toContain('command not allowed');
  });
  it('21-restore-parse.kql holds the ParseVanPings function of M11 exactly', () => {
    const m11Function = parseFunction(m11, 'ParseVanPings');
    expect(m11Function).toContain('.create-or-alter function ParseVanPings()');
    expect(parseFunction(eh('21-restore-parse.kql'), 'ParseVanPings')).toBe(m11Function);
  });
  it('21-break-parse.kql differs from it only by one added projected column', () => {
    const broken = parseFunction(eh('21-break-parse.kql'), 'ParseVanPings');
    const m11Function = parseFunction(m11, 'ParseVanPings');
    expect(broken).not.toBe(m11Function);
    expect(broken.match(/, extra_column = 1/g)).toHaveLength(1);
    expect(broken.replace(', extra_column = 1', '')).toBe(m11Function);
  });
  it('the failures query reads the typed table, and the check query filters run_id on the latitude', () => {
    expect(stripKql(eh('21-ingestion-failures.kql'))).toContain('| where Table == "VanStatus"');
    const q = stripKql(eh('21-null-lat.kql'));
    expect(q).toMatch(/\brun_id\s*==\s*"M15-L23"/);
    expect(q).toContain('isnull(todouble(lat))');
  });
  it('the policy file sets a batching time of 10 seconds or more, and the show file shows both policies', () => {
    const policy = eh('28-batching-policy.kql');
    expect(policy).toMatch(/\.alter table VanPings policy ingestionbatching/);
    const span = /"MaximumBatchingTimeSpan":\s*"00:00:(\d\d)"/.exec(policy);
    expect(span && Number(span[1])).toBeGreaterThanOrEqual(10);
    const show = eh('28-show-policy.kql');
    expect(show).toContain('.show table VanPings policy ingestionbatching');
    expect(show).toContain('.show table VanPings policy caching');
  });
  it('28-restore-policy.kql puts the Fabric default batching policy back', () => {
    const restore = eh('28-restore-policy.kql');
    expect(restore).toMatch(/\.alter table VanPings policy ingestionbatching/);
    expect(restore).toContain('"MaximumBatchingTimeSpan": "00:05:00"');
    expect(restore).toContain('"MaximumNumberOfItems": 500');
    expect(restore).toContain('"MaximumRawDataSizeMB": 1024');
  });
  it('the compare file has the two pairs and the .show queries call', () => {
    const c = stripKql(eh('28-compare-queries.kql'));
    expect(c).toContain('contains "deliver"');
    expect(c).toContain('has "delivered"');
    expect(c).toContain('.show queries');
    expect(c.search(/summarize[^\n]*\n\|\s*where hour/)).toBeGreaterThan(-1); // filter last
    expect(c.search(/VanStatus\n\| where ping_ts > ago\(1d\)\n\| summarize/)).toBeGreaterThan(-1); // filter first
  });
});

describe('SwiftShip nb_table_health', () => {
  const cells = ssFiles('nb_table_health', '.sql');
  it('has the four cells, numbered, and every cell follows the rules', () => {
    expect(cells.map((f) => basename(f))).toEqual(['01-describe.sql', '02-optimize.sql', '03-vacuum.sql', '04-describe-stream.sql']);
    for (const f of cells) expect(tableHealthProblems(read(f), SS_T5), basename(f)).toEqual([]);
  });
  it('the cells describe the gold table, optimize it with V-Order, vacuum silver.shipments and describe the stream table', () => {
    const text = (n: string) => code(read(join(SS15, 'nb_table_health', n))).replace(/\s+/g, ' ').trim();
    expect(text('01-describe.sql')).toBe('%%sql DESCRIBE DETAIL gold.daily_route_shipments;');
    expect(text('02-optimize.sql')).toBe('%%sql OPTIMIZE gold.daily_route_shipments VORDER;');
    expect(text('03-vacuum.sql')).toBe('%%sql VACUUM silver.shipments;');
    expect(text('04-describe-stream.sql')).toBe('%%sql DESCRIBE DETAIL bronze.van_pings;');
  });
  it('FreshMart table names are not allowed in a SwiftShip cell', () => {
    expect(tableHealthProblems('%%sql\nDESCRIBE DETAIL gold.daily_store_sales;', SS_T5).join()).toContain('unknown table gold.daily_store_sales');
  });
});

describe('SwiftShip m15-monitoring/warehouse and the statistics script', () => {
  it('has exactly the course files, all read only', () => {
    const f = ssFiles('warehouse', '.sql');
    expect(f.map((x) => basename(x))).toEqual(['26-labelled-queries.sql', '26-live-activity.sql', '26-query-insights.sql', '27-rewrite.sql']);
    for (const x of f) expect(m15WarehouseProblems(read(x)), basename(x)).toEqual([]);
    sameAsFreshMart('warehouse', '26-live-activity.sql');
    sameAsFreshMart('warehouse', '26-query-insights.sql');
  });
  it('the labelled queries and the rewrite carry m15- labels and read the parcels view and star', () => {
    for (const n of ['26-labelled-queries.sql', '27-rewrite.sql']) expect(read(join(SS15, 'warehouse', n))).toMatch(/OPTION \(LABEL = 'm15-/);
    expect(read(join(SS15, 'warehouse', '26-labelled-queries.sql'))).toContain('FROM rpt.v_parcels');
    const rewrite = read(join(SS15, 'warehouse', '27-rewrite.sql'));
    expect(rewrite).toContain('FROM rpt.v_parcels AS v');
    expect(rewrite).toContain('INNER JOIN fact.parcels AS f ON f.depot_key = dp.depot_key');
    expect(rewrite.match(new RegExp(`depot_id = ${ssExpected.late_shipments.depot_id}\\b`, 'g'))).toHaveLength(2); // the natural key of the depot, never a surrogate key
  });
  it('17-statistics.sql makes four statistics on fact.parcels, each only if missing, then refreshes them', () => {
    const stats = code(read(join(SS_REF, 'm09-warehouse', '17-statistics.sql')));
    const columns = [...stats.matchAll(/CREATE STATISTICS st_parcels_(\w+) ON fact\.parcels \((\w+)\) WITH FULLSCAN/g)];
    expect(columns.map((m) => [m[1], m[2]])).toEqual([['date_key', 'date_key'], ['depot_key', 'depot_key'], ['route_key', 'route_key'], ['customer_key', 'customer_key']]);
    expect(stats.match(/IF NOT EXISTS \(SELECT 1 FROM sys\.stats WHERE name = 'st_parcels_\w+' AND object_id = OBJECT_ID\('fact\.parcels'\)\)/g)).toHaveLength(4);
    expect(stats).toContain('UPDATE STATISTICS fact.parcels;');
  });
});

describe('SwiftShip M15 notes', () => {
  const note = (n: string) => read(join(SS15, n));
  it('has the five notes the lessons ask for', () => {
    expect(readdirSync(SS15).filter((f) => f.endsWith('.md')).sort()).toEqual(['incident-log.md', 'monitoring-plan.md', 'monitoring-review.md', 'sql-config-notes.md', 'tuning-notes.md']);
  });
  it('quotes no timing, size or count: only words such as fewer and shorter', () => {
    for (const f of readdirSync(SS15).filter((f) => f.endsWith('.md'))) expect(note(f), f).not.toMatch(/\b\d[\d,.]*\s*(ms|seconds?|minutes?|CU|MB|GB|files|jobs|reads)\b/i);
  });
});
