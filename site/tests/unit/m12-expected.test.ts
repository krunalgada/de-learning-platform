import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// m12-expected.json is the single source of every number the M12 lessons quote.
// This test checks its shape and fixed values, and recomputes the fuzzy matches,
// rank fusion, hand-made vector distances, chunk and token counts in TypeScript.

const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const SCRIPT = join(DATASETS, 'm12_expected.py');
const JSON_PATH = join(DATASETS, 'm12-expected.json');

const COMPANIES = {
  freshmart: {
    inbox: 'review_inbox', pages: 'catalogue_pages', judgements: 'search_judgements', id: 'review_id',
    field: 'product', csv: 'products.csv', ref: /FM-\d{6}/, word: 'bruised', axes: ['sweet', 'crunchy', 'juicy'],
    firstQuery: 'squashed bananas',
    // openings of the one theme with no test query (price_value)
    resyncOpenings: ['The price of ', 'Great value on ', 'I think the price of ', 'The offer on ', 'Prices for ',
      'Paid more than expected for ', 'Cheap and good, a real bargain on '],
  },
  swiftship: {
    inbox: 'feedback_inbox', pages: 'policy_pages', judgements: 'feedback_judgements', id: 'feedback_id',
    field: 'depot', csv: 'depots.csv', ref: /SS-\d{8}/, word: 'damaged', axes: ['fast', 'careful', 'friendly'],
    firstQuery: 'parcel left in the rain',
    // openings of the one theme with no test query (easy_tracking)
    resyncOpenings: ['The tracking page was clear', 'I could follow the van', 'Text updates told me',
      'Booking and tracking took', 'Loved the one hour time slot', 'Simple to see where my order', 'The status updates were'],
  },
} as const;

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

const tokens = (t: string) => new Set(t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));

/** What the load, redaction and fuzzy lessons should end up with. */
function replay(company: keyof typeof COMPANIES) {
  const c = COMPANIES[company];
  const known = readFileSync(join(DATASETS, company, c.csv), 'utf8').trim().split('\n').slice(1)
    .map((l) => ({ id: Number(l.split(',')[0]), name: l.split(',')[1] }));
  const final = new Map<number, string>();
  const matched: { id: number; example: object }[] = [];
  let unmatched = 0;
  for (const r of rows(join(company, 'sql', 'm12', `${c.inbox}.sql`))) {
    let p: any;
    try {
      p = JSON.parse(r[2] as string);
    } catch {
      continue;
    }
    if (p.rating < 1 || p.rating > 5) continue;
    const typed: string = p[c.field];
    if (!known.some((k) => k.name.toLowerCase() === typed.toLowerCase())) {
      const scored = known.map((k) => ({ k, d: distance(typed, k.name) })).sort((a, b) => a.d - b.d);
      if (scored[0].d > 2 || scored[1].d === scored[0].d) {
        unmatched++;
        continue;
      }
      matched.push({ id: p[c.id], example: { typed, product_id: scored[0].k.id, product_name: scored[0].k.name, edit_distance: scored[0].d } });
    }
    final.set(p[c.id], p.text);
  }
  matched.sort((a, b) => a.id - b.id);
  return { final, matched, unmatched };
}

function python(args: string[]) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-B', ...args], { encoding: 'utf8' });
    if (!r.error && r.status === 0) return;
  }
  throw new Error(`python failed: ${args.join(' ')}`);
}

let tmp: string;
let expected: any;
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'm12-'));
  expected = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('m12-expected.json', () => {
  it('is rebuilt byte for byte by m12_expected.py', () => {
    const out = join(tmp, 'again.json');
    python([SCRIPT, '--out', out]);
    expect(readFileSync(out).equals(readFileSync(JSON_PATH))).toBe(true);
  });

  it('has exactly the planned keys, and none about model results', () => {
    expect(Object.keys(expected)).toEqual(['freshmart', 'swiftship']);
    for (const data of Object.values<any>(expected)) {
      expect(Object.keys(data)).toEqual(['inbox', 'redact', 'redact_at_l03', 'fuzzy', 'final_reviews', 'full_text', 'vectors_by_hand',
        'catalogue', 'judgements', 'resync', 'rrf_demo', 'rag']);
      expect(Object.keys(data.inbox)).toEqual(['rows', 'not_json', 'bad_rating', 'unknown_product', 'loaded']);
      expect(Object.keys(data.redact)).toEqual(['with_email', 'with_phone', 'with_order_ref', 'example_review_id']);
      expect(Object.keys(data.redact_at_l03)).toEqual(['with_email', 'with_phone', 'with_order_ref']);
      expect(Object.keys(data.fuzzy)).toEqual(['matched', 'unmatched', 'example']);
      expect(Object.keys(data.fuzzy.example)).toEqual(['typed', 'product_id', 'product_name', 'edit_distance']);
      expect(Object.keys(data.full_text)).toEqual(['word', 'contains_count']);
      expect(Object.keys(data.vectors_by_hand)).toEqual(['axes', 'items', 'query', 'cosine_order', 'euclidean_order',
        'dot_order', 'query_norm', 'first_cosine_distance']);
      expect(Object.keys(data.catalogue)).toEqual(['pages', 'chunk_size', 'chunks']);
      for (const j of data.judgements) {
        expect(Object.keys(j)).toEqual(['query_id', 'query_text', 'relevant_count', 'relevant_without_keyword']);
      }
      expect(Object.keys(data.resync)).toEqual(['review_id', 'rows_reembedded']);
      expect(Object.keys(data.rrf_demo)).toEqual(['k', 'keyword', 'vector', 'fused']);
      expect(Object.keys(data.rag)).toEqual(['questions', 'out_of_scope']);
    }
    const keys: string[] = [];
    JSON.stringify(expected, (k, v) => (keys.push(k), v));
    expect(keys.filter((k) => /recall|distance_top|answer|similar/i.test(k))).toEqual([]);
  });

  for (const company of ['freshmart', 'swiftship'] as const) {
    describe(company, () => {
      const c = COMPANIES[company];

      it('fixed values', () => {
        const d = expected[company];
        expect(d.inbox).toEqual({ rows: 420, not_json: 4, bad_rating: 6, unknown_product: 30, loaded: 380 });
        expect([d.fuzzy.matched, d.fuzzy.unmatched, d.final_reviews]).toEqual([24, 6, 404]);
        expect(d.full_text.word).toBe(c.word);
        expect(d.vectors_by_hand.axes).toEqual(c.axes);
        expect(d.vectors_by_hand.items.length).toBe(6);
        expect([d.catalogue.pages, d.catalogue.chunk_size]).toEqual([12, 500]);
        expect(d.judgements.map((j: any) => j.query_id)).toEqual([1, 2, 3, 4, 5]);
        expect(d.judgements[0].query_text).toBe(c.firstQuery);
        expect(d.resync.rows_reembedded).toBe(1);
        expect(d.rrf_demo.k).toBe(60);
        expect(d.rag.questions.length).toBe(3);
        if (company === 'freshmart') {
          expect(d.rag.questions[0]).toEqual({ text: 'Can I return an opened item?', expected_page_title: 'Returns' });
        }
      });

      it('fuzzy, redaction, token and judgement counts match a TypeScript replay', () => {
        const d = expected[company];
        const { final, matched, unmatched } = replay(company);
        expect(d.fuzzy).toEqual({ matched: matched.length, unmatched, example: matched[0].example });
        expect(d.final_reviews).toBe(final.size);
        const ids = [...final.keys()].sort((a, b) => a - b);
        const having = (re: RegExp) => ids.filter((i) => re.test(final.get(i)!));
        const emails = having(/[A-Za-z0-9._%+-]+@example\.com/);
        expect(d.redact).toEqual({
          with_email: emails.length, with_phone: having(/07700 900\d{3}/).length,
          with_order_ref: having(c.ref).length, example_review_id: emails[0],
        });
        // L03 runs before the fuzzy matches are loaded, so it sees only the exact-name rows.
        const early = new Set(matched.map((m) => m.id));
        const atL03 = (re: RegExp) => having(re).filter((i) => !early.has(i)).length;
        expect(ids.length - early.size).toBe(d.inbox.loaded);
        expect(d.redact_at_l03).toEqual({
          with_email: atL03(/[A-Za-z0-9._%+-]+@example\.com/), with_phone: atL03(/07700 900\d{3}/), with_order_ref: atL03(c.ref),
        });
        expect(early.has(d.redact.example_review_id)).toBe(false);
        expect(d.full_text.contains_count).toBe(ids.filter((i) => tokens(final.get(i)!).has(c.word)).length);

        const judged = rows(join(company, 'sql', 'm12', `${c.judgements}.sql`));
        expect(judged.every((r) => final.has(r[2] as number))).toBe(true);
        for (const j of d.judgements) {
          const mine = judged.filter((r) => r[0] === j.query_id);
          const words = [...tokens(j.query_text)];
          expect(j.relevant_count).toBe(mine.length);
          expect(j.relevant_without_keyword)
            .toBe(mine.filter((r) => !words.some((w) => tokens(final.get(r[2] as number)!).has(w))).length);
          expect(j.relevant_without_keyword).toBeGreaterThan(0);
        }
        const queried = new Set(judged.map((r) => r[2]));
        expect(d.resync.review_id).toBe(ids.find((i) => !queried.has(i)));
        const text = final.get(d.resync.review_id)!;
        expect(c.resyncOpenings.some((o) => text.startsWith(o)), text).toBe(true);
      });

      it('chunk count and rag page titles come from the pages', () => {
        const d = expected[company];
        const pages = rows(join(company, 'sql', 'm12', `${c.pages}.sql`));
        expect(d.catalogue.chunks).toBe(pages.reduce((t, p) => t + Math.ceil((p[2] as string).length / 500), 0));
        const titles = pages.map((p) => p[1]);
        for (const q of d.rag.questions) expect(titles).toContain(q.expected_page_title);
        expect(d.rag.out_of_scope).not.toBe('');
      });

      it('vectors by hand', () => {
        const v = expected[company].vectors_by_hand;
        const dot = (a: number[], b: number[]) => a.reduce((t, x, i) => t + x * b[i], 0);
        const norm = (a: number[]) => Math.sqrt(dot(a, a));
        const cosine = (a: number[]) => 1 - dot(a, v.query) / (norm(a) * norm(v.query));
        const order = (f: (a: number[]) => number) =>
          [...v.items].sort((a: any, b: any) => f(a.vector) - f(b.vector)).map((i: any) => i.name);
        expect(v.cosine_order).toEqual(order(cosine));
        expect(v.euclidean_order).toEqual(order((a) => Math.hypot(...a.map((x, i) => x - v.query[i]))));
        expect(v.dot_order).toEqual(order((a) => -dot(a, v.query)));
        expect(v.query_norm).toBe(norm(v.query).toFixed(3));
        expect(v.first_cosine_distance).toBe(cosine(v.items.find((i: any) => i.name === v.cosine_order[0]).vector).toFixed(3));
      });

      it('reciprocal rank fusion', () => {
        const r = expected[company].rrf_demo;
        const score = new Map<number, number>();
        for (const list of [r.keyword, r.vector]) {
          expect(list.length).toBe(5);
          list.forEach((id: number, i: number) => score.set(id, (score.get(id) ?? 0) + 1 / (r.k + i + 1)));
        }
        const fused = [...score].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([id, s]) => ({ id, score: s.toFixed(4) }));
        expect(r.fused).toEqual(fused);
      });
    });
  }
});
