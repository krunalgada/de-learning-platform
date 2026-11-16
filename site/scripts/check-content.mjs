// Content check: blocks broken lessons from shipping. Plain Node (24+), no build step.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { ALL_TOKENS } from '../src/data/names.ts';

const REQUIRED = ['module', 'useCase', 'estMinutes', 'costNote', 'lastVerified', 'lifecycle', 'exams'];
const STAGES = ['## Stage 1', '## Stage 2', '## Stage 3', '## Stage 4'];

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && /\.mdx?$/.test(e.name))
    .map((e) => join(e.parentPath, e.name))
    .sort();
}

function split(text) {
  const m = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  return m ? { data: parse(m[1]) ?? {}, body: m[2] } : { data: {}, body: text };
}

/** @returns {{ file: string; problem: string }[]} */
export function checkContent(dir) {
  const problems = [];
  const seen = new Map();
  for (const path of walk(dir)) {
    const file = relative(dir, path).replaceAll('\\', '/');
    const add = (problem) => problems.push({ file, problem });
    const { data, body } = split(readFileSync(path, 'utf8'));

    for (const [, name] of body.matchAll(/\{\{([A-Z][A-Z0-9_]*)\}\}/g)) {
      if (!ALL_TOKENS.includes(name)) add(`unknown token {{${name}}}`);
    }
    if (body.includes('\\{\\{')) {
      add('escaped token braces \\{\\{ found; tokens in prose belong in inline code, e.g. `{{RG}}`');
    }

    if (data.lessonId === undefined) continue;
    for (const f of REQUIRED) {
      if (data[f] === undefined || data[f] === null) add(`lesson is missing required field ${f}`);
    }
    if (seen.has(data.lessonId)) add(`duplicate lessonId ${data.lessonId} (also in ${seen.get(data.lessonId)})`);
    else seen.set(data.lessonId, file);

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
  const problems = checkContent(dir);
  for (const p of problems) console.log(`${p.file} — ${p.problem}`);
  process.exit(problems.length ? 1 : 0);
}
