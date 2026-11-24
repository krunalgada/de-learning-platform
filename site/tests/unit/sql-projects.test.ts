import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const SITE = join(__dirname, '..', '..');
const ROOT = join(SITE, '..');

const PROJECTS = [
  { company: 'freshmart', proj: 'fm_source.sqlproj' },
  { company: 'swiftship', proj: 'ss_source.sqlproj' },
];
// Reference tables loaded by Scripts/PostDeployment.sql (MERGE) instead of the generated insert scripts.
const MERGED: Record<string, string[]> = {
  freshmart: ['stores', 'products'],
  swiftship: ['depots', 'routes'],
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

describe('reference SQL projects build', () => {
  for (const { company, proj } of PROJECTS) {
    it.skipIf(!HAS_DOTNET)(`${company}: dotnet build succeeds and writes a .dacpac`, () => {
      const dir = projDir(company);
      expect(existsSync(join(dir, proj))).toBe(true);
      const r = spawnSync('dotnet', ['build', proj, '--nologo'], {
        cwd: dir,
        encoding: 'utf8',
        shell: process.platform === 'win32',
        env: { ...process.env, MSBUILDDISABLENODEREUSE: '1', DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' },
      });
      expect(r.status, (r.stdout ?? '') + (r.stderr ?? '')).toBe(0);
      expect(findDacpacs(dir).length).toBeGreaterThan(0);
    }, 240_000);
  }
});

function tableColumns(sql: string): string[] {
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
  const cols: string[] = [];
  for (const raw of sql.slice(start + 1, end).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('--')) continue;
    const m = line.match(/^\[?(\w+)\]?\s+\S/);
    if (m && !/^(CONSTRAINT|PRIMARY|UNIQUE|CHECK|FOREIGN|INDEX)$/i.test(m[1])) cols.push(m[1].toLowerCase());
  }
  return cols;
}

describe('SQL projects agree with the generated seed data (no dotnet needed)', () => {
  for (const { company } of PROJECTS) {
    it(`${company}: every generated INSERT column list fits its table`, () => {
      const sqlDir = join(dataDir(company), 'sql');
      const files = readdirSync(sqlDir).filter((f) => f.endsWith('.sql'));
      expect(files.length).toBeGreaterThanOrEqual(5);
      for (const f of files) {
        const insert = readFileSync(join(sqlDir, f), 'utf8').match(/INSERT\s+INTO\s+dbo\.(\w+)\s*\(([^)]*)\)/i);
        expect(insert, `${f} has an INSERT`).not.toBeNull();
        const [, table, colList] = insert!;
        const tableFile = join(projDir(company), 'Tables', `${table}.sql`);
        expect(existsSync(tableFile), `Tables/${table}.sql exists`).toBe(true);
        const have = tableColumns(readFileSync(tableFile, 'utf8'));
        const want = colList.split(',').map((c) => c.trim().toLowerCase());
        const missing = want.filter((c) => !have.includes(c));
        expect(missing, `${table}: columns missing from the table`).toEqual([]);
      }
    });

    it(`${company}: PostDeployment MERGE row counts equal the CSV row counts`, () => {
      const post = readFileSync(join(projDir(company), 'Scripts', 'PostDeployment.sql'), 'utf8');
      for (const table of MERGED[company]) {
        const csvRows = readFileSync(join(dataDir(company), `${table}.csv`), 'utf8').trim().split(/\r?\n/).length - 1;
        const m = post.match(new RegExp(`MERGE\\s+dbo\\.${table}\\b[\\s\\S]*?USING\\s*\\(\\s*VALUES([\\s\\S]*?)\\)\\s*AS\\s+s\\b`, 'i'));
        expect(m, `MERGE for ${table}`).not.toBeNull();
        const rows = m![1].split(/\r?\n/).filter((l) => /^\s*\(/.test(l)).length;
        expect(rows, table).toBe(csvRows);
      }
    });
  }
});
