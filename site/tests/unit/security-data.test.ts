import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// The M13 seed scripts made by generate_security_data.py: one pretend contact row per
// seed customer (email, phone, date of birth, member number), safe to run twice.

const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const GENERATOR = join(DATASETS, 'generate_security_data.py');

const COMPANIES = [
  { company: 'freshmart', prefix: 'FMM-' },
  { company: 'swiftship', prefix: 'SSA-' },
];

function script(company: string): string {
  return join(company, 'sql', 'm13', 'customer_contacts.sql');
}

function rows(rel: string): (string | number)[][] {
  const text = readFileSync(join(DATASETS, rel), 'utf8');
  const body = text.split('FROM (VALUES\n')[1].split('\n) AS v (')[0];
  const out: (string | number)[][] = [];
  let row: (string | number)[] = [];
  for (const m of body.matchAll(/N'((?:[^']|'')*)'|(-?\d+)|([()])/g)) {
    if (m[3] === '(') row = [];
    else if (m[3] === ')') out.push(row);
    else if (m[2] !== undefined) row.push(Number(m[2]));
    else row.push(m[1].replaceAll("''", "'"));
  }
  return out;
}

function customers(company: string): { id: number; name: string }[] {
  return readFileSync(join(DATASETS, company, 'customers.csv'), 'utf8').trim().split('\n').slice(1)
    .map((l) => ({ id: Number(l.split(',')[0]), name: l.split(',')[1] }));
}

let out: string;
beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), 'secdata-'));
});
afterAll(() => rmSync(out, { recursive: true, force: true }));

function generate(dir: string) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-B', GENERATOR, '--out', dir], { encoding: 'utf8' });
    if (!r.error && r.status === 0) return;
  }
  throw new Error('generator failed');
}

describe('M13 seed data', () => {
  it('generator run twice gives the committed files byte for byte', () => {
    const first = join(out, 'a');
    const second = join(out, 'b');
    generate(first);
    generate(second);
    for (const { company } of COMPANIES) {
      const committed = readFileSync(join(DATASETS, script(company)));
      expect(readFileSync(join(first, script(company))).equals(committed), company).toBe(true);
      expect(readFileSync(join(second, script(company))).equals(committed), company).toBe(true);
    }
  });

  it('scripts are ASCII, LF only, insert-if-missing and create nothing', () => {
    for (const { company } of COMPANIES) {
      const text = readFileSync(join(DATASETS, script(company)), 'latin1');
      expect(/[^\x00-\x7f]/.test(text), company).toBe(false);
      expect(text.includes('\r'), company).toBe(false);
      expect(text).toContain('INSERT INTO dbo.customer_contacts (customer_id, email, phone, date_of_birth, member_number)');
      expect(text).toContain('WHERE NOT EXISTS (SELECT 1 FROM dbo.customer_contacts AS t WHERE t.customer_id = v.customer_id);');
      expect(/\b(CREATE|DROP|TRUNCATE|ALTER|DELETE|UPDATE)\b/i.test(text.replace(/--.*$/gm, '')), company).toBe(false);
      expect(text.match(/INSERT INTO/g)!.length, company).toBe(1);
    }
  });

  it('has one contact row per seed customer, with pretend data only', () => {
    for (const { company, prefix } of COMPANIES) {
      const data = rows(script(company));
      const ids = customers(company).map((c) => c.id);
      expect(data.map((r) => r[0])).toEqual(ids);
      const members = new Set<string>();
      for (const [id, email, phone, dob, member] of data) {
        const first = customers(company).find((c) => c.id === id)!.name.toLowerCase();
        expect(String(email), `${company} ${id}`).toMatch(/^[a-z]+(\.[a-z0-9]+)*@example\.com$/);
        expect(String(email).startsWith(first), `${company} ${id}`).toBe(true);
        expect(String(phone)).toMatch(/^07700 900\d{3}$/);
        expect(String(dob)).toMatch(/^\d{4}-\d\d-\d\d$/);
        expect(String(dob) >= '1950-01-01' && String(dob) <= '2005-12-31').toBe(true);
        expect(Number.isNaN(Date.parse(String(dob)))).toBe(false);
        expect(String(member)).toMatch(new RegExp(`^${prefix}\\d{10}$`));
        members.add(String(member));
      }
      expect(members.size).toBe(data.length);
      expect(new Set(data.map((r) => r[1])).size).toBe(data.length);
    }
  });
});
