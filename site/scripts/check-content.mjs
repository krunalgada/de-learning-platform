// Content check: blocks broken lessons from shipping. Plain Node (24+), no build step.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { ALL_TOKENS, BASE_DEFAULTS, DERIVED_TEMPLATES } from '../src/data/names.ts';
import { MODULE_NAMES } from '../src/data/modules.ts';
import { parseStepIds, parseSteps } from '../src/lib/step-ids.ts';

const REQUIRED = ['module', 'useCase', 'estMinutes', 'costNote', 'lastVerified', 'lifecycle', 'exams', 'whereAmI'];
const STAGES = ['## Stage 1', '## Stage 2', '## Stage 3', '## Stage 4'];
const TOKEN = /\{\{([A-Z][A-Z0-9_]*)\}\}/g;
const NO_TOKEN_HERE = 'tokens are only replaced in page text and code — not in titles, headings or frontmatter';

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && /\.mdx?$/.test(e.name))
    .map((e) => join(e.parentPath, e.name))
    .sort();
}

function split(text) {
  const m = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  return m ? { data: parse(m[1]) ?? {}, frontmatter: m[1], body: m[2] } : { data: {}, frontmatter: '', body: text };
}

/** Reports unknown tokens and escaped braces in a text (page body or YAML). */
function checkTokens(text, add) {
  for (const [, name] of text.matchAll(TOKEN)) {
    if (!ALL_TOKENS.includes(name)) add(`unknown token {{${name}}}`);
  }
  if (text.includes('\\{\\{')) {
    add('escaped token braces \\{\\{ found; tokens in prose belong in inline code, e.g. `{{RG}}`');
  }
}

/** Literal default values that a token resolves to (M04+ lessons must write the token instead). */
const HARD_CODED = ['dev', 'test', 'prod'].flatMap((env) => [
  ...(env === 'dev' ? [['REGION', BASE_DEFAULTS.REGION]] : []),
  ...['RG', 'SQL_SERVER', 'SQL_DB', 'STORAGE', 'WORKSPACE'].map((t) => [
    t,
    DERIVED_TEMPLATES[t].replace(TOKEN, (_, base) => (base === 'ENV' ? env : BASE_DEFAULTS[base])),
  ]),
]);

/** Reports default resource names written out in full instead of as a token. */
function checkHardCodedNames(body, add) {
  for (const [token, literal] of HARD_CODED) {
    if (new RegExp(String.raw`(?<![\w-])${literal}(?![\w-])`, 'i').test(body)) {
      add(`hard-coded name "${literal}": write {{${token}}} instead`);
    }
  }
}

/** M06 lessons: a storage account name written out (stfm..., stss...) instead of {{STORAGE}}. */
function checkHardCodedStorage(body, add) {
  for (const m of body.matchAll(/(?<![\w-])st(?:fm|ss)[a-z0-9]*[a-z][a-z0-9]*(?![\w-])/gi)) {
    add(`hard-coded storage account name "${m[0]}": write {{STORAGE}} instead`);
  }
}

/**
 * M07+ lessons: a Fabric workspace, lakehouse or warehouse name written out (ws-fm..., ws-ss..., lh_fm..., lh_ss..., wh_fm..., wh_ss...,
 * with or without a -test/-prod or _test/_prod ending) instead of {{WORKSPACE}} / {{LAKEHOUSE}}.
 * The default dev/test/prod workspace names are already reported by checkHardCodedNames, so they are skipped here.
 */
function checkHardCodedFabric(body, add) {
  const already = new Set(HARD_CODED.filter(([t]) => t === 'WORKSPACE').map(([, l]) => l.toLowerCase()));
  for (const m of body.matchAll(/(?<![\w-])ws-(?:fm|ss)(?:-[a-z0-9]+)*(?![\w-])/gi)) {
    if (!already.has(m[0].toLowerCase())) add(`hard-coded workspace name "${m[0]}": write {{WORKSPACE}} instead`);
  }
  for (const m of body.matchAll(/(?<![\w-])lh_(?:fm|ss)(?:_[a-z0-9]+)*(?![\w-])/gi)) {
    add(`hard-coded lakehouse name "${m[0]}": write {{LAKEHOUSE}} instead`);
  }
  for (const m of body.matchAll(/(?<![\w-])wh_(?:fm|ss)(?:_[a-z0-9]+)*(?![\w-])/gi)) {
    add(`hard-coded warehouse name "${m[0]}": write {{WAREHOUSE}} instead`);
  }
}

/** Markdown heading lines outside code fences. */
function headingLines(body) {
  const out = [];
  let fence = null;
  for (const line of body.split('\n')) {
    const f = line.match(/^\s*(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
      continue;
    }
    if (!fence && /^#{1,6}\s/.test(line)) out.push(line);
  }
  return out;
}

/**
 * @param {string} dir docs directory (MDX/MD pages)
 * @param {string[]} yamlDirs extra directories whose *.yaml files hold page text (flows, compares)
 * @returns {{ file: string; problem: string }[]}
 */
export function checkContent(dir, yamlDirs = []) {
  const problems = [];
  const seen = new Map();

  for (const ydir of yamlDirs) {
    if (!existsSync(ydir)) continue;
    const names = readdirSync(ydir).filter((n) => /\.ya?ml$/.test(n)).sort();
    for (const name of names) {
      const file = relative(dirname(dir), join(ydir, name)).replaceAll('\\', '/');
      checkTokens(readFileSync(join(ydir, name), 'utf8'), (problem) => problems.push({ file, problem }));
    }
  }

  for (const path of walk(dir)) {
    const file = relative(dir, path).replaceAll('\\', '/');
    const add = (problem) => problems.push({ file, problem });
    const { data, frontmatter, body } = split(readFileSync(path, 'utf8'));

    checkTokens(body, add);
    const hasToken = (t) => new RegExp(TOKEN.source).test(t);
    if (hasToken(frontmatter) || headingLines(body).some(hasToken)) add(NO_TOKEN_HERE);

    if (data.lessonId === undefined) continue;
    for (const f of REQUIRED) {
      if (data[f] === undefined || data[f] === null) add(`lesson is missing required field ${f}`);
    }
    if (typeof data.module === 'string') {
      if (!Object.hasOwn(MODULE_NAMES, data.module)) add(`module ${data.module} is not in MODULE_NAMES (src/data/modules.ts)`);
      if (typeof data.lessonId === 'string' && !data.lessonId.startsWith(`${data.module}-`)) {
        add(`lessonId ${data.lessonId} must start with its module (module ${data.module}, e.g. ${data.module}-L01)`);
      }
    }
    if (typeof data.module === 'string' && /^M(\d+)$/.test(data.module) && Number(data.module.slice(1)) >= 4) {
      checkHardCodedNames(body, add);
    }
    if (data.module === 'M06') checkHardCodedStorage(body, add);
    if (typeof data.module === 'string' && /^M(\d+)$/.test(data.module) && Number(data.module.slice(1)) >= 7) {
      checkHardCodedFabric(body, add);
    }
    if (seen.has(data.lessonId)) add(`duplicate lessonId ${data.lessonId} (also in ${seen.get(data.lessonId)})`);
    else seen.set(data.lessonId, file);

    const stepIds = parseStepIds(body);
    for (const id of new Set(stepIds.filter((x, i) => stepIds.indexOf(x) !== i))) add(`duplicate Step id ${id}`);

    if (!body.includes('TL;DR')) add(`lesson ${data.lessonId} has no TL;DR (every lesson starts with one)`);
    for (const step of parseSteps(body)) {
      if (!step.body.includes('You should now see')) {
        add(`lesson ${data.lessonId}, step ${step.id}: every Step must end with "You should now see: ..."`);
      }
    }
    const stage3 = body.match(/^## Stage 3\b[\s\S]*?(?=^## Stage 4\b|(?![\s\S]))/m)?.[0];
    if (stage3 !== undefined) {
      const outside = stage3.replace(/<SwiftShip>[\s\S]*?<\/SwiftShip>/g, '');
      if (new RegExp(TOKEN.source).test(outside.split('\n').slice(1).join('\n'))) {
        add('Stage 3 is SwiftShip: wrap it in <SwiftShip> so names use the SwiftShip project code');
      }
    }

    let from = 0;
    for (const heading of STAGES) {
      const at = body.slice(from).search(new RegExp(`^${heading}\\b`, 'm'));
      if (at === -1) {
        add(`headings ${STAGES.join(', ')} must appear in order; missing or misplaced "${heading}"`);
        break;
      }
      from += at + heading.length;
    }
  }
  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = process.argv[2] ?? 'src/content/docs';
  const problems = checkContent(dir, ['src/content/flows', 'src/content/compares']);
  for (const p of problems) console.log(`${p.file} — ${p.problem}`);
  process.exit(problems.length ? 1 : 0);
}
