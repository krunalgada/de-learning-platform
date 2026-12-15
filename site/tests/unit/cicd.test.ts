import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { parse } from 'yaml';

/**
 * CI/CD code is tested code (Plan 15 Task 2): the workflows, the release pipeline, the SQL tests, the scripts
 * and the project additions under evaluation/reference/<company>/. The rules are the plan's Review Focus:
 * no secret anywhere, no publish that can lose data, no test that writes to production, and no way to
 * production without the approval. Each rule is a function that returns problems, with fixtures that fail.
 */

const ROOT = join(__dirname, '..', '..', '..');
const REF = join(ROOT, 'evaluation', 'reference');

interface Company {
  name: string;
  project: string; // the .sqlproj in m05-source-db
  unitTests: string[];
  integrationTests: string[];
  counts: string[]; // the m14-expected.json reference keys 01-reference-data.sql checks
  targets: { table: string; parent: string; procedure: string; columns: RegExp[]; key: [string, string] };
  index: { name: string; file: string };
  protectedTables: string[]; // M14 never alters these (CD8), except for the drift index (L11)
  lessonStages: boolean; // only FreshMart code is quoted by lessons, so only it has stage snapshots
}

const COMPANIES: Company[] = [
  {
    name: 'freshmart',
    project: 'fm_source.sqlproj',
    unitTests: [
      '01-fn-line-total.sql',
      '02-place-order.sql',
      '03-place-order-unknown-product.sql',
      '04-set-store-target.sql',
      '05-set-store-target-bad-month.sql',
      '06-top-customers-same-answer.sql', // Plan 16 MO2: guards the rewritten report procedure
    ],
    integrationTests: ['01-reference-data.sql', '02-objects-exist.sql'],
    counts: ['stores', 'products'],
    targets: {
      table: 'store_targets',
      parent: 'stores',
      procedure: 'usp_set_store_target',
      columns: [/\bstore_id\s+int\s+NOT\s+NULL/i, /\btarget_month\s+date\s+NOT\s+NULL/i, /\bsales_target\s+decimal\(\s*12\s*,\s*2\s*\)\s+NOT\s+NULL/i],
      key: ['store_id', 'target_month'],
    },
    index: { name: 'ix_orders_order_ts', file: 'ix_orders_order_ts.sql' },
    protectedTables: ['stores', 'orders'],
    lessonStages: true,
  },
  {
    name: 'swiftship',
    project: 'ss_source.sqlproj',
    unitTests: [
      '01-fn-parcel-volume.sql',
      '02-book-shipment.sql',
      '03-book-shipment-unknown-route.sql',
      '04-set-depot-target.sql',
      '05-set-depot-target-bad-month.sql',
      '06-late-shipments-same-answer.sql', // Plan 16 MO2: guards the rewritten report procedure
    ],
    integrationTests: ['01-reference-data.sql', '02-objects-exist.sql'],
    counts: ['depots', 'routes'],
    targets: {
      table: 'depot_targets',
      parent: 'depots',
      procedure: 'usp_set_depot_target',
      columns: [/\bdepot_id\s+int\s+NOT\s+NULL/i, /\btarget_month\s+date\s+NOT\s+NULL/i, /\bparcels_target\s+int\s+NOT\s+NULL/i],
      key: ['depot_id', 'target_month'],
    },
    index: { name: 'ix_shipments_booked_ts', file: 'ix_shipments_booked_ts.sql' },
    protectedTables: ['depots', 'shipments'],
    lessonStages: false,
  },
];

const read = (f: string) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

// ------------------------------------------------------------ YAML helpers

/** Every string under a key that holds script text, anywhere in a parsed YAML document. */
function scriptsIn(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(scriptsIn);
  if (node === null || typeof node !== 'object') return [];
  return Object.entries(node).flatMap(([k, v]) => (['run', 'script', 'bash', 'pwsh', 'inlineScript'].includes(k) && typeof v === 'string' ? [v] : scriptsIn(v)));
}

/** Every mapping in a parsed YAML document. */
function mappings(node: unknown): Record<string, any>[] {
  if (Array.isArray(node)) return node.flatMap(mappings);
  if (node === null || typeof node !== 'object') return [];
  return [node as Record<string, any>, ...Object.values(node).flatMap(mappings)];
}

// ------------------------------------------------------------ workflows

/** drift-check.ps1's -DropsOnly switch, also when PowerShell would accept it shortened. */
const DROPS_ONLY = /\s-Dr\w*/i;

const ALLOWED_USES = ['actions/checkout@v4', 'actions/setup-dotnet@v4', 'actions/upload-artifact@v4', 'actions/download-artifact@v4', 'azure/login@v2'];
const ALLOWED_SECRETS = ['AZURE_CLIENT_ID', 'AZURE_TENANT_ID', 'AZURE_SUBSCRIPTION_ID'];

/** Rules every workflow and pipeline file follows. `refDir` is the company's reference folder. */
function yamlProblems(text: string, refDir: string): string[] {
  const problems: string[] = [];
  const doc = parse(text);
  for (const m of mappings(doc)) {
    if (typeof m.uses === 'string' && !ALLOWED_USES.includes(m.uses)) problems.push(`action not on the allow-list: ${m.uses}`);
  }
  for (const m of text.matchAll(/\bsecrets\.(\w+)/g)) if (!ALLOWED_SECRETS.includes(m[1])) problems.push(`unknown secret ${m[1]}`);
  const banned = text.match(/creds:|client-secret|password|create-for-rbac|get-access-token/i);
  if (banned) problems.push(`banned word: ${banned[0]}`);
  for (const script of scriptsIn(doc)) {
    for (const m of script.matchAll(/dotnet\s+build\s+(\S+)/g)) {
      if (!existsSync(join(refDir, m[1]))) problems.push(`dotnet build of a file that is not in the reference: ${m[1]}`);
    }
  }
  return problems;
}

function ciProblems(text: string): string[] {
  const problems: string[] = [];
  const doc = parse(text);
  if (Object.keys(doc.on ?? {}).join() !== 'pull_request') problems.push('sql-ci must trigger on pull_request only');
  if (mappings(doc).some((m) => 'id-token' in m)) problems.push('sql-ci must not ask for an id-token');
  if (/azure\/login/i.test(text)) problems.push('sql-ci must not sign in to Azure');
  return problems;
}

function cdProblems(text: string): string[] {
  const problems: string[] = [];
  const doc = parse(text);
  if (Object.keys(doc.on ?? {}).join() !== 'push') problems.push('sql-cd must trigger on push only');
  if (JSON.stringify(doc.on?.push?.branches) !== '["main"]') problems.push('sql-cd must run for main only');
  const deploy = doc.jobs?.['deploy-test'];
  if (![deploy?.needs].flat().includes('build')) problems.push('deploy-test must need build');
  const wanted = JSON.stringify([['contents', 'read'], ['id-token', 'write']]);
  if (JSON.stringify(Object.entries(deploy?.permissions ?? {}).sort()) !== wanted) {
    problems.push('deploy-test permissions must be exactly id-token: write and contents: read');
  }
  const elsewhere = [doc.permissions, ...Object.entries(doc.jobs ?? {}).filter(([name]) => name !== 'deploy-test').map(([, job]: [string, any]) => job.permissions)];
  if (elsewhere.some((p) => p && (typeof p === 'string' || 'id-token' in p))) problems.push('only deploy-test may ask for an id-token');
  if (mappings(doc).some((m) => 'continue-on-error' in m || 'if' in m)) problems.push('no continue-on-error or if: a failed step must stop the deployment');
  if (scriptsIn(doc).some((s) => DROPS_ONLY.test(s))) problems.push('no -DropsOnly: test must match the project exactly');
  return problems;
}

// ------------------------------------------------------------ release pipeline

function releaseProblems(text: string): string[] {
  const problems: string[] = [];
  const doc = parse(text);
  if (doc.trigger !== 'none') problems.push('trigger must be none');
  if (doc.pr !== 'none') problems.push('pr must be none');
  const stages: any[] = doc.stages ?? [];
  const order = stages.map((s) => s.stage).join();
  if (order !== 'Build,VerifyTest,CheckProd,Prod') problems.push(`stages must be Build, VerifyTest, CheckProd, Prod (found ${order})`);
  const prod = stages.find((s) => s.stage === 'Prod');
  const needs = [prod?.dependsOn].flat();
  for (const s of ['VerifyTest', 'CheckProd']) if (!needs.includes(s)) problems.push(`Prod must depend on ${s}`);
  const deployments = (prod?.jobs ?? []).filter((j: any) => j.deployment && (j.environment === 'prod' || j.environment?.name === 'prod'));
  if (deployments.length !== 1 || prod?.jobs?.length !== 1) problems.push('Prod must be one deployment job with environment prod');
  // A condition such as always() or failed() would let a stage run after a check failed.
  if (mappings(doc).some((m) => 'condition' in m)) problems.push('no condition: it could skip a failed check or the approval');
  if (mappings(doc).some((m) => 'continueOnError' in m)) problems.push('no continueOnError: a failed check must stop the release');
  const verify = stages.find((s) => s.stage === 'VerifyTest');
  if (scriptsIn(verify).some((s) => DROPS_ONLY.test(s))) problems.push('no -DropsOnly in VerifyTest: test must match the project exactly');
  for (const stage of stages) {
    if (stage.stage !== 'Prod' && scriptsIn(stage).some((s) => /\/(Action|a):Publish\b/i.test(s))) problems.push(`stage ${stage.stage} publishes: only Prod may`);
  }
  for (const m of mappings(doc)) {
    if (m.task === 'AzureCLI@2' && m.inputs?.azureSubscription !== 'sc-sql-prod') problems.push('every AzureCLI@2 task must use azureSubscription: sc-sql-prod');
  }
  for (const line of scriptsIn(doc).flatMap((s) => s.split('\n'))) {
    if (!line.includes('run-sql-tests.ps1')) continue;
    if (!/-Folder\s+["']?m14-cicd\/sql-tests\/integration["']?\s*$/.test(line.trim())) problems.push(`only integration/ may be run by the release: ${line.trim()}`);
  }
  return problems;
}

// ------------------------------------------------------------ SqlPackage

/** Command lines of a .ps1 or YAML file, with continued lines joined and comment lines dropped. */
function commandLines(name: string, text: string): string[] {
  const blocks = /\.ya?ml$/.test(name) ? scriptsIn(parse(text)) : [text];
  return blocks.flatMap((b) =>
    b
      .split('\n')
      .filter((l) => !l.trim().startsWith('#'))
      .join('\n')
      .replace(/[`\\]\n\s*/g, ' ')
      .split('\n'),
  );
}

function sqlPackageProblems(name: string, text: string): string[] {
  const problems: string[] = [];
  for (const line of commandLines(name, text)) {
    if (/\/(Action|a):Publish\b/i.test(line) && !/\/p:BlockOnPossibleDataLoss=true\b/i.test(line)) {
      problems.push(`${basename(name)}: publish without /p:BlockOnPossibleDataLoss=true`);
    }
    if (/DropObjectsNotInSource/i.test(line) && !(basename(name) === 'drift-check.ps1' && /\/Action:DeployReport\b/i.test(line))) {
      problems.push(`${basename(name)}: DropObjectsNotInSource is only for the deploy report in drift-check.ps1`);
    }
    if (/\/(TargetPassword|TargetUser|tp|tu):/i.test(line)) problems.push(`${basename(name)}: SqlPackage must not take a user or password`);
  }
  return problems;
}

// ------------------------------------------------------------ SQL

/** SQL without comments; with `strings` false the text inside quotes is emptied too. */
const code = (sql: string, strings = true) =>
  sql.replace(/(N?'(?:[^']|'')*')|--[^\n]*|\/\*[\s\S]*?\*\//g, (_m, s) => (s === undefined ? ' ' : strings ? s : "''"));

const TEST_NAME = /^\d\d-[a-z0-9-]+\.sql$/;

function unitTestProblems(name: string, sql: string): string[] {
  const problems: string[] = [];
  if (!TEST_NAME.test(name)) problems.push('file name must be NN-name.sql');
  const c = code(sql, false);
  const positive = /\bTHROW\s+50100\b/i.test(c);
  const negative = /\bTHROW\s+50101\b/i.test(c);
  if (!positive && !negative) problems.push('no THROW 501 failure path');
  if (/\bCOMMIT\b/i.test(c)) problems.push('a test never commits');
  if (/\b(UPDATE|DELETE|MERGE|CREATE|ALTER|DROP|TRUNCATE)\b/i.test(c)) problems.push('a unit test only calls the object and does guarded setup inserts');
  const begin = c.search(/\bBEGIN\s+TRAN(SACTION)?\b/i);
  const firstCall = c.search(/\b(EXEC|EXECUTE|INSERT)\b|\bdbo\.fn_\w+\s*\(/i);
  if (begin < 0 || (firstCall >= 0 && firstCall < begin)) problems.push('BEGIN TRAN must come before the first call');
  // A setup row (a table the post-deployment script does not fill) is allowed, but only if it is missing.
  for (const m of c.matchAll(/\bINSERT\b/gi)) {
    const statement = c.slice(c.lastIndexOf(';', m.index) + 1, m.index);
    if (!/\bIF\s+NOT\s+EXISTS\b/i.test(statement)) problems.push('a setup INSERT must be guarded with IF NOT EXISTS');
  }
  if (positive && !/\bROLLBACK(\s+TRAN(SACTION)?)?\s*;?\s*$/i.test(c)) problems.push('a positive test must end with ROLLBACK');
  if (negative) {
    if (!/\bBEGIN\s+CATCH\b/i.test(c)) problems.push('a negative test needs BEGIN CATCH');
    if (!/ERROR_NUMBER\(\)\s*(=|<>|!=)\s*\d+/i.test(c)) problems.push('a negative test must compare ERROR_NUMBER()');
    if (!/\bIF\s+@@TRANCOUNT\s*>\s*0\s+ROLLBACK\b/i.test(c)) problems.push('a negative test must end with IF @@TRANCOUNT > 0 ROLLBACK');
  }
  // The learner may have changed a price (M05-L16), so a test reads it from dbo.products.
  if (/unit_price\s*(=|<>|<|>)\s*\d|fn_line_total\s*\([^,()]+,\s*\d/i.test(c)) problems.push('hard-coded unit price');
  return problems;
}

function integrationTestProblems(name: string, sql: string): string[] {
  const problems: string[] = [];
  if (!TEST_NAME.test(name)) problems.push('file name must be NN-name.sql');
  const c = code(sql, false);
  const write = c.match(/\b(INSERT|UPDATE|DELETE|MERGE|EXEC|EXECUTE|CREATE|ALTER|DROP|COMMIT|TRUNCATE|GRANT|INTO)\b/i);
  if (write) problems.push(`integration tests only read: ${write[0].toUpperCase()}`);
  if (!/\bTHROW\s+501\d\d\b/i.test(c)) problems.push('no THROW 501 failure path');
  return problems;
}

/** A role script runs in one database only: its first statement stops it anywhere else. */
function guardProblems(sql: string, token: string): string[] {
  const c = code(sql, false);
  const problems: string[] = [];
  if (!code(sql).trim().startsWith(`IF DB_NAME() <> N'{{${token}}}' THROW`)) problems.push(`must start with IF DB_NAME() <> N'{{${token}}}' THROW`);
  // THROW ends only its own batch: after a GO the rest would run in the wrong database.
  if (/^\s*GO\b/im.test(c)) problems.push('no GO: the guard only protects its own batch');
  return problems;
}

/** GitHub's side of the course never names the production database. */
function prodNameProblems(name: string, text: string): string[] {
  return text.includes('{{SQL_DB_PROD}}') ? [`${name} names the production database`] : [];
}

function readOnlyGrantProblems(sql: string): string[] {
  const c = code(sql);
  const problems: string[] = [];
  for (const m of c.matchAll(/\bGRANT\b[^;]*/gi)) if (!/^GRANT\s+VIEW\s+DEFINITION\s+TO\s+\[/i.test(m[0])) problems.push(`unexpected grant: ${m[0].trim()}`);
  for (const m of c.matchAll(/\bALTER\s+ROLE\s+(\w+)/gi)) if (m[1].toLowerCase() !== 'db_datareader') problems.push(`unexpected role: ${m[1]}`);
  if (/sp_addrolemember|db_owner|ALTER\s+AUTHORIZATION/i.test(c)) problems.push('the release identity only reads in test');
  if (!/ALTER\s+ROLE\s+db_datareader\s+ADD\s+MEMBER/i.test(c)) problems.push('missing db_datareader membership');
  if (!/GRANT\s+VIEW\s+DEFINITION/i.test(c)) problems.push('missing GRANT VIEW DEFINITION');
  return problems;
}

/** M14 adds objects; it never changes the tables that earlier modules bound things to (CD8). */
function alterProblems(sql: string, tables: string[], allowIndex?: string): string[] {
  let c = code(sql, false);
  if (allowIndex) c = c.replace(new RegExp(`CREATE\\s+NONCLUSTERED\\s+INDEX\\s+${allowIndex}\\s+ON\\s+dbo\\.\\w+`, 'gi'), ' ');
  const t = `(?:dbo\\.)?\\[?(${tables.join('|')})\\]?(?![\\w])`;
  const hit = c.match(new RegExp(`\\b(ALTER\\s+TABLE|DROP\\s+TABLE|CREATE\\s+TABLE|INSERT\\s+INTO|UPDATE|DELETE\\s+FROM|MERGE|TRUNCATE\\s+TABLE)\\s+${t}|\\bINDEX\\s+\\w+\\s+ON\\s+${t}`, 'i'));
  return hit ? [`changes a protected table: ${hit[0]}`] : [];
}

/** Names of the tables, views, functions and procedures the project defines. */
function projectObjects(dir: string): string[] {
  return walk(dir)
    .filter((f) => f.endsWith('.sql') && !/[\\/](bin|obj|Scripts)[\\/]/.test(f))
    .flatMap((f) => [...code(read(f)).matchAll(/\bCREATE\s+(?:TABLE|VIEW|FUNCTION|PROCEDURE)\s+dbo\.(\w+)/gi)].map((m) => m[1]))
    .sort();
}

/** The names in the VALUES list: one `(N'name'),` per line. */
const listedObjects = (sql: string) => [...code(sql).matchAll(/^\s*\(N'(\w+)'\),?\s*$/gm)].map((m) => m[1]).sort();

// ------------------------------------------------------------ the reference files

for (const c of COMPANIES) {
  const dir = join(REF, c.name);
  const file = (p: string) => read(join(dir, p));
  const expected = JSON.parse(read(join(ROOT, 'site', 'public', 'datasets', 'm14-expected.json')))[c.name];

  describe(`${c.name}: workflows`, () => {
    it('sql-ci.yml builds on pull requests and signs in to nothing', () => {
      const text = file('.github/workflows/sql-ci.yml');
      expect([...yamlProblems(text, dir), ...ciProblems(text)]).toEqual([]);
      const doc = parse(text);
      expect(doc.on.pull_request.paths).toEqual(['m05-source-db/**', 'm14-cicd/sql-tests/**', '.github/workflows/sql-ci.yml']);
      expect(Object.keys(doc.jobs)).toEqual(['build']);
      expect(scriptsIn(doc).join('\n')).toContain(`dotnet build m05-source-db/${c.project} -c Release`);
      expect(text).toContain('name: dacpac');
    });

    it('sql-cd.yml deploys main to test with a federated sign-in, then runs both kinds of test', () => {
      const text = file('.github/workflows/sql-cd.yml');
      expect([...yamlProblems(text, dir), ...cdProblems(text)]).toEqual([]);
      const doc = parse(text);
      expect(doc.on.push.paths).toEqual(['m05-source-db/**', 'm14-cicd/sql-tests/**', '.github/workflows/sql-cd.yml']);
      expect(Object.keys(doc.jobs)).toEqual(['build', 'deploy-test']);
      const login = doc.jobs['deploy-test'].steps.find((s: any) => s.uses === 'azure/login@v2');
      expect(login.with).toEqual({
        'client-id': '${{ secrets.AZURE_CLIENT_ID }}',
        'tenant-id': '${{ secrets.AZURE_TENANT_ID }}',
        'subscription-id': '${{ secrets.AZURE_SUBSCRIPTION_ID }}',
        'allow-no-subscriptions': true,
      });
      const run = scriptsIn(doc.jobs['deploy-test']).join('\n');
      expect(run).toContain('dotnet tool install -g microsoft.sqlpackage');
      expect(run).toContain('/Action:Publish');
      expect(run).toContain('Initial Catalog={{SQL_DB_TEST}};Authentication=Active Directory Default;Encrypt=True;');
      expect(run.indexOf('sql-tests/unit')).toBeGreaterThan(run.indexOf('/Action:Publish'));
      expect(run.indexOf('sql-tests/integration')).toBeGreaterThan(run.indexOf('sql-tests/unit'));
    });
  });

  describe(`${c.name}: azure-pipelines/release.yml`, () => {
    it('runs only by hand, checks test and prod, and publishes behind the prod environment', () => {
      const text = file('azure-pipelines/release.yml');
      expect([...yamlProblems(text, dir), ...releaseProblems(text)]).toEqual([]);
      const stages = Object.fromEntries(parse(text).stages.map((s: any) => [s.stage, scriptsIn(s).join('\n')]));
      expect(stages.VerifyTest).toContain('drift-check.ps1');
      expect(stages.VerifyTest).toContain('$(testDatabase)');
      expect(stages.VerifyTest).not.toContain('$(prodDatabase)');
      expect(stages.VerifyTest).toContain('run-sql-tests.ps1');
      expect(stages.CheckProd).toMatch(/drift-check\.ps1.*\$\(prodDatabase\).*-DropsOnly/);
      expect(stages.CheckProd).toContain('/Action:DeployReport');
      expect(text).toContain('prod-deploy-report');
      expect(stages.Prod).toContain('/Action:Publish');
      expect(stages.Prod.indexOf('run-sql-tests.ps1')).toBeGreaterThan(stages.Prod.indexOf('/Action:Publish'));
    });
  });

  describe(`${c.name}: SqlPackage and environments`, () => {
    const files = [...walk(join(dir, '.github')), ...walk(join(dir, 'azure-pipelines')), ...walk(join(dir, 'm14-cicd'))].filter((f) => /\.(ya?ml|ps1)$/.test(f));

    it('every publish blocks data loss; drops are only ever reported; no SQL user or password', () => {
      expect(files.length).toBeGreaterThanOrEqual(8);
      expect(files.flatMap((f) => sqlPackageProblems(f, read(f)))).toEqual([]);
    });

    it('nothing GitHub runs can name the production database', () => {
      const github = [join(dir, '.github', 'workflows', 'sql-ci.yml'), join(dir, '.github', 'workflows', 'sql-cd.yml'), ...walk(join(dir, 'm14-cicd')).filter((f) => basename(f).startsWith('05-'))];
      expect(github.length).toBeGreaterThanOrEqual(4);
      expect(github.flatMap((f) => prodNameProblems(basename(f), read(f)))).toEqual([]);
    });

    it('each role script stops in the wrong database, and the release identity only reads in test', () => {
      expect(guardProblems(file('m14-cicd/sql/05-deploy-user.sql'), 'SQL_DB_TEST')).toEqual([]);
      expect(guardProblems(file('m14-cicd/sql/11-release-user-test.sql'), 'SQL_DB_TEST')).toEqual([]);
      expect(guardProblems(file('m14-cicd/sql/11-release-user-prod.sql'), 'SQL_DB_PROD')).toEqual([]);
      expect(readOnlyGrantProblems(file('m14-cicd/sql/11-release-user-test.sql'))).toEqual([]);
      for (const f of walk(join(dir, 'm14-cicd', 'sql'))) expect(read(f)).not.toMatch(/\bPUBLIC\b/i);
    });
  });

  describe(`${c.name}: SQL tests`, () => {
    const folder = (kind: string) => join(dir, 'm14-cicd', 'sql-tests', kind);

    it('has exactly the course tests', () => {
      expect(readdirSync(folder('unit')).sort()).toEqual(c.unitTests);
      expect(readdirSync(folder('integration')).sort()).toEqual(c.integrationTests);
    });

    it('unit tests roll everything back and fail loudly', () => {
      for (const f of walk(folder('unit'))) expect(unitTestProblems(basename(f), read(f)), basename(f)).toEqual([]);
    });

    it('integration tests only read', () => {
      for (const f of walk(folder('integration'))) expect(integrationTestProblems(basename(f), read(f)), basename(f)).toEqual([]);
    });

    it('the reference data test expects the numbers in m14-expected.json', () => {
      const sql = file(`m14-cicd/sql-tests/integration/${c.integrationTests[0]}`);
      for (const key of c.counts) expect(sql).toMatch(new RegExp(`FROM dbo\\.${key}\\)\\s*<>\\s*${expected.reference[key]}\\b`));
    });

    it('the objects test lists every table, view, function and procedure of the project, by name', () => {
      expect(listedObjects(file(`m14-cicd/sql-tests/integration/${c.integrationTests[1]}`))).toEqual(projectObjects(join(dir, 'm05-source-db')));
    });

    it.runIf(c.lessonStages)('before L09 the objects test lists the project without the two new objects', () => {
      const stage = join(REF, c.name, 'stages', 'M14-L05', 'm14-cicd', 'sql-tests', 'integration', c.integrationTests[1]);
      const added = [c.targets.table, c.targets.procedure];
      expect(listedObjects(read(stage))).toEqual(projectObjects(join(dir, 'm05-source-db')).filter((n) => !added.includes(n)));
      expect(integrationTestProblems(basename(stage), read(stage))).toEqual([]);
    });
  });

  describe(`${c.name}: project additions`, () => {
    const t = c.targets;

    it(`${t.table} has the course columns, a two-part key and a foreign key`, () => {
      const sql = code(file(`m05-source-db/Tables/${t.table}.sql`));
      for (const column of t.columns) expect(sql).toMatch(column);
      expect(sql).toMatch(new RegExp(`PRIMARY\\s+KEY[^(]*\\(\\s*${t.key[0]}\\s*,\\s*${t.key[1]}\\s*\\)`, 'i'));
      expect(sql).toMatch(new RegExp(`FOREIGN\\s+KEY\\s*\\(\\s*${t.key[0]}\\s*\\)\\s*REFERENCES\\s+dbo\\.${t.parent}\\s*\\(\\s*${t.key[0]}\\s*\\)`, 'i'));
    });

    it(`${t.procedure} upserts with MERGE and throws 50002`, () => {
      const sql = code(file(`m05-source-db/Procedures/${t.procedure}.sql`));
      expect(sql).toMatch(new RegExp(`MERGE\\s+dbo\\.${t.table}\\b`, 'i'));
      expect(sql).toMatch(/\bTHROW\s+50002\b/);
    });

    it('the quick fix creates the same index the project file declares, in test only', () => {
      const project = code(file(`m05-source-db/Indexes/${c.index.file}`)).trim();
      const quick = file('m14-cicd/sql/08-quick-fix.sql');
      expect(guardProblems(quick, 'SQL_DB_TEST')).toEqual([]);
      expect(code(quick)).toContain(project);
      expect(code(quick)).toMatch(new RegExp(`IF NOT EXISTS[\\s\\S]*${c.index.name}[\\s\\S]*CREATE`));
    });

    it('nothing M14 adds changes an existing table, apart from the drift index', () => {
      const added = [
        join(dir, 'm05-source-db', 'Tables', `${t.table}.sql`),
        join(dir, 'm05-source-db', 'Procedures', `${t.procedure}.sql`),
        join(dir, 'm05-source-db', 'Indexes', c.index.file),
        ...walk(join(dir, 'm14-cicd', 'sql')),
      ];
      for (const f of added) expect(alterProblems(read(f), c.protectedTables, c.index.name), basename(f)).toEqual([]);
    });
  });
}

describe('swiftship: unit tests use the inputs in m14-expected.json', () => {
  const expected = JSON.parse(read(join(ROOT, 'site', 'public', 'datasets', 'm14-expected.json'))).swiftship;
  const unit = (f: string) => read(join(REF, 'swiftship', 'm14-cicd', 'sql-tests', 'unit', f));

  it('the booking test books the expected shipment, adding the customer only when missing', () => {
    const sql = unit('02-book-shipment.sql');
    const b = expected.book_shipment;
    expect(sql).toContain(`@customer_id = ${b.customer_id}, @route_id = ${b.route_id}, @promised_date = '${b.promised_date}'`);
    expect(sql).toContain(`@weight_kg = ${b.weight_kg.toFixed(1)}, @length_cm = ${b.length_cm}, @width_cm = ${b.width_cm}, @height_cm = ${b.height_cm}`);
    expect(sql).toMatch(new RegExp(`IF NOT EXISTS \\(SELECT 1 FROM dbo\\.customers WHERE customer_id = ${b.customer_id}\\)\\s+INSERT INTO dbo\\.customers`));
  });

  it('the target tests set the expected depot, month and number', () => {
    const t = expected.target;
    expect(unit('04-set-depot-target.sql')).toContain(`@depot_id = ${t.depot_id}, @target_month = '${t.target_month}', @parcels_target = ${t.parcels_target};`);
  });
});

// ------------------------------------------------------------ fixtures: each rule fails when it should

const CI = `
on:
  pull_request:
    paths: ['m05-source-db/**']
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: dotnet build m05-source-db/fm_source.sqlproj -c Release
`;
const CD = `
on:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
  deploy-test:
    needs: build
    runs-on: ubuntu-latest
    permissions:
      id-token: write
      contents: read
    steps:
      - uses: azure/login@v2
        with:
          client-id: \${{ secrets.AZURE_CLIENT_ID }}
`;
const FM_DIR = join(REF, 'freshmart');

describe('workflow rules (fixtures)', () => {
  it('the good fixtures pass', () => {
    expect([...yamlProblems(CI, FM_DIR), ...ciProblems(CI)]).toEqual([]);
    expect([...yamlProblems(CD, FM_DIR), ...cdProblems(CD)]).toEqual([]);
  });
  it.each([
    ['an action off the list', CI.replace('actions/checkout@v4', 'someone/else@v1'), 'allow-list'],
    ['a client secret in creds', CD.replace('client-id:', 'creds:'), 'banned word'],
    ['another secret', CD.replace('AZURE_CLIENT_ID', 'AZURE_CREDENTIALS'), 'unknown secret'],
    ['a password', CI + '      - run: echo "Password=x"\n', 'banned word'],
    ['a new client secret', CI + '      - run: az ad sp create-for-rbac\n', 'banned word'],
    ['a fetched access token', CI + '      - run: az account get-access-token\n', 'banned word'],
    ['a missing project', CI.replace('fm_source', 'nope'), 'not in the reference'],
  ])('rejects %s', (_n, text, message) => {
    expect(yamlProblems(text, FM_DIR).join()).toContain(message);
  });
  it.each([
    ['a push trigger', CI.replace('on:\n', 'on:\n  push:\n'), 'pull_request only'],
    ['an id-token', CI.replace('jobs:', 'permissions:\n  id-token: write\njobs:'), 'id-token'],
    ['an Azure sign-in', CI + '      - uses: azure/login@v2\n', 'sign in'],
  ])('sql-ci rejects %s', (_n, text, message) => {
    expect(ciProblems(text).join()).toContain(message);
  });
  it.each([
    ['a pull_request trigger', CD.replace('on:\n', 'on:\n  pull_request:\n'), 'push only'],
    ['another branch', CD.replace('[main]', '[main, dev]'), 'main only'],
    ['a deploy without the build', CD.replace('needs: build', 'needs: []'), 'must need build'],
    ['an extra permission', CD.replace('      id-token: write\n', '      id-token: write\n      actions: write\n'), 'exactly'],
    ['an id-token for every job', CD.replace('permissions:\n  contents: read', 'permissions:\n  id-token: write'), 'only deploy-test'],
    ['a step that may fail', CD + '        continue-on-error: true\n', 'continue-on-error'],
    ['a job that runs anyway', CD.replace('    needs: build\n', '    needs: build\n    if: always()\n'), 'continue-on-error or if'],
    ['a drift check that lets changes pass', CD + '      - run: ./drift-check.ps1 -Database x -DropsOnly\n', '-DropsOnly'],
  ])('sql-cd rejects %s', (_n, text, message) => {
    expect(cdProblems(text).join()).toContain(message);
  });
});

const RELEASE = `
trigger: none
pr: none
stages:
  - stage: Build
    jobs:
      - job: build
  - stage: VerifyTest
    jobs:
      - job: verify
        steps:
          - task: AzureCLI@2
            inputs:
              azureSubscription: sc-sql-prod
              inlineScript: ./m14-cicd/scripts/run-sql-tests.ps1 -Database x -Folder m14-cicd/sql-tests/integration
  - stage: CheckProd
    jobs:
      - job: check
  - stage: Prod
    dependsOn: [VerifyTest, CheckProd]
    jobs:
      - deployment: publish
        environment: prod
`;

describe('release pipeline rules (fixtures)', () => {
  it('the good fixture passes', () => {
    expect(releaseProblems(RELEASE)).toEqual([]);
  });
  it.each([
    ['a trigger', RELEASE.replace('trigger: none', 'trigger: [main]'), 'trigger must be none'],
    ['a pull request trigger', RELEASE.replace('pr: none\n', ''), 'pr must be none'],
    ['stages out of order', RELEASE.replace('stage: CheckProd', 'stage: Check'), 'stages must be'],
    ['Prod skipping a check', RELEASE.replace('[VerifyTest, CheckProd]', '[VerifyTest]'), 'depend on CheckProd'],
    ['a plain job in Prod', RELEASE.replace('- deployment: publish', '- job: publish'), 'deployment job'],
    ['a second job in Prod', RELEASE + '      - job: sneak\n', 'deployment job'],
    ['no environment', RELEASE.replace('environment: prod', 'environment: test'), 'deployment job'],
    ['a condition', RELEASE.replace('    dependsOn: [VerifyTest, CheckProd]\n', '    dependsOn: [VerifyTest, CheckProd]\n    condition: always()\n'), 'condition'],
    ['a publish outside Prod', RELEASE.replace('      - job: check\n', '      - job: check\n        steps:\n          - script: sqlpackage /Action:Publish\n'), 'only Prod may'],
    ['another service connection', RELEASE.replace('sc-sql-prod', 'sc-other'), 'sc-sql-prod'],
    ['unit tests in the release', RELEASE.replace('sql-tests/integration', 'sql-tests/unit'), 'only integration/'],
    ['a check that may fail', RELEASE.replace('          - task: AzureCLI@2\n', '          - task: AzureCLI@2\n            continueOnError: true\n'), 'continueOnError'],
    ['a test check that only looks for drops', RELEASE.replace('          - task: AzureCLI@2\n', '          - script: ./drift-check.ps1 -Database x -DropsOnly\n          - task: AzureCLI@2\n'), '-DropsOnly in VerifyTest'],
    ['a short publish switch outside Prod', RELEASE.replace('      - job: check\n', '      - job: check\n        steps:\n          - script: sqlpackage /a:Publish\n'), 'only Prod may'],
  ])('rejects %s', (_n, text, message) => {
    expect(releaseProblems(text).join()).toContain(message);
  });
});

describe('SqlPackage rules (fixtures)', () => {
  const ok = 'sqlpackage /Action:Publish /SourceFile:a.dacpac /p:BlockOnPossibleDataLoss=true';
  it('passes a safe publish, also over continued lines, and the drift report', () => {
    expect(sqlPackageProblems('a.ps1', ok)).toEqual([]);
    expect(sqlPackageProblems('a.ps1', 'sqlpackage /Action:Publish `\n  /p:BlockOnPossibleDataLoss=true')).toEqual([]);
    expect(sqlPackageProblems('x/drift-check.ps1', 'sqlpackage /Action:DeployReport /p:DropObjectsNotInSource=True')).toEqual([]);
  });
  it.each([
    ['a publish that may lose data', 'a.ps1', 'sqlpackage /Action:Publish /SourceFile:a.dacpac'],
    ['data loss allowed', 'a.ps1', ok.replace('=true', '=false')],
    ['a publish in YAML without the flag', 'a.yml', 'steps:\n  - run: sqlpackage /Action:Publish\n'],
    ['drops on a publish', 'drift-check.ps1', ok + ' /p:DropObjectsNotInSource=True'],
    ['drops reported elsewhere', 'a.yml', 'steps:\n  - run: sqlpackage /Action:DeployReport /p:DropObjectsNotInSource=True\n'],
    ['a SQL password', 'a.ps1', ok + ' /TargetUser:sa /TargetPassword:x'],
  ])('rejects %s', (_n, name, text) => {
    expect(sqlPackageProblems(name, text)).not.toEqual([]);
  });
});

const POSITIVE = `SET XACT_ABORT ON;
BEGIN TRAN;
DECLARE @id int;
EXEC dbo.usp_x @id = @id OUTPUT;
IF @id IS NULL THROW 50100, N'no id', 1;
ROLLBACK;
`;
const NEGATIVE = `DECLARE @passed bit = 0;
BEGIN TRAN;
BEGIN TRY
    EXEC dbo.usp_x @id = -1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50001 SET @passed = 1;
END CATCH;
IF @@TRANCOUNT > 0 ROLLBACK;
IF @passed = 0 THROW 50101, N'no error came', 1;
`;

describe('SQL test rules (fixtures)', () => {
  it('the good fixtures pass', () => {
    expect(unitTestProblems('01-x.sql', POSITIVE)).toEqual([]);
    expect(unitTestProblems('02-x-bad.sql', NEGATIVE)).toEqual([]);
  });
  it('allows a guarded setup INSERT inside the rolled-back transaction (P5)', () => {
    const setup = "IF NOT EXISTS (SELECT 1 FROM dbo.customers WHERE customer_id = 1)\n    INSERT INTO dbo.customers (customer_id) VALUES (1);\n";
    expect(unitTestProblems('01-x.sql', POSITIVE.replace('DECLARE @id int;\n', 'DECLARE @id int;\n' + setup))).toEqual([]);
  });
  it.each([
    ['a bad file name', 'x.sql', POSITIVE, 'NN-name.sql'],
    ['no failure path', '01-x.sql', POSITIVE.replace('THROW 50100', 'PRINT'), 'THROW 501'],
    ['a commit', '01-x.sql', POSITIVE.replace('ROLLBACK;', 'COMMIT;'), 'never commits'],
    ['no transaction', '01-x.sql', POSITIVE.replace('BEGIN TRAN;\n', ''), 'BEGIN TRAN'],
    ['a call before the transaction', '01-x.sql', 'EXEC dbo.usp_x;\n' + POSITIVE, 'BEGIN TRAN'],
    ['no rollback at the end', '01-x.sql', POSITIVE + 'SELECT 1;\n', 'end with ROLLBACK'],
    ['an unguarded setup insert', '01-x.sql', POSITIVE.replace('EXEC', 'INSERT INTO dbo.customers (customer_id) VALUES (1);\nEXEC'), 'guarded'],
    ['an update', '01-x.sql', POSITIVE.replace('ROLLBACK;', 'UPDATE dbo.products SET unit_price = unit_price;\nROLLBACK;'), 'only calls'],
    ['a hard-coded price', '01-x.sql', POSITIVE.replace('@id IS NULL', 'unit_price = 2.60'), 'hard-coded'],
    ['a negative test without CATCH', '01-x.sql', NEGATIVE.replace(/BEGIN CATCH|END CATCH;/g, ''), 'BEGIN CATCH'],
    ['a negative test that accepts any error', '01-x.sql', NEGATIVE.replace('IF ERROR_NUMBER() = 50001 ', ''), 'ERROR_NUMBER'],
    ['a negative test without the rollback', '01-x.sql', NEGATIVE.replace('IF @@TRANCOUNT > 0 ROLLBACK;', ''), '@@TRANCOUNT'],
  ])('rejects %s', (_n, name, sql, message) => {
    expect(unitTestProblems(name, sql).join()).toContain(message);
  });
  it.each(['SELECT * INTO dbo.stores_copy FROM dbo.stores', 'INSERT INTO dbo.stores VALUES (1)', 'update dbo.stores set city = city', 'DELETE FROM dbo.stores', 'EXEC dbo.usp_x', 'CREATE TABLE x (a int)', 'DROP VIEW v', 'COMMIT'])(
    'an integration test may not %s',
    (bad) => {
      expect(integrationTestProblems('01-x.sql', `${bad};\nTHROW 50102, N'x', 1;`).join()).toContain('only read');
    },
  );
  it('an integration test may mention those words in text and comments, and needs a failure path', () => {
    expect(integrationTestProblems('01-x.sql', "-- create\nIF 1 = 0 THROW 50102, N'drop', 1;")).toEqual([]);
    expect(integrationTestProblems('01-x.sql', 'SELECT 1;').join()).toContain('THROW 501');
  });
});

describe('role script and table rules (fixtures)', () => {
  const guard = "-- comment\nIF DB_NAME() <> N'{{SQL_DB_TEST}}' THROW 50200, N'wrong database', 1;\n";
  const grants = guard + 'ALTER ROLE db_datareader ADD MEMBER [{{RELEASE_ID}}];\nGRANT VIEW DEFINITION TO [{{RELEASE_ID}}];\n';
  it('the guard must be first and name the right database', () => {
    expect(guardProblems(guard, 'SQL_DB_TEST')).toEqual([]);
    expect(guardProblems(guard, 'SQL_DB_PROD')).toHaveLength(1);
    expect(guardProblems('SELECT 1;\n' + guard, 'SQL_DB_TEST')).toHaveLength(1);
    expect(guardProblems(guard + 'GO\nALTER ROLE db_owner ADD MEMBER [x];\n', 'SQL_DB_TEST').join()).toContain('no GO');
  });
  it('a GitHub file that names production is caught', () => {
    expect(prodNameProblems('sql-cd.yml', 'Initial Catalog={{SQL_DB_PROD}};')).toEqual(['sql-cd.yml names the production database']);
    expect(prodNameProblems('sql-cd.yml', 'Initial Catalog={{SQL_DB_TEST}};')).toEqual([]);
  });
  it('read-only grants pass; anything more fails', () => {
    expect(readOnlyGrantProblems(grants)).toEqual([]);
    expect(readOnlyGrantProblems(grants + 'GRANT CONTROL TO [x];').join()).toContain('unexpected grant');
    expect(readOnlyGrantProblems(grants + 'ALTER ROLE db_owner ADD MEMBER [x];').join()).toContain('unexpected role');
    expect(readOnlyGrantProblems(guard)).toHaveLength(2);
  });
  it('catches a change to a protected table but allows the one index', () => {
    const tables = ['stores', 'orders'];
    expect(alterProblems('ALTER TABLE dbo.stores ADD x int;', tables)).toHaveLength(1);
    expect(alterProblems('CREATE INDEX ix_other ON dbo.orders (store_id);', tables, 'ix_orders_order_ts')).toHaveLength(1);
    expect(alterProblems('CREATE NONCLUSTERED INDEX ix_orders_order_ts ON dbo.orders (order_ts);', tables, 'ix_orders_order_ts')).toEqual([]);
    expect(alterProblems('CREATE TABLE dbo.store_targets (store_id int REFERENCES dbo.stores (store_id));', tables)).toEqual([]);
  });
});
