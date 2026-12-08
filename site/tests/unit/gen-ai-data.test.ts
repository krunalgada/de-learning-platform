import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// The M12 seed scripts made by generate_gen_ai_data.py: planted faults, themes,
// pretend personal data, catalogue pages, and safe-to-rerun SQL.

const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const GENERATOR = join(DATASETS, 'generate_gen_ai_data.py');

const COMPANIES = [
  {
    company: 'freshmart', inbox: 'review_inbox', pages: 'catalogue_pages', judgements: 'search_judgements',
    id: 'review_id', field: 'product', csv: 'products.csv', damagedQuery: 'squashed bananas',
    notOffered: 'Click and collect', ref: /FM-\d{6}/,
    keys: ['review_id', 'store_id', 'product', 'rating', 'text', 'channel', 'tags'],
  },
  {
    company: 'swiftship', inbox: 'feedback_inbox', pages: 'policy_pages', judgements: 'feedback_judgements',
    id: 'feedback_id', field: 'depot', csv: 'depots.csv', damagedQuery: 'parcel left in the rain',
    notOffered: 'Saturday delivery', ref: /SS-\d{8}/,
    keys: ['feedback_id', 'depot', 'rating', 'text', 'channel', 'tags'],
  },
];

const FILES = COMPANIES.flatMap((c) =>
  [c.inbox, c.pages, c.judgements].map((n) => join(c.company, 'sql', 'm12', `${n}.sql`)));

function rows(rel: string): (string | number)[][] {
  const text = readFileSync(join(DATASETS, rel), 'utf8');
  const body = text.split('FROM (VALUES\n')[1].split('\n) AS v (')[0].replaceAll("' + NCHAR(10) + N'", '\n');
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

/** Optimal string alignment distance, ignoring case. */
function distance(x: string, y: string): number {
  const a = x.toLowerCase();
  const b = y.toLowerCase();
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function names(company: string, file: string): string[] {
  return readFileSync(join(DATASETS, company, file), 'utf8').trim().split('\n').slice(1).map((l) => l.split(',')[1]);
}

let out: string;
beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), 'genai-'));
});
afterAll(() => rmSync(out, { recursive: true, force: true }));

function generate(dir: string) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-B', GENERATOR, '--out', dir], { encoding: 'utf8' });
    if (!r.error && r.status === 0) return;
  }
  throw new Error('generator failed');
}

describe('M12 seed data', () => {
  it('generator run twice gives the committed files byte for byte', () => {
    const first = join(out, 'a');
    const second = join(out, 'b');
    generate(first);
    generate(second);
    for (const rel of FILES) {
      const committed = readFileSync(join(DATASETS, rel));
      expect(readFileSync(join(first, rel)).equals(committed), rel).toBe(true);
      expect(readFileSync(join(second, rel)).equals(committed), rel).toBe(true);
    }
  });

  it('scripts are ASCII, LF only, insert-if-missing and create nothing', () => {
    for (const rel of FILES) {
      const text = readFileSync(join(DATASETS, rel), 'latin1');
      expect(/[^\x00-\x7f]/.test(text), rel).toBe(false);
      expect(text.includes('\r'), rel).toBe(false);
      const code = text.replace(/--.*$/gm, '').replace(/'(?:[^']|'')*'/g, 'S');
      expect(code.includes("'"), `${rel}: unbalanced quotes`).toBe(false);
      expect(code.match(/\bINSERT\b/g)?.length, rel).toBe(1);
      const table = rel.split(/[\/]/).pop()!.replace('.sql', '');
      const keys = table.endsWith('_inbox') ? ['inbox_id'] : table.endsWith('_pages') ? ['page_id']
        : ['query_id', table === 'search_judgements' ? 'review_id' : 'feedback_id'];
      expect(code, rel).toContain(`INSERT INTO dbo.${table} (`);
      expect(code.trimEnd().split(String.fromCharCode(10)).pop(), rel).toBe(
        `WHERE NOT EXISTS (SELECT 1 FROM dbo.${table} AS t WHERE ${keys.map((k) => `t.${k} = v.${k}`).join(' AND ')});`);
      expect(/\b(CREATE|DROP|TRUNCATE|UPDATE|DELETE|ALTER|MERGE)\b/i.test(code), rel).toBe(false);
    }
  });

  for (const c of COMPANIES) {
    describe(c.company, () => {
      const dir = join(c.company, 'sql', 'm12');
      const load = () => {
        const inbox = rows(join(dir, `${c.inbox}.sql`));
        const good: Record<string, any>[] = [];
        let broken = 0;
        for (const r of inbox) {
          try {
            good.push(JSON.parse(r[2] as string));
          } catch {
            broken++;
          }
        }
        return { inbox, good, broken, judged: rows(join(dir, `${c.judgements}.sql`)) };
      };

      it('has 420 payloads with exactly the planted faults', () => {
        const { inbox, good, broken } = load();
        expect(inbox.map((r) => r[0])).toEqual(Array.from({ length: 420 }, (_, i) => i + 1));
        expect(inbox.every((r) => /^2026-1[12]-\d\d \d\d:\d\d:\d\d$/.test(r[1] as string))).toBe(true);
        expect(broken).toBe(4);
        for (const p of good) expect(Object.keys(p)).toEqual(c.keys);
        const badRating = good.filter((p) => p.rating < 1 || p.rating > 5);
        expect(badRating.length).toBe(6);
        const known = names(c.company, c.csv);
        const lower = new Set(known.map((n) => n.toLowerCase()));
        const misspelt = good.filter((p) => !known.includes(p[c.field]));
        expect(misspelt.length).toBe(30);
        expect(misspelt.every((p) => !lower.has(p[c.field].toLowerCase()))).toBe(true);
        expect(misspelt.every((p) => p.rating >= 1 && p.rating <= 5)).toBe(true);
        const fixable = misspelt.filter((p) => {
          const d = known.map((n) => distance(p[c.field], n)).sort((a, b) => a - b);
          return d[0] <= 2 && d[1] > d[0];
        });
        expect(fixable.length).toBe(24);
        // depot 12 is renamed by the December script, so nothing may depend on its name
        if (c.company === 'swiftship') expect(good.some((p) => /Sheffield/i.test(p.depot))).toBe(false);
      });

      it('answer key: five queries; at least 40% of damaged items avoid the three words', () => {
        const { good, judged } = load();
        const byId = new Map(good.map((p) => [p[c.id], p]));
        expect([...new Set(judged.map((r) => r[0]))]).toEqual([1, 2, 3, 4, 5]);
        expect(new Set(judged.map((r) => r[2])).size).toBe(judged.length);
        expect(judged.every((r) => byId.has(r[2]))).toBe(true);
        const damaged = judged.filter((r) => r[1] === c.damagedQuery).map((r) => byId.get(r[2])!.text as string);
        expect(judged[0][1]).toBe(c.damagedQuery);
        const without = damaged.filter((t) => !/\b(bruised|damaged|squashed)\b/i.test(t));
        expect(without.length / damaged.length).toBeGreaterThanOrEqual(0.4);
        expect(without.length).toBeLessThan(damaged.length);
      });

      it('pretend personal data uses only reserved addresses and numbers', () => {
        const texts = load().good.map((p) => p.text as string);
        const emails = texts.flatMap((t) => t.match(/\S+@\S+/g) ?? []);
        expect(emails.length).toBeGreaterThan(25);
        expect(emails.every((e) => /^[a-z.]+@example\.com\.?$/.test(e))).toBe(true);
        const phones = texts.flatMap((t) => t.match(/\b0\d[\d ]{8,}\d/g) ?? []);
        expect(phones.length).toBeGreaterThan(15);
        expect(phones.every((p) => /^07700 900\d{3}$/.test(p))).toBe(true);
        expect(texts.filter((t) => c.ref.test(t)).length).toBeGreaterThan(30);
      });

      it('has 12 pages of 900 to 2000 characters; one says "not offered"', () => {
        const pages = rows(join(dir, `${c.pages}.sql`));
        expect(pages.map((p) => p[0])).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
        for (const [, title, body] of pages as [number, string, string][]) {
          expect(body.length, title).toBeGreaterThanOrEqual(900);
          expect(body.length, title).toBeLessThanOrEqual(2000);
          expect(/[^\n\x20-\x7e]/.test(body), title).toBe(false);
          expect(body.endsWith(' '), title).toBe(false);
        }
        expect(pages.filter((p) => (p[2] as string).includes('not offered')).map((p) => p[1])).toEqual([c.notOffered]);
      });
    });
  }
});
