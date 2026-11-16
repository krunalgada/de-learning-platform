// Builds two sample learner repos (one good, one broken) with real Git history.
// Used by tests and by humans: node evaluation/samples/build-samples.mjs <outDir>
import { cpSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = join(HERE, '..', '..', 'learner-template');

const REQUIREMENTS = `# SwiftShip requirements

1. A customer can book a shipment with one or more parcels.
2. Every parcel is scanned at each SwiftShip depot it passes through.
3. A route links two depots and carries many shipments.
`;

const ER_FULL = `# SwiftShip ER diagram

\`\`\`mermaid
erDiagram
    CUSTOMER ||--o{ SHIPMENT : books
    SHIPMENT ||--|{ PARCEL : contains
    DEPOT ||--o{ ROUTE : starts
    ROUTE ||--o{ SHIPMENT : carries
    CUSTOMER {
        int customer_id PK
        string name
    }
    SHIPMENT {
        int shipment_id PK
        int customer_id FK
        int route_id FK
    }
    PARCEL {
        int parcel_id PK
        int shipment_id FK
        decimal weight_kg
    }
    DEPOT {
        int depot_id PK
        string city
    }
    ROUTE {
        int route_id PK
        int depot_id FK
    }
\`\`\`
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

const CONTEXT = `# SwiftShip context diagram

\`\`\`mermaid
flowchart LR
    Customer --> SwiftShip
    SwiftShip --> Depot
    Depot --> SwiftShip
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

const M03 = 'swiftship/m03-requirements/';

function buildGood(dir) {
  newRepo(dir);
  commit(dir, 'Start the SwiftShip repo with a README and .gitignore', {
    'README.md': README('just started'),
    '.gitignore': '.env\n*.env\n__pycache__/\n',
  });
  commit(dir, 'Write SwiftShip requirements so the team agrees what to build', {
    [M03 + 'requirements.md']: REQUIREMENTS,
  });
  commit(dir, 'Add the ER diagram: the five things SwiftShip must remember', {
    [M03 + 'er-diagram.md']: ER_FULL,
  });
  commit(dir, 'Add the context diagram to show who talks to SwiftShip', {
    [M03 + 'context-diagram.md']: CONTEXT,
  });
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
}

function buildBroken(dir) {
  newRepo(dir);
  commit(dir, 'Start the SwiftShip repo', {
    'README.md': README('just started'),
    '.gitignore': '.env\n',
  });
  commit(dir, 'Write requirements', { [M03 + 'requirements.md']: REQUIREMENTS });
  commit(dir, 'Add ER diagram', { [M03 + 'er-diagram.md']: ER_BROKEN });
  // No context-diagram.md, no branch, no merge.
}

export async function buildSamples(outDir) {
  const out = resolve(outDir);
  mkdirSync(out, { recursive: true });
  const good = join(out, 'good');
  const broken = join(out, 'broken');
  buildGood(good);
  buildBroken(broken);
  return { good, broken };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const target = process.argv[2];
  if (!target) {
    console.error('Usage: node build-samples.mjs <outDir>');
    process.exit(2);
  }
  buildSamples(target).then((r) => console.log(`good:   ${r.good}\nbroken: ${r.broken}`));
}
