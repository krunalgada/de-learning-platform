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
 * The reference is stages/<lessonId>/<stageSub>/<path> when that exists (Ruling S9), otherwise the final
 * file in refDir. stageSub is '' for M05 (stages/<id>/Tables/...) and 'm08-transform' for M08.
 */
function syncProblems(
  mdxFiles: string[],
  refDir: string,
  stagesDir?: string,
  lang = 'sql',
  folder = 'm05-source-db',
  stageSub = '',
): { problems: string[]; checked: number } {
  const problems: string[] = [];
  let checked = 0;
  for (const f of mdxFiles) {
    const text = readFileSync(f, 'utf8');
    const id = lessonIdOf(text);
    for (const [path, body] of titledBlocks(text, lang, folder)) {
      checked++;
      const stageFile = stagesDir && id ? join(stagesDir, id, stageSub, path) : undefined;
      const useStage = stageFile !== undefined && existsSync(stageFile);
      const refFile = useStage ? stageFile : join(refDir, path);
      if (!existsSync(refFile)) {
        problems.push(`${f}: no reference file ${path}`);
        continue;
      }
      if (norm(body) !== norm(readFileSync(refFile, 'utf8'))) {
        problems.push(`${f}: block differs from ${useStage ? `stage file ${id}/${stageSub ? stageSub + '/' : ''}` : ''}${path}`);
      }
    }
  }
  return { problems, checked };
}

/**
 * Every stage file under stagesDir/<lessonId>/ must be quoted by a titled block in the .mdx whose lessonId
 * names its folder. Stage folders of lessons that do not exist yet (no .mdx with that lessonId) are skipped,
 * so a stage file can be added before the lesson that will quote it is written.
 * Default (M05): .sql files at stages/<id>/<path>, quoted by sql blocks titled m05-source-db/<path>. Files in
 * a module sub-folder such as stages/<id>/m08-transform/ belong to another module and are skipped.
 * With stageSub (M08): files at stages/<id>/<stageSub>/<path>, quoted by `langs` blocks titled <folder>/<path>.
 */
function orphanProblems(
  mdxFiles: string[],
  stagesDir: string,
  folder = 'm05-source-db',
  langs: string[] = ['sql'],
  stageSub = '',
): string[] {
  const EXTENSIONS: Record<string, string[]> = { powershell: ['.ps1'], kql: ['.kql'], python: ['.py'], powerquery: ['.pq'], json: ['.json', '.pbids'], yaml: ['.yml', '.yaml'], text: ['.md', 'CODEOWNERS'] };
  const exts = langs.flatMap((l) => EXTENSIONS[l] ?? ['.' + l]);
  const quoted = new Map<string, Set<string>>(); // lessonId -> quoted paths
  for (const f of mdxFiles) {
    const text = readFileSync(f, 'utf8');
    const id = lessonIdOf(text);
    if (!id) continue;
    const set = quoted.get(id) ?? new Set<string>();
    for (const lang of langs) for (const [path] of titledBlocks(text, lang, folder)) set.add(path);
    quoted.set(id, set);
  }
  const problems: string[] = [];
  for (const file of walk(stagesDir).filter((f) => exts.some((e) => f.endsWith(e)))) {
    const rel = relative(stagesDir, file).replace(/\\/g, '/');
    const [id, ...rest] = rel.split('/');
    if (stageSub) {
      if (rest[0] !== stageSub) continue;
      rest.shift();
    } else if (/^m\d\d-/.test(rest[0] ?? '')) continue; // another module's stage files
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

describe('python and sql notebook cells in M08 lessons (fixture)', () => {
  const FIX = join(SITE, 'tests', 'fixtures', 'notebook-cells', 'sync');
  const ref = join(FIX, 'ref');
  const stages = join(FIX, 'stages');
  const m08 = (files: string[]) => {
    const py = syncProblems(files, ref, stages, 'python', 'm08-transform', 'm08-transform');
    const sql = syncProblems(files, ref, stages, 'sql', 'm08-transform', 'm08-transform');
    return { problems: [...py.problems, ...sql.problems], checked: py.checked + sql.checked };
  };

  it('passes python and sql blocks equal to their reference cells', () => {
    expect(m08([join(FIX, 'lesson-good.mdx')])).toEqual({ problems: [], checked: 2 });
  });
  it('uses the stage cell under stages/<lessonId>/m08-transform/ for that lesson', () => {
    expect(m08([join(FIX, 'lesson-stage.mdx')])).toEqual({ problems: [], checked: 1 });
  });
  it('fails a titled block that differs from its reference cell', () => {
    const r = m08([join(FIX, 'lesson-differs.mdx')]);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toContain('block differs from nb_good/01-imports.py');
  });
  it('orphan guard: fails an M08 stage cell its lesson does not quote, and the M05 guard skips it', () => {
    const guard = (f: string) => orphanProblems([join(FIX, f)], stages, 'm08-transform', ['python', 'sql'], 'm08-transform');
    const p = guard('lesson-orphan.mdx');
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('M08-L04/m08-transform/nb_good/02-create.sql');
    expect(guard('lesson-stage.mdx')).toEqual([]);
    expect(orphanProblems([join(FIX, 'lesson-orphan.mdx')], stages)).toEqual([]);
  });
});

describe('M08 lessons quote the FreshMart reference notebooks exactly', () => {
  const REF_NB = join(ROOT, 'evaluation', 'reference', 'freshmart', 'm08-transform');
  const mdx = () =>
    readdirSync(LESSONS)
      .filter((d) => d.startsWith('m08-'))
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
  it('the reference notebook folder exists', () => {
    expect(existsSync(REF_NB)).toBe(true);
  });
  it('every titled python and sql block matches its reference cell (zero blocks passes)', () => {
    for (const lang of ['python', 'sql']) {
      expect(syncProblems(mdx(), REF_NB, STAGES, lang, 'm08-transform', 'm08-transform').problems).toEqual([]);
    }
  });
  it('every M08 stage cell is quoted by a block in its own lesson', () => {
    expect(orphanProblems(mdx(), STAGES, 'm08-transform', ['python', 'sql'], 'm08-transform')).toEqual([]);
  });
});

describe('sql blocks titled m09-warehouse/ in M09 lessons (fixture)', () => {
  const FIX = join(SITE, 'tests', 'fixtures', 'warehouse-sql', 'sync');
  const ref = join(FIX, 'ref');
  const stages = join(FIX, 'stages');
  const m09 = (files: string[]) => syncProblems(files, ref, stages, 'sql', 'm09-warehouse', 'm09-warehouse');

  it('passes a block equal to its reference script', () => {
    expect(m09([join(FIX, 'lesson-good.mdx')])).toEqual({ problems: [], checked: 1 });
  });
  it('uses the stage script under stages/<lessonId>/m09-warehouse/ for that lesson', () => {
    expect(m09([join(FIX, 'lesson-stage.mdx')])).toEqual({ problems: [], checked: 1 });
  });
  it('fails a titled block that differs from its reference script', () => {
    const r = m09([join(FIX, 'lesson-differs.mdx')]);
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toContain('block differs from queries/first.sql');
  });
});

describe('M09 lessons quote the FreshMart warehouse scripts exactly', () => {
  const REF_WH = join(ROOT, 'evaluation', 'reference', 'freshmart', 'm09-warehouse');
  const mdx = () =>
    readdirSync(LESSONS)
      .filter((d) => d.startsWith('m09-') || d.startsWith('m10-') || d.startsWith('m13-')) // M10-L06 adds a star column; M13-L06-L08 add scripts 13-16
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
  it('the reference warehouse folder exists', () => {
    expect(existsSync(REF_WH)).toBe(true);
  });
  it('every titled sql block matches its reference script (zero blocks passes)', () => {
    expect(syncProblems(mdx(), REF_WH, STAGES, 'sql', 'm09-warehouse', 'm09-warehouse').problems).toEqual([]);
  });
  it('every M09 stage script is quoted by a block in its own lesson', () => {
    expect(orphanProblems(mdx(), STAGES, 'm09-warehouse', ['sql'], 'm09-warehouse')).toEqual([]);
  });
});

const M10_LANGS = ['dax', 'powerquery', 'json'];
const m10Problems = (files: string[], ref: string, stages: string) => {
  const all = M10_LANGS.map((lang) => syncProblems(files, ref, stages, lang, 'm10-semantic-model', 'm10-semantic-model'));
  return { problems: all.flatMap((r) => r.problems), checked: all.reduce((n, r) => n + r.checked, 0) };
};

describe('dax, powerquery and json blocks titled m10-semantic-model/ (fixture)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-m10-'));
  const ref = join(dir, 'ref');
  const stages = join(dir, 'stages');
  mkdirSync(join(ref, 'measures'), { recursive: true });
  mkdirSync(join(stages, 'M10-L12', 'm10-semantic-model'), { recursive: true });
  writeFileSync(join(ref, 'measures', 'a.dax'), 'Total = SUM(Sales[line_amount])\n');
  writeFileSync(join(ref, 'q.pq'), 'let a = 1 in a\n');
  writeFileSync(join(ref, 'c.pbids'), '{ "version": "0.1" }\n');
  writeFileSync(join(stages, 'M10-L12', 'm10-semantic-model', 'c.pbids'), '{ "version": "0.0" }\n');
  const fence = (lang: string, path: string, body: string) => ['```' + lang + ' title="m10-semantic-model/' + path + '"', body, '```', ''].join('\n');
  const lesson = (name: string, id: string, ...blocks: string[]) => {
    const p = join(dir, name);
    writeFileSync(p, `---\nlessonId: ${id}\n---\n\n${blocks.join('\n')}`);
    return p;
  };

  it('passes equal blocks of all three languages', () => {
    const f = lesson(
      'good.mdx',
      'M10-L04',
      fence('dax', 'measures/a.dax', 'Total = SUM(Sales[line_amount])'),
      fence('powerquery', 'q.pq', 'let a = 1 in a'),
      fence('json', 'c.pbids', '{ "version": "0.1" }'),
    );
    expect(m10Problems([f], ref, stages)).toEqual({ problems: [], checked: 3 });
  });
  it('fails a block that differs and one with no reference file', () => {
    const f = lesson('bad.mdx', 'M10-L04', fence('dax', 'measures/a.dax', 'Total = 1'), fence('powerquery', 'nope.pq', 'x'));
    const p = m10Problems([f], ref, stages).problems;
    expect(p).toHaveLength(2);
    expect(p.join(' ')).toContain('block differs from measures/a.dax');
    expect(p.join(' ')).toContain('no reference file nope.pq');
  });
  it('uses the stage file, and the orphan guard names an unquoted .pbids stage file', () => {
    const f = lesson('stage.mdx', 'M10-L12', fence('json', 'c.pbids', '{ "version": "0.0" }'));
    expect(m10Problems([f], ref, stages)).toEqual({ problems: [], checked: 1 });
    expect(orphanProblems([f], stages, 'm10-semantic-model', M10_LANGS, 'm10-semantic-model')).toEqual([]);
    const other = lesson('orphan.mdx', 'M10-L12', fence('dax', 'measures/a.dax', 'x'));
    expect(orphanProblems([other], stages, 'm10-semantic-model', M10_LANGS, 'm10-semantic-model')[0]).toContain('c.pbids');
  });
});

describe('M10 lessons quote the FreshMart semantic model files exactly', () => {
  const REF_SM = join(ROOT, 'evaluation', 'reference', 'freshmart', 'm10-semantic-model');
  const mdx = () =>
    readdirSync(LESSONS)
      .filter((d) => d.startsWith('m10-') || d.startsWith('m13-')) // M13-L10-L11 quote security/*.dax
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
  it('the reference semantic model folder exists', () => {
    expect(existsSync(REF_SM)).toBe(true);
  });
  it('every titled dax, powerquery and json block matches its reference file (zero blocks passes)', () => {
    expect(m10Problems(mdx(), REF_SM, STAGES).problems).toEqual([]);
  });
  it('every M10 stage file is quoted by a block in its own lesson', () => {
    expect(orphanProblems(mdx(), STAGES, 'm10-semantic-model', M10_LANGS, 'm10-semantic-model')).toEqual([]);
  });
});

const M11_LANGS = ['kql', 'python', 'sql'];
const m11Problems = (files: string[], ref: string, stages: string) => {
  const all = M11_LANGS.map((lang) => syncProblems(files, ref, stages, lang, 'm11-real-time', 'm11-real-time'));
  return { problems: all.flatMap((r) => r.problems), checked: all.reduce((n, r) => n + r.checked, 0) };
};

describe('kql, python and sql blocks titled m11-real-time/ (fixture)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-m11-'));
  const ref = join(dir, 'ref');
  const stages = join(dir, 'stages');
  mkdirSync(join(ref, 'kql'), { recursive: true });
  mkdirSync(join(stages, 'M11-L06', 'm11-real-time', 'kql'), { recursive: true });
  writeFileSync(join(ref, 'kql', 'a.kql'), 'TillEvents | count\n');
  writeFileSync(join(stages, 'M11-L06', 'm11-real-time', 'kql', 'a.kql'), 'TillEvents | take 1\n');
  const lesson = (name: string, id: string, body: string) => {
    const p = join(dir, name);
    writeFileSync(p, `---\nlessonId: ${id}\n---\n\n\`\`\`kql title="m11-real-time/kql/a.kql"\n${body}\n\`\`\`\n`);
    return p;
  };

  it('passes an equal kql block and fails a different one', () => {
    expect(m11Problems([lesson('ok.mdx', 'M11-L04', 'TillEvents | count')], ref, stages)).toEqual({ problems: [], checked: 1 });
    expect(m11Problems([lesson('bad.mdx', 'M11-L04', 'TillEvents')], ref, stages).problems[0]).toContain('block differs from kql/a.kql');
  });
  it('uses the stage file, and the orphan guard names an unquoted .kql stage file', () => {
    const f = lesson('stage.mdx', 'M11-L06', 'TillEvents | take 1');
    expect(m11Problems([f], ref, stages)).toEqual({ problems: [], checked: 1 });
    expect(orphanProblems([f], stages, 'm11-real-time', M11_LANGS, 'm11-real-time')).toEqual([]);
    const other = join(dir, 'orphan.mdx');
    writeFileSync(other, '---\nlessonId: M11-L06\n---\n');
    expect(orphanProblems([other], stages, 'm11-real-time', M11_LANGS, 'm11-real-time')[0]).toContain('kql/a.kql');
  });
});

describe('M11 lessons quote the FreshMart real-time files exactly', () => {
  const REF_RT = join(ROOT, 'evaluation', 'reference', 'freshmart', 'm11-real-time');
  const mdx = () =>
    readdirSync(LESSONS)
      .filter((d) => d.startsWith('m11-'))
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
  it('the reference real-time folder exists', () => {
    expect(existsSync(REF_RT)).toBe(true);
  });
  it('every titled kql, python and sql block matches its reference file (zero blocks passes)', () => {
    expect(m11Problems(mdx(), REF_RT, STAGES).problems).toEqual([]);
  });
  it('every M11 stage file is quoted by a block in its own lesson', () => {
    expect(orphanProblems(mdx(), STAGES, 'm11-real-time', M11_LANGS, 'm11-real-time')).toEqual([]);
  });
});

const M12_LANGS = ['sql', 'powershell', 'json'];
// The folder under m12-gen-ai/ keeps the languages apart: sql/, scripts/ (.ps1) and dab/ (.json).
const m12Problems = (files: string[], ref: string, stages: string) => {
  const all = M12_LANGS.map((lang) => syncProblems(files, ref, stages, lang, 'm12-gen-ai', 'm12-gen-ai'));
  return { problems: all.flatMap((r) => r.problems), checked: all.reduce((n, r) => n + r.checked, 0) };
};
const m12Orphans = (files: string[], stages: string) => orphanProblems(files, stages, 'm12-gen-ai', M12_LANGS, 'm12-gen-ai');

describe('sql, powershell and json blocks titled m12-gen-ai/ (fixture)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-m12-'));
  const ref = join(dir, 'ref');
  const stages = join(dir, 'stages');
  for (const sub of ['sql', 'scripts', 'dab']) mkdirSync(join(ref, sub), { recursive: true });
  mkdirSync(join(stages, 'M12-L18', 'm12-gen-ai', 'dab'), { recursive: true });
  writeFileSync(join(ref, 'sql', 'a.sql'), 'SELECT 1;\n');
  writeFileSync(join(ref, 'scripts', 'b.ps1'), 'Write-Host 1\n');
  writeFileSync(join(ref, 'dab', 'dab-config.json'), '{ "final": true }\n');
  writeFileSync(join(stages, 'M12-L18', 'm12-gen-ai', 'dab', 'dab-config.json'), '{ "final": false }\n');
  const fence = (lang: string, path: string, body: string) => ['```' + lang + ' title="m12-gen-ai/' + path + '"', body, '```', ''].join('\n');
  const lesson = (name: string, id: string, ...blocks: string[]) => {
    const p = join(dir, name);
    writeFileSync(p, `---\nlessonId: ${id}\n---\n\n${blocks.join('\n')}`);
    return p;
  };

  it('passes equal blocks of all three languages and fails a different one', () => {
    const good = lesson('good.mdx', 'M12-L02', fence('sql', 'sql/a.sql', 'SELECT 1;'), fence('powershell', 'scripts/b.ps1', 'Write-Host 1'), fence('json', 'dab/dab-config.json', '{ "final": true }'));
    expect(m12Problems([good], ref, stages)).toEqual({ problems: [], checked: 3 });
    const bad = lesson('bad.mdx', 'M12-L02', fence('powershell', 'scripts/b.ps1', 'Write-Host 2'));
    expect(m12Problems([bad], ref, stages).problems[0]).toContain('block differs from scripts/b.ps1');
  });
  it('uses the stage config for its lesson, and names an unquoted stage file', () => {
    const f = lesson('stage.mdx', 'M12-L18', fence('json', 'dab/dab-config.json', '{ "final": false }'));
    expect(m12Problems([f], ref, stages)).toEqual({ problems: [], checked: 1 });
    expect(m12Orphans([f], stages)).toEqual([]);
    const other = lesson('orphan.mdx', 'M12-L18', fence('sql', 'sql/a.sql', 'SELECT 1;'));
    expect(m12Orphans([other], stages)[0]).toContain('dab/dab-config.json');
  });
});

describe('M12 lessons quote the FreshMart Gen AI files exactly', () => {
  const REF_AI = join(ROOT, 'evaluation', 'reference', 'freshmart', 'm12-gen-ai');
  const mdx = () =>
    readdirSync(LESSONS)
      .filter((d) => d.startsWith('m12-') || d.startsWith('m13-')) // M13-L23-L24 quote the DAB config
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
  it('the reference folder exists', () => {
    expect(existsSync(REF_AI)).toBe(true);
  });
  it('every titled sql, powershell and json block matches its reference file (zero blocks passes)', () => {
    expect(m12Problems(mdx(), REF_AI, STAGES).problems).toEqual([]);
  });
  it('every M12 stage file is quoted by a block in its own lesson', () => {
    expect(orphanProblems(mdx(), STAGES, 'm12-gen-ai', M12_LANGS, 'm12-gen-ai')).toEqual([]);
  });
});

const M13_LANGS = ['sql', 'powershell'];
const m13Problems = (files: string[], ref: string, stages: string) => {
  const all = M13_LANGS.map((lang) => syncProblems(files, ref, stages, lang, 'm13-security', 'm13-security'));
  return { problems: all.flatMap((r) => r.problems), checked: all.reduce((n, r) => n + r.checked, 0) };
};

describe('sql and powershell blocks titled m13-security/ (fixture)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-m13-'));
  const ref = join(dir, 'ref');
  const stages = join(dir, 'stages');
  for (const sub of ['sql', 'scripts']) mkdirSync(join(ref, sub), { recursive: true });
  mkdirSync(join(stages, 'M13-L18', 'm13-security', 'sql'), { recursive: true });
  writeFileSync(join(ref, 'sql', '18-row-security.sql'), 'SELECT 1;\n');
  writeFileSync(join(ref, 'scripts', '02-create-groups.ps1'), 'Write-Host 1\n');
  writeFileSync(join(stages, 'M13-L18', 'm13-security', 'sql', '18-row-security.sql'), 'SELECT 0;\n');
  const fence = (lang: string, path: string, body: string) => ['```' + lang + ' title="m13-security/' + path + '"', body, '```', ''].join('\n');
  const lesson = (name: string, id: string, ...blocks: string[]) => {
    const p = join(dir, name);
    writeFileSync(p, `---\nlessonId: ${id}\n---\n\n${blocks.join('\n')}`);
    return p;
  };

  it('passes equal blocks and fails a different one', () => {
    const good = lesson('good.mdx', 'M13-L02', fence('sql', 'sql/18-row-security.sql', 'SELECT 1;'), fence('powershell', 'scripts/02-create-groups.ps1', 'Write-Host 1'));
    expect(m13Problems([good], ref, stages)).toEqual({ problems: [], checked: 2 });
    const bad = lesson('bad.mdx', 'M13-L02', fence('powershell', 'scripts/02-create-groups.ps1', 'Write-Host 2'));
    expect(m13Problems([bad], ref, stages).problems[0]).toContain('block differs from scripts/02-create-groups.ps1');
  });
  it('uses the stage script for its lesson, and names an unquoted stage file', () => {
    const f = lesson('stage.mdx', 'M13-L18', fence('sql', 'sql/18-row-security.sql', 'SELECT 0;'));
    expect(m13Problems([f], ref, stages)).toEqual({ problems: [], checked: 1 });
    expect(orphanProblems([f], stages, 'm13-security', M13_LANGS, 'm13-security')).toEqual([]);
    const other = lesson('orphan.mdx', 'M13-L18', fence('powershell', 'scripts/02-create-groups.ps1', 'Write-Host 1'));
    expect(orphanProblems([other], stages, 'm13-security', M13_LANGS, 'm13-security')[0]).toContain('sql/18-row-security.sql');
  });
});

describe('M13 lessons quote the FreshMart security files exactly', () => {
  const REF_SEC = join(ROOT, 'evaluation', 'reference', 'freshmart', 'm13-security');
  const mdx = () =>
    readdirSync(LESSONS)
      .filter((d) => d.startsWith('m13-'))
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
  it('the reference security folder exists', () => {
    expect(existsSync(REF_SEC)).toBe(true);
  });
  it('every titled sql and powershell block matches its reference file (zero blocks passes)', () => {
    expect(m13Problems(mdx(), REF_SEC, STAGES).problems).toEqual([]);
  });
  it('every M13 stage file is quoted by a block in its own lesson', () => {
    expect(orphanProblems(mdx(), STAGES, 'm13-security', M13_LANGS, 'm13-security')).toEqual([]);
  });
  it('the M13 lessons that quote m12-gen-ai/dab, m09-warehouse and m10-semantic-model/security files are checked by the M09, M10 and M12 blocks above', () => {
    // A guard against someone dropping m13- from those three lesson lists: the reference files must exist.
    const base = join(ROOT, 'evaluation', 'reference', 'freshmart');
    for (const f of ['m09-warehouse/16-row-security.sql', 'm10-semantic-model/security/store-manager-store.dax', 'stages/M13-L23/m12-gen-ai/dab/dab-config.json', 'stages/M12-L20/m12-gen-ai/dab/dab-config.json']) {
      expect(existsSync(join(base, f)), f).toBe(true);
    }
  });
});


// M14 files live at their real paths in the learner repo, so a block's title is the whole path. CODEOWNERS and
// the pull request template are `text` blocks (Plan 15 ruling P2). m05-source-db/ stage files have no module
// sub-folder (stages/<id>/Tables/...); the other three keep their folder name (stages/<id>/m14-cicd/...).
const M14_LANGS = ['yaml', 'powershell', 'sql', 'dax', 'text', 'markdown'];
const M14_FOLDERS = ['.github', 'azure-pipelines', 'm14-cicd', 'm05-source-db'];
const m14Problems = (files: string[], ref: string, stages: string) => {
  const all = M14_FOLDERS.flatMap((folder) =>
    M14_LANGS.map((lang) => syncProblems(files, join(ref, folder), stages, lang, folder, folder === 'm05-source-db' ? '' : folder)),
  );
  return { problems: all.flatMap((r) => r.problems), checked: all.reduce((n, r) => n + r.checked, 0) };
};

describe('M14 blocks under .github/, azure-pipelines/, m14-cicd/ and m05-source-db/ (fixture)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-m14-'));
  const ref = join(dir, 'ref');
  const stages = join(dir, 'stages');
  const put = (root: string, path: string, body: string) => {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), body);
  };
  put(ref, '.github/workflows/sql-ci.yml', 'name: sql-ci\n');
  put(ref, '.github/CODEOWNERS', '/.github/ @<your-github-user>\n');
  put(ref, 'azure-pipelines/release.yml', 'trigger: none\n');
  put(ref, 'm14-cicd/fabric/average-basket.dax', 'Average basket = 1\n');
  put(ref, 'm14-cicd/sql-tests/integration/02-objects-exist.sql', 'SELECT 2;\n');
  put(ref, 'm05-source-db/Tables/store_targets.sql', 'CREATE TABLE dbo.store_targets (a int);\n');
  put(stages, 'M14-L05/m14-cicd/sql-tests/integration/02-objects-exist.sql', 'SELECT 1;\n');
  const fence = (lang: string, path: string, body: string) => ['```' + lang + ' title="' + path + '"', body, '```', ''].join('\n');
  const lesson = (name: string, id: string, ...blocks: string[]) => {
    const p = join(dir, name);
    writeFileSync(p, `---\nlessonId: ${id}\n---\n\n${blocks.join('\n')}`);
    return p;
  };

  it('passes equal blocks of every language and folder', () => {
    const f = lesson(
      'good.mdx',
      'M14-L09',
      fence('yaml', '.github/workflows/sql-ci.yml', 'name: sql-ci'),
      fence('text', '.github/CODEOWNERS', '/.github/ @<your-github-user>'),
      fence('yaml', 'azure-pipelines/release.yml', 'trigger: none'),
      fence('dax', 'm14-cicd/fabric/average-basket.dax', 'Average basket = 1'),
      fence('sql', 'm14-cicd/sql-tests/integration/02-objects-exist.sql', 'SELECT 2;'),
      fence('sql', 'm05-source-db/Tables/store_targets.sql', 'CREATE TABLE dbo.store_targets (a int);'),
    );
    expect(m14Problems([f], ref, stages)).toEqual({ problems: [], checked: 6 });
  });
  it('fails a block that differs and one with no reference file', () => {
    const f = lesson('bad.mdx', 'M14-L12', fence('text', '.github/CODEOWNERS', '* @someone'), fence('yaml', '.github/workflows/nope.yml', 'x'));
    const p = m14Problems([f], ref, stages).problems.join(' ');
    expect(p).toContain('block differs from CODEOWNERS');
    expect(p).toContain('no reference file workflows/nope.yml');
  });
  it('uses the stage file for its lesson, and names an unquoted stage file', () => {
    const path = 'm14-cicd/sql-tests/integration/02-objects-exist.sql';
    const f = lesson('stage.mdx', 'M14-L05', fence('sql', path, 'SELECT 1;'));
    expect(m14Problems([f], ref, stages)).toEqual({ problems: [], checked: 1 });
    expect(orphanProblems([f], stages, 'm14-cicd', M14_LANGS, 'm14-cicd')).toEqual([]);
    const other = lesson('orphan.mdx', 'M14-L05', fence('yaml', '.github/workflows/sql-ci.yml', 'name: sql-ci'));
    expect(orphanProblems([other], stages, 'm14-cicd', M14_LANGS, 'm14-cicd')[0]).toContain('02-objects-exist.sql');
  });
});

describe('M14 lessons quote the FreshMart CI/CD files exactly', () => {
  const FM = join(ROOT, 'evaluation', 'reference', 'freshmart');
  const mdx = () =>
    readdirSync(LESSONS)
      .filter((d) => d.startsWith('m14-'))
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
  it('the reference folders exist', () => {
    for (const folder of M14_FOLDERS) expect(existsSync(join(FM, folder)), folder).toBe(true);
  });
  it('every titled block matches its reference file (zero blocks passes)', () => {
    expect(m14Problems(mdx(), FM, STAGES).problems).toEqual([]);
  });
  it('every M14 stage file is quoted by a block in its own lesson', () => {
    for (const folder of ['.github', 'azure-pipelines', 'm14-cicd']) {
      expect(orphanProblems(mdx(), STAGES, folder, M14_LANGS, folder)).toEqual([]);
    }
  });
});

// Plan 16: M15 code lives in m15-monitoring/ (sub-folders sql, scripts, kql, nb_table_health, warehouse), so a block's title is
// m15-monitoring/<path>. The M15 lessons also quote the rewritten procedure (m05-source-db/), its unit test (m14-cicd/),
// the statistics script (m09-warehouse/), the improved notebook cell (m08-transform/) and the model fix (m10-semantic-model/,
// a `text` block, because TMDL has no code grammar). Earlier lessons keep showing the old text through stage files.
const M15_LANGS = ['sql', 'powershell', 'kql', 'python', 'dax', 'text'];
const M15_OTHER: { folder: string; langs: string[]; stageSub: string }[] = [
  { folder: 'm05-source-db', langs: ['sql'], stageSub: '' },
  { folder: 'm14-cicd', langs: ['sql'], stageSub: 'm14-cicd' },
  { folder: 'm09-warehouse', langs: ['sql'], stageSub: 'm09-warehouse' },
  { folder: 'm08-transform', langs: ['python', 'sql'], stageSub: 'm08-transform' },
  { folder: 'm10-semantic-model', langs: ['text'], stageSub: 'm10-semantic-model' },
];
const m15Problems = (files: string[], ref: string, stages: string, base = ref) => {
  const own = M15_LANGS.map((lang) => syncProblems(files, join(ref, 'm15-monitoring'), stages, lang, 'm15-monitoring', 'm15-monitoring'));
  const other = M15_OTHER.flatMap((o) => o.langs.map((lang) => syncProblems(files, join(base, o.folder), stages, lang, o.folder, o.stageSub)));
  const all = [...own, ...other];
  return { problems: all.flatMap((r) => r.problems), checked: all.reduce((n, r) => n + r.checked, 0) };
};

describe('blocks titled m15-monitoring/ and the files M15 shares with earlier modules (fixture)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-m15-'));
  const ref = join(dir, 'ref');
  const stages = join(dir, 'stages');
  const put = (root: string, path: string, body: string) => {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), body);
  };
  put(ref, 'm15-monitoring/sql/03-plan.sql', 'SET STATISTICS IO ON;\n');
  put(ref, 'm15-monitoring/scripts/11-send-logs.ps1', 'Write-Host 1\n');
  put(ref, 'm15-monitoring/kql/eventhouse/21-restore-parse.kql', 'TillEvents | count\n');
  put(ref, 'm15-monitoring/nb_table_health/03-vacuum.sql', '%%sql\nVACUUM silver.orders;\n');
  put(ref, 'm05-source-db/Procedures/usp_top_customers_by_region.sql', 'CREATE PROCEDURE dbo.usp_x AS SELECT 2;\n');
  put(stages, 'M05-L15/Procedures/usp_top_customers_by_region.sql', 'CREATE PROCEDURE dbo.usp_x AS SELECT 1;\n');
  put(ref, 'm08-transform/nb_silver_sales_lines/02-read.py', 'lines = 1\n');
  put(stages, 'M08-L11/m08-transform/nb_silver_sales_lines/02-read.py', 'lines = 1\nlines.count()\n');
  put(ref, 'm10-semantic-model/sm_sales.SemanticModel/definition/tables/Sales.tmdl', 'table Sales\n\tcolumn a\n\t\tisAvailableInMdx: false\n');
  const fence = (lang: string, path: string, body: string) => ['```' + lang + ' title="' + path + '"', body, '```', ''].join('\n');
  const lesson = (name: string, id: string, ...blocks: string[]) => {
    const p = join(dir, name);
    writeFileSync(p, `---\nlessonId: ${id}\n---\n\n${blocks.join('\n')}`);
    return p;
  };

  it('passes equal blocks of every language and folder', () => {
    const f = lesson(
      'good.mdx',
      'M15-L06',
      fence('sql', 'm15-monitoring/sql/03-plan.sql', 'SET STATISTICS IO ON;'),
      fence('powershell', 'm15-monitoring/scripts/11-send-logs.ps1', 'Write-Host 1'),
      fence('kql', 'm15-monitoring/kql/eventhouse/21-restore-parse.kql', 'TillEvents | count'),
      fence('sql', 'm15-monitoring/nb_table_health/03-vacuum.sql', '%%sql\nVACUUM silver.orders;'),
      fence('sql', 'm05-source-db/Procedures/usp_top_customers_by_region.sql', 'CREATE PROCEDURE dbo.usp_x AS SELECT 2;'),
      fence('python', 'm08-transform/nb_silver_sales_lines/02-read.py', 'lines = 1'),
      fence('text', 'm10-semantic-model/sm_sales.SemanticModel/definition/tables/Sales.tmdl', 'table Sales\n\tcolumn a\n\t\tisAvailableInMdx: false'),
    );
    expect(m15Problems([f], ref, stages)).toEqual({ problems: [], checked: 7 });
  });
  it('fails a block that differs and one with no reference file', () => {
    const f = lesson('bad.mdx', 'M15-L06', fence('sql', 'm15-monitoring/sql/03-plan.sql', 'SET STATISTICS IO OFF;'), fence('kql', 'm15-monitoring/kql/nope.kql', 'x'));
    const p = m15Problems([f], ref, stages).problems.join(' ');
    expect(p).toContain('block differs from sql/03-plan.sql');
    expect(p).toContain('no reference file kql/nope.kql');
  });
  it('the lessons that show the old text (M05-L15, M08-L11) match their stage file, and the final text is not accepted there', () => {
    const old = lesson('m05.mdx', 'M05-L15', fence('sql', 'm05-source-db/Procedures/usp_top_customers_by_region.sql', 'CREATE PROCEDURE dbo.usp_x AS SELECT 1;'));
    expect(m15Problems([old], ref, stages)).toEqual({ problems: [], checked: 1 });
    const wrong = lesson('m05-wrong.mdx', 'M05-L15', fence('sql', 'm05-source-db/Procedures/usp_top_customers_by_region.sql', 'CREATE PROCEDURE dbo.usp_x AS SELECT 2;'));
    expect(m15Problems([wrong], ref, stages).problems[0]).toContain('block differs from stage file M05-L15/');
    const cell = lesson('m08.mdx', 'M08-L11', fence('python', 'm08-transform/nb_silver_sales_lines/02-read.py', 'lines = 1\nlines.count()'));
    expect(m15Problems([cell], ref, stages)).toEqual({ problems: [], checked: 1 });
  });
});

describe('M15 lessons quote the FreshMart monitoring files exactly', () => {
  const FM = join(ROOT, 'evaluation', 'reference', 'freshmart');
  const mdx = () =>
    readdirSync(LESSONS)
      .filter((d) => d.startsWith('m15-'))
      .flatMap((d) => walk(join(LESSONS, d)))
      .filter((f) => f.endsWith('.mdx'));
  it('the reference folders and the two stage snapshots exist', () => {
    for (const f of ['m15-monitoring/sql', 'm15-monitoring/scripts', 'm15-monitoring/kql', 'm15-monitoring/nb_table_health', 'm15-monitoring/warehouse', 'stages/M05-L15/Procedures/usp_top_customers_by_region.sql', 'stages/M08-L11/m08-transform/nb_silver_sales_lines/02-read.py', 'm09-warehouse/17-statistics.sql', 'm14-cicd/sql-tests/unit/06-top-customers-same-answer.sql']) {
      expect(existsSync(join(FM, f)), f).toBe(true);
    }
  });
  it('every titled block matches its reference file (zero blocks passes)', () => {
    expect(m15Problems(mdx(), FM, STAGES).problems).toEqual([]);
  });
  it('every M15 stage file is quoted by a block in its own lesson', () => {
    expect(orphanProblems(mdx(), STAGES, 'm15-monitoring', M15_LANGS, 'm15-monitoring')).toEqual([]);
  });
});
