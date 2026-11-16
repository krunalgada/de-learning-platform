// Compiles evaluation/rubrics/*.yml into learner-template/checks/{rubrics,names}.json for check.py.
// Usage: node scripts/build-rubrics.mjs [--check] [--src <dir>] [--out <dir>]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { BASE_DEFAULTS, DERIVED_TEMPLATES } from '../src/data/names.ts';
import { rubricSchema } from '../src/lib/rubric-schema.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_SRC = resolve(HERE, '../../evaluation/rubrics');
const DEFAULT_OUT = resolve(HERE, '../../learner-template/checks');

/** Reads every *.yml in dir; returns { rubrics: {lessonId: Rubric}, errors: string[] }. */
export function loadRubrics(dir) {
  const rubrics = {};
  const errors = [];
  const files = readdirSync(dir).filter((f) => f.endsWith('.yml')).sort();
  for (const file of files) {
    let data;
    try {
      data = parse(readFileSync(join(dir, file), 'utf8'));
    } catch (e) {
      errors.push(`${file}: invalid YAML: ${e.message}`);
      continue;
    }
    const r = rubricSchema.safeParse(data);
    if (!r.success) {
      for (const issue of r.error.issues) errors.push(`${file}: ${issue.path.join('.')}: ${issue.message}`);
      continue;
    }
    if (file !== `${r.data.lessonId}.yml`) errors.push(`${file}: file name must match lessonId ${r.data.lessonId}`);
    if (rubrics[r.data.lessonId]) errors.push(`${file}: duplicate lessonId ${r.data.lessonId}`);
    rubrics[r.data.lessonId] = r.data;
  }
  return { rubrics, errors };
}

export function render(rubrics) {
  return {
    'rubrics.json': JSON.stringify(rubrics, null, 2) + '\n',
    'names.json': JSON.stringify({ baseDefaults: BASE_DEFAULTS, derivedTemplates: DERIVED_TEMPLATES }, null, 2) + '\n',
  };
}

function main() {
  const args = process.argv.slice(2);
  const opt = (name, fallback) => (args.includes(name) ? resolve(args[args.indexOf(name) + 1]) : fallback);
  const src = opt('--src', DEFAULT_SRC);
  const out = opt('--out', DEFAULT_OUT);
  const check = args.includes('--check');

  const { rubrics, errors } = loadRubrics(src);
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  const files = render(rubrics);
  if (check) {
    const stale = Object.entries(files).filter(([name, text]) => {
      const p = join(out, name);
      return !existsSync(p) || readFileSync(p, 'utf8').replace(/\r\n/g, '\n') !== text;
    });
    if (stale.length) {
      console.error(`${stale.map(([n]) => n).join(', ')} out of date: run npm run build:rubrics`);
      process.exit(1);
    }
    console.log(`rubrics up to date (${Object.keys(rubrics).length} lessons)`);
    return;
  }
  mkdirSync(out, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(out, name), text);
  console.log(`wrote ${Object.keys(files).join(', ')} (${Object.keys(rubrics).length} lessons) to ${out}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
