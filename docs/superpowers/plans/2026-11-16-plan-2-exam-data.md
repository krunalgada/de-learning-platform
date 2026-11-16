# Plan 2 of 5 — Exam Data and Coverage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the DP-700 fixture with real DP-600, DP-700 and DP-800 skill and Microsoft Learn module data, map every skill and module to a course module in `coverage.yml`, and show the Learn resources on the Exam Map, with `npm run verify` green.

**Architecture:** Exam files `site/src/data/exams/dp-*.yml` follow `site/src/lib/exam-schema.ts` (already built in Plan 1) and are re-checked in plain Node by `site/scripts/check-coverage.mjs`. Research is done by `exam-researcher` agents (one per exam, parallel) that read Microsoft Learn; mapping is proposed by `exam-mapper` into `coverage.yml` plus a human-readable `docs/exam-map/proposed-mapping.md` that the owner approves at the end. No runtime network calls: data is committed YAML.

**Tech Stack:** Node 24, Astro 7.4 + Starlight 0.43 content collections, zod (`astro/zod`), `yaml` 2.9, Vitest, Playwright. Microsoft Learn MCP tools (`microsoft_docs_fetch`, `microsoft_docs_search`) for research, WebFetch as fallback.

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md` §5.4 (curriculum), §5.7 (exam map), §5.8 (coverage gate), §7 item 4. Also read `CLAUDE.md` and `docs/context/content-authoring-guide.md` §8.

## Global Constraints

- Everything from Plan 1's Global Constraints still applies (Git explanations + `docs/git-journal.md`, commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, no push, no GitHub).
- Work on branch `feat/exam-data` cut from `main` (after Plan 1 is merged).
- The repo will be public: each skill is stored as its ID plus a **short summary in our own words**; never copy study-guide bullet text, module descriptions or unit text. Titles and URLs of Learn modules are fine.
- Skill IDs are `<domain>.<group>.<bullet>` numbered in study-guide order, quoted in YAML (`id: '1.2.3'`).
- Learn module id = the last path segment of its `learn.microsoft.com/en-us/training/modules/<slug>/` URL. The same module in two exam files uses the same id, title and url.
- `skillsAsOf` = the study guide's "skills measured as of" date; `fetchedOn` = the day the data was fetched.
- Course module ids follow the lesson schema pattern `M\d{2}`: M00–M16 from spec §5.4, plus the language tracks as **M20 Python, M21 Spark, M22 KQL, M23 DAX, M24 T-SQL**.
- No `excluded` status is written without owner approval. Anything the mapper thinks should be excluded stays `planned` (to the closest module) and is listed under "Candidate exclusions" in `proposed-mapping.md` for the owner.
- The demo lesson (module `M99`) is not part of the course: its exam tags must name real skills, but it never counts as coverage.
- Models: research tasks on **Haiku 5.5** (`exam-researcher`); mapping on **Sonnet 5.5** (`exam-mapper`); code tasks and reviews on **Sonnet 5.5**; test runs on **Haiku 5.5** (`site-tester`); final review on **Opus 5.5**.

## Review Focus

1. **Study guide page changes shape or a page fails to load** (e.g. a module URL 404s): the research task must not invent data; the failure is listed in `fetchErrors` and the check still validates the rest. → Task 1 test `accepts fetchErrors and still checks the rest`.
2. **Same Learn module in two exam files with a different title or URL** (DP-600 and DP-700 share Fabric modules): reported as an error naming both files, not silently overwritten. → Task 1 test `flags a shared module whose url differs`.
3. **A planned entry points at a module id that does not exist** (`module: M7` or `M17`): error naming the skill and the bad id. → Task 1 test `rejects planned module outside the course list`.
4. **Real data replaces the fixture while the demo lesson still tags `DP-700:1.1.1`**: the build must stay green and the demo must not make a skill look covered. → Task 1 tests for M99, Task 5 Step "re-tag demo".
5. **Unquoted skill id parsed as a number** (`id: 1.10` becomes `1.1`): the check says "quote ids". (Already enforced in Plan 1; Task 2–4 verification runs it on real data.)

---

### Task 1: Coverage check hardening for real data

Model: Sonnet 5.5 implementer.

**Files:**
- Modify: `site/scripts/check-coverage.mjs`, `site/src/data/modules.ts`, `site/package.json`, `.claude/agents/exam-researcher.md`, `.claude/agents/exam-mapper.md`
- Test: `site/tests/unit/check-coverage.test.ts`, new fixtures under `site/tests/fixtures/coverage/`

**Interfaces:**
- Consumes: `checkCoverage(examDir, coverageFile, docsDir) → { errors, summary, domains }` (Plan 1).
- Produces:
  - `checkExams(examDir: string) → { errors: string[]; skills: number; modules: number }` exported from `check-coverage.mjs`; validates exam files only (no coverage file needed).
  - npm script `check:exams` → `node scripts/check-coverage.mjs --exams-only`.
  - `COURSE_MODULES: Record<string, string>` in `site/src/data/modules.ts` (id → display name, M00–M16 and M20–M24, names from spec §5.4 table, e.g. `M05: 'Azure SQL source database'`); `MODULE_NAMES` becomes `{ ...COURSE_MODULES, M99: 'Lesson components demo' }`. `check-coverage.mjs` imports `COURSE_MODULES` (the file is erasable TS like `names.ts`; follow how `check-content.mjs` imports `names.ts`).

- [ ] **Step 1: Write failing tests** in `check-coverage.test.ts`:
  - `rejects planned module outside the course list` — coverage `module: M17` → error contains `skill DP-700:1.1.2` and `M17` and `not a course module`.
  - `flags a shared module whose url differs` — two exam fixture files sharing id `get-started-with-lakehouses` with different `url` → one error naming both file names and the id.
  - `allows a shared module with the same title and url` — no error.
  - `demo lesson tags must be real skills but are not coverage` — fixture lesson with `module: M99` tagging `DP-700:1.1.2` whose entry is `planned` → no error; tagging `DP-700:9.9.9` → `unknown skill` error.
  - `covered entry may not list a demo lesson` — `lessons: [M99-L01]` → error `M99-L01 is the site demo, not a course lesson`.
  - `accepts fetchErrors and still checks the rest` — exam fixture with `fetchErrors: ['https://… 404']` plus one invalid skill → only the invalid-skill error.
  - `checkExams validates exam files without a coverage file` — returns counts and no errors for the good fixture; returns the "quote ids" error for a numeric id.
- [ ] **Step 2: Run** `cd site && npx vitest run tests/unit/check-coverage.test.ts` — expected: the new tests FAIL.
- [ ] **Step 3: Implement** in `check-coverage.mjs`: course-module check for `planned`; per-module `{file, title, url}` map that errors on mismatch; `lessonInfo` also returns each lesson's `module`, and lessons in `DEMO_MODULE` are skipped by the coverage cross-checks (tags still must be known skills); `checkExams`; `--exams-only` CLI flag printing `N skills, M Learn modules` per exam. Add `COURSE_MODULES` to `modules.ts`.
- [ ] **Step 4: Update agent files** so their output contract matches `exam-schema.ts`: `exam-researcher.md` keys become `exam, title, skillsAsOf, studyGuideUrl, practiceAssessmentUrl, fetchedOn, domains[{id, name, weight, groups[{id, name, skills[{id, summary, learnModules[]}]}]}], learnModules[{id, title, url, hasLab, labUrl?}], fetchErrors?`, with the id rules from Global Constraints and "finish by running `npm run check:exams` from `site/` and fix every error". `exam-mapper.md` writes `site/src/data/exams/coverage.yml` (all `planned` with `module` from `COURSE_MODULES`) and `docs/exam-map/proposed-mapping.md`, and never writes `excluded`.
- [ ] **Step 5: Run** `cd site && npx vitest run && npm run check:coverage && npm run check:exams` — expected: all PASS on the existing fixture.
- [ ] **Step 6: Commit** `feat(site): coverage check for real exam data (course modules, shared Learn modules, demo lesson)`.

### Task 2: DP-700 exam data

Model: `exam-researcher` (Haiku 5.5). Tasks 2, 3 and 4 touch different files and run in parallel.

**Files:**
- Modify (replace fixture): `site/src/data/exams/dp-700.yml`

**Interfaces:**
- Consumes: `npm run check:exams` (Task 1); schema in `site/src/lib/exam-schema.ts`.
- Produces: `dp-700.yml` with every domain, group and skill bullet of the current study guide, every module of the DP-700 instructor-led course's learning paths in `learnModules`, and skill→module links where a module clearly teaches the skill.

- [ ] **Step 1: Fetch** the study guide `https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/dp-700` and record `skillsAsOf`, domains with weights, groups and bullets (summaries in own words, ≤ 15 words each).
- [ ] **Step 2: Fetch** the exam page and its "Prepare" course (DP-700T00), then every learning path and module it lists; record id, title, url, hasLab (module has an exercise/lab unit), labUrl when public.
- [ ] **Step 3: Link** skills to modules; leave `learnModules: []` when unsure.
- [ ] **Step 4: Run** `cd site && npm run check:exams` — expected: exit 0 and the per-exam counts printed. (`check:coverage` is expected to fail until Task 5; do not edit `coverage.yml`.)
- [ ] **Step 5: Commit** `feat(exams): DP-700 skills and Learn modules from Microsoft Learn`. Report counts (domains, groups, skills, modules, labs) and every `fetchErrors` line.

### Task 3: DP-600 exam data

Same as Task 2 for `site/src/data/exams/dp-600.yml` (create), study guide `…/study-guides/dp-600`, course DP-600T00. Shared Fabric modules must use the same id/title/url as in DP-700 (check `dp-700.yml` if it already exists; if Task 2 is still running, the Task 1 shared-module check catches mismatches in Task 5). Commit `feat(exams): DP-600 skills and Learn modules`.

### Task 4: DP-800 exam data

Same as Task 2 for `site/src/data/exams/dp-800.yml` (create), study guide `…/study-guides/dp-800`. Find the course from the exam page's "Prepare" section; if the exam has no instructor-led course, use the learning paths the exam page lists and say so in the report. Commit `feat(exams): DP-800 skills and Learn modules`.

### Task 5: Full coverage map and proposed mapping

Model: `exam-mapper` (Sonnet 5.5).

**Files:**
- Modify: `site/src/data/exams/coverage.yml` (replace fixture), `site/src/content/docs/about/lesson-components.mdx` (exam tag only)
- Create: `docs/exam-map/proposed-mapping.md`

**Interfaces:**
- Consumes: the three exam files, `COURSE_MODULES` (Task 1), spec §5.4 curriculum table.
- Produces: `coverage.yml` with an entry for every skill (`'DP-600:1.1.1'` …) and every Learn module id, all `planned` with a `module`; `proposed-mapping.md` with sections **Per exam** (table: skill id, our summary, module, confidence high/medium/low, one-line reason), **Learn modules** (module id → course module), **Overlaps** (skills tested in more than one exam), **Candidate exclusions** (skill/module, reason, the planned module it sits under meanwhile), **Gaps** (skills that fit no module well, with a FreshMart/SwiftShip story idea and suggested module).

- [ ] **Step 1: Write** `coverage.yml` and `proposed-mapping.md`.
- [ ] **Step 2: Re-tag the demo**: point the demo lesson's `exams` tag at a real DP-700 skill about workspaces/lakehouse ingestion (keep one tag).
- [ ] **Step 3: Run** `cd site && npm run check:coverage` — expected: exit 0; summary shows every skill `planned`, 0 `covered` (the demo is not counted), 0 `excluded`.
- [ ] **Step 4: Commit** `feat(exams): full coverage map for DP-600/700/800 (proposed, awaiting owner approval)`.

### Task 6: Exam Map shows Learn resources

Model: Sonnet 5.5 implementer.

**Files:**
- Modify: `site/src/components/ExamMatrix.astro`, `site/src/content/docs/exam-map/index.mdx`
- Test: `site/tests/e2e/exam-map.spec.ts`

**Interfaces:**
- Consumes: exam collection entries (`learnModules` per skill and per exam), `coverage.yml`, `COURSE_MODULES`.
- Produces: no new exports.

- [ ] **Step 1: Write failing e2e tests**: on `/exam-map/`, each of DP-600, DP-700, DP-800 has a section with a skill count > 0 and no "coming soon" text; a skill row with Learn modules shows a link whose href starts with `https://learn.microsoft.com/`; a planned row shows the module as `M07 — <name from COURSE_MODULES>`; each exam section ends with a collapsed "Microsoft Learn modules (N)" list where modules with labs show a "Lab" badge; the page says the mapping is a proposal awaiting review while `proposed-mapping.md` exists (render the note from a boolean in `index.mdx`, `mappingApproved = false`).
- [ ] **Step 2: Run** `cd site && E2E_PORT=4329 npx playwright test tests/e2e/exam-map.spec.ts` — expected: FAIL.
- [ ] **Step 3: Implement** the Learn links column, module names, per-exam module list with lab badge, and the proposal note. Keep the table horizontally scrollable at 375px.
- [ ] **Step 4: Run** `cd site && E2E_PORT=4329 npm run verify` — expected: exit 0.
- [ ] **Step 5: Commit** `feat(site): Exam Map links Microsoft Learn modules and labs`.

### Task 7: Owner checkpoint (end of all v0 plans)

Not executed by an agent. The owner reads `docs/exam-map/proposed-mapping.md`, approves or edits it, and approves any candidate exclusions. After approval: excluded entries get `status: excluded` with the owner's reason, and `mappingApproved` becomes `true`. Recorded in the ledger as pending until then.

---

## Execution record (2026-11-16)

Built with subagent-driven development; merged into `main` as 75868ff. Final verify: 111 unit, 57 e2e, all checks green. Owner checkpoint (Task 7) still open: `docs/exam-map/proposed-mapping.md` → "Decisions for you".

Rulings the controller made (each: decision — why — cost if wrong):
- R1 Research Tasks 2–4 ran in parallel without committing; the controller committed each file — saves wall time — messier history at worst.
- R2 One cleanup pass after research for shared-module mismatches — cheap guard — one extra dispatch.
- R3 The Exam Map "proposal" note is driven by `mappingApproved` in `exam-map/index.mdx` only — static and simple — someone must flip it at approval.
- R4 `check:exams` includes the shared-module title/url check — it is exam-file data — none.
- R5 Task 1 (code) ran alongside research — no file overlap — a re-run of Task 1 checks.
- R6 Study guides print no "skills measured as of" date; `skillsAsOf` holds the page's last-updated date and the site labels it "Study guide updated" — honest — a label tweak if Microsoft adds the date back.
- R7 The 6-line DP-600/800 wording fix was re-reviewed by the controller reading the diff — mechanical — a missed typo at worst.
- R8 `exam-mapper` has no shell, so the controller ran its checks and commits — none.
- R9 Task 6 ran while Task 5 was in review — no file overlap — re-check of Task 6 tests (it happened: one demo-tag assertion updated).
- R10 Task 5's 5-line round-2 fix was re-reviewed by the controller reading it — mechanical — a missed typo at worst.
- R11 The controller repaired two invalid UTF-8 bytes after the fix wave (no second fix wave allowed) — mechanical — none.

Deferred minors (fix later): `--exams-only` summary line for unreadable exam files; CLI output test; invalid first entry can cause a spurious "differs" error; Exam Map: bare slug for unknown module id (already blocked by check:coverage), "open lab" link aria-label, proposal note wording/repeat, test that the note hides when approved (do with Task 7).
