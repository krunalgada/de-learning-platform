import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

const SITE = join(__dirname, '..', '..');
const ROOT = join(SITE, '..');
const LESSONS = join(SITE, 'src', 'content', 'docs', 'modules');
const REF = join(ROOT, 'evaluation', 'reference', 'freshmart', 'm05-source-db');
const STAGES = join(ROOT, 'evaluation', 'reference', 'freshmart', 'stages');

const norm = (s: string) => s.replace(/\r\n/g, '\n').replace(/\s+$/, '');

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

const lessonIdOf = (text: string) => text.match(/^lessonId:\s*["']?([\w-]+)["']?\s*$/m)?.[1];

const FENCE = /^```LANG\b([^\r\n]*)\r?\n([\s\S]*?)^```[ \t]*$/gm;
/** The fence regex of FENCE with LANG replaced by `lang`. */
const fenceRegex = (lang: string) => new RegExp(FENCE.source.replace('LANG', lang), 'gm');

/** [path, body] for each `lang` block titled "<folder>/<path>" (default: sql blocks of m05-source-db). */
function titledBlocks(text: string, lang = 'sql', folder = 'm05-source-db'): [string, string][] {
  const fence = fenceRegex(lang);
  const out: [string, string][] = [];
  for (const m of text.matchAll(fence)) {
    const title = m[1].match(new RegExp('title="' + folder + '/([^"]+)"'));
    if (title) out.push([title[1], m[2]]);
  }
  return out;
}

/**
 * One problem string per sql block titled "m05-source-db/<path>" that does not match its reference file.
 * The reference is stages/<lessonId>/<path> when that exists (Ruling S9), otherwise the final file in refDir.
 */
function syncProblems(mdxFiles: string[], refDir: string, stagesDir?: string, lang = 'sql', folder = 'm05-source-db'): { problems: string[]; checked: number } {
  const problems: string[] = [];
  let checked = 0;
  for (const f of mdxFiles) {
    const text = readFileSync(f, 'utf8');
    const id = lessonIdOf(text);
    for (const [path, body] of titledBlocks(text, lang, folder)) {
      checked++;
      const stageFile = stagesDir && id ? join(stagesDir, id, path) : undefined;
      const useStage = stageFile !== undefined && existsSync(stageFile);
      const refFile = useStage ? stageFile : join(refDir, path);
      if (!existsSync(refFile)) {
        problems.push(`${f}: no reference file ${path}`);
        continue;
      }
      if (norm(body) !== norm(readFileSync(refFile, 'utf8'))) {
        problems.push(`${f}: block differs from ${useStage ? `stage file ${id}/` : ''}${path}`);
      }
    }
  }
  return { problems, checked };
}

/**
 * Every .sql file under stagesDir/<lessonId>/ must be quoted by a titled block in the .mdx whose lessonId
 * names its folder. Stage folders of lessons that do not exist yet (no .mdx with that lessonId) are skipped,
 * so a stage file can be added before the lesson that will quote it is written.
 */
function orphanProblems(mdxFiles: string[], stagesDir: string): string[] {
  const quoted = new Map<string, Set<string>>(); // lessonId -> quoted paths
  for (const f of mdxFiles) {
    const text = readFileSync(f, 'utf8');
    const id = lessonIdOf(text);
    if (!id) continue;
    const set = quoted.get(id) ?? new Set<string>();
    for (const [path] of titledBlocks(text)) set.add(path);
    quoted.set(id, set);
  }
  const problems: string[] = [];
  for (const file of walk(stagesDir).filter((f) => f.endsWith('.sql'))) {
    const rel = relative(stagesDir, file).replace(/\\/g, '/');
    const [id, ...rest] = rel.split('/');
    if (!quoted.has(id)) continue; // lesson not written yet
    if (!quoted.get(id)!.has(rest.join('/'))) problems.push(`stage file ${rel} is not quoted by any titled block in lesson ${id}`);
  }
  return problems;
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

describe('stage files (fixture)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'stage-'));
  const ref = join(dir, 'ref');
  const stages = join(dir, 'stages');
  const stageBody = 'CREATE TABLE dbo.stores (\n  store_id int\n);\n';
  const finalBody = 'CREATE TABLE dbo.stores (\n  store_id int,\n  region nvarchar(20)\n);\n';
  mkdirSync(join(ref, 'Tables'), { recursive: true });
  mkdirSync(join(stages, 'M05-L03', 'Tables'), { recursive: true });
  writeFileSync(join(ref, 'Tables', 'stores.sql'), finalBody);
  writeFileSync(join(ref, 'Tables', 'orders.sql'), 'CREATE TABLE dbo.orders (\n  order_id int\n);\n');
  writeFileSync(join(stages, 'M05-L03', 'Tables', 'stores.sql'), stageBody);
  const lesson = (name: string, id: string, path: string, body: string) => {
    const p = join(dir, name);
    writeFileSync(p, `---\nlessonId: ${id}\n---\n\n\`\`\`sql title="m05-source-db/${path}"\n${body}\`\`\`\n`);
    return p;
  };

  it('prefers the stage file when the lesson has one', () => {
    const f = lesson('l03-stage.mdx', 'M05-L03', 'Tables/stores.sql', stageBody);
    expect(syncProblems([f], ref, stages)).toEqual({ problems: [], checked: 1 });
    const bad = lesson('l03-final.mdx', 'M05-L03', 'Tables/stores.sql', finalBody);
    expect(syncProblems([bad], ref, stages).problems[0]).toContain('stage file M05-L03/');
  });
  it('falls back to the final file when the lesson has no stage file for that path', () => {
    const f = lesson('l03-orders.mdx', 'M05-L03', 'Tables/orders.sql', 'CREATE TABLE dbo.orders (\n  order_id int\n);\n');
    expect(syncProblems([f], ref, stages)).toEqual({ problems: [], checked: 1 });
  });
  it('does not use a stage file for a different lesson id', () => {
    const f = lesson('l04-stage.mdx', 'M05-L04', 'Tables/stores.sql', stageBody);
    expect(syncProblems([f], ref, stages).problems).toHaveLength(1);
    const ok = lesson('l04-final.mdx', 'M05-L04', 'Tables/stores.sql', finalBody);
    expect(syncProblems([ok], ref, stages).problems).toEqual([]);
  });
  it('orphan guard: fails a stage file its lesson does not quote, naming the file', () => {
    const f = lesson('l03-orphan.mdx', 'M05-L03', 'Tables/orders.sql', 'x\n');
    const p = orphanProblems([f], stages);
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('M05-L03/Tables/stores.sql');
  });
  it('orphan guard: passes when quoted, skips lessons that do not exist yet, passes with no stages folder', () => {
    const f = lesson('l03-quoted.mdx', 'M05-L03', 'Tables/stores.sql', stageBody);
    expect(orphanProblems([f], stages)).toEqual([]);
    const other = lesson('l09.mdx', 'M05-L09', 'Tables/orders.sql', 'x\n');
    expect(orphanProblems([other], stages)).toEqual([]);
    expect(orphanProblems([f], join(dir, 'no-such-folder'))).toEqual([]);
  });
});

describe('M05 lessons quote the FreshMart reference project exactly', () => {
  const mdx = () =>
    readdirSync(LESSONS)
      .filter((d) => d.startsWith('m05-'))
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
  it('every titled sql block matches its reference file (zero blocks passes)', () => {
    expect(syncProblems(mdx(), REF, STAGES).problems).toEqual([]);
  });
  it('every stage file is quoted by a block in its own lesson', () => {
    expect(orphanProblems(mdx(), STAGES)).toEqual([]);
  });
});

describe('powershell blocks in M06 lessons (fixture)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-ps-'));
  const ref = join(dir, 'ref');
  mkdirSync(ref, { recursive: true });
  writeFileSync(join(ref, 'land-files.ps1'), 'param([string]$StorageAccount)\nWrite-Host "hi"\n');
  const mk = (name: string, body: string) => {
    const p = join(dir, name);
    writeFileSync(p, body);
    return p;
  };
  const ps = (f: string[]) => syncProblems(f, ref, undefined, 'powershell', 'm06-landing-zone');
  const fence = (head: string, body: string) => ['```' + head, body, '```', ''].join('\n');
  const T = 'powershell title="m06-landing-zone/land-files.ps1"';

  it('passes an equal block, ignoring CRLF and trailing whitespace', () => {
    const f = mk('ok.mdx', fence(T, 'param([string]$StorageAccount)\r\nWrite-Host "hi"\r\n\r\n'));
    expect(ps([f])).toEqual({ problems: [], checked: 1 });
  });
  it('fails a block that differs', () => {
    const f = mk('bad.mdx', fence(T, 'param([string]$StorageAccount)\nWrite-Host "bye"'));
    expect(ps([f]).problems).toHaveLength(1);
  });
  it('fails a block pointing at a missing file', () => {
    const f = mk('missing.mdx', fence('powershell title="m06-landing-zone/nope.ps1"', 'Write-Host 1'));
    expect(ps([f]).problems[0]).toContain('no reference file');
  });
  it('ignores untitled blocks, other titles and sql blocks', () => {
    const f = mk(
      'other.mdx',
      fence('powershell', 'Write-Host 1') + fence('powershell title="other.ps1"', 'Write-Host 2') + fence('sql title="m06-landing-zone/land-files.ps1"', 'SELECT 1;'),
    );
    expect(ps([f])).toEqual({ problems: [], checked: 0 });
  });
});

describe('M06 lessons quote the FreshMart reference scripts exactly', () => {
  const REF_FM = join(ROOT, 'evaluation', 'reference', 'freshmart', 'm06-landing-zone');
  const mdx = () =>
    readdirSync(LESSONS)
      .filter((d) => d.startsWith('m06-'))
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
  it('every titled powershell block matches its reference file (zero blocks passes)', () => {
    expect(syncProblems(mdx(), REF_FM, undefined, 'powershell', 'm06-landing-zone').problems).toEqual([]);
  });
});
