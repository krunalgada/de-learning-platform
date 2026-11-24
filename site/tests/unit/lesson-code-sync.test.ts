import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SITE = join(__dirname, '..', '..');
const ROOT = join(SITE, '..');
const LESSONS = join(SITE, 'src', 'content', 'docs', 'modules');
const REF = join(ROOT, 'evaluation', 'reference', 'freshmart', 'm05-source-db');

const norm = (s: string) => s.replace(/\r\n/g, '\n').replace(/\s+$/, '');

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

/** One problem string per sql block titled "m05-source-db/<path>" that does not match the reference file. */
function syncProblems(mdxFiles: string[], refDir: string): { problems: string[]; checked: number } {
  const problems: string[] = [];
  let checked = 0;
  const fence = /^```sql\b([^\r\n]*)\r?\n([\s\S]*?)^```[ \t]*$/gm;
  for (const f of mdxFiles) {
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(fence)) {
      const title = m[1].match(/title="m05-source-db\/([^"]+)"/);
      if (!title) continue;
      checked++;
      const refFile = join(refDir, title[1]);
      if (!existsSync(refFile)) {
        problems.push(`${f}: no reference file ${title[1]}`);
        continue;
      }
      if (norm(m[2]) !== norm(readFileSync(refFile, 'utf8'))) problems.push(`${f}: block differs from ${title[1]}`);
    }
  }
  return { problems, checked };
}

describe('lesson-code-sync helper (fixture)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-'));
  const ref = join(dir, 'ref');
  mkdirSync(join(ref, 'Tables'), { recursive: true });
  writeFileSync(join(ref, 'Tables', 'stores.sql'), 'CREATE TABLE dbo.stores (\n  store_id int\n);\n');
  const mk = (name: string, body: string) => {
    const p = join(dir, name);
    writeFileSync(p, body);
    return p;
  };

  it('passes an equal block, ignoring CRLF and trailing whitespace', () => {
    const f = mk('ok.mdx', '```sql title="m05-source-db/Tables/stores.sql"\r\nCREATE TABLE dbo.stores (\r\n  store_id int\r\n);\r\n\r\n```\n');
    expect(syncProblems([f], ref)).toEqual({ problems: [], checked: 1 });
  });
  it('fails a block that differs', () => {
    const f = mk('bad.mdx', '```sql title="m05-source-db/Tables/stores.sql"\nCREATE TABLE dbo.stores (\n  store_id bigint\n);\n```\n');
    expect(syncProblems([f], ref).problems).toHaveLength(1);
  });
  it('fails a block pointing at a missing file', () => {
    const f = mk('missing.mdx', '```sql title="m05-source-db/Tables/nope.sql"\nSELECT 1;\n```\n');
    expect(syncProblems([f], ref).problems[0]).toContain('no reference file');
  });
  it('ignores blocks without an m05-source-db title', () => {
    const f = mk('other.mdx', '```sql\nSELECT 1;\n```\n```sql title="other.sql"\nSELECT 2;\n```\n');
    expect(syncProblems([f], ref)).toEqual({ problems: [], checked: 0 });
  });
});

describe('M05 lessons quote the FreshMart reference project exactly', () => {
  it('every titled sql block matches its reference file (zero blocks passes)', () => {
    const mdx = readdirSync(LESSONS)
      .filter((d) => d.startsWith('m05-'))
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
    expect(syncProblems(mdx, REF).problems).toEqual([]);
  });
});
