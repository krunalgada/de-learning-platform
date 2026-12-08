import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * KQL is tested code (Plan 12 ruling RT9).
 * FreshMart reference: evaluation/reference/freshmart/m11-real-time/kql/ (and stages/<lessonId>/m11-real-time/kql/).
 * SwiftShip answers (Task 3): evaluation/reference/swiftship/m11-real-time/kql/, checked when present.
 */

const ROOT = join(__dirname, '..', '..', '..');
const REF = join(ROOT, 'evaluation', 'reference');
const FM = join(REF, 'freshmart', 'm11-real-time', 'kql');
const FM_STAGES = join(REF, 'freshmart', 'stages');
const SS = join(REF, 'swiftship', 'm11-real-time', 'kql');

type Company = 'freshmart' | 'swiftship';

const SALE = ['event_id', 'run_id', 'basket_id', 'store_id', 'product_id', 'quantity', 'unit_price', 'till_ts', 'sent_ts'];
const PING = ['event_id', 'run_id', 'van_id', 'route_id', 'shipment_id', 'status', 'promised_date', 'lat', 'lon', 'ping_ts', 'sent_ts'];

/** Ruling RT4: the only tables and views, with their columns, and the only functions. */
const NAMES: Record<Company, { tables: Record<string, string[]>; functions: string[]; eventTime: string }> = {
  freshmart: {
    tables: {
      TillEvents: SALE,
      TillSales1m: ['run_id', 'store_id', 'items', 'line_count', 'Window_End_Time'],
      TillSales: [...SALE, 'line_amount'],
      SalesPerStore5m: ['store_id', 'till_ts', 'items', 'sales_amount'],
    },
    functions: ['ParseTillEvents', 'StockOutRisk'],
    eventTime: 'till_ts',
  },
  swiftship: {
    tables: {
      VanPings: PING,
      VanPings1m: ['run_id', 'route_id', 'pings', 'Window_End_Time'],
      VanStatus: PING,
      PingsPerRoute5m: ['route_id', 'ping_ts', 'pings'],
    },
    functions: ['ParseVanPings', 'LateShipments'],
    eventTime: 'ping_ts',
  },
};

/** KQL words and built-in functions the course uses. */
const KQL_WORDS = new Set(
  ('where count take summarize by extend project order sort top asc desc join kind leftouter leftanti inner on let and or ' +
    'in has contains between ago now bin sum avg min max dcount countif sumif arg_max arg_min round coalesce ' +
    'toint tolong todouble toreal tostring todatetime startofday hourofday isnull isnotnull isempty render ' +
    'timechart barchart table function view materialized with policy update int long real string datetime timespan ' +
    'bool decimal true false distinct count_ any').split(' '),
);

const COMMANDS = [
  /^\.create-merge\s+table\s+\w+/,
  /^\.create-or-alter\s+function\b/,
  /^\.create-or-alter\s+materialized-view\b/,
  /^\.alter\s+table\s+\w+\s+policy\s+update\b/,
];

const stripComments = (text: string) => text.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\/\/[^\n]*/g, (_m, str) => str ?? '');

function balanceProblems(code: string): string[] {
  const problems: string[] = [];
  if ((code.match(/```/g) ?? []).length % 2) problems.push('unbalanced ``` block');
  const bare = code.replace(/```[\s\S]*?```/g, ' ').replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""');
  const stack: string[] = [];
  const close: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  for (const c of bare) {
    if ('([{'.includes(c)) stack.push(c);
    else if (c in close && stack.pop() !== close[c]) return [...problems, `unbalanced ${c}`];
  }
  if (stack.length) problems.push(`unbalanced ${stack.at(-1)}`);
  return problems;
}

/** Every problem in one .kql file. `isCheck` files must filter run_id in every query. */
function kqlProblems(text: string, company: Company, isCheck = false): string[] {
  const code = stripComments(text.replace(/\r\n/g, '\n'));
  const { tables, functions, eventTime } = NAMES[company];
  const problems = balanceProblems(code);

  for (const line of code.split('\n').map((l) => l.trim())) {
    if (/^\.[a-z]/i.test(line) && !COMMANDS.some((r) => r.test(line))) problems.push(`command not allowed: ${line.split(/\s+/).slice(0, 2).join(' ')}`);
  }

  // names inside an update policy's JSON
  for (const block of code.matchAll(/```([\s\S]*?)```/g)) {
    for (const m of block[1].matchAll(/"Source"\s*:\s*"([^"]*)"/g)) if (!(m[1] in tables)) problems.push(`unknown name ${m[1]}`);
    for (const m of block[1].matchAll(/"Query"\s*:\s*"(\w+)\(\)"/g)) if (!functions.includes(m[1])) problems.push(`unknown name ${m[1]}`);
  }

  const bare = code
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, ' ')
    .replace(/^\s*\.[a-z-]+/gim, ' ') // the command word
    .replace(/\bmaterialized-view\b/g, ' ')
    .replace(/\b\d+(\.\d+)?(d|h|m|s|ms)?\b/g, ' ');
  const used = [...bare.matchAll(/[A-Za-z_]\w*/g)].map((m) => m[0]);
  // names the query makes itself: "x = ...", "let x =", and parameters "x:type"
  const own = new Set([...bare.matchAll(/([A-Za-z_]\w*)\s*(?:=(?![=~])|:(?=\s*[a-z]))/g)].map((m) => m[1]));
  const columns = new Set(Object.entries(tables).filter(([t]) => used.includes(t)).flatMap(([, c]) => c));
  // a function's output columns are known to the queries that call it
  if (used.includes('StockOutRisk')) tables.TillSales.forEach((c) => columns.add(c));
  for (const name of new Set(used)) {
    if (KQL_WORDS.has(name) || own.has(name) || columns.has(name) || name in tables || functions.includes(name)) continue;
    problems.push(`unknown name ${name}`);
  }

  if (isCheck) {
    for (const query of code.split(/\n\s*\n/).filter((q) => q.trim())) {
      if (!/\brun_id\s*==/.test(query)) problems.push('a check query must filter run_id');
    }
  }
  if (/\.create-or-alter\s+materialized-view/.test(code) && !new RegExp(`\\bbin\\(\\s*${eventTime}\\b`).test(code)) {
    problems.push(`a materialized view must use bin(${eventTime}, ...)`);
  }
  return problems;
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

const filesProblems = (files: string[], company: Company) =>
  files.flatMap((f) =>
    kqlProblems(readFileSync(f, 'utf8'), company, /[\\/]kql[\\/]checks[\\/]/.test(f)).map((p) => `${relative(ROOT, f)}: ${p}`),
  );

describe('KQL rules (fixtures)', () => {
  const fm = (text: string, isCheck = false) => kqlProblems(text, 'freshmart', isCheck);

  it('passes a good query, a command file and an update policy', () => {
    expect(fm('// look\nTillEvents\n| where run_id == "M11-L04"\n| summarize items = sum(quantity) by store_id\n', true)).toEqual([]);
    expect(fm('.create-or-alter function ParseTillEvents() {\n  TillEvents | project event_id\n}\n')).toEqual([]);
    expect(fm('.alter table TillSales policy update\n```[{"Source": "TillEvents", "Query": "ParseTillEvents()"}]```\n')).toEqual([]);
  });
  it('rejects an unknown table or column, also inside a policy', () => {
    expect(fm('TillEvent | count')).toEqual(['unknown name TillEvent']);
    expect(fm('TillEvents | where shop_id == 7')).toEqual(['unknown name shop_id']);
    expect(fm('.alter table TillSales policy update\n```[{"Source": "Tills", "Query": "Parse()"}]```')).toEqual(['unknown name Tills', 'unknown name Parse']);
  });
  it('rejects unbalanced brackets and ``` blocks', () => {
    expect(fm('TillEvents | where (store_id == 7').join()).toContain('unbalanced (');
    expect(fm('TillEvents\n```').join()).toContain('unbalanced ``` block');
  });
  it('rejects commands outside RT9', () => {
    for (const c of ['.create table TillSales (a: int)', '.drop table TillSales', '.set-or-replace TillSales <| TillEvents', '.purge table TillSales', '.clear table TillSales data']) {
      expect(fm(c).join(), c).toContain('command not allowed');
    }
  });
  it('rejects a check query without a run_id filter, even when another query has one', () => {
    expect(fm('TillEvents\n| where run_id == "a"\n| count\n\nTillEvents\n| count\n', true)).toEqual(['a check query must filter run_id']);
  });
  it('rejects a materialized view that does not bin the event time', () => {
    const view = (by: string) => `.create-or-alter materialized-view SalesPerStore5m on table TillSales {\n  TillSales | summarize items = sum(quantity) by ${by}\n}`;
    expect(fm(view('store_id, bin(till_ts, 5m)'))).toEqual([]);
    expect(fm(view('store_id, bin(sent_ts, 5m)')).join()).toContain('must use bin(till_ts');
  });
});

describe('FreshMart M11 reference KQL', () => {
  const FILES = [
    'checks/01-first-look.kql', 'checks/02-windows.kql', 'checks/03-till-sales.kql',
    '03-till-sales.kql', '04-sales-per-store-5m.kql', '05-stock-out-risk.kql',
    'dashboard/01-sales-per-store.kql', 'dashboard/02-sales-over-time.kql', 'dashboard/03-stock-out-risk.kql',
    'alert-stock-out.kql',
  ];
  const read = (f: string) => readFileSync(join(FM, f), 'utf8');

  it('has every file', () => {
    for (const f of FILES) expect(existsSync(join(FM, f)), f).toBe(true);
  });
  it('every file and stage snapshot follows the rules', () => {
    const stages = walk(FM_STAGES).filter((f) => /[\\/]m11-real-time[\\/].*\.kql$/.test(f));
    expect(filesProblems([...walk(FM), ...stages], 'freshmart')).toEqual([]);
  });
  it('StockOutRisk has window and lookback, the 2x and the floor of 10 (RT2)', () => {
    const f = read('05-stock-out-risk.kql');
    expect(f).toMatch(/StockOutRisk\(window:timespan, lookback:timespan\)/);
    expect(f).toMatch(/>= 2 \* /);
    expect(f).toMatch(/>= 10\b/);
  });
  it('the alert and the third tile call StockOutRisk(5m, 30m)', () => {
    for (const f of ['alert-stock-out.kql', 'dashboard/03-stock-out-risk.kql']) expect(read(f)).toContain('StockOutRisk(5m, 30m)');
  });
});

describe('SwiftShip M11 answer KQL (Task 3)', () => {
  const read = (f: string) => readFileSync(join(SS, f), 'utf8');
  it('mirrors the FreshMart files', () => {
    for (const f of [
      'checks/01-first-look.kql', 'checks/02-windows.kql', 'checks/03-van-status.kql',
      '03-van-status.kql', '04-pings-per-route-5m.kql', '05-late-shipments.kql',
      'dashboard/01-pings-per-route.kql', 'dashboard/02-pings-over-time.kql', 'dashboard/03-late-shipments.kql',
      'alert-late-shipments.kql',
    ]) expect(existsSync(join(SS, f)), f).toBe(true);
  });
  it('LateShipments takes the latest ping per shipment, not delivered and promised before today (RT2)', () => {
    const f = read('05-late-shipments.kql');
    expect(f).toMatch(/arg_max\(ping_ts,[^)]*\) by shipment_id/);
    expect(f).toContain('status != "delivered"');
    expect(f).toContain('promised_date < startofday(now())');
  });
  it('every file follows the rules', () => {
    expect(filesProblems(walk(SS).filter((f) => f.endsWith('.kql')), 'swiftship')).toEqual([]);
  });
});
