import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, cpSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkSchema, rubricSchema } from '../../src/lib/rubric-schema';

const TEMPLATE = join(__dirname, '..', '..', '..', 'learner-template');
let work: string;

/** Runs one check (plus files) through a copy of check.py with a one-lesson rubrics file. */
function runCheck(files: Record<string, string>, check: Record<string, unknown>) {
  cpSync(join(TEMPLATE, 'check.py'), join(work, 'check.py'));
  mkdirSync(join(work, 'checks'), { recursive: true });
  cpSync(join(TEMPLATE, 'checks', 'names.json'), join(work, 'checks', 'names.json'));
  writeFileSync(join(work, 'learner.config.yml'), 'PROJECT: fm\n');
  writeFileSync(
    join(work, 'checks', 'rubrics.json'),
    JSON.stringify({
      'M60-L01': {
        lessonId: 'M60-L01',
        title: 'T',
        checks: [{ id: 'c', label: 'the check', hint: 'Try again.', ...check }],
        selfCheck: [],
      },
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

const M = 'm10-semantic-model/sm_parcels.SemanticModel';
const lines = (...l: string[]) => l.join('\n') + '\n';

const SALES = lines(
  '/// One row per order line.',
  'table Sales',
  '',
  '\t/// Money taken.',
  '\t/// Quantity times unit price.',
  "\tmeasure 'Sales amount' = SUM(Sales[line_amount])",
  '\t\tformatString: #,0.00',
  '',
  "\tmeasure 'Order count' =",
  '\t\t\tDISTINCTCOUNT(Sales[order_id])',
  '\t\tformatString: #,0',
  '',
  '\tcolumn store_key',
  '\t\tdataType: int64',
  '',
  '\tpartition Sales = entity',
  '\t\tmode: directLake',
  '\t\tsource',
  '\t\t\tentityName: sales',
);
const STORE = lines('table Store', '', '\tcolumn store_key', '\t\tdataType: int64', '', '\tpartition Store = entity', '\t\tmode: dual');
const BRIDGE = lines("table 'Product range bridge'", '', "\tpartition 'Product range bridge' = entity", '\t\tmode: directLake');
const PRODUCT = lines('table Product', '', '\tpartition Product = entity', '\t\tmode: directLake');
const AGG = lines(
  "table 'Sales agg'",
  '',
  '\trefreshPolicy',
  '\t\tpolicyType: basic',
  '\t\tmode: hybrid',
  '\t\tincrementalPeriods: 10',
  '',
  "\tpartition 'Sales agg' = m",
  '\t\tmode: import',
  '\t\tsource =',
  '\t\t\t\tlet x = 1 in x',
);
const RELS = lines(
  'relationship 1111',
  '\tfromColumn: Sales.store_key',
  '\ttoColumn: Store.store_key',
  '',
  'relationship 2222',
  '\tcrossFilteringBehavior: bothDirections',
  "\tfromColumn: 'Product range bridge'.product_key",
  '\ttoColumn: Product.product_key',
);

function model(over: Record<string, string | null> = {}): Record<string, string> {
  const base: Record<string, string | null> = {
    'model.tmdl': lines('model Model', '\tculture: en-US', '', 'ref table Sales', 'ref table Nothing'),
    'relationships.tmdl': RELS,
    'tables/Sales.tmdl': SALES,
    'tables/Store.tmdl': STORE,
    'tables/Product.tmdl': PRODUCT,
    'tables/Product range bridge.tmdl': BRIDGE,
    'tables/Sales agg.tmdl': AGG,
    ...over,
  };
  return Object.fromEntries(
    Object.entries(base)
      .filter((e): e is [string, string] => e[1] !== null)
      .map(([k, v]) => [`${M}/definition/${k}`, v]),
  );
}

const tmdl = (extra: Record<string, unknown>) => ({ type: 'tmdl_defines', path: M, ...extra });

const EVERYTHING = {
  tables: ['Sales', 'Store', 'Product range bridge', 'Sales agg'],
  measures: ['Sales amount', 'Order count'],
  relationships: [['Sales', 'Store'], ['Product range bridge', 'Product']],
  both_directions: [['Product range bridge', 'Product']],
  modes: { Sales: 'directLake', Store: 'dual', 'Sales agg': 'import' },
  refresh_policy: ['Sales agg'],
  described: ['Sales', 'Sales amount'],
};

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'check-py-tmdl-'));
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

describe('check.py tmdl_defines', () => {
  it('passes a good model with every kind of expectation', () => {
    const out = runCheck(model(), tmdl(EVERYTHING));
    expect(out).toContain('[PASS]');
  });

  it('accepts the definition folder itself as the path', () => {
    const out = runCheck(model(), { type: 'tmdl_defines', path: `${M}/definition`, tables: ['Sales'] });
    expect(out).toContain('[PASS]');
  });

  it('reads files with a UTF-8 BOM, CRLF line ends and space indentation', () => {
    const files = Object.fromEntries(
      Object.entries(model()).map(([k, v]) => [k, '﻿' + v.replace(/\t/g, '    ').replace(/\n/g, '\r\n')]),
    );
    expect(runCheck(files, tmdl(EVERYTHING))).toContain('[PASS]');
  });

  it('a missing measure and a missing table: each named', () => {
    const out = runCheck(model(), tmdl({ tables: ['Calendar'], measures: ['Order count', 'Order lines'] }));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('no table Calendar');
    expect(out).toContain('no measure Order lines');
    expect(out).not.toContain('no measure Order count');
  });

  it('"ref table" in model.tmdl does not create a table', () => {
    expect(runCheck(model(), tmdl({ tables: ['Nothing'] }))).toContain('no table Nothing');
  });

  it('a reversed relationship fails', () => {
    const reversed = RELS.replace('fromColumn: Sales.store_key', 'fromColumn: Store.store_key').replace(
      'toColumn: Store.store_key',
      'toColumn: Sales.store_key',
    );
    const out = runCheck(model({ 'relationships.tmdl': reversed }), tmdl({ relationships: [['Sales', 'Store']] }));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('no relationship Sales -> Store');
  });

  it('a missing both-ways filter fails, and a single-direction relationship still counts as a relationship', () => {
    const single = RELS.replace('\tcrossFilteringBehavior: bothDirections\n', '');
    const files = model({ 'relationships.tmdl': single });
    const out = runCheck(files, tmdl({ both_directions: [['Product range bridge', 'Product']] }));
    expect(out).toContain('Product range bridge -> Product does not filter both ways');
    expect(runCheck(files, tmdl({ relationships: [['Product range bridge', 'Product']] }))).toContain('[PASS]');
  });

  it('both_directions on a relationship that is not there says it is missing', () => {
    const out = runCheck(model(), tmdl({ both_directions: [['Sales', 'Product']] }));
    expect(out).toContain('no relationship Sales -> Product');
  });

  it('a wrong storage mode fails and says what it is', () => {
    const out = runCheck(model(), tmdl({ modes: { Store: 'directQuery', Sales: 'directLake' } }));
    expect(out).toContain('Store is dual, not directQuery');
    expect(out).not.toContain('Sales is');
  });

  it('a table with no partition fails a modes check, even for import', () => {
    const bare = lines('table Store', '', '\tcolumn store_key', '\t\tdataType: int64');
    const out = runCheck(model({ 'tables/Store.tmdl': bare }), tmdl({ modes: { Store: 'import' } }));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('Store has no partition');
  });

  it('a mode for a table that is not there fails', () => {
    expect(runCheck(model(), tmdl({ modes: { Calendar: 'dual' } }))).toContain('no table Calendar');
  });

  it("a refresh policy's own mode is not the table's mode", () => {
    expect(runCheck(model(), tmdl({ modes: { 'Sales agg': 'import' } }))).toContain('[PASS]');
  });

  it('no refreshPolicy fails', () => {
    const out = runCheck(model(), tmdl({ refresh_policy: ['Sales'] }));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('Sales has no refresh policy');
  });

  it('a measure without /// fails', () => {
    const out = runCheck(model(), tmdl({ described: ['Order count', 'Sales amount'] }));
    expect(out).toContain('Order count has no /// description');
    expect(out).not.toContain('Sales amount has no');
  });

  it('a /// line separated by a blank line is not a description', () => {
    const text = lines('/// Lost.', '', 'table Sales', '', '\tmeasure x = 1');
    const out = runCheck(model({ 'tables/Sales.tmdl': text }), tmdl({ described: ['Sales'] }));
    expect(out).toContain('Sales has no /// description');
  });

  it('described on a name that is nowhere says so', () => {
    expect(runCheck(model(), tmdl({ described: ['Margin'] }))).toContain('no table or measure Margin');
  });

  it('model.bim only: says to save in TMDL format', () => {
    const out = runCheck({ [`${M}/model.bim`]: '{}' }, tmdl({ tables: ['Sales'] }));
    expect(out).toContain('save the project in TMDL format (see M10-L02 Troubleshoot)');
  });

  it('no folder at all', () => {
    const out = runCheck({}, tmdl({ tables: ['Sales'] }));
    expect(out).toContain(`no semantic model folder at ${M}`);
  });

  it("a quoted name with '' is one quote", () => {
    const text = lines("table 'Manager''s notes'", '', "\tmeasure 'Rep''s total' = 1", '', "\tpartition x = m", '\t\tmode: import');
    const rels = lines('relationship 3', "\tfromColumn: 'Manager''s notes'.'Store key'", '\ttoColumn: Store.store_key');
    const out = runCheck(
      model({ "tables/Manager's notes.tmdl": text, 'relationships.tmdl': rels }),
      tmdl({ tables: ["Manager's notes"], measures: ["Rep's total"], relationships: [["Manager's notes", 'Store']] }),
    );
    expect(out).toContain('[PASS]');
  });

  it('names spelled route_group_bridge and Route group bridge match, whatever the case', () => {
    const files = model({
      'tables/route_group_bridge.tmdl': lines('table route_group_bridge', '', '\tpartition x = m', '\t\tmode: import'),
      'tables/Route.tmdl': lines('table ROUTE', '', '\tpartition x = m', '\t\tmode: import'),
      'relationships.tmdl': lines('relationship 4', '\tfromColumn: route_group_bridge.route_key', '\ttoColumn: ROUTE.route_key'),
    });
    const out = runCheck(files, tmdl({ tables: ['Route group bridge'], relationships: [['Route group bridge', 'route']], modes: { 'Route_group_bridge': 'import' } }));
    expect(out).toContain('[PASS]');
  });

  it('measure lines inside a ``` expression block are not measures', () => {
    const text = lines('table Sales', '', '\tmeasure Real = ```', '\t\t\tmeasure Fake = 1', '\t\t\t```');
    const out = runCheck(model({ 'tables/Sales.tmdl': text }), tmdl({ measures: ['Real', 'Fake'] }));
    expect(out).toContain('no measure Fake');
    expect(out).not.toContain('no measure Real');
  });
});

describe('rubric schema: tmdl_defines', () => {
  const base = { id: 'a', label: 'l', hint: 'h', type: 'tmdl_defines', path: M };
  const rubric = (check: Record<string, unknown>) => rubricSchema.safeParse({ lessonId: 'M10-L03', title: 'T', checks: [check], selfCheck: [] });

  it('accepts every optional key', () => {
    expect(rubric({ ...base, ...EVERYTHING }).success).toBe(true);
    expect(checkSchema.safeParse({ ...base, tables: ['Sales'] }).success).toBe(true);
  });
  it.each([
    ['no keys', {}],
    ['only empty keys', { tables: [], measures: [], modes: {}, relationships: [] }],
  ])('rejects %s', (_n, extra) => {
    const r = rubric({ ...base, ...extra });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('tmdl_defines needs at least one thing to check');
  });
  it('rejects an unknown storage mode', () => {
    expect(rubric({ ...base, modes: { Sales: 'push' } }).success).toBe(false);
  });
});
