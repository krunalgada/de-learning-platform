// Coverage check: every exam skill and Microsoft Learn module must be accounted for. Plain Node (24+).
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { COURSE_MODULES, DEMO_MODULE } from '../src/data/modules.ts';

const EXAMS = ['DP-600', 'DP-700', 'DP-800'];
const STATUSES = ['covered', 'planned', 'excluded'];
const DELIVERIES = ['hands-on', 'read-only'];
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '';
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const REQUIRED_TOP = ['title', 'skillsAsOf', 'studyGuideUrl', 'fetchedOn'];

/** Reads a YAML file; a read or parse failure becomes an error line instead of a throw. */
function load(path, errors) {
  try {
    return parse(readFileSync(path, 'utf8'));
  } catch (e) {
    errors.push(`${basename(path)}: cannot read or parse YAML (${String(e.message).split('\n')[0]})`);
    return undefined;
  }
}

/** Map of lessonId -> { tags: `EXAM:skill` keys from frontmatter `exams`, module: frontmatter `module` }. */
function lessonInfo(dir) {
  const lessons = new Map();
  if (!existsSync(dir)) return lessons;
  const files = readdirSync(dir, { withFileTypes: true, recursive: true }).filter((e) => e.isFile() && /\.mdx?$/.test(e.name));
  for (const f of files) {
    const m = readFileSync(join(f.parentPath, f.name), 'utf8').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/);
    if (!m) continue;
    try {
      const fm = parse(m[1]);
      if (typeof fm?.lessonId !== 'string') continue;
      const tags = Array.isArray(fm.exams) ? fm.exams.filter((t) => isObj(t)).map((t) => `${t.exam}:${t.skill}`) : [];
      lessons.set(fm.lessonId, { tags, module: typeof fm.module === 'string' ? fm.module : undefined });
    } catch {
      // Bad frontmatter is check-content's job; it just contributes no lesson id here.
    }
  }
  return lessons;
}

/** Validates one exam file's shape, collecting skills and Learn modules. Errors name file + id. */
function readExam(file, data, errors, skills, modules, domains, moduleInfo, examModules) {
  const err = (msg) => errors.push(`${file}: ${msg}`);
  if (!isObj(data)) return void err('top level must be a mapping with exam, domains, learnModules');
  if (!EXAMS.includes(data.exam)) return void err(`exam must be one of ${EXAMS.join(', ')}`);
  const exam = data.exam;
  if (!Array.isArray(data.domains)) return void err('domains must be a list');
  if (!Array.isArray(data.learnModules)) return void err('learnModules must be a list');

  for (const f of REQUIRED_TOP) {
    if (data[f] === undefined || data[f] === null || String(data[f]).trim() === '') err(`missing required top-level field ${f}`);
  }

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
    if (!SLUG.test(m.id)) err(`learnModules id ${m.id} must be a lowercase slug (letters, digits, hyphens), taken from the module URL`);
    localModules.add(m.id);
    modules.set(m.id, exam);
    (examModules[exam] ??= new Set()).add(m.id);
    // The same Learn module may sit in several exams, but it must be the same module.
    const seen = moduleInfo.get(m.id);
    if (!seen) moduleInfo.set(m.id, { file, title: m.title, url: m.url });
    else if (seen.title !== m.title || seen.url !== m.url) {
      const fields = [seen.title !== m.title && 'title', seen.url !== m.url && 'url'].filter(Boolean).join(' and ');
      err(`Learn module ${m.id} differs from the same id in ${seen.file}: ${fields} differs; a shared module must match in both files`);
    }
  }

  /** Checks an id's shape, parent prefix and position; returns false when it is wrong. */
  const checkId = (kind, id, parent, position, shape, shapeText) => {
    if (!shape.test(id)) return void err(`${kind} ${id} must look like ${shapeText}`);
    if (parent !== undefined && !id.startsWith(`${parent.id}.`)) return void err(`${kind} ${id} must start with ${parent.kind} ${parent.id}`);
    const expected = parent === undefined ? String(position) : `${parent.id}.${position}`;
    if (id !== expected) err(`${kind} ${id} is out of order: expected ${expected} (ids run 1, 2, 3 within their parent)`);
  };

  let domainPos = 0;
  for (const d of data.domains) {
    domainPos++;
    if (!isObj(d) || !nonEmpty(d.id) || !Array.isArray(d.groups)) {
      err(`domain ${isObj(d) ? d.id : '?'} needs an id and a groups list`);
      continue;
    }
    checkId('domain', String(d.id), undefined, domainPos, /^\d+$/, 'digits only, e.g. 1');
    const domain = { id: String(d.id), name: d.name, weight: d.weight, keys: [] };
    domains.push(domain);
    let groupPos = 0;
    for (const g of d.groups) {
      groupPos++;
      if (!isObj(g) || !nonEmpty(g.id) || !Array.isArray(g.skills)) {
        err(`group ${isObj(g) ? g.id : '?'} in domain ${d.id} needs an id and a skills list`);
        continue;
      }
      checkId('group', String(g.id), { kind: 'domain', id: String(d.id) }, groupPos, /^\d+\.\d+$/, '<domain>.<n>, e.g. 1.2');
      let skillPos = 0;
      for (const s of g.skills) {
        skillPos++;
        if (!isObj(s) || s.id === undefined || s.id === null) {
          err(`group ${g.id} has a skill without an id`);
          continue;
        }
        if (typeof s.id === 'number') {
          err(`group ${g.id} has skill id ${s.id} written as a number; quote ids, e.g. id: '${s.id}'`);
          continue;
        }
        checkId('skill', String(s.id), { kind: 'group', id: String(g.id) }, skillPos, /^\d+\.\d+\.\d+$/, '<group>.<n>, e.g. 1.2.3');
        const key = `${exam}:${s.id}`;
        domain.keys.push(key);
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
  return true;
}

/** Checks one coverage entry against the rules for its status. */
function checkEntry(label, entry, lessons, errors, file) {
  const err = (msg) => errors.push(`${file}: ${label} ${msg}`);
  if (!isObj(entry) || !STATUSES.includes(entry.status)) return err(`needs status ${STATUSES.join(' | ')}`);
  if (entry.delivery !== undefined && !DELIVERIES.includes(entry.delivery)) err(`has delivery ${JSON.stringify(entry.delivery)}; delivery must be ${DELIVERIES.join(' or ')}`);
  if (entry.note !== undefined && !nonEmpty(entry.note)) err('has an empty note; note must be a non-empty string (or leave it out)');
  if (entry.status === 'covered') {
    if (!Array.isArray(entry.lessons) || entry.lessons.length === 0) return err('is covered but lists no lessons');
    for (const id of entry.lessons) {
      if (!lessons.has(id)) err(`names lesson ${id}, which is not in any page frontmatter`);
      else if (lessons.get(id).module === DEMO_MODULE) err(`lists ${id}, but ${id} is the site demo, not a course lesson`);
    }
  } else if (entry.status === 'planned') {
    if (!nonEmpty(entry.module)) err('is planned but has no module (e.g. module: M07)');
    else if (!Object.hasOwn(COURSE_MODULES, entry.module)) err(`is planned for module ${entry.module}, which is not a course module (see COURSE_MODULES in src/data/modules.ts)`);
  } else if (!nonEmpty(entry.reason)) err('is excluded but has no reason');
}

/** Reads every dp-*.yml in examDir. Errors name the file; fetchErrors are accepted and ignored. */
function scanExams(examDir, errors) {
  const skills = new Map();
  const modules = new Map();
  const moduleInfo = new Map();
  const examModules = {}; // exam -> Set of Learn module ids it lists (shared ids count for each exam)
  const domainSummary = {};
  const failedExams = new Set(); // exam files that could not be read at all: skip "unknown skill" noise for them
  const examFiles = existsSync(examDir) ? readdirSync(examDir).filter((f) => /^dp-.*\.ya?ml$/.test(f)).sort() : [];
  if (examFiles.length === 0) errors.push(`${examDir}: no exam files (dp-*.yml) found`);
  for (const f of examFiles) {
    const data = load(join(examDir, f), errors);
    const domains = [];
    const ok = data !== undefined && readExam(f, data, errors, skills, modules, domains, moduleInfo, examModules) === true;
    if (ok) domainSummary[data.exam] = domains;
    else failedExams.add(isObj(data) && EXAMS.includes(data.exam) ? data.exam : f.replace(/\.ya?ml$/, '').toUpperCase());
  }
  return { skills, modules, domainSummary, failedExams, examModules };
}

/**
 * Per-exam counts of skills and Learn modules; a shared module counts for every exam that lists it.
 * @returns {{ errors: string[]; perExam: Record<string, {skills: number; modules: number}> }}
 */
export function examCounts(examDir) {
  const errors = [];
  const { skills, examModules } = scanExams(examDir, errors);
  const perExam = {};
  for (const exam of EXAMS) {
    const n = [...skills.values()].filter((e) => e === exam).length;
    const m = examModules[exam]?.size ?? 0;
    if (n || m) perExam[exam] = { skills: n, modules: m };
  }
  return { errors, perExam };
}

/**
 * Validates the exam files only (no coverage file needed). Used by the research agents.
 * @returns {{ errors: string[]; skills: number; modules: number }}
 */
export function checkExams(examDir) {
  const errors = [];
  const { skills, modules } = scanExams(examDir, errors);
  return { errors, skills: skills.size, modules: modules.size };
}

/**
 * Summary counts skills per exam (and per domain) by coverage status.
 * @returns {{ errors: string[]; summary: Record<string, {covered: number; planned: number; excluded: number}>; domains: Record<string, object[]> }}
 */
export function checkCoverage(examDir, coverageFile, docsDir) {
  const errors = [];
  const summary = {};
  const { skills, modules, domainSummary, failedExams } = scanExams(examDir, errors);
  const examOf = (key) => key.slice(0, key.indexOf(':'));

  const coverageName = basename(coverageFile);
  const coverage = load(coverageFile, errors);
  if (coverage === undefined) return { errors, summary, domains: {} };
  if (!isObj(coverage) || !isObj(coverage.skills) || !isObj(coverage.learnModules)) {
    errors.push(`${coverageName}: needs top-level mappings "skills" and "learnModules"`);
    return { errors, summary, domains: {} };
  }

  const lessons = lessonInfo(docsDir);
  for (const [key, exam] of skills) {
    summary[exam] ??= { covered: 0, planned: 0, excluded: 0 };
    const entry = coverage.skills[key];
    if (entry === undefined) {
      errors.push(`${coverageName}: skill ${key} has no entry under skills`);
      continue;
    }
    checkEntry(`skill ${key}`, entry, lessons, errors, coverageName);
    if (isObj(entry) && STATUSES.includes(entry.status)) summary[exam][entry.status]++;
    // A covered skill's lessons must tag that skill back.
    if (isObj(entry) && entry.status === 'covered' && Array.isArray(entry.lessons)) {
      for (const id of entry.lessons) {
        if (lessons.has(id) && lessons.get(id).module !== DEMO_MODULE && !lessons.get(id).tags.includes(key)) {
          errors.push(`${coverageName}: skill ${key} lists lesson ${id}, but that lesson does not tag ${key} in its exams frontmatter`);
        }
      }
    }
  }
  for (const key of Object.keys(coverage.skills)) {
    if (!skills.has(key) && !failedExams.has(examOf(key))) errors.push(`${coverageName}: unknown skill ${key} (not in any exam file)`);
  }
  // Lesson frontmatter tags must agree with the exam files and the coverage map.
  for (const [lessonId, { tags, module }] of lessons) {
    for (const key of tags) {
      if (!skills.has(key)) {
        if (!failedExams.has(examOf(key))) errors.push(`${lessonId} tags unknown skill ${key} (not in any exam file)`);
        continue;
      }
      if (module === DEMO_MODULE) continue; // the demo may tag real skills but counts toward nothing
      const entry = coverage.skills[key];
      if (!isObj(entry) || entry.status !== 'covered') {
        errors.push(`${coverageName}: ${lessonId} tags ${key}, but that skill's coverage entry is not covered`);
      } else if (!Array.isArray(entry.lessons) || !entry.lessons.includes(lessonId)) {
        errors.push(`${coverageName}: ${lessonId} tags ${key}, but the covered entry does not list ${lessonId}`);
      }
    }
  }
  for (const id of modules.keys()) {
    if (coverage.learnModules[id] === undefined) errors.push(`${coverageName}: Learn module ${id} has no entry under learnModules`);
    else checkEntry(`Learn module ${id}`, coverage.learnModules[id], lessons, errors, coverageName);
  }
  for (const id of Object.keys(coverage.learnModules)) {
    if (!modules.has(id)) errors.push(`${coverageName}: unknown Learn module ${id} (not in any exam file)`);
  }

  const domains = {};
  for (const [exam, list] of Object.entries(domainSummary)) {
    domains[exam] = list.map((dom) => {
      const c = { covered: 0, planned: 0, excluded: 0 };
      for (const key of dom.keys) {
        const st = coverage.skills[key]?.status;
        if (STATUSES.includes(st)) c[st]++;
      }
      return { id: dom.id, name: dom.name, weight: dom.weight, ...c };
    });
  }
  return { errors, summary, domains };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  if (args.includes('--exams-only')) {
    const examDir = args.find((a) => !a.startsWith('--')) ?? 'src/data/exams';
    const { errors, perExam } = examCounts(examDir);
    for (const [exam, c] of Object.entries(perExam)) console.log(`${exam}: ${c.skills} skills, ${c.modules} Learn modules`);
    for (const e of errors) console.log(`ERROR ${e}`);
    process.exit(errors.length ? 1 : 0);
  }
  const [examDir = 'src/data/exams', coverageFile = 'src/data/exams/coverage.yml', docsDir = 'src/content/docs'] = args;
  const { errors, summary, domains } = checkCoverage(examDir, coverageFile, docsDir);
  console.log('Exam     covered  planned  excluded');
  for (const [exam, c] of Object.entries(summary)) {
    console.log(`${exam.padEnd(8)} ${String(c.covered).padStart(7)}  ${String(c.planned).padStart(7)}  ${String(c.excluded).padStart(8)}`);
  }
  for (const [exam, list] of Object.entries(domains)) {
    console.log(`\n${exam} by domain`);
    for (const d of list) {
      console.log(`  ${String(d.id).padEnd(3)} ${String(d.weight ?? '').padEnd(8)} covered ${d.covered}  planned ${d.planned}  excluded ${d.excluded}  ${d.name ?? ''}`);
    }
  }
  for (const e of errors) console.log(`ERROR ${e}`);
  process.exit(errors.length ? 1 : 0);
}
