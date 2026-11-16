// Coverage check: every exam skill and Microsoft Learn module must be accounted for. Plain Node (24+).
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';

const EXAMS = ['DP-600', 'DP-700', 'DP-800'];
const STATUSES = ['covered', 'planned', 'excluded'];
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '';

/** Reads a YAML file; a read or parse failure becomes an error line instead of a throw. */
function load(path, errors) {
  try {
    return parse(readFileSync(path, 'utf8'));
  } catch (e) {
    errors.push(`${basename(path)}: cannot read or parse YAML (${String(e.message).split('\n')[0]})`);
    return undefined;
  }
}

function lessonIds(dir) {
  const ids = new Set();
  if (!existsSync(dir)) return ids;
  const files = readdirSync(dir, { withFileTypes: true, recursive: true }).filter((e) => e.isFile() && /\.mdx?$/.test(e.name));
  for (const f of files) {
    const m = readFileSync(join(f.parentPath, f.name), 'utf8').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/);
    if (!m) continue;
    try {
      const id = parse(m[1])?.lessonId;
      if (typeof id === 'string') ids.add(id);
    } catch {
      // Bad frontmatter is check-content's job; it just contributes no lesson id here.
    }
  }
  return ids;
}

/** Validates one exam file's shape, collecting skills and Learn modules. Errors name file + id. */
function readExam(file, data, errors, skills, modules) {
  const err = (msg) => errors.push(`${file}: ${msg}`);
  if (!isObj(data)) return err('top level must be a mapping with exam, domains, learnModules');
  if (!EXAMS.includes(data.exam)) return err(`exam must be one of ${EXAMS.join(', ')}`);
  const exam = data.exam;
  if (!Array.isArray(data.domains)) return err('domains must be a list');
  if (!Array.isArray(data.learnModules)) return err('learnModules must be a list');

  const localModules = new Set();
  for (const m of data.learnModules) {
    if (!isObj(m) || !nonEmpty(m.id)) {
      err('every learnModules entry needs an id');
      continue;
    }
    if (!nonEmpty(m.title) || !nonEmpty(m.url) || typeof m.hasLab !== 'boolean') {
      err(`learnModules ${m.id} needs title, url and hasLab (true or false)`);
    }
    if (localModules.has(m.id)) err(`duplicate learnModules id ${m.id}`);
    localModules.add(m.id);
    modules.set(m.id, exam);
  }

  for (const d of data.domains) {
    if (!isObj(d) || !nonEmpty(d.id) || !Array.isArray(d.groups)) {
      err(`domain ${isObj(d) ? d.id : '?'} needs an id and a groups list`);
      continue;
    }
    for (const g of d.groups) {
      if (!isObj(g) || !nonEmpty(g.id) || !Array.isArray(g.skills)) {
        err(`group ${isObj(g) ? g.id : '?'} in domain ${d.id} needs an id and a skills list`);
        continue;
      }
      for (const s of g.skills) {
        if (!isObj(s) || s.id === undefined || s.id === null) {
          err(`group ${g.id} has a skill without an id`);
          continue;
        }
        const key = `${exam}:${s.id}`;
        if (!nonEmpty(s.summary) || !Array.isArray(s.learnModules)) err(`skill ${key} needs summary and learnModules (a list, may be empty)`);
        else {
          for (const lm of s.learnModules) {
            if (!localModules.has(lm)) err(`skill ${key} references Learn module ${lm} which is not in learnModules`);
          }
        }
        if (skills.has(key)) err(`duplicate skill ${key}`);
        skills.set(key, exam);
      }
    }
  }
}

/** Checks one coverage entry against the rules for its status. */
function checkEntry(label, entry, lessons, errors, file) {
  const err = (msg) => errors.push(`${file}: ${label} ${msg}`);
  if (!isObj(entry) || !STATUSES.includes(entry.status)) return err(`needs status ${STATUSES.join(' | ')}`);
  if (entry.status === 'covered') {
    if (!Array.isArray(entry.lessons) || entry.lessons.length === 0) return err('is covered but lists no lessons');
    for (const id of entry.lessons) {
      if (!lessons.has(id)) err(`names lesson ${id}, which is not in any page frontmatter`);
    }
  } else if (entry.status === 'planned') {
    if (!nonEmpty(entry.module)) err('is planned but has no module (e.g. module: M07)');
  } else if (!nonEmpty(entry.reason)) err('is excluded but has no reason');
}

/**
 * Summary counts skills per exam by coverage status.
 * @returns {{ errors: string[]; summary: Record<string, {covered: number; planned: number; excluded: number}> }}
 */
export function checkCoverage(examDir, coverageFile, docsDir) {
  const errors = [];
  const summary = {};
  const skills = new Map();
  const modules = new Map();

  const examFiles = existsSync(examDir) ? readdirSync(examDir).filter((f) => /^dp-.*\.ya?ml$/.test(f)).sort() : [];
  if (examFiles.length === 0) errors.push(`${examDir}: no exam files (dp-*.yml) found`);
  for (const f of examFiles) {
    const data = load(join(examDir, f), errors);
    if (data !== undefined) readExam(f, data, errors, skills, modules);
  }

  const coverageName = basename(coverageFile);
  const coverage = load(coverageFile, errors);
  if (coverage === undefined) return { errors, summary };
  if (!isObj(coverage) || !isObj(coverage.skills) || !isObj(coverage.learnModules)) {
    errors.push(`${coverageName}: needs top-level mappings "skills" and "learnModules"`);
    return { errors, summary };
  }

  const lessons = lessonIds(docsDir);
  for (const [key, exam] of skills) {
    summary[exam] ??= { covered: 0, planned: 0, excluded: 0 };
    const entry = coverage.skills[key];
    if (entry === undefined) {
      errors.push(`${coverageName}: skill ${key} has no entry under skills`);
      continue;
    }
    checkEntry(`skill ${key}`, entry, lessons, errors, coverageName);
    if (isObj(entry) && STATUSES.includes(entry.status)) summary[exam][entry.status]++;
  }
  for (const key of Object.keys(coverage.skills)) {
    if (!skills.has(key)) errors.push(`${coverageName}: unknown skill ${key} (not in any exam file)`);
  }
  for (const id of modules.keys()) {
    if (coverage.learnModules[id] === undefined) errors.push(`${coverageName}: Learn module ${id} has no entry under learnModules`);
    else checkEntry(`Learn module ${id}`, coverage.learnModules[id], lessons, errors, coverageName);
  }
  for (const id of Object.keys(coverage.learnModules)) {
    if (!modules.has(id)) errors.push(`${coverageName}: unknown Learn module ${id} (not in any exam file)`);
  }
  return { errors, summary };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [examDir = 'src/data/exams', coverageFile = 'src/data/exams/coverage.yml', docsDir = 'src/content/docs'] = process.argv.slice(2);
  const { errors, summary } = checkCoverage(examDir, coverageFile, docsDir);
  console.log('Exam     covered  planned  excluded');
  for (const [exam, c] of Object.entries(summary)) {
    console.log(`${exam.padEnd(8)} ${String(c.covered).padStart(7)}  ${String(c.planned).padStart(7)}  ${String(c.excluded).padStart(8)}`);
  }
  for (const e of errors) console.log(`ERROR ${e}`);
  process.exit(errors.length ? 1 : 0);
}
