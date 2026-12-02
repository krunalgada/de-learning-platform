import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';

const SITE = join(__dirname, '..', '..');
const ROOT = join(SITE, '..');

const PROJECTS = [
  { company: 'freshmart', proj: 'fm_source.sqlproj' },
  { company: 'swiftship', proj: 'ss_source.sqlproj' },
];
// Reference tables loaded by Scripts/PostDeployment.sql (MERGE) instead of the generated insert scripts.
const MERGED: Record<string, string[]> = {
  freshmart: ['stores', 'products', 'product_categories', 'product_ranges', 'product_range_members'],
  swiftship: ['depots', 'routes', 'network_areas', 'route_groups', 'route_group_members'],
};

const projDir = (c: string) => join(ROOT, 'evaluation', 'reference', c, 'm05-source-db');
const dataDir = (c: string) => join(SITE, 'public', 'datasets', c);

const dotnet = spawnSync('dotnet', ['--version'], { encoding: 'utf8', shell: process.platform === 'win32' });
const HAS_DOTNET = dotnet.status === 0;
if (!HAS_DOTNET) console.warn('SKIPPING dotnet build tests: `dotnet` was not found on PATH (CI always has it).');

function findDacpacs(dir: string): string[] {
  const bin = join(dir, 'bin');
  if (!existsSync(bin)) return [];
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(d, e.name));
      else if (e.name.endsWith('.dacpac')) out.push(join(d, e.name));
    }
  };
  walk(bin);
  return out;
}

// No build servers may linger after a build (they hold locks on bin/obj); same env as learner-template/check.py.
function dotnetBuild(cwd: string, proj: string) {
  return spawnSync('dotnet', ['build', proj, '--nologo', '-nodeReuse:false'], {
    cwd,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      MSBUILDDISABLENODEREUSE: '1',
      DOTNET_CLI_USE_MSBUILD_SERVER: '0',
      UseSharedCompilation: 'false',
      DOTNET_CLI_TELEMETRY_OPTOUT: '1',
      DOTNET_NOLOGO: '1',
    },
  });
}

describe('reference SQL projects build', () => {
  for (const { company, proj } of PROJECTS) {
    it.skipIf(!HAS_DOTNET)(`${company}: dotnet build succeeds and writes a .dacpac`, () => {
      const dir = projDir(company);
      expect(existsSync(join(dir, proj))).toBe(true);
      const r = dotnetBuild(dir, proj);
      expect(r.status, (r.stdout ?? '') + (r.stderr ?? '')).toBe(0);
      expect(findDacpacs(dir).length).toBeGreaterThan(0);
    }, 240_000);
  }
});

// Ruling S9: stages/<lessonId>/<path> holds the earlier version of a file a lesson shows. Each stage, laid over
// the final project, must still build. Sub-folders named after another module (stages/<id>/m08-transform/,
// notebook cells) are not part of the database project and are skipped.
const STAGES = join(ROOT, 'evaluation', 'reference', 'freshmart', 'stages');
const OTHER_MODULE = /^m\d\d-/;
const stageIds = existsSync(STAGES)
  ? readdirSync(STAGES, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .filter((id) => readdirSync(join(STAGES, id)).some((n) => !OTHER_MODULE.test(n)))
  : [];

describe('FreshMart lesson stages build', () => {
  for (const id of stageIds) {
    it.skipIf(!HAS_DOTNET)(`${id}: final project with this stage's files overlaid builds and writes a .dacpac`, () => {
      const tmp = mkdtempSync(join(tmpdir(), `fm-stage-${id}-`));
      try {
        cpSync(projDir('freshmart'), tmp, {
          recursive: true,
          filter: (src) => !/[\\/](bin|obj)$/.test(src),
        });
        cpSync(join(STAGES, id), tmp, {
          recursive: true,
          filter: (src) => !OTHER_MODULE.test(relative(join(STAGES, id), src).split(/[\\/]/)[0]),
        });
        const r = dotnetBuild(tmp, 'fm_source.sqlproj');
        expect(r.status, (r.stdout ?? '') + (r.stderr ?? '')).toBe(0);
        expect(findDacpacs(tmp).length).toBeGreaterThan(0);
      } finally {
        rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
      }
    }, 240_000);
  }
});

interface Col {
  name: string;
  computed: boolean;
  required: boolean; // NOT NULL with no DEFAULT and not IDENTITY: an INSERT must supply it
}

function tableColumns(sql: string): Col[] {
  const start = sql.indexOf('(', sql.search(/CREATE\s+TABLE/i));
  let depth = 0;
  let end = start;
  for (let i = start; i < sql.length; i++) {
    if (sql[i] === '(') depth++;
    if (sql[i] === ')' && --depth === 0) {
      end = i;
      break;
    }
  }
  const cols: Col[] = [];
  for (const raw of sql.slice(start + 1, end).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('--')) continue;
    const m = line.match(/^\[?(\w+)\]?\s+\S/);
    if (!m || /^(CONSTRAINT|PRIMARY|UNIQUE|CHECK|FOREIGN|INDEX)$/i.test(m[1])) continue;
    const computed = /^\[?\w+\]?\s+AS\b/i.test(line);
    const required = !computed && /\bNOT\s+NULL\b/i.test(line) && !/\bDEFAULT\b/i.test(line) && !/\bIDENTITY\b/i.test(line);
    cols.push({ name: m[1].toLowerCase(), computed, required });
  }
  return cols;
}

/** Split "(1, N'a, b', 2.60)" into ["1", "a, b", "2.60"]: quotes and the N prefix removed, '' unescaped. */
function splitTuple(line: string): string[] {
  const inner = line.trim().replace(/^\(/, '').replace(/\)[,;]?$/, '');
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (inQ) {
      if (ch === "'" && inner[i + 1] === "'") {
        cur += "'";
        i++;
      } else if (ch === "'") inQ = false;
      else cur += ch;
    } else if (ch === "'") {
      inQ = true;
      if (cur.trim() === 'N') cur = '';
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function csvRowsOf(text: string): string[][] {
  return text.trim().split(/\r?\n/).slice(1).map((l) => {
    const f: string[] = [];
    let cur = '';
    let inQ = false;
    for (const ch of l) {
      if (ch === '"') inQ = !inQ;
      else if (ch === ',' && !inQ) { f.push(cur); cur = ''; }
      else cur += ch;
    }
    f.push(cur);
    return f;
  });
}

describe('SQL projects agree with the generated seed data (no dotnet needed)', () => {
  for (const { company } of PROJECTS) {
    it(`${company}: every generated INSERT fits its table (no computed columns, every required column present)`, () => {
      const sqlDir = join(dataDir(company), 'sql');
      const files = readdirSync(sqlDir).filter((f) => f.endsWith('.sql'));
      expect(files.length).toBeGreaterThanOrEqual(5);
      for (const f of files) {
        const inserts = [...readFileSync(join(sqlDir, f), 'utf8').matchAll(/INSERT\s+INTO\s+dbo\.(\w+)\s*\(([^)]*)\)/gi)];
        expect(inserts.length, `${f} has an INSERT`).toBeGreaterThan(0);
        for (const [, table, colList] of inserts) {
          const tableFile = join(projDir(company), 'Tables', `${table}.sql`);
          expect(existsSync(tableFile), `Tables/${table}.sql exists`).toBe(true);
          const cols = tableColumns(readFileSync(tableFile, 'utf8'));
          const insertable = cols.filter((c) => !c.computed).map((c) => c.name);
          const want = colList.split(',').map((c) => c.trim().toLowerCase());
          expect(want.filter((c) => !insertable.includes(c)), `${table}: INSERT names a missing or computed column`).toEqual([]);
          const required = cols.filter((c) => c.required).map((c) => c.name);
          expect(required.filter((c) => !want.includes(c)), `${table}: required columns the INSERT does not supply`).toEqual([]);
        }
      }
    });

    it(`${company}: PostDeployment MERGE rows equal the CSV rows, value for value`, () => {
      const post = readFileSync(join(projDir(company), 'Scripts', 'PostDeployment.sql'), 'utf8');
      for (const table of MERGED[company]) {
        const csv = csvRowsOf(readFileSync(join(dataDir(company), `${table}.csv`), 'utf8'));
        const m = post.match(new RegExp(`MERGE\\s+dbo\\.${table}\\b[\\s\\S]*?USING\\s*\\(\\s*VALUES([\\s\\S]*?)\\)\\s*AS\\s+s\\b`, 'i'));
        expect(m, `MERGE for ${table}`).not.toBeNull();
        const rows = m![1].split(/\r?\n/).filter((l) => /^\s*\(/.test(l)).map(splitTuple).map((r) => r.map((v) => (v === 'NULL' ? '' : v))); // a SQL NULL (the root has no parent) is an empty CSV cell
        expect(rows.length, table).toBe(csv.length);
        expect(rows, table).toEqual(csv);
      }
    });
  }
});
