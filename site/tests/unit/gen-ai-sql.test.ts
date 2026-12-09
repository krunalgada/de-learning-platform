import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * M12 T-SQL is tested code (Plan 13 Task 2, rulings G4-G10).
 * FreshMart reference:   evaluation/reference/freshmart/m12-gen-ai/sql/**.sql
 * Stage snapshots:       evaluation/reference/freshmart/stages/<lessonId>/m12-gen-ai/**.sql
 * SwiftShip answers:     evaluation/reference/swiftship/m12-gen-ai/sql/**.sql
 */
const REF = join(__dirname, '..', '..', '..', 'evaluation', 'reference');

type Company = 'freshmart' | 'swiftship';

/** G5 names plus the seed tables (G3) and the M05 tables a script may read. */
const NAMES: Record<Company, string[]> = {
  freshmart: [
    'dbo.review_inbox', 'dbo.product_reviews', 'dbo.review_rejects', 'dbo.catalogue_pages', 'dbo.catalogue_chunks',
    'dbo.search_judgements', 'dbo.v_product_rating', 'dbo.products', 'dbo.stores',
    'ai.load_reviews', 'ai.redact_text', 'ai.match_review_products', 'ai.refresh_review_embeddings', 'ai.chunk_fixed',
    'ai.refresh_catalogue_chunks', 'ai.search_reviews', 'ai.hybrid_search_reviews', 'ai.get_catalogue_context',
    'ai.ask_catalogue', 'ai.rag_log',
  ],
  swiftship: [
    'dbo.feedback_inbox', 'dbo.delivery_feedback', 'dbo.feedback_rejects', 'dbo.policy_pages', 'dbo.policy_chunks',
    'dbo.feedback_judgements', 'dbo.v_depot_rating', 'dbo.depots',
    'ai.load_feedback', 'ai.redact_text', 'ai.match_feedback_depots', 'ai.refresh_feedback_embeddings', 'ai.chunk_fixed',
    'ai.refresh_policy_chunks', 'ai.search_feedback', 'ai.hybrid_search_feedback', 'ai.get_policy_context',
    'ai.ask_policies', 'ai.rag_log',
  ],
};

const COMMENTS_RE = /('(?:[^']|'')*')|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g;
/** Comments out, strings kept. */
const noComments = (sql: string) => sql.replace(/\r\n/g, '\n').replace(COMMENTS_RE, (_m, s) => s ?? ' ');
/** Comments and string contents out. */
const noStrings = (sql: string) => noComments(sql).replace(/'(?:[^']|'')*'/g, "''");

const batches = (code: string) => code.split(/^\s*GO\s*$/im);

const CREATES = /\bCREATE\s+(TABLE|UNIQUE\s+INDEX|INDEX|FULLTEXT\s+CATALOG|FULLTEXT\s+INDEX|VECTOR\s+INDEX|MASTER\s+KEY|DATABASE\s+SCOPED\s+CREDENTIAL|EXTERNAL\s+MODEL)\b/gi;
const GUARD = /\bIF\s+(?:NOT\s+EXISTS\s*\(|OBJECT_ID\s*\()/i;

function problems(sql: string, company: Company, isCheck = false): string[] {
  const out: string[] = [];
  const text = noComments(sql);
  const code = noStrings(sql);

  for (const m of code.matchAll(/\b(dbo|ai)\.(\w+)/gi)) {
    const name = `${m[1]}.${m[2]}`.toLowerCase();
    if (!NAMES[company].includes(name)) out.push(`unknown name ${name}`);
  }

  for (const batch of batches(code)) {
    // A guard counts only for the CREATE it precedes: look back to the last `;` or the last CREATE.
    let previous = 0;
    for (const m of batch.matchAll(CREATES)) {
      const from = Math.max(previous, batch.lastIndexOf(';', m.index) + 1);
      previous = m.index + m[0].length;
      if (!GUARD.test(batch.slice(from, m.index))) out.push(`CREATE ${m[1].replace(/\s+/g, ' ').toUpperCase()} is not guarded`);
    }
  }
  for (const m of code.matchAll(/\bCREATE\s+(?!OR\s+ALTER\b)(PROCEDURE|PROC|FUNCTION|VIEW)\b/gi)) {
    out.push(`${m[1].toUpperCase()} must use CREATE OR ALTER`);
  }

  if (/\bTRUNCATE\b/i.test(code)) out.push('TRUNCATE is not allowed');
  if (/\bDROP\s+TABLE\b/i.test(code)) out.push('DROP TABLE is not allowed');
  if (/HTTPEndpointHeaders/i.test(text)) out.push('HTTPEndpointHeaders is not allowed');
  if (/api-key/i.test(text)) out.push('api-key is not allowed');
  if (/\bPASSWORD\b/i.test(text)) out.push('PASSWORD is not allowed');
  for (const m of text.matchAll(/\bSECRET\b/gi)) {
    if (!/^SECRET\s*=\s*'\{"resourceid":"https:\/\/[^"']+"\}'/i.test(text.slice(m.index))) out.push('SECRET only in the resourceid form');
  }

  for (const statement of code.split(/;|^\s*GO\s*$/im)) {
    if (/\bVECTOR_SEARCH\s*\(/i.test(statement)) {
      if (/\bTOP_N\b/i.test(statement)) out.push('VECTOR_SEARCH must not use TOP_N');
      if (!/\bTOP\s*\([^)]*\)\s*WITH\s+APPROXIMATE\b/i.test(statement)) out.push('VECTOR_SEARCH needs TOP (n) WITH APPROXIMATE');
      if (!/\bORDER\s+BY\s+(?:\w+\.)?distance\b/i.test(statement)) out.push('VECTOR_SEARCH needs ORDER BY distance');
    }
    const write = /\b(UPDATE|INSERT)\b/i.exec(statement);
    if (write) {
      const rest = statement.slice(write.index);
      if (/\bAI_GENERATE_EMBEDDINGS\b/i.test(rest) && /\b(FROM|SET)\b/i.test(rest) && !/\bTOP\s*\(\s*@max_rows\s*\)/i.test(rest)) {
        out.push('writing embeddings over a table needs TOP (@max_rows)');
      }
    }
    if (/\bsp_invoke_external_rest_endpoint\b/i.test(statement)) {
      for (const p of ['@credential', '@timeout', '@retry_count']) {
        if (!new RegExp(p + '\\s*=', 'i').test(statement)) out.push(`sp_invoke_external_rest_endpoint needs ${p}`);
      }
    }
  }

  for (const m of text.matchAll(/\b(EDIT_DISTANCE|JARO_WINKLER_\w+)\s*\(/gi)) {
    // The two arguments: from the opening bracket to the matching one.
    let depth = 1;
    let i = m.index + m[0].length;
    for (; i < text.length && depth > 0; i++) depth += text[i] === '(' ? 1 : text[i] === ')' ? -1 : 0;
    const args = text.slice(m.index + m[0].length, i - 1);
    if ((args.match(/COLLATE\s+Latin1_General_100_CI_AS/gi) ?? []).length < 2) out.push(`${m[1].toUpperCase()} arguments need COLLATE Latin1_General_100_CI_AS`);
  }

  for (const m of code.matchAll(/\bembedding\s+VECTOR\s*\(\s*(\d+)\s*\)/gi)) {
    if (m[1] !== '1536') out.push(`embedding must be VECTOR(1536), not VECTOR(${m[1]})`);
  }

  if (isCheck) {
    for (const m of code.matchAll(/\b(INSERT|UPDATE|DELETE|MERGE|CREATE|ALTER|DROP)\b/gi)) out.push(`a check file only reads: ${m[1].toUpperCase()}`);
  }
  return out;
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

describe('gen-ai lint (fixtures)', () => {
  const bad = (sql: string, isCheck = false) => problems(sql, 'freshmart', isCheck);

  it.each([
    ['an unknown name', 'SELECT * FROM dbo.reviews;', 'unknown name dbo.reviews'],
    ['an unguarded table', 'CREATE TABLE dbo.review_inbox (a int);', 'CREATE TABLE is not guarded'],
    ['a guard in an earlier batch only', "IF OBJECT_ID('x') IS NULL PRINT 1;\nGO\nCREATE MASTER KEY;", 'CREATE MASTER KEY is not guarded'],
    ['a second CREATE behind one guard', "IF OBJECT_ID('x') IS NULL CREATE TABLE dbo.review_inbox (a int)\nCREATE MASTER KEY", 'CREATE MASTER KEY is not guarded'],
    ['a CREATE after a guarded statement', "IF OBJECT_ID('x') IS NULL PRINT 1;\nCREATE MASTER KEY;", 'CREATE MASTER KEY is not guarded'],
    ['an unguarded vector index', 'CREATE VECTOR INDEX v ON dbo.product_reviews (embedding);', 'CREATE VECTOR INDEX is not guarded'],
    ['a plain CREATE PROCEDURE', 'CREATE PROCEDURE ai.load_reviews AS SELECT 1;', 'PROCEDURE must use CREATE OR ALTER'],
    ['TRUNCATE', 'TRUNCATE TABLE dbo.product_reviews;', 'TRUNCATE is not allowed'],
    ['DROP TABLE', 'DROP TABLE dbo.product_reviews;', 'DROP TABLE is not allowed'],
    ['a key header', "SECRET = '{\"api-key\":\"x\"}'", 'api-key is not allowed'],
    ['HTTPEndpointHeaders', "WITH IDENTITY = 'HTTPEndpointHeaders'", 'HTTPEndpointHeaders is not allowed'],
    ['a password', "CREATE USER x WITH PASSWORD = 'y';", 'PASSWORD is not allowed'],
    ['another secret form', "SECRET = 'abc'", 'SECRET only in the resourceid form'],
    ['TOP_N', "SELECT TOP (5) WITH APPROXIMATE a FROM VECTOR_SEARCH(TOP_N = 5) AS s ORDER BY s.distance;", 'VECTOR_SEARCH must not use TOP_N'],
    ['no APPROXIMATE', 'SELECT TOP (5) a FROM VECTOR_SEARCH(x) AS s ORDER BY s.distance;', 'VECTOR_SEARCH needs TOP (n) WITH APPROXIMATE'],
    ['no ORDER BY distance', 'SELECT TOP (5) WITH APPROXIMATE a FROM VECTOR_SEARCH(x) AS s;', 'VECTOR_SEARCH needs ORDER BY distance'],
    ['an uncapped embedding update', 'UPDATE dbo.product_reviews SET embedding = AI_GENERATE_EMBEDDINGS(embed_input USE MODEL embed_model);', 'writing embeddings over a table needs TOP (@max_rows)'],
    ['a REST call with no retry', 'EXEC sys.sp_invoke_external_rest_endpoint @url = @u, @credential = [x], @timeout = 60;', 'sp_invoke_external_rest_endpoint needs @retry_count'],
    ['EDIT_DISTANCE with one COLLATE', 'SELECT EDIT_DISTANCE(a COLLATE Latin1_General_100_CI_AS, b);', 'EDIT_DISTANCE arguments need COLLATE Latin1_General_100_CI_AS'],
    ['JARO_WINKLER without COLLATE', 'SELECT JARO_WINKLER_SIMILARITY(a, b);', 'JARO_WINKLER_SIMILARITY arguments need COLLATE Latin1_General_100_CI_AS'],
    ['a short embedding column', 'ALTER TABLE dbo.product_reviews ADD embedding VECTOR(3) NULL;', 'embedding must be VECTOR(1536), not VECTOR(3)'],
  ])('fails %s', (_name, sql, message) => {
    expect(bad(sql)).toContain(message);
  });
  it('fails a check file that writes', () => {
    expect(bad('DELETE FROM dbo.product_reviews;', true)).toContain('a check file only reads: DELETE');
  });
  it('ignores comments and words inside strings', () => {
    expect(bad("-- TRUNCATE dbo.nothing\nSELECT N'drop table dbo.x';")).toEqual([]);
  });
});

describe.each(['freshmart', 'swiftship'] as Company[])('%s m12-gen-ai SQL', (company) => {
  const files = [
    ...walk(join(REF, company, 'm12-gen-ai')),
    ...walk(join(REF, company, 'stages')).filter((f) => /[\\/]m12-gen-ai[\\/]/.test(f)),
  ].filter((f) => f.endsWith('.sql'));

  it('has the scripts', () => {
    expect(files.length).toBeGreaterThanOrEqual(21);
  });
  it('every script passes the lint', () => {
    const found = files.flatMap((f) =>
      problems(readFileSync(f, 'utf8'), company, /[\\/]sql[\\/]checks[\\/]/.test(f)).map((p) => `${relative(REF, f)}: ${p}`),
    );
    expect(found).toEqual([]);
  });
});

describe('FreshMart scripts use the values of m12-expected.json', () => {
  const expected = JSON.parse(readFileSync(join(__dirname, '..', '..', 'public', 'datasets', 'm12-expected.json'), 'utf8')).freshmart;
  const read = (f: string) => readFileSync(join(REF, 'freshmart', 'm12-gen-ai', 'sql', f), 'utf8');

  it('vectors by hand', () => {
    const sql = read('06-vectors-by-hand.sql');
    expect(sql).toContain(`'[${expected.vectors_by_hand.query.join(', ')}]'`);
    for (const item of expected.vectors_by_hand.items) {
      expect(sql).toMatch(new RegExp(`N'${item.name}',\\s+'\\[${item.vector.join(', ')}\\]'`));
    }
  });
  it('the two ranked lists', () => {
    const sql = read('14-hybrid.sql');
    for (const list of ['keyword', 'vector']) {
      expected.rrf_demo[list].forEach((id: number, i: number) => expect(sql).toContain(`('${list}', ${id}, ${i + 1})`));
    }
  });
  it('the RAG questions, the resync review and the full-text word', () => {
    for (const q of [...expected.rag.questions.map((x: { text: string }) => x.text), expected.rag.out_of_scope]) {
      expect(read('17-ask-catalogue.sql')).toContain(`N'${q}'`);
    }
    expect(read('10-change-one-review.sql')).toContain(`WHERE review_id = ${expected.resync.review_id};`);
    expect(read('checks/05-full-text.sql')).toContain(`CONTAINS(clean_text, N'${expected.full_text.word}')`);
  });
});

describe('SwiftShip answers use the values of m12-expected.json', () => {
  const expected = JSON.parse(readFileSync(join(__dirname, '..', '..', 'public', 'datasets', 'm12-expected.json'), 'utf8')).swiftship;
  const read = (f: string) => readFileSync(join(REF, 'swiftship', 'm12-gen-ai', 'sql', f), 'utf8');

  it('vectors by hand', () => {
    const sql = read('06-vectors-by-hand.sql');
    expect(sql).toContain(`'[${expected.vectors_by_hand.query.join(', ')}]'`);
    for (const item of expected.vectors_by_hand.items) {
      expect(sql).toMatch(new RegExp(`N'${item.name}',\\s+'\\[${item.vector.join(', ')}\\]'`));
    }
  });
  it('the two ranked lists', () => {
    const sql = read('14-hybrid.sql');
    for (const list of ['keyword', 'vector']) {
      expected.rrf_demo[list].forEach((id: number, i: number) => expect(sql).toContain(`('${list}', ${id}, ${i + 1})`));
    }
  });
  it('the RAG questions, the resync row and the full-text word', () => {
    for (const q of [...expected.rag.questions.map((x: { text: string }) => x.text), expected.rag.out_of_scope]) {
      expect(read('17-ask-policies.sql')).toContain(`N'${q}'`);
    }
    expect(read('10-change-one-feedback.sql')).toContain(`WHERE feedback_id = ${expected.resync.review_id};`);
    // Row 9 is also the redaction example, so the edit keeps its email address.
    expect(read('10-change-one-feedback.sql')).toContain('aisha.f@example.com');
    expect(read('checks/05-full-text.sql')).toContain(`CONTAINS(clean_text, N'${expected.full_text.word}')`);
  });
});
