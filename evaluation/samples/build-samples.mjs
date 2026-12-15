// Builds sample learner repos (a good one, a broken one, and the good one without sql-cd.yml or without the pipeline entry of the M15 incident log) with real Git history.
// Used by tests and by humans: node evaluation/samples/build-samples.mjs <outDir>
import { cpSync, mkdirSync, writeFileSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = join(HERE, '..', '..', 'learner-template');
// The good sample's M03 files are the reference answer, so the sample and the answer never drift apart.
const REFERENCE = join(HERE, '..', 'reference', 'swiftship', 'm03-requirements');
const ref = (name) => readFileSync(join(REFERENCE, name), 'utf8');
// The good sample's M05 project is a copy of the reference SQL project (build output left out).
const REFERENCE_DB = join(HERE, '..', 'reference', 'swiftship', 'm05-source-db');
const copyDb = (dest, skip = []) =>
  cpSync(REFERENCE_DB, dest, {
    recursive: true,
    filter: (src) => {
      const p = src.split('\\').join('/');
      return !/\/(bin|obj)(\/|$)/.test(p) && !skip.some((s) => p.endsWith('/' + s));
    },
  });

// The good sample's M06 files are the reference answer too (landing plan and landing script).
const REFERENCE_LZ = join(HERE, '..', 'reference', 'swiftship', 'm06-landing-zone');
const M06 = 'm06-landing-zone/';

// ... and so are the M07 notes and pipeline notes (Fabric workspace, lakehouse and pipelines).
const REFERENCE_LH = join(HERE, '..', 'reference', 'swiftship', 'm07-lakehouse');
const M07 = 'm07-lakehouse/';
const M07_FILES = [
  'workspace.md',
  'workspace-settings.md',
  'store-choice.md',
  'copy-method-choice.md',
  'pl_land_to_bronze.md',
  'pl_sql_full_to_bronze.md',
  'pl_shipments_incremental.md',
  'orchestration-choice.md',
];
const m07Files = (skip = []) =>
  Object.fromEntries(M07_FILES.filter((f) => !skip.includes(f)).map((f) => [M07 + f, readFileSync(join(REFERENCE_LH, f), 'utf8')]));

// ... and so are the M08 notebooks (.ipynb) and dataflow and pipeline notes (notebooks and Dataflow Gen2).
const REFERENCE_TR = join(HERE, '..', 'reference', 'swiftship', 'm08-transform');
const M08 = 'm08-transform/';
const M08_FILES = [
  'nb_explore_bronze.ipynb',
  'profile-notes.md',
  'nb_silver_rate_cards.ipynb',
  'nb_silver_shipments.ipynb',
  'transform-tool-choice.md',
  'df_silver_reference.md',
  'df_silver_fuel_surcharges.md',
  'nb_silver_parcel_shipments.ipynb',
  'nb_gold_daily_routes.ipynb',
  'nb_gold_parcel_surcharges.ipynb',
  'pl_bronze_to_gold.md',
];
const m08Files = (skip = []) =>
  Object.fromEntries(M08_FILES.filter((f) => !skip.includes(f)).map((f) => [M08 + f, readFileSync(join(REFERENCE_TR, f), 'utf8')]));

// ... and so are the M09 warehouse scripts, queries and notes (the SwiftShip star), found by walking the folder.
const REFERENCE_WH = join(HERE, '..', 'reference', 'swiftship', 'm09-warehouse');
const M09 = 'm09-warehouse/';
const walkFiles = (dir, prefix = '') =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walkFiles(join(dir, e.name), prefix + e.name + '/') : [prefix + e.name],
  );
const m09Files = (skip = []) =>
  Object.fromEntries(walkFiles(REFERENCE_WH).filter((f) => !skip.includes(f)).map((f) => [M09 + f, readFileSync(join(REFERENCE_WH, f), 'utf8')]));

// ... and so are the M10 semantic model files (PBIP folders, queries, theme and notes), found by walking the folder.
const REFERENCE_SM = join(HERE, '..', 'reference', 'swiftship', 'm10-semantic-model');
const M10 = 'm10-semantic-model/';
const m10Files = (skip = []) =>
  Object.fromEntries(walkFiles(REFERENCE_SM).filter((f) => !skip.includes(f)).map((f) => [M10 + f, readFileSync(join(REFERENCE_SM, f), 'utf8')]));

// ... and so are the M11 real-time files. The simulator has one source only: the published site file.
const REFERENCE_RT = join(HERE, '..', 'reference', 'swiftship', 'm11-real-time');
const SIMULATOR = join(HERE, '..', '..', 'site', 'public', 'streaming', 'gps_simulator.py');
const M11 = 'm11-real-time/';
const m11Files = (skip = []) => ({
  ...Object.fromEntries(walkFiles(REFERENCE_RT).filter((f) => !skip.includes(f)).map((f) => [M11 + f, readFileSync(join(REFERENCE_RT, f), 'utf8')])),
  [M11 + 'gps_simulator.py']: readFileSync(SIMULATOR, 'utf8'),
});

// ... and so are the M12 gen AI scripts, DAB config and notes, found by walking the folder.
const REFERENCE_AI = join(HERE, '..', 'reference', 'swiftship', 'm12-gen-ai');
const M12 = 'm12-gen-ai/';
const m12Files = (skip = []) =>
  Object.fromEntries(walkFiles(REFERENCE_AI).filter((f) => !skip.includes(f)).map((f) => [M12 + f, readFileSync(join(REFERENCE_AI, f), 'utf8')]));

// ... and so are the M13 security files (notes, scripts, SQL), found by walking the folder.
const REFERENCE_SEC = join(HERE, '..', 'reference', 'swiftship', 'm13-security');
const M13 = 'm13-security/';
const m13Files = (skip = []) =>
  Object.fromEntries(walkFiles(REFERENCE_SEC).filter((f) => !skip.includes(f)).map((f) => [M13 + f, readFileSync(join(REFERENCE_SEC, f), 'utf8')]));

// ... and so are the M14 CI/CD files. They live at their real paths: .github/, azure-pipelines/, m14-cicd/ and
// fabric/ (what Fabric's Git integration writes). The model's TMDL has one source only, the M10 reference, so the
// fabric/ copy of it is made here. The three new project objects arrive on the L09 feature branch.
const REFERENCE_SS = join(HERE, '..', 'reference', 'swiftship');
const SQL_CD = '.github/workflows/sql-cd.yml';
const M14_FOLDERS = ['.github', 'azure-pipelines', 'm14-cicd', 'fabric'];
const M14_PROJECT_FILES = ['Tables/depot_targets.sql', 'Procedures/usp_set_depot_target.sql', 'Indexes/ix_shipments_booked_ts.sql'];
// What the learner makes on the branch feature/depot-targets (L09), besides the table and the procedure.
const M14_BRANCH_FILES = [
  'm14-cicd/sql-tests/unit/04-set-depot-target.sql',
  'm14-cicd/sql-tests/unit/05-set-depot-target-bad-month.sql',
];
const ssFile = (rel) => readFileSync(join(REFERENCE_SS, rel), 'utf8');
const m14Files = (skip = []) => {
  const files = Object.fromEntries(
    M14_FOLDERS.flatMap((folder) => walkFiles(join(REFERENCE_SS, folder), folder + '/')).map((f) => [f, ssFile(f)]),
  );
  const model = 'sm_parcels.SemanticModel/definition';
  for (const f of walkFiles(join(REFERENCE_SM, model))) files[`fabric/${model}/${f}`] = readFileSync(join(REFERENCE_SM, model, f), 'utf8');
  // The learner types their own GitHub user over the placeholder (L12), and check.py fails if they did not.
  files['.github/CODEOWNERS'] = files['.github/CODEOWNERS'].replaceAll('<your-github-user>', 'sample-learner');
  for (const f of skip) delete files[f];
  return files;
};

// ... and so are the M15 monitoring files (SQL, scripts, KQL, notebook cells, warehouse queries and notes). Two
// changes arrive on their own branches, as in the lessons: the unit test for the faster report procedure (L07,
// `perf/late-shipments`) and the model fix for one Best Practice Analyzer finding (L30, `perf/model-bpa`).
const REFERENCE_MON = join(REFERENCE_SS, 'm15-monitoring');
const M15 = 'm15-monitoring/';
const M15_UNIT_TEST = 'm14-cicd/sql-tests/unit/06-late-shipments-same-answer.sql';
const PARCELS_TMDL = 'fabric/sm_parcels.SemanticModel/definition/tables/Parcels.tmdl';
const MDX_FIX = '\t\tisAvailableInMdx: false\n';
const m15Files = () => Object.fromEntries(walkFiles(REFERENCE_MON).map((f) => [M15 + f, readFileSync(join(REFERENCE_MON, f), 'utf8')]));

// Short, realistic M04 learner files. They hold no secrets and no real subscription ids.
const NAMING_PLAN = `# SwiftShip naming plan

Pattern: <what it is>-<project>-<environment>, all lowercase.

| Thing | Name |
|---|---|
| Resource group | rg-ss-dev |
| Storage account | stssdev |
| SQL server | sql-ss-dev |

Region: UK South, because most SwiftShip depots are in the UK.
Tags on every group: project=ss, env=dev, owner=sample-learner.
`;
const CLEANUP_LOG = `# SwiftShip cleanup log

- Deleted the empty test group rg-ss-cleanup-test with the portal Delete button.
- Created rg-ss-cleanup-test again to practise, then deleted it once more.
- Budget alerts only email me; they do not stop anything, so I delete test groups myself.
`;
const GATEWAY_CHOICES = `# SwiftShip gateway choices

1. Depot scanner database inside the depot network: on-premises gateway, because Fabric cannot reach it from the internet.
2. Booking database in an Azure virtual network: virtual network gateway, because it has no public address.
3. One analyst's Excel file on a laptop: personal gateway, because only one person uses it and it is not shared.
`;

// Broken variants stay inline: a short requirements file is enough to pass the file-exists check.
const REQUIREMENTS = `# SwiftShip requirements

1. A customer can book a shipment with one or more parcels.
2. Every parcel is scanned at each SwiftShip depot it passes through.
`;

// Broken on purpose: ROUTE is missing (so DEPOT-ROUTE and ROUTE-SHIPMENT are missing too) and PARCEL has no PK.
const ER_BROKEN = `# SwiftShip ER diagram

\`\`\`mermaid
erDiagram
    CUSTOMER ||--o{ SHIPMENT : books
    SHIPMENT ||--|{ PARCEL : contains
    CUSTOMER {
        int customer_id PK
        string name
    }
    SHIPMENT {
        int shipment_id PK
        int customer_id FK
    }
    PARCEL {
        int shipment_id FK
        decimal weight_kg
    }
    DEPOT {
        int depot_id PK
        string city
    }
\`\`\`
`;

const README = (status) => `# My SwiftShip repo

Project: SwiftShip parcel delivery.
Status: ${status}
`;

function git(repo, args, { allowFail = false } = {}) {
  const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
  if (r.error) throw r.error;
  if (r.status !== 0 && !allowFail) {
    throw new Error(`git ${args.join(' ')} failed in ${repo}: ${r.stderr}${r.stdout}`);
  }
  return r;
}

function put(repo, rel, text) {
  const p = join(repo, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text, 'utf8');
}

function commit(repo, message, files) {
  for (const [rel, text] of Object.entries(files)) put(repo, rel, text);
  git(repo, ['add', '-A']);
  git(repo, ['commit', '-m', message]);
}

function newRepo(dir) {
  rmSync(dir, { recursive: true, force: true });
  cpSync(TEMPLATE, dir, {
    recursive: true,
    filter: (src) => !/__pycache__|[\/]\.git([\/]|$)/.test(src),
  });
  // Own settings per repo: never depend on the machine's global Git config.
  git(dir, ['-c', 'init.defaultBranch=main', 'init']);
  git(dir, ['config', 'user.name', 'Sample Learner']);
  git(dir, ['config', 'user.email', 'sample@example.com']);
  git(dir, ['config', 'commit.gpgsign', 'false']);
  git(dir, ['config', 'core.autocrlf', 'false']);
}

const M03 = 'm03-requirements/';
const M04 = 'm04-azure-foundations/';

function buildGood(dir, { skip = [] } = {}) {
  newRepo(dir);
  commit(dir, 'Start the SwiftShip repo with a README and .gitignore', {
    'README.md': README('just started'),
    '.gitignore': '.env\n*.env\n__pycache__/\nbin/\nobj/\n',
  });
  commit(dir, 'Write SwiftShip requirements so the team agrees what to build', {
    [M03 + 'requirements.md']: ref('requirements.md'),
  });
  commit(dir, 'Add the ER diagram: the five things SwiftShip must remember', {
    [M03 + 'er-diagram.md']: ref('er-diagram.md'),
  });
  commit(dir, 'Add the context diagram to show who talks to SwiftShip', {
    [M03 + 'context-diagram.md']: ref('context-diagram.md'),
  });
  commit(dir, 'M04: write the SwiftShip naming plan', { [M04 + 'naming-plan.md']: NAMING_PLAN });
  commit(dir, 'M04: log the cleanup practice', { [M04 + 'cleanup-log.md']: CLEANUP_LOG });
  commit(dir, 'M04: choose a gateway for each source', { [M04 + 'gateway-choices.md']: GATEWAY_CHOICES });
  // M05: the SQL project is a copy of the reference answer; the written answers are short.
  copyDb(join(dir, 'm05-source-db'), M14_PROJECT_FILES);
  commit(dir, 'M05: add the SwiftShip SQL project', {
    'm05-source-db/special-tables.md': '# Special tables\n\nShipment status history fits a temporal table. It is explained here, not built.\n',
  });
  // M06: the landing plan and the landing script are copies of the reference answer.
  commit(dir, 'M06: write the landing plan and the landing script', {
    [M06 + 'landing-plan.md']: readFileSync(join(REFERENCE_LZ, 'landing-plan.md'), 'utf8'),
    [M06 + 'land-files.ps1']: readFileSync(join(REFERENCE_LZ, 'land-files.ps1'), 'utf8'),
  });
  // M07: the notes and the three pipeline notes are copies of the reference answer.
  commit(dir, 'M07: add the SwiftShip workspace notes and pipeline notes', m07Files());
  // M08: the notebooks and the dataflow and pipeline notes are copies of the reference answer.
  commit(dir, 'M08: add the SwiftShip notebooks and dataflow and pipeline notes', m08Files());
  // M09: the warehouse scripts, queries and notes are copies of the reference answer.
  commit(dir, 'M09: add the SwiftShip warehouse scripts, queries and notes', m09Files());
  // M10: the semantic model projects, queries, theme and notes are copies of the reference answer.
  commit(dir, 'M10: add the SwiftShip semantic models, queries and notes', m10Files());
  // M11: the real-time files are copies of the reference answer, plus the published simulator.
  commit(dir, 'M11: add the SwiftShip simulator, KQL, change streaming scripts and notes', m11Files());
  // M12: the gen AI scripts, DAB config and notes are copies of the reference answer.
  commit(dir, 'M12: add the SwiftShip gen AI scripts, API config and notes', m12Files());
  // M13: the security notes, scripts and SQL are copies of the reference answer. (The M09 scripts 13-16, the model
  // role and the API config come with the M09, M10 and M12 copies above.)
  commit(dir, 'M13: add the SwiftShip security notes, scripts and SQL', m13Files());
  // M14: the CI/CD files are copies of the reference answer. The L09 change is made on its own branch and merged.
  const cicd = m14Files(skip);
  const take = (names) => Object.fromEntries(names.map((f) => [f, cicd[f]]));
  // M14 ends before M15: the model has no Best Practice Analyzer fix yet, and the new unit test is not written.
  const earlyModel = { [PARCELS_TMDL]: cicd[PARCELS_TMDL].replaceAll(MDX_FIX, '') };
  commit(dir, 'M14: add the SwiftShip pipelines, tests, scripts and notes', {
    ...take(Object.keys(cicd).filter((f) => !M14_BRANCH_FILES.includes(f) && f !== M15_UNIT_TEST)),
    ...earlyModel,
  });
  git(dir, ['checkout', '-b', 'feature/depot-targets']);
  commit(dir, 'M14: add depot targets so each depot has a monthly goal', {
    ...Object.fromEntries(M14_PROJECT_FILES.map((f) => ['m05-source-db/' + f, ssFile('m05-source-db/' + f)])),
    ...take(M14_BRANCH_FILES),
  });
  git(dir, ['checkout', 'main']);
  git(dir, ['merge', '--no-ff', 'feature/depot-targets', '-m', "Merge branch 'feature/depot-targets'"]);
  // M15: the notes, scripts and queries are copies of the reference answer (the incident log too: the broken
  // M15 sample removes it). The rewritten procedure is already in the M05 project copy above.
  commit(dir, 'M15: add the SwiftShip monitoring notes, scripts, queries and KQL', m15Files());
  git(dir, ['checkout', '-b', 'perf/late-shipments']);
  commit(dir, 'M15: guard the faster late-shipments report with a unit test', take([M15_UNIT_TEST]));
  git(dir, ['checkout', 'main']);
  git(dir, ['merge', '--no-ff', 'perf/late-shipments', '-m', "Merge branch 'perf/late-shipments'"]);
  git(dir, ['checkout', '-b', 'perf/model-bpa']);
  commit(dir, 'M15: set IsAvailableInMdx to false on the hidden key columns of Parcels', { [PARCELS_TMDL]: cicd[PARCELS_TMDL] });
  git(dir, ['checkout', 'main']);
  git(dir, ['merge', '--no-ff', 'perf/model-bpa', '-m', "Merge branch 'perf/model-bpa'"]);
  // Two branches change the same README line, so the merge must conflict.
  git(dir, ['checkout', '-b', 'feature/add-depots']);
  commit(dir, 'Note the depot work in the README status', {
    'README.md': README('adding depots'),
  });
  git(dir, ['checkout', 'main']);
  commit(dir, 'Note the routes work in the README status', {
    'README.md': README('adding routes'),
  });
  const m = git(dir, ['merge', '--no-ff', 'feature/add-depots', '-m', "Merge branch 'feature/add-depots'"], { allowFail: true });
  if (m.status === 0) throw new Error('expected a merge conflict in README.md');
  put(dir, 'README.md', README('adding depots and routes'));
  git(dir, ['add', 'README.md']);
  git(dir, ['commit', '-m', "Merge branch 'feature/add-depots' (resolved README conflict)"]);
  // M02 Stage 4: the repo is linked to GitHub. Nothing is pushed or contacted; this only records the address.
  git(dir, ['remote', 'add', 'origin', 'https://github.com/example-learner/ss-data-platform.git']);
}

function buildBroken(dir) {
  newRepo(dir);
  commit(dir, 'Start the SwiftShip repo', {
    'README.md': README('just started'),
    '.gitignore': '.env\n',
  });
  commit(dir, 'Write requirements', { [M03 + 'requirements.md']: REQUIREMENTS });
  // M04: only the naming plan (cleanup-log.md and gateway-choices.md are missing).
  // M05: no project file, no post-deployment script and no fn_route_shipments.sql, no special-tables.md.
  // These ride in the third commit so the repo still has only 3 commits (the min-commits mistake).
  copyDb(join(dir, 'm05-source-db'), ['ss_source.sqlproj', 'Functions/fn_route_shipments.sql', 'Scripts/PostDeployment.sql', ...M14_PROJECT_FILES]);
  // M06: the landing plan is there, land-files.ps1 is missing (so M06-L03 fails).
  // M07: every note and pipeline file is there except pl_sql_full_to_bronze.md (so M07-L07 fails).
  // M08: every notebook and note is there except nb_gold_daily_routes.ipynb (so M08-L12 fails).
  // M09: every script, query and note is there except 08-usp-load-fact-parcels.sql (so M09-L09 fails).
  // M10: everything is there except swiftship-theme.json (so M10-L12 fails).
  // M11: everything is there except kql/05-late-shipments.kql (so M11-L07 fails).
  // M12: everything is there except sql/13-vector-index.sql (so M12-L13 fails).
  // M13: everything is there except sql/18-row-security.sql (so M13-L18 fails).
  commit(dir, 'Add ER diagram', {
    [M03 + 'er-diagram.md']: ER_BROKEN,
    [M04 + 'naming-plan.md']: NAMING_PLAN,
    [M06 + 'landing-plan.md']: readFileSync(join(REFERENCE_LZ, 'landing-plan.md'), 'utf8'),
    ...m07Files(['pl_sql_full_to_bronze.md']),
    ...m08Files(['nb_gold_daily_routes.ipynb']),
    ...m09Files(['08-usp-load-fact-parcels.sql']),
    ...m10Files(['swiftship-theme.json']),
    ...m11Files(['kql/05-late-shipments.kql']),
    ...m12Files(['sql/13-vector-index.sql']),
    ...m13Files(['sql/18-row-security.sql']),
  });
  // No context-diagram.md, no branch, no merge.
}

export async function buildSamples(outDir) {
  const out = resolve(outDir);
  mkdirSync(out, { recursive: true });
  const good = join(out, 'good');
  const broken = join(out, 'broken');
  const brokenM14 = join(out, 'broken-m14');
  buildGood(good);
  buildBroken(broken);
  // M14's broken repo is the good one without sql-cd.yml, so only M14-L08 fails. It cannot be `broken`: the L09
  // check needs a merged feature branch, and `broken` must have none (the M02 planted mistakes).
  buildGood(brokenM14, { skip: [SQL_CD] });
  // M15's broken repo is the good one without the pipeline entry (L17) of the incident log: a copy, with its history,
  // and one more commit. The L18-L21 entries stay and name no pipeline, so only L17 fails.
  const brokenM15 = join(out, 'broken-m15');
  rmSync(brokenM15, { recursive: true, force: true });
  cpSync(good, brokenM15, { recursive: true });
  const logPath = join(brokenM15, M15 + 'incident-log.md');
  const log = readFileSync(logPath, 'utf8');
  const trimmed = log.replace(/## L17: pl_bronze_to_gold failed[\s\S]*?(?=## L18)/, '');
  if (trimmed === log) throw new Error('the L17 incident entry was not found');
  writeFileSync(logPath, trimmed, 'utf8');
  git(brokenM15, ['commit', '-q', '-am', 'Drop the pipeline incident entry']);
  return { good, broken, brokenM14, brokenM15 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.argv[2];
  if (!target) {
    console.error('Usage: node build-samples.mjs <outDir>');
    process.exit(2);
  }
  buildSamples(target).then((r) => console.log(`good:       ${r.good}\nbroken:     ${r.broken}\nbroken-m14: ${r.brokenM14}\nbroken-m15: ${r.brokenM15}`));
}
