# Plan 3 of 5 — Evaluation Toolkit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A learner can run `python check.py M03` in their own repo and get an offline pass/fail list for that module's SwiftShip work, plus a self-check tick list on the lesson page — with rubrics for M02 and M03, tested against generated sample repos inside `npm test`.

**Architecture:** Rubrics are YAML in `evaluation/rubrics/<lesson-id>.yml`, validated by one zod schema (`site/src/lib/rubric-schema.ts`, erasable TS so plain Node can import it). A build script compiles them, plus the name templates from `site/src/data/names.ts`, to JSON inside `learner-template/checks/`, so `check.py` needs only the Python standard library. The site reads the same rubric files as a content collection for the `SelfCheck` component. Sample learner repos (with Git history) are generated into a temp folder by a script during tests; no nested `.git` folders are committed.

**Tech Stack:** Python 3.10+ standard library only (owner has 3.11.9), Node 24, Astro content collections, zod (`astro/zod`), `yaml` 2.9, Vitest (spawns Python and Git), Playwright, Git 2.50.

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md` §5.1 (use cases, Mermaid diagrams, reference answers), §5.6 (evaluation), §7 items 5 and "v0 is done when". Also `CLAUDE.md`, `docs/context/content-authoring-guide.md`.

## Global Constraints

- Everything from Plan 1's Global Constraints still applies (Git explanations + journal, commit trailer, no push, browser state only through `site/src/lib/storage.ts`, keys prefixed `delp:`).
- Work on branch `feat/evaluation` cut from `main` (after Plan 1 is merged). Plan 2 runs in parallel on its own branch and touches none of these files except possibly `site/package.json` scripts — keep script additions on their own lines to merge cleanly.
- Free checks only: no AI, no network, no account. `check.py` must run offline on Windows 11, macOS and Linux with Python ≥ 3.10 and **no pip installs**.
- Output is plain ASCII (`PASS` / `FAIL` / `SKIP`), no emoji, no colour codes (Windows consoles).
- `check.py` exits 0 when every check passes, 1 when any check fails, 2 on usage or config errors (with a one-line fix suggestion).
- Every failed check prints a plain-English reason and `Re-read: <lesson section>` from the rubric's `hint`.
- Checks only test what the SwiftShip brief states (required entities, keys, names, Git steps); they never print the answer.
- Lesson ids follow `M\d{2}-L\d{2}`. This plan ships rubrics `M02-L01` and `M03-L01`; Plan 4 renames them if its lesson split differs.
- Learner repo layout (fixed here, used by Plan 4): the learner makes two repos from the same `learner-template/` (`fm-data-platform` for FreshMart, not evaluated; `ss-data-platform` for SwiftShip, the only one `check.py` checks). Module folders sit at the repo root: `learner.config.yml`, `check.py`, `checks/`, `m03-requirements/`, `README.md`, `.gitignore`. No `freshmart/` or `swiftship/` split. Check paths resolve in the SwiftShip repo.
- Models: implementers and reviewers on **Sonnet 5.5**; test runs on **Haiku 5.5** (`site-tester`); final review on **Opus 5.5**.

## Review Focus

1. **Learner runs `check.py` from the wrong folder or with a typo** (`python check.py m3`, `M3`, no argument): exit 2 with "Run it in your repo folder, e.g. `python check.py M03`" and the list of known modules — never a Python traceback. → Task 2 tests.
2. **Learner changed their names** (`PROJECT: abc` in `learner.config.yml`): name-based checks use the learner's names, derived exactly like the site does. → Task 1 test (names.json) + Task 2 test.
3. **Mermaid written slightly differently** (extra spaces, lowercase entity names, `||--o{` vs `}o--||` direction, comments `%%`): entity and relationship checks still pass. → Task 3 tests.
4. **Git not installed or the folder is not a Git repo**: Git checks report `FAIL` with "This folder is not a Git repo yet — see M02 Stage 1", other checks still run. → Task 4 test.
5. **Browser storage blocked**: the SelfCheck list still renders and ticks work for the session. → Task 5 e2e test.

---

### Task 1: Rubric schema, rubrics for M02/M03, compile to JSON

Model: Sonnet 5.5 implementer.

**Files:**
- Create: `site/src/lib/rubric-schema.ts`, `evaluation/rubrics/M02-L01.yml`, `evaluation/rubrics/M03-L01.yml`, `evaluation/rubrics/M99-L01.yml` (demo, self-check only), `site/scripts/build-rubrics.mjs`, `learner-template/checks/rubrics.json`, `learner-template/checks/names.json` (generated, committed)
- Modify: `site/src/content.config.ts` (add `rubrics` collection, glob `*.yml`, base `../evaluation/rubrics`), `site/package.json` (scripts `build:rubrics`; `verify` gains `npm run check:rubrics` first)
- Test: `site/tests/unit/rubrics.test.ts`, fixtures under `site/tests/fixtures/rubrics/`

**Interfaces:**
- Produces:
  - `rubricSchema` (zod) and `type Rubric` in `rubric-schema.ts`: `{ lessonId: string /^M\d{2}-L\d{2}$/, title: string, checks: Check[], selfCheck: { id: kebab-case, question: string, goodExample: string }[] }`. `Check` is a discriminated union on `type`, each with `id` (kebab-case, unique in the rubric), `label`, `hint`:
    - `file_exists { path }` — path may contain `{{TOKENS}}`
    - `mermaid_entities { path, diagram: 'erDiagram' | 'flowchart', entities: string[] }`
    - `mermaid_relationships { path, pairs: [string, string][] }`
    - `mermaid_keys { path, entities: string[] }` (each listed entity has a `PK` attribute)
    - `sql_defines { path, objects: { kind: 'table' | 'view' | 'procedure', name: string }[] }`
    - `git_min_commits { count }`, `git_branch_merged { pattern }` (glob, e.g. `feature/*`), `git_min_merges { count }`, `git_conflict_resolved {}`
  - `node scripts/build-rubrics.mjs [--check]` writes `learner-template/checks/rubrics.json` (`{ [lessonId]: Rubric }`) and `names.json` (`{ baseDefaults, derivedTemplates }` from `names.ts`); `--check` exits 1 with "run npm run build:rubrics" if the JSON on disk differs. npm scripts: `build:rubrics`, `check:rubrics` (= `--check`).
- [ ] **Step 1: Write failing tests** in `rubrics.test.ts`: valid fixture parses; duplicate check id → error naming it; unknown `type` → error naming the rubric file; `selfCheck` id not kebab-case → error; `build-rubrics --check` exits 1 when JSON is stale and 0 after a build (use a temp output dir argument `--out <dir>`); `names.json` derives `RG` template `rg-{{PROJECT}}-{{ENV}}`.
- [ ] **Step 2: Run** `cd site && npx vitest run tests/unit/rubrics.test.ts` — expected: FAIL.
- [ ] **Step 3: Implement** schema, script, collection. Write the rubrics:
  - `M02-L01` (your SwiftShip repo history): `file_exists` `README.md`, `.gitignore`; `git_min_commits 5`; `git_branch_merged 'feature/*'`; `git_min_merges 1`; `git_conflict_resolved`. selfCheck (3): commit messages say why; nothing secret committed; branch deleted after merge — each with a FreshMart example.
  - `M03-L01` (SwiftShip requirements and diagrams): `file_exists` `m03-requirements/requirements.md`, `context-diagram.md`, `er-diagram.md`; `mermaid_entities` (erDiagram) `SHIPMENT, PARCEL, DEPOT, ROUTE, CUSTOMER`; `mermaid_relationships` `CUSTOMER–SHIPMENT`, `SHIPMENT–PARCEL`, `DEPOT–ROUTE`, `ROUTE–SHIPMENT`; `mermaid_keys` all five; `mermaid_entities` (flowchart) in `context-diagram.md` with `SwiftShip` plus at least `Customer` and `Depot`. selfCheck (4): every requirement is testable; each relationship's cardinality matches the brief; names are business words not table jargon; the context diagram shows every outside actor — each with a FreshMart example.
  - `M99-L01`: no checks, 2 selfCheck items about the demo page.
- [ ] **Step 4: Run** `cd site && npm run build:rubrics && npx vitest run && npm run check:rubrics` — expected: PASS, JSON files written.
- [ ] **Step 5: Commit** `feat(evaluation): rubric schema, M02/M03 rubrics, compiled for check.py`.

### Task 2: `check.py` core (CLI, config, names, file checks, report)

Model: Sonnet 5.5 implementer.

**Files:**
- Create: `learner-template/check.py`, `learner-template/learner.config.yml`, `learner-template/README.md`, `learner-template/.gitignore`, `learner-template/m03-requirements/README.md`
- Test: `site/tests/unit/check-py.test.ts` (spawns `python` — fall back to `python3`), fixtures `site/tests/fixtures/learner/`

**Interfaces:**
- Consumes: `checks/rubrics.json`, `checks/names.json` (Task 1).
- Produces (inside `check.py`, used by Tasks 3–4): `CHECKS: dict[str, Callable[[dict, Path, dict], tuple[bool, str]]]` keyed by check `type`, each returning `(passed, reason)`; `resolve_names(config: dict, names_json: dict) -> dict[str, str]` (same rules as `site/src/lib/names.ts` `resolveNames`, plus `SS_PROJECT`); `fill(text: str, names: dict) -> str`; `read_config(path: Path) -> dict` (flat `KEY: value` lines, `#` comments; no PyYAML). Unknown check types report `SKIP` with "update check.py".
- [ ] **Step 1: Write failing tests**: `python check.py` (no arg) → exit 2 and usage text; `python check.py M3` → exit 2, message lists `M02, M03`; run outside a learner repo (no `learner.config.yml`) → exit 2 "Run it in your repo folder"; a fixture repo with the three M03 files → `file_exists` lines `PASS`; one missing → `FAIL`, `Re-read:` line, exit 1; `PROJECT: abc` in config → a `{{RG}}` path resolves to `rg-abc-dev`; `python check.py M03-L01` runs a single lesson; output contains only ASCII.
- [ ] **Step 2: Run** `cd site && npx vitest run tests/unit/check-py.test.ts` — expected: FAIL.
- [ ] **Step 3: Implement** `check.py` (argparse; module `M03` runs every rubric whose id starts with `M03-`; summary line `N passed, M failed`), the starter `learner.config.yml` (`LEARNER`, `PROJECT: fm`, `SS_PROJECT: ss`, `ENV`, `REGION`, commented explanation per line), and a README written for a fresher: what the repo is, how to run the check, what PASS/FAIL mean.
- [ ] **Step 4: Run** the test file again — expected: PASS.
- [ ] **Step 5: Commit** `feat(evaluation): check.py runs rubric file checks offline`.

### Task 3: Mermaid and SQL checks

Model: Sonnet 5.5 implementer.

**Files:**
- Modify: `learner-template/check.py`
- Test: `site/tests/unit/check-py-mermaid.test.ts`, fixtures `site/tests/fixtures/learner/mermaid/`

**Interfaces:**
- Consumes: `CHECKS` registry (Task 2).
- Produces: `mermaid_blocks(text: str) -> list[str]` (fenced ```` ```mermaid ```` blocks), handlers for `mermaid_entities`, `mermaid_relationships`, `mermaid_keys`, `sql_defines`.
- [ ] **Step 1: Write failing tests**: entities found case-insensitively in `erDiagram` blocks; `%%` comments ignored; relationship matched in either direction and for every cardinality symbol pair (`||--o{`, `}o--||`, `|o--|{`, `}|..|{`); missing entity → reason names it ("DEPOT is not in your ER diagram"); entity without a `PK` attribute → reason names it; the file has no mermaid block → reason "No ```mermaid block found in …"; flowchart node labels (`A[Customer]`, `B(Depot)`) count as entities for `diagram: flowchart`; `sql_defines` finds `CREATE TABLE dbo.Shipment`, `CREATE TABLE [dbo].[Shipment]`, `create or alter view` case-insensitively and ignores `--` comments.
- [ ] **Step 2: Run** — expected: FAIL.
- [ ] **Step 3: Implement** with regular expressions; no Mermaid rendering.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Commit** `feat(evaluation): check.py reads Mermaid ER/flowchart and SQL definitions`.

### Task 4: Git checks and generated sample repos

Model: Sonnet 5.5 implementer.

**Files:**
- Modify: `learner-template/check.py`
- Create: `evaluation/samples/build-samples.mjs`, `evaluation/samples/README.md`
- Test: `site/tests/unit/samples.test.ts`

**Interfaces:**
- Consumes: `CHECKS` (Task 2), Mermaid handlers (Task 3), `rubrics.json`.
- Produces: `buildSamples(outDir: string): Promise<{ good: string; broken: string }>` exported by `build-samples.mjs` — copies `learner-template/`, writes SwiftShip M03 files, and creates Git history with `git` (local `user.name`/`user.email` set per repo, `-c init.defaultBranch=main`). **good**: ≥ 5 commits, `feature/add-depots` merged with a merge commit, a deliberate conflict on `README.md` resolved in a merge, correct ER diagram. **broken** (planted mistakes, each listed in the README): 3 commits only, no merge, `ROUTE` entity missing, `PARCEL` without `PK`, `context-diagram.md` missing.
- Git handlers: `git_min_commits` (`git rev-list --count HEAD`), `git_branch_merged` (a merge commit whose message or second parent's branch name matches the glob — use `git log --merges --format=%s` and `git branch --merged`), `git_min_merges`, `git_conflict_resolved` (some merge commit whose `git diff-tree --cc <sha>` output is non-empty). All run `git` via `subprocess` with `cwd` = repo; if `git` is missing or the folder is not a repo → `FAIL` "This folder is not a Git repo yet — see M02 Stage 1".
- [ ] **Step 1: Write failing tests** in `samples.test.ts` (build into `os.tmpdir()`, clean up after): `check.py M02` and `check.py M03` on **good** → exit 0, no `FAIL`; on **broken** → exit 1 and one `FAIL` line for **every** planted mistake (assert each check id); a plain folder with no `.git` → Git checks `FAIL` with the M02 hint while file checks still run.
- [ ] **Step 2: Run** `cd site && npx vitest run tests/unit/samples.test.ts` — expected: FAIL.
- [ ] **Step 3: Implement** the Git handlers and `build-samples.mjs`.
- [ ] **Step 4: Run** `cd site && npx vitest run` — expected: all PASS (the sample test may take ~10 s; give it a 60 s timeout).
- [ ] **Step 5: Commit** `feat(evaluation): Git history checks, generated good/broken sample repos`.

### Task 5: `SelfCheck` component on lesson pages

Model: Sonnet 5.5 implementer.

**Files:**
- Create: `site/src/components/SelfCheck.astro`, `site/src/scripts/self-check.ts`, `site/src/lib/self-check.ts`
- Modify: `site/src/content/docs/about/lesson-components.mdx` (add `<SelfCheck />` at the end of Stage 3), `docs/context/content-authoring-guide.md` (§1a: `SelfCheck`; new §10 "Evaluation rubrics": where rubrics live, check types, run `npm run build:rubrics` after editing), `CLAUDE.md` commands list (`build:rubrics`, `check:rubrics`)
- Test: `site/tests/unit/self-check.test.ts`, `site/tests/e2e/self-check.spec.ts`

**Interfaces:**
- Consumes: `rubrics` collection (Task 1); `store` from `site/src/lib/storage.ts`.
- Produces: `<SelfCheck />` (no props — reads the page's `lessonId` from frontmatter via `Astro.locals.starlightRoute.entry.data.lessonId`; build error naming the lesson if no rubric exists); storage key `selfcheck` → `{ [lessonId]: string[] }` (ticked item ids); pure helpers `toggle(state, lessonId, itemId) → state` and `countDone(state, lessonId, total) → number` in `site/src/lib/self-check.ts`.
- [ ] **Step 1: Write failing tests**: unit — `toggle` adds/removes without touching other lessons; e2e — demo page shows "Check your own work" with 2 questions, each with a collapsed FreshMart "What good looks like"; ticking one shows "1 of 2" and survives reload; with `localStorage` throwing (reuse the Plan 1 blocked-storage helper) ticks still work in the session and there are no console errors; the list says how to run the check script (`python check.py M99` is not shown for the demo because it has no checks — only for rubrics with checks).
- [ ] **Step 2: Run** — expected: FAIL.
- [ ] **Step 3: Implement** component, script, helpers, docs.
- [ ] **Step 4: Run** `cd site && E2E_PORT=4329 npm run verify` — expected: exit 0.
- [ ] **Step 5: Commit** `feat(site): SelfCheck tick list from lesson rubrics`.

---

## Execution record (2026-11-17)

Built with subagent-driven development. Final verify: 215 unit, 61 e2e, all checks green. Good sample passes M02 and M03; broken sample fails every planted mistake.

Rulings the controller made (decision — why — cost if wrong):
- R1 Tasks ran one at a time (shared check.py / rubric JSON) — avoids conflicts — slower.
- R2 Name tokens in rubric paths resolve with the FreshMart project code — the brief's test required it; no rubric path uses tokens yet — a small `scope: swiftship` option later if needed.
- R3 "Conflict resolved" uses `git merge-tree --write-tree` (re-does the merge in memory) or `diff-tree --cc`, with a fallback for Git older than 2.38 — the plan's `--cc`-only check failed learners who clicked "Accept Current/Incoming" — one extra git call per merge.
- R4 Failed checks print "Next step: <hint>" plus "Re-read: <section>" when a rubric gives a section; hints never list answers; rubric text is ASCII — the spec wants a lesson section and the rubrics hold next steps — one optional field.
- R5 Learners make two repos from one template: fm-data-platform (FreshMart follow-along, not checked) and ss-data-platform (SwiftShip, checked); module folders at the repo root; the always-passing README/.gitignore checks were removed from M02 — matches how {{REPO}} resolves and stops FreshMart practice from passing the SwiftShip Git checks — the owner may prefer one repo (spec §5.6 updated).
- R6 The controller repaired two raw control bytes in rubric-schema.ts after the fix wave — mechanical — none.

Deferred minors: build the good sample from evaluation/reference/swiftship/ (Plan 4); rubric `section` values (Plan 4); M14 GitHub Action needs fetch-depth 0 and case-sensitive paths; extra CLI args show argparse text; UTF-16 without BOM; Ctrl+C test; apostrophe in [bracketed] SQL ids; checkCommand helper test; self-check cross-tab e2e; touch target size.
