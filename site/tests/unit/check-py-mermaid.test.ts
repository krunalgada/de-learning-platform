import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, cpSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';

const TEMPLATE = join(__dirname, '..', '..', '..', 'learner-template');
const FIXTURE = join(__dirname, '..', 'fixtures', 'learner', 'mermaid');
let work: string;

function fixture(name: string) {
  return readFileSync(join(FIXTURE, name), 'utf8');
}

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

const er = (body: string) => '```mermaid\nerDiagram\n' + body + '\n```\n';
const ents = (entities: string[], extra: Record<string, unknown> = {}) => ({
  type: 'mermaid_entities',
  path: 'd.md',
  diagram: 'erDiagram',
  entities,
  ...extra,
});
const rels = (pairs: string[][]) => ({ type: 'mermaid_relationships', path: 'd.md', pairs });
const keys = (entities: string[]) => ({ type: 'mermaid_keys', path: 'd.md', entities });
const sql = (objects: { kind: string; name: string }[]) => ({ type: 'sql_defines', path: 'a.sql', objects });

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'check-py-mm-'));
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

describe('mermaid_entities (erDiagram)', () => {
  it('finds entities case-insensitively from relationships and attribute blocks', () => {
    const out = runCheck({ 'd.md': fixture('er-good.md') }, ents(['shipment', 'PARCEL', 'Depot', 'ROUTE', 'CUSTOMER']));
    expect(out).toContain('[PASS]');
  });

  it('missing entity: FAIL naming it', () => {
    const out = runCheck({ 'd.md': er('CUSTOMER ||--o{ SHIPMENT : places') }, ents(['CUSTOMER', 'DEPOT']));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('DEPOT is not in your ER diagram');
    expect(out).not.toContain('CUSTOMER is not');
  });

  it('%% comments are ignored', () => {
    const out = runCheck({ 'd.md': er('%% DEPOT ||--o{ ROUTE : starts\nCUSTOMER ||--o{ SHIPMENT : places') }, ents(['DEPOT']));
    expect(out).toContain('DEPOT is not in your ER diagram');
  });

  it('no mermaid block: reason says so', () => {
    const out = runCheck({ 'd.md': '# nothing here\n' }, ents(['DEPOT']));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('No ```mermaid block found in d.md');
  });

  it('missing file: FAIL, cannot find', () => {
    const out = runCheck({}, ents(['DEPOT']));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('cannot find d.md');
  });

  it('a flowchart block is not an erDiagram', () => {
    const out = runCheck({ 'd.md': '```mermaid\nflowchart LR\n  A[Depot] --> B[X]\n```\n' }, ents(['Depot']));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('erDiagram');
  });

  it('{{TOKENS}} in path are filled', () => {
    const out = runCheck({ 'fm/d.md': er('DEPOT ||--o{ ROUTE : starts') }, ents(['DEPOT'], { path: '{{PROJECT}}/d.md' }));
    expect(out).toContain('[PASS]');
  });
});

describe('mermaid_entities (flowchart)', () => {
  const fc = (body: string) => '```mermaid\nflowchart LR\n' + body + '\n```\n';
  const flow = (entities: string[]) => ents(entities, { diagram: 'flowchart' });

  it('counts node labels in every bracket style', () => {
    const body = [
      '  S[SwiftShip] --> C(Customer)',
      '  C --> D{Depot?}',
      '  D --> P([Parcel])',
      '  P --> DB[(Database)]',
      '  subgraph Outside',
      '    X[Courier]',
      '  end',
    ].join('\n');
    const out = runCheck({ 'd.md': fc(body) }, flow(['swiftship', 'Customer', 'Depot', 'Parcel', 'Database', 'Courier', 'Outside']));
    expect(out).toContain('[PASS]');
  });

  it('accepts bare ids and graph keyword', () => {
    const text = '```mermaid\ngraph TD\n  Customer --> SwiftShip\n  SwiftShip --> Depot\n```\n';
    expect(runCheck({ 'd.md': text }, flow(['Customer', 'SwiftShip', 'Depot']))).toContain('[PASS]');
  });

  it.each([
    ['plural label', '  C[Customers] --> S[SwiftShip]', ['Customer', 'SwiftShip']],
    ['multi-word label', '  D[Depot staff] --> S[SwiftShip]', ['Depot', 'SwiftShip']],
    ['long label', '  S[SwiftShip data platform] --> C[Customer]', ['SwiftShip', 'Customer']],
    ['spaced name', '  B[Swift Ship] --> C[Customer]', ['SwiftShip', 'Customer']],
    ['upper-case label', '  C[CUSTOMERS] --> D[Depots]', ['Customer', 'Depot']],
    ['plural wanted, singular label', '  C[Customer] --> D[Depot]', ['Customers', 'Depots']],
  ])('accepts %s', (_name, body, wanted) => {
    expect(runCheck({ 'd.md': fc(body as string) }, flow(wanted as string[]))).toContain('[PASS]');
  });

  it('a wanted multi-word entity needs all its words', () => {
    const body = '  A[Depot staff] --> B[Customer]';
    expect(runCheck({ 'd.md': fc(body) }, flow(['Depot staff']))).toContain('[PASS]');
    expect(runCheck({ 'd.md': fc(body) }, flow(['Depot manager']))).toContain('[FAIL]');
  });

  it('a different word still does not match: Courier is not Depot', () => {
    const out = runCheck({ 'd.md': fc('  A[Courier] --> B[SwiftShip]') }, flow(['Depot']));
    expect(out).toContain('Depot is not in your diagram');
  });

  it('missing node: FAIL naming it', () => {
    const out = runCheck({ 'd.md': fc('  A[Customer] --> B(SwiftShip)') }, flow(['Customer', 'Depot']));
    expect(out).toContain('Depot is not in your diagram');
  });

  it('edge labels do not count as nodes', () => {
    const out = runCheck({ 'd.md': fc('  A[Customer] -->|Depot| B[SwiftShip]') }, flow(['Depot']));
    expect(out).toContain('[FAIL]');
  });
});

describe('mermaid frontmatter and directives', () => {
  const wrap = (lines: string[]) => '```mermaid\n' + lines.join('\n') + '\n```\n';
  it('a title: frontmatter block before erDiagram is skipped', () => {
    const text = wrap(['---', 'title: SwiftShip ER', '---', 'erDiagram', '  CUSTOMER ||--o{ SHIPMENT : books']);
    expect(runCheck({ 'd.md': text }, ents(['CUSTOMER', 'SHIPMENT']))).toContain('[PASS]');
  });
  it('frontmatter before a flowchart, with blank and %% lines', () => {
    const text = wrap(['---', 'title: Context', '---', '', '%% a comment', '%%{init: {"theme":"neutral"}}%%', 'flowchart LR', '  A[Customer] --> B[SwiftShip]']);
    expect(runCheck({ 'd.md': text }, ents(['Customer', 'SwiftShip'], { diagram: 'flowchart' }))).toContain('[PASS]');
  });
  it('frontmatter does not make a flowchart count as an erDiagram', () => {
    const text = wrap(['---', 'title: x', '---', 'flowchart LR', '  A --> B']);
    expect(runCheck({ 'd.md': text }, ents(['A']))).toContain('No erDiagram found');
  });
});

describe('mermaid_relationships', () => {
  const cards = ['||--o{', '}o--||', '|o--|{', '}|..|{', '||--||', 'o{--o|'];
  for (const c of cards) {
    it('matches cardinality ' + c + ' in either direction', () => {
      const text = er('CUSTOMER ' + c + ' SHIPMENT : has');
      expect(runCheck({ 'd.md': text }, rels([['CUSTOMER', 'SHIPMENT']]))).toContain('[PASS]');
      expect(runCheck({ 'd.md': text }, rels([['shipment', 'customer']]))).toContain('[PASS]');
    });
  }

  it('missing pair: FAIL naming the pair, without cardinality hints', () => {
    const out = runCheck({ 'd.md': fixture('er-good.md') }, rels([['CUSTOMER', 'PARCEL']]));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('CUSTOMER and PARCEL');
    expect(out).not.toMatch(/\|\||o\{/);
  });

  it('reports every missing pair', () => {
    const out = runCheck(
      { 'd.md': er('CUSTOMER ||--o{ SHIPMENT : places') },
      rels([['CUSTOMER', 'SHIPMENT'], ['DEPOT', 'ROUTE'], ['ROUTE', 'PARCEL']]),
    );
    expect(out).toContain('DEPOT and ROUTE');
    expect(out).toContain('ROUTE and PARCEL');
    expect(out).not.toContain('CUSTOMER and SHIPMENT');
  });

  it('commented-out relationship does not count', () => {
    const out = runCheck({ 'd.md': er('%% DEPOT ||--o{ ROUTE : starts\nCUSTOMER ||--o{ SHIPMENT : places') }, rels([['DEPOT', 'ROUTE']]));
    expect(out).toContain('[FAIL]');
  });

  it('no mermaid block: reason says so', () => {
    expect(runCheck({ 'd.md': 'hi' }, rels([['A', 'B']]))).toContain('No ```mermaid block found in d.md');
  });
});

describe('mermaid_keys', () => {
  it('all PK present (PK, FK counts)', () => {
    const out = runCheck({ 'd.md': fixture('er-good.md') }, keys(['SHIPMENT', 'PARCEL', 'DEPOT', 'ROUTE', 'CUSTOMER']));
    expect(out).toContain('[PASS]');
  });

  it('entity with only FK has no PK: FAIL naming it', () => {
    const text = er('CUSTOMER {\n int id PK\n}\nSHIPMENT {\n int customer_id FK\n string name\n}');
    const out = runCheck({ 'd.md': text }, keys(['CUSTOMER', 'SHIPMENT']));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('SHIPMENT has no PK');
    expect(out).not.toContain('CUSTOMER has no PK');
  });

  it('entity with no attribute block: FAIL naming it', () => {
    const out = runCheck({ 'd.md': er('DEPOT ||--o{ ROUTE : starts') }, keys(['DEPOT']));
    expect(out).toContain('DEPOT has no PK');
  });

  it('PK inside a comment does not count; inline braces on one line work', () => {
    const text = er('DEPOT {\n int id "PK later"\n %% int x PK\n}\nROUTE { int id PK }');
    const out = runCheck({ 'd.md': text }, keys(['DEPOT', 'ROUTE']));
    expect(out).toContain('DEPOT has no PK');
    expect(out).not.toContain('ROUTE has no PK');
  });

  it('no mermaid block: reason says so', () => {
    expect(runCheck({ 'd.md': 'hi' }, keys(['A']))).toContain('No ```mermaid block found in d.md');
  });
});

describe('sql_defines', () => {
  const T = (name: string) => ({ kind: 'table', name });

  it('finds plain, schema-qualified and bracketed tables', () => {
    const text = 'CREATE TABLE dbo.Shipment (id int);\nCREATE TABLE [dbo].[Parcel] (id int);\nCREATE TABLE Depot (id int);\n';
    const out = runCheck({ 'a.sql': text }, sql([T('Shipment'), T('Parcel'), T('depot')]));
    expect(out).toContain('[PASS]');
  });

  it('create or alter view / procedure, case-insensitive', () => {
    const text = 'create or alter view dbo.vw_Open AS select 1;\nCREATE OR ALTER PROC [dbo].[usp_Load] AS select 1;\n';
    const out = runCheck({ 'a.sql': text }, sql([{ kind: 'view', name: 'VW_OPEN' }, { kind: 'procedure', name: 'usp_load' }]));
    expect(out).toContain('[PASS]');
  });

  it('create procedure spelled out, and IF NOT EXISTS style', () => {
    const text = 'CREATE PROCEDURE usp_One AS select 1;\nCREATE TABLE IF NOT EXISTS Route (id int);\n';
    expect(runCheck({ 'a.sql': text }, sql([{ kind: 'procedure', name: 'usp_One' }, T('Route')]))).toContain('[PASS]');
  });

  it('ignores -- line comments and /* block comments */', () => {
    const text = '-- CREATE TABLE dbo.Shipment (id int);\n/* CREATE TABLE Parcel (id int); */\nCREATE TABLE Depot (id int);';
    const out = runCheck({ 'a.sql': text }, sql([T('Shipment'), T('Parcel'), T('Depot')]));
    expect(out).toContain('[FAIL]');
    expect(out).toContain('table Shipment');
    expect(out).toContain('table Parcel');
    expect(out).not.toContain('table Depot');
  });

  it('wrong kind does not match (view vs table)', () => {
    const out = runCheck({ 'a.sql': 'CREATE VIEW Shipment AS select 1;' }, sql([T('Shipment')]));
    expect(out).toContain('[FAIL]');
  });

  it('name must match whole word, not a prefix', () => {
    const out = runCheck({ 'a.sql': 'CREATE TABLE ShipmentItem (id int);' }, sql([T('Shipment')]));
    expect(out).toContain('[FAIL]');
  });

  it('missing file: FAIL cannot find', () => {
    expect(runCheck({}, sql([T('X')]))).toContain('cannot find a.sql');
  });

  it('output stays ASCII', () => {
    const out = runCheck({ 'd.md': 'hi' }, keys(['A']));
    // eslint-disable-next-line no-control-regex
    expect(/^[\x00-\x7F]*$/.test(out)).toBe(true);
  });
});

describe('review fixes', () => {
  const crlf = (t: string) => t.replace(/\n/g, '\r\n');

  it('CRLF files work for ER, flowchart and SQL', () => {
    const e = ['SHIPMENT', 'PARCEL', 'DEPOT', 'ROUTE', 'CUSTOMER'];
    expect(runCheck({ 'd.md': crlf(fixture('er-good.md')) }, ents(e))).toContain('[PASS]');
    expect(runCheck({ 'd.md': crlf(fixture('er-good.md')) }, keys(e))).toContain('[PASS]');
    expect(runCheck({ 'd.md': crlf(fixture('er-good.md')) }, rels([['CUSTOMER', 'SHIPMENT']]))).toContain('[PASS]');
    const fc = crlf('```mermaid\nflowchart LR\n  A[Customer] --> B[Depot]\n```\n');
    expect(runCheck({ 'd.md': fc }, ents(['Customer', 'Depot'], { diagram: 'flowchart' }))).toContain('[PASS]');
    expect(runCheck({ 'a.sql': crlf('-- c\nCREATE TABLE Depot (id int);\n') }, sql([{ kind: 'table', name: 'Depot' }]))).toContain('[PASS]');
  });

  it('trailing %% comments are ignored', () => {
    const fc = '```mermaid\nflowchart LR\n  A[Customer] --> B[Depot] %% Courier\n```\n';
    expect(runCheck({ 'd.md': fc }, ents(['Courier'], { diagram: 'flowchart' }))).toContain('[FAIL]');
    const t = er('DEPOT {\n int id %% PK\n}');
    expect(runCheck({ 'd.md': t }, keys(['DEPOT']))).toContain('DEPOT has no PK');
  });

  it('an attribute named PK is not a key', () => {
    expect(runCheck({ 'd.md': er('DEPOT {\n int PK\n}') }, keys(['DEPOT']))).toContain('DEPOT has no PK');
    expect(runCheck({ 'd.md': er('DEPOT {\n int id PK "note"\n}') }, keys(['DEPOT']))).toContain('[PASS]');
    expect(runCheck({ 'd.md': er('DEPOT {\n int id FK, PK\n}') }, keys(['DEPOT']))).toContain('[PASS]');
  });

  it('SQL strings and comments are handled properly', () => {
    const T = [{ kind: 'table', name: 'Shipment' }];
    expect(runCheck({ 'a.sql': "PRINT 'CREATE TABLE Shipment';" }, sql(T))).toContain('[FAIL]');
    expect(runCheck({ 'a.sql': "SELECT '--x'; CREATE TABLE Shipment (id int);" }, sql(T))).toContain('[PASS]');
    expect(runCheck({ 'a.sql': "SELECT 'it''s'; CREATE TABLE Shipment (id int);" }, sql(T))).toContain('[PASS]');
    expect(runCheck({ 'a.sql': '/* start\nCREATE TABLE Shipment (id int);' }, sql(T))).toContain('[FAIL]');
  });

  it('ER alias form DEPOT["Depot site"] { } is accepted', () => {
    const t = er('DEPOT["Depot site"] {\n int id PK\n}');
    expect(runCheck({ 'd.md': t }, ents(['DEPOT']))).toContain('[PASS]');
    expect(runCheck({ 'd.md': t }, keys(['DEPOT']))).toContain('[PASS]');
  });
});
