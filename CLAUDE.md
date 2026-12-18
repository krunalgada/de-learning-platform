# CLAUDE.md — Data Engineering Learning Platform

This file is the **system context** for every Claude Code session in this repo.
Read it fully before doing anything. Deeper context lives in `docs/`.

## Current status (update at the end of every plan)

- **Done and merged into `main`:** Plan 1 platform, Plan 2 exam data +
  coverage, Plan 3 evaluation toolkit (`check.py`), the owner-approved exam
  mapping, Plan 4 content (Mermaid, both requirement packs and seed data, the
  glossary, 13 lessons: M00 ×1, M01 ×6, M02 ×4, M03 ×2, each with a
  `lesson-reviewer` PASS), Plan 5 GitHub: the repo lives in the **private**
  GitHub repo `krunalgada/de-learning-platform`, and GitHub Actions runs
  `npm run verify` on every pull request (`.github/workflows/verify.yml`),
  and Plan 6 (PR #3): M04 Azure foundations ×4 and M05 Azure SQL source
  database ×19, each with a `lesson-reviewer` PASS; 21 exam skills covered.
- **Plan 7 (merged, PR #7, `2c38055`):** M06 ADLS Gen2
  landing zone ×4 (0 exam skills; an exam aside in L01 and L04 points at the
  M07 shortcut skills) and the optional read-only `python check.py Mxx --online`.
- **Plan 8 (merged, PR #8, `613cbf4`):** M07 Fabric
  workspace, lakehouse and pipelines ×12. That covers the shortcut to the M06
  landing zone, the full and watermark loads from Azure SQL, a schedule, an
  event trigger, and mirroring. 39 exam skills are covered in total.
- **Owner-paced:** the real Azure run. Part A is M04-L01–L03 with the ₹10,000
  budget plus M05-L01–L05. Part B goes up to M05-L18. Part C is M06-L01–L04.
  Part D is M07-L01–L12 on the Fabric trial. Lessons say "Checked against docs
  only" until it is done. See `docs/handoff/2026-11-25-after-plan-8.md`.
- **Plan 9 (merged, PR #11, `9bd9073`):** M08 Transform ×15 (notebooks in
  PySpark and Spark SQL, Dataflow Gen2, `pl_bronze_to_gold`; four lessons were
  split for time, rulings P7, P9, P11, P13), each with a `lesson-reviewer`
  PASS and an Opus whole-branch review. 56 of 179 exam skills covered.
  See `docs/handoff/2026-12-02-after-plan-9.md`.
- **Owner-paced addition:** real-run Part E is M08-L01–L15 on the Fabric
  trial; first check `spark.conf.get("spark.sql.ansi.enabled")` (ruling P8).
- **Plan 10 (merged, PR #12, `344fa46`):** M09 Warehouse and T-SQL serving ×17, each with a
  `lesson-reviewer` PASS and an Opus whole-branch review plus one fix wave.
  8 new exam skills + 5 Learn modules; 64 of 179 skills covered, 84 lessons.
  Rulings W1–W12 and P1–P5 are in `docs/superpowers/plans/2026-12-02-plan-10-m09-warehouse.md`.
  Recursion is taught in Azure SQL because the Fabric warehouse can't run it
  (W3). Real-run Part F is M09-L01–L17. See
  `docs/handoff/2026-12-02-after-plan-10.md`.
- **Plan 11 (merged, PR #13, `fda0910`):** M10 Semantic model, DAX and Power BI ×25, each with a
  `lesson-reviewer` PASS and an Opus whole-branch review plus one fix wave.
  14 new DP-600 skills + 5 Learn modules; 78 of 179 skills covered, 109 lessons.
  Rulings SM1–SM11 and P1–P18 are in
  `docs/superpowers/plans/2026-12-02-plan-11-m10-semantic-model.md`.
  Real-run Part G is M10-L01–L25. See `docs/handoff/2026-12-04-after-plan-11.md`.
- **Plan 12 (merged, PR #14, `6c18ac0`):** M11 Real-time ×14 (eventstream, eventhouse and KQL,
  dashboard, alert, Spark Structured Streaming, change event streaming), with
  an Opus whole-branch review plus one fix wave. 85 of 179 skills covered, 123
  lessons. Rulings RT1–RT12 and P1–P7 are in
  `docs/superpowers/plans/2026-12-07-plan-12-m11-real-time.md`. Real-run Part H
  is M11-L01–L14. See `docs/handoff/2026-12-08-after-plan-12.md`.
- **Plan 13 (merged, PR #15):** M12 Gen AI in Azure SQL ×21 (review JSON, regex, fuzzy, full-text,
  vectors, Azure OpenAI through the SQL server's managed identity, embeddings,
  vector index, hybrid search, RAG, Data API builder), with an Opus
  whole-branch review plus one fix wave. 115 of 179 skills covered, 144
  lessons. Rulings G1–G14 and P1–P14 are in
  `docs/superpowers/plans/2026-12-08-plan-13-m12-gen-ai.md`; G2 (Azure OpenAI
  needs pay-as-you-go from M12-L07) is accepted by the owner; a free-trial
  fallback (shipped embeddings) follows after real-run Part I (M12-L01–L21).
  See `docs/handoff/2026-12-09-after-plan-13.md`.
- **Plan 14 (merged, PR #17, `4560875`):** M13 Security
  and governance ×25, with an Opus whole-branch review plus one fix wave. 134 of
  179 skills covered, 169 lessons. Rulings SG1–SG15 and P1–P26 are in
  `docs/superpowers/plans/2026-12-09-plan-14-m13-security.md`: one shared test
  user and two groups (SG2), sensitivity labels and networking are walkthroughs
  (SG3, SG13). Real-run Part J is M13-L01–L25. See
  `docs/handoff/2026-12-10-after-plan-14.md`.
- **Plan 15 (merged, PR #18, `10317d6`):** M14 CI/CD ×28,
  with an Opus whole-branch review plus one fix wave. 145 of 179 skills covered,
  197 lessons. Rulings CD1–CD18 and P1–P28 are in
  `docs/superpowers/plans/2026-12-10-plan-15-m14-cicd.md`: GitHub Actions does CI
  and test deploys, Azure DevOps the production release with an approval (CD3);
  one identity per environment, no secrets (CD4); Fabric Git on the dev
  workspace only, never branch out (CD13); Test and Production models are pointed
  at their warehouse by parameter rules (P24). Real-run Part K is M14-L01–L28. See
  `docs/handoff/2026-12-15-after-plan-15.md`.
- **Plan 16 (merged, PR #19, `e256a7b`):** M15 Monitoring and
  optimisation ×35, with an Opus whole-branch review plus one fix wave. 169 of
  179 skills covered, 232 lessons. Rulings MO1–MO16 and P1–P41 are in
  `docs/superpowers/plans/2026-12-15-plan-16-m15-monitoring.md`. Azure SQL first
  (plans, DMVs, Query Store, the procedure rewrite shipped as the second
  release, isolation, blocking, deadlocks, Log Analytics); then Fabric: watch,
  break and fix on purpose (each break undone in the same lesson), tune. Real-run
  Part L is M15-L01–L35. See `docs/handoff/2026-12-18-after-plan-16.md`.
- **Plan 17 (written, branch `feat/m16-ai-assist`):** M16 AI-assisted development
  ×21 planned, DP-800 1.4.1–1.4.5 + 2 Learn modules (→ 174 of 179). Rulings
  AI1–AI15 are in `docs/superpowers/plans/2026-12-18-plan-17-m16-ai-assist.md`:
  Copilot Free is the main tool (AI4); Copilot in Fabric is a walkthrough (AI5);
  Claude Code comes last and needs a Claude plan (AI6); assistants reach data only
  through the DAB `/mcp` endpoint as `anonymous` and the lakehouse SQL analytics
  endpoint (AI7, AI8); no lesson relies on what an AI says (AI1). Real-run Part M
  is M16-L01–L21.
- **Next:** a Sonnet run session executes Plan 17 from Task 1.
- Each plan in `docs/superpowers/plans/` ends with an execution record: the
  rulings made on the owner's behalf and the deferred minor fixes.
- **Progress page:** `docs/status/index.html` (double-click it, or start the
  `progress` preview → http://localhost:4330; it re-reads its data every
  20 s). After **every finished task**, edit `docs/status/progress-data.js`:
  set `updated` and `now`, change the affected rows' `status`, and add one
  line at the top of `activity`.

## What this project is

A local-first learning website that takes a **fresher who only knows basic SQL**
all the way to delivering a real-world Azure + Microsoft Fabric data engineering
project, ending at Power BI reporting, with CI/CD and AI-assisted development.
Every module is mapped to Microsoft exams **DP-600, DP-700 and DP-800**.

- Owner/maintainer context: `docs/context/user-context.md`
- Learner persona (who we write for): `docs/context/learner-persona.md`
- Requirements (source of truth): `docs/requirements/user-requirements.md`
- Design: `docs/superpowers/specs/2026-11-16-learning-platform-design.md`
- How to write a lesson: `docs/context/content-authoring-guide.md`
- Which agent/model does what: `docs/context/model-routing.md`

## The non-negotiable learning rules

Every lesson, quiz, example and explanation must obey these. Reviewers reject
content that breaks any of them.

1. **Assume only basic SQL.** Explain every other term the first time it appears.
   Nothing is "obvious". Setup starts from a bare Windows laptop.
2. **ADHD-friendly.** One action per step, short paragraphs, a TL;DR and time
   estimate at the top, visible progress, no walls of text. See the authoring guide.
3. **Project-based only.** Every example uses one of the two simulated companies.
   No `foo`/`bar`, no `employees` table from nowhere, no unrelated demos.
   - **Teach-along use case:** FreshMart (grocery retail chain).
   - **Your-turn use case:** SwiftShip (parcel delivery company). Same shape as
     FreshMart, so the learner repeats the same steps on their own.
4. **Fixed lesson sequence:** Follow along (exact copy: setup → code → run →
   check) → Check yourself (Q&A) → Your turn on SwiftShip (cleanup steps FIRST,
   explained as if the learner has never cleaned up anything) → Deep dive
   (explain every step in detail, only after the whole thing worked).
5. **Concept bridges in context.** When Python / Spark / KQL / DAX is needed,
   teach the minimum right there, using the current use case's data. Longer
   practice goes in the separate language tracks, still on FreshMart/SwiftShip.
6. **Exam-mapped.** Every lesson's frontmatter lists the exam skills it covers.
7. **Name-flexible.** Never hard-code a resource name. Use name tokens
   (`{{PROJECT}}`, `{{ENV}}`, …) defined in `docs/context/content-authoring-guide.md`,
   so a learner who picked different names can still follow every step.
8. **Never teach deploying straight to production.** Dev → Test → Prod with
   approvals, always.

## Tech stack (decided in the design doc)

- Site: **Astro + Starlight** (Markdown/MDX content, static build, runs locally).
- Interactive bits: small Astro/vanilla TS components (progress checklist, name
  substitution, Q&A, exam tags). State in `localStorage` for v0 (single user).
- Diagrams: Mermaid in Markdown.
- Tests: Vitest (logic), Playwright (smoke tests in a real browser), Starlight
  link validation, content schema validation via Astro content collections.
- Node 24, npm. Windows 11 is the reference OS for setup instructions.

## Working with the owner

- The owner is **learning Git and GitHub while building this**. Whenever you run
  a Git command, say in one or two plain sentences what it does and why, before
  running it. Keep a running log in `docs/git-journal.md`.
- The repo is on GitHub, **private** (Plan 5). Push plan branches and merge
  them only through a pull request whose `verify` check is green; the owner
  clicks Merge (or says so). Never make the repo public, change repo
  settings, invite anyone, force-push or rewrite pushed history without the
  owner saying so. GitHub Free does not enforce branch rules on private repos,
  so this is a habit, not a lock, until v1.
- `gh` (GitHub CLI) is installed and signed in; use it to read PR checks
  (`gh pr checks <n>`, `gh run view <id> --log-failed`).
- Verify before claiming done: run the build and tests and show the result.
- The owner wants continuous progress: build plan after plan, record decisions
  as rulings, and let them review everything at the end. Stop only for
  irreversible steps, pushes/publishing, or real ambiguity.
- Work process: superpowers writing-plans → subagent-driven-development (one
  `implementer` per task, a `task-reviewer` after each, lessons through
  `lesson-author` + `lesson-reviewer`, one `branch-reviewer` (Opus) review, one fix
  wave by `implementer`), one branch per plan, pushed and merged through a
  pull request ("Create a merge commit"). After the merge the owner runs
  `git -C "D:\claude_code\learning_module" pull`. **Never tell them to
  `git switch main`:** `main` is already open in that folder, so the command
  fails in every worktree. A `git branch -d` also fails while an old worktree
  has that branch open; remove the worktree first.
- **Session rules** (from the 2026-12-01 usage analysis; the main session's
  re-read context was over half of all usage):
  - A **plan session** (Opus, high effort) writes the plan.
  - A **new run session** (Sonnet, medium effort) executes it.
  - Never run two plans in one session.
  - Start a fresh session at a natural break once context passes ~200k
    tokens; the progress page is the resume list.
  - Sonnet records judgement calls as provisional rulings, and the Opus
    whole-branch review confirms them.
  - Never dispatch `general-purpose` without a `model`. Details are in
    `docs/context/model-routing.md`.
- **Phase handoff — remind the owner every time.** A phase ends when:
  - a plan is committed and pushed;
  - a lesson batch or task is pushed and the context is over ~200k (the Stop
    hook `.claude/hooks/context-size.mjs` warns when it is);
  - a PR is open for the owner to merge.

  Every such turn does both of these, in this order. The phase table in
  `docs/context/model-routing.md` says which phase comes next.

  1. **Make the one-click card** when the next session is Sonnet or cheaper:
     call `mcp__ccd_session__start_session` (initiation `own_initiative`) with
     that model, effort and first message. Its brief says the next handoff
     needs both the card and the block; never write "done = the NEXT SESSION
     block" alone. A Sonnet session cannot start an Opus session, so an Opus
     phase has no card and the owner starts it from the block.
  2. **End the reply with this block**, filled in.

  The Stop hook `.claude/hooks/next-session-card.mjs` sends the session back
  if it prints a Sonnet or Haiku block without making the card (four sessions
  in a row skipped it on 2026-12-09).

  ```
  NEXT SESSION — <phase name>
  Model: <Opus 5.5 | Sonnet 5.5>   Effort: <high | medium>
  First message to paste:
  "<one or two lines: the plan file, the next task or batch, and
  'read docs/status/progress-data.js first'>"
  ```
- **Checkpoint lesson batches** (from the 2026-11-30 usage review: a usage
  limit stopped five M07 writers mid-lesson). Write lessons in batches of
  two. Commit each lesson as soon as its review passes and update
  `docs/status/progress-data.js`. Push the plan branch after every batch.
  The progress page is the resume list; nothing else is needed.

## Course Authoring

Writers must get these right the first time; `lesson-author` and
`lesson-reviewer` both list them.

- Every lesson includes:
  - a Stage 2 quiz of 5–8 questions with collapsed answers
  - a definition of every new term on first use
  - a `Troubleshoot` box after every step that commonly fails
  - an explanation of what every command shown does and why (for example, why `git add`)
- Stage 1 + Stage 2 honestly fit 25 minutes. If a lesson runs over, split
  it rather than cramming.
- Commit and push the plan branch at the end of each finished milestone.
  Never leave finished work unpushed, but never push to `main`: it changes
  only through a pull request the owner merges.

## Project conventions learned the hard way

- **Two learner repos from one template:** `fm-data-platform` (FreshMart
  follow-along, not checked) and `ss-data-platform` (SwiftShip, checked by
  `python check.py Mxx`). Module folders sit at the repo root.
- **Stage 3 (SwiftShip) content goes inside `<SwiftShip>`** so name tokens use
  the SwiftShip project code (`SS_PROJECT`).
- **Exam coverage:** `site/src/data/exams/coverage.yml` is the single source;
  `note:` fields are instructions for lesson authors; `delivery: read-only`
  marks walkthrough-only skills. Move a skill to `covered` in the same change as
  the lesson that teaches it.
- **Rubrics:** edit `evaluation/rubrics/*.yml`, then `npm run build:rubrics`.
  Hints never list answers; rubric text is ASCII only.
- **Lesson step-size and Stage 3 rules** (from Plan 4 reviews) are in the
  authoring guide; Stage 1 + Stage 2 must honestly fit 25 minutes — split,
  don't stretch. The SwiftShip turn is stated separately (owner ruling S24).
- **Lesson code is tested code:** a titled `sql` block must equal the
  reference file, or its stage snapshot under
  `evaluation/reference/freshmart/stages/<lessonId>/` (Plan 6 ruling S9).
- **Lesson PowerShell is tested code too (Plan 7 T7):** a titled `powershell`
  block equals `evaluation/reference/freshmart/<path>`; reference `.ps1` files
  must parse and are run against a fake `az` in tests.
- **`check.py --online` (owner decision, Plan 7):** optional and read-only.
  `azure_cli` checks accept only the 8 allow-listed read commands. Their names
  resolve with SwiftShip scope (`SS_<TOKEN>` overrides in `learner.config.yml`).
  Queries must not contain `& | ^ % < > "`.
- **Fabric lessons (Plan 8):**
  - Every lesson that wakes the free Azure SQL database ends with a Paused check.
  - Anything that keeps running (a schedule, an event trigger, mirroring) is turned off in the same lesson, or the lesson says how to stop it.
  - Fabric UI labels are verified on Learn and listed as unconfirmed in Stage 4.
  - Pipeline evidence is a Markdown note until M14's Git integration.
  - Writers fit 25 minutes with guide 9a's form-screen and navigation-sentence rules; otherwise the lesson is split.
- **Notebook lessons (Plan 9):**
  - Notebook cells are tested code: a titled `python`/`sql` block `m08-transform/<notebook>/<nn>-<name>.py|.sql` equals `evaluation/reference/freshmart/m08-transform/`, or its stage snapshot under `stages/<lessonId>/m08-transform/`.
  - A `.sql` cell starts with `%%sql`; a `.py` cell has no `%` magics and parses.
  - Cells name only the T5 tables (`bronze.`/`silver.`/`gold.` plus a listed name), never write to bronze, never append (`mode("append")`, `INSERT INTO`): overwrite or `MERGE`. Every `saveAsTable` names `silver.` or `gold.`, so nothing lands in `dbo`.
  - Bronze columns may be strings: every silver cell casts explicitly, and two-format dates use `coalesce(to_date(col, 'yyyy-MM-dd'), to_date(col, 'dd/MM/yyyy'))` with a "0 NULL dates" check.
- **Warehouse lessons (Plan 10):**
  - Warehouse T-SQL is tested code: a titled `sql` block `m09-warehouse/<path>` equals `evaluation/reference/freshmart/m09-warehouse/`, or its stage snapshot under `stages/<lessonId>/m09-warehouse/`. Scripts run in the warehouse in number order (W2). The token is `{{WAREHOUSE}}` (`wh_{{PROJECT}}`); never write `wh_fm`.
  - Recursion runs in Azure SQL only (`dbo.v_category_paths`, W3): the Fabric warehouse has no recursive queries. A plain CTE works in both.
  - Star columns follow W5 and Type 2 follows W6. Never quote a surrogate key value except the unknown member `-1`; find rows by natural key.
  - Fact load is truncate-and-insert, dimensions are never truncated (W9). Every `etl.` procedure is safe to run twice.
  - `warehouse-sql.test.ts` rejects `nvarchar`/`datetime`/`money`/`tinyint`/`xml` and friends, `IDENTITY(1,1)` and any `IDENTITY` that is not `bigint`, recursive CTEs, triggers, writes to the lakehouse, `TRUNCATE` of a dimension, an unguarded `INSERT INTO dim.`, and names outside the W4/W5 list.
  - `CREATE SCHEMA` is wrapped as `IF SCHEMA_ID('x') IS NULL EXEC('CREATE SCHEMA x');` (it must be alone in its batch).
  - Publishing the SQL project reruns the M05 `MERGE`, which puts December's renamed store (SwiftShip: depot) back; any later lesson that publishes reruns `customers_2026-12-changes.sql`.
  - Glossary anchors are the heading slug (`#common-table-expression-cte`); a wrong one fails the link check.
- **Semantic model lessons (Plan 11):**
  - DAX, Power Query M and JSON are tested code: a titled `dax`/`powerquery`/`json` block `m10-semantic-model/<path>` equals `evaluation/reference/freshmart/m10-semantic-model/`, or its stage snapshot under `stages/<lessonId>/m10-semantic-model/`. A titled warehouse `sql` block in an M10 lesson is checked like M09's. TMDL has no code grammar: show it in a `text` block.
  - The reference TMDL folders (`sm_sales`, `sm_sales_large`) are hand-written, not exports. Copy measure expressions, format strings, names and descriptions from them; `semantic-model.test.ts` ties the `.dax` and `.pq` files to them.
  - Model, table, measure, report and file names are fixed course names (SM3), not tokens.
  - After M10-L02 and until M14-L20 the PBIP in Git is the model's home (SM4; see "What M14 leaves behind"): open `sm_sales.pbip` first, **Save** and commit last, and never **Open data model** in the web (opening the PBIP overwrites the workspace model).
  - `check.py` `tmdl_defines` (SM6) reads a `*.SemanticModel` folder; names compare without case, with `_` and space equal. It needs the TMDL format, not `model.bim`.
  - The XMLA endpoint is Read Only after M10-L24 (P4). A later lesson that reopens `sm_sales.pbip` or `sm_parcels.pbip` sets it to Read Write first and back to Read Only last.
  - Never republish `sm_sales_large` or `sm_parcels_large` from Desktop over the published model (incremental refresh policy); delete its report and model first, as in the M10-L20 recovery.
  - `sm_sales_large` has no hidden keys and no marked date table (P12).
- **Real-time lessons (Plan 12):**
  - Simulators (`site/public/streaming/`) sign in with Microsoft Entra through `az`; the git-ignored `m11-real-time/.env` holds only endpoint names (a key only as the Troubleshoot fallback). They stop by themselves.
  - Change event streaming is turned on and off in the same lesson (M11-L13), which ends with the Paused check.
  - `es_till` stays published L03–L14; the Activator rule is stopped in the lesson that creates it.
  - A stream in a notebook always has `trigger(availableNow=True)`, a `checkpointLocation` and `toTable("silver.…")` (`notebook-cells.test.ts`).
  - KQL is tested code: a titled `kql` block `m11-real-time/kql/<path>` equals `evaluation/reference/freshmart/m11-real-time/`, or its stage snapshot. Only `.create-merge table`, `.create-or-alter function`/`materialized-view` and `.alter table … policy update`. Check queries filter `run_id`; quote only per-run numbers.
- **Real-time lessons (Plan 12):**
  - Quote only per-`run_id` numbers from `m11-expected.json`.
  - Custom endpoint sources and direct-ingestion destinations have no pause switch: never promise "pause"; stop the sender instead.
  - Change event streaming is turned on and off in the same lesson, with a Paused check.
- **Gen AI lessons (Plan 13):**
  - After any publish of the M05 SQL project, rerun the compatibility level guard in `03-redact.sql` (regex and chunking need level 170).
  - From M12-L07 the learner needs pay-as-you-go (a free trial has no model quota). Deployments `embed` and `chat` are Global Standard capacity 10; code caps rows and answer tokens; M12-L21 deletes and purges the resource.
  - M12-L03 raises the compatibility level to 170 (regular expressions, chunking). Everything lives in `{{SQL_DB}}`, not in the M05 SQL project.
  - Managed identity only: no keys anywhere, `disableLocalAuth=true`; the only `SECRET` is the `resourceid` form.
  - `VECTOR_SEARCH` has no `TOP_N`: use `SELECT TOP (n) WITH APPROXIMATE … ORDER BY distance`. Never `TRUNCATE`.
  - Quote only data-derived numbers (`m12-expected.json`), never ids, distances, recall or timings from a model.
  - T-SQL, PowerShell and `dab-config.json` under `m12-gen-ai/` are tested code (`gen-ai-sql.test.ts`, `lesson-code-sync.test.ts`).
- **Security lessons (Plan 14):**
  - Two windows (SG2): the work user in the normal window changes things; the test user (`{{TEST_USER}}`, a store or depot manager) only checks, in a private window. Every test step names the window and the account, and the work user's view proves nothing.
  - Grants go to groups or roles, never to a person: `[{{MANAGERS_GROUP}}]`, `store_reader`/`depot_reader`, `customer_service`; never `TO PUBLIC`. `security-sql.test.ts` and `warehouse-sql.test.ts` enforce it.
  - Every row rule passes the people who run the pipelines: the warehouse predicate has a `'*'` region row for `<your-work-user>` and compares `USER_NAME()`; every Azure SQL predicate is `WITH SCHEMABINDING` and passes `IS_MEMBER('db_owner') = 1`. A mistyped work user would empty the M09 load, so L08 ends with a "rows I can see = rows in silver" check.
  - Azure SQL counts drift with the learner's own work: quote invariants ("outside North: 0"), not totals. Fabric lessons quote only `m13-expected.json` keys.
  - No passwords or secrets anywhere: no SQL logins, no `PASSWORD`, no app client secret, no storage key (auditing uses the server's managed identity), no exported certificate. Placeholders such as `<your-work-user>`, `<your-test-user>`, `<appId>` and `<tenant-id>` stay literal.
  - Warehouse security scripts continue `m09-warehouse/` from `13-`; Azure SQL, PowerShell and DAB steps live in `m13-security/`; role DAX in `m10-semantic-model/security/`; the DAB config stays `m12-gen-ai/dab/dab-config.json` (M12's final version is the stage `stages/M12-L20/`).
  - After M10-L24 the XMLA endpoint is Read Only: a lesson that edits the model sets it to Read Write first and back to Read Only last (SG8).
- **What M13 leaves behind (Plan 14; M14 onward must respect it):**
  - Publishing the M05 SQL project fails while the schema-bound `sec.fn_store_filter` (SwiftShip: `sec.fn_depot_filter`) exists. Follow the recovery in M13-L18: block the readers, drop the policy and function, publish, rerun `18-row-security.sql`, grant again.
  - Any `ALTER` on warehouse `dim.store` needs `sec.region_policy` dropped first, then `16-row-security.sql` rerun.
  - The lakehouse SQL analytics endpoint is in user's identity access mode (M13-L09).
  - `customer_contacts.sql` can't be rerun after M13-L20/L21.
  - The data API needs a Microsoft Entra token (M13-L24).
  - Members of the model role `Store manager` live in the service: after reopening and publishing the PBIP, check the group is still listed.
  - The XMLA endpoint is Read Only again after M13-L11.
- **CI/CD lessons (Plan 15):**
  - Three databases (CD2): dev `{{SQL_DB}}` is never published to by M14; test `{{SQL_DB_TEST}}` is deployed only by GitHub Actions (`sql-cd.yml`); production `{{SQL_DB_PROD}}` only by Azure Pipelines (`release.yml`, run by hand, `prod` approval) (CD3).
  - One managed identity per environment with federated credentials, no secrets anywhere (CD4): `{{DEPLOY_ID}}` has a user in test only; `{{RELEASE_ID}}` is `db_owner` in prod and read-only in test.
  - Every publish has `/p:BlockOnPossibleDataLoss=true`; `DropObjectsNotInSource` appears only in `drift-check.ps1`, which only reports. Only the read-only tests (`m14-cicd/sql-tests/integration/`) run in production.
  - Unit tests work inside `BEGIN TRAN` … `ROLLBACK`, throw 50100 (50101 for a negative test) and read prices, never assume them.
  - Fabric: never branch out hands-on; from M14-L20 `fabric/` is the model's home; deployments are selective (never the real-time items, the mirrored database or `sm_sales_large`).
  - Workflows, `release.yml`, `CODEOWNERS`, the PR template (`text` fences), SQL tests and scripts are tested code (`cicd.test.ts`, `lesson-code-sync.test.ts`).
- **What M14 leaves behind (Plan 15; M15 onward must respect it):**
  - `fabric/` is the home of workspace items; later model edits go branch, pull request, then **Update all** in the dev workspace.
  - The test and production databases exist and are deployed only by the pipelines.
  - The `vl_sources` active value set is chosen per workspace.
  - The GitHub token Fabric uses expires after 30 days.
  - `sql-cd.yml` runs on every merge that touches `m05-source-db/`, so a later module that changes the project gets a test deployment for free.
  - Never open or publish `m10-semantic-model/sm_sales.pbip` (SwiftShip: `sm_parcels.pbip`) again: it lacks `Average basket` and the M parameters and would overwrite the workspace model. Edit TMDL under `fabric/` on a branch, then **Update all**. This replaces SM4 and the M13 bullet about reopening the PBIP.
  - `sm_sales` (SwiftShip: `sm_parcels`) has the text M parameters `WorkspaceId` and `WarehouseId` (M14-L25), and `dp_sales` / `dp_parcels` have parameter rules on Test and Production: renaming or removing a parameter fails the deployment. Do not strip them from the TMDL.
  - Model changes go through Git **Update all**, not XMLA (P25); set XMLA to Read Write only if Update all errors.
  - A new SQL project object needs a line in `m14-cicd/sql-tests/integration/02-objects-exist.sql`.
  - `drift-check.ps1 -DropsOnly` (release CheckProd) blocks a release that removes an object, and does not catch hand edits in production (P7).
- **Monitoring lessons (Plan 16):**
  - Every break is undone in the same lesson, and a check proves it (Source control shows no change; the KQL function equals M11's; `SELECT @@TRANCOUNT` is 0 in both windows).
  - Concurrency demos roll back: every `UPDATE` sits between `BEGIN TRAN` and `ROLLBACK` and sets a column to itself (only `08-window-a.sql` adds 0.01); never `COMMIT`, never `KILL`. Window files wait under `SET LOCK_TIMEOUT`.
  - Diagnosis runs only in dev `{{SQL_DB}}`; a fix reaches test and production only through the release path (pull request, `sql-cd.yml`, `release.yml`). No hand `ALTER PROCEDURE` or `CREATE INDEX`, no automatic index tuning.
  - Quote nothing from a run: no durations, reads, CU, file counts or Spark job counts. Compare ("fewer", "shorter", "the same"). Only `m15-expected.json` numbers are quoted.
  - The Log Analytics workspace and the diagnostic setting are deleted in the lesson after the one that made them (`11-send-logs.ps1` / `12-stop-logs.ps1`); the Extended Events session is dropped in the lesson that creates it.
  - Table and column names of Log Analytics and workspace monitoring are marked unconfirmed until the real run (Plan 16 Task 2 provisional rulings).
  - M15 code lives in `m15-monitoring/` (sql, scripts, kql, nb_table_health, warehouse) and is tested by `monitoring.test.ts` plus the KQL, notebook, warehouse, PowerShell, CI/CD and code-sync tests.
- **What M15 leaves behind (Plan 16; M16 onward must respect it):**
  - `dbo.usp_top_customers_by_region` (SwiftShip: `usp_late_shipments_by_depot`) is set-based and reached test and production only through the release path (dev `{{SQL_DB}}` keeps the old text; M14 never publishes to dev); its unit test `06-top-customers-same-answer.sql` guards the answer. M05-L15 still shows the old text through `stages/M05-L15/`.
  - `nb_table_health` exists in the dev workspace. `nb_silver_sales_lines` cell 2 no longer counts (M08-L11 shows the old cell through `stages/M08-L11/`).
  - Workspace monitoring collection is off, but its monitoring item and eventhouse exist.
  - `act_job_alerts` exists with its rule stopped.
  - `TillEvents` has an explicit ingestion batching policy at the defaults (5 min, 500, 1024 MB), set by `28-restore-policy.kql`.
  - `m09-warehouse/17-statistics.sql` ran in the dev warehouse (statistics `st_sales_*` on `fact.sales`).
  - The BPA fix is in `fabric/` (hidden `Sales` keys have `isAvailableInMdx: false`); never undo it when editing TMDL.
  - Left on by design: high concurrency for pipelines, `pl_bronze_to_gold` notebooks running side by side (L28), and **Log Eventstream activity** for `es_till`.
- **Never run two site builds at once** (they share `site/dist/`).
- **Write files with the Edit/Write tools (UTF-8).** PowerShell redirection has
  written Windows-1252 bytes into this repo before.

## Model routing (short version)

Use the cheapest model that does the job well. Full table in
`docs/context/model-routing.md`.

| Work | Model | Effort |
|---|---|---|
| Design decisions, writing plans (plan session) | Opus 5.5 | high |
| Running a plan: dispatching, reading reports, commits, progress page (run session) | Sonnet 5.5 | medium |
| Hard debugging, final whole-branch review | Opus 5.5 subagent | high |
| Writing and reviewing lessons, implementing, task reviews, fix waves, mapping exams | Sonnet 5.5 subagents | medium |
| Fetching/extracting docs pages, running builds/tests, searching files, mechanical lint | Haiku 5.5 subagents | low |

Custom agents for this repo live in `.claude/agents/`.

## Repo layout (target)

```
CLAUDE.md                     this file
docs/context/                 user, learner, authoring, model routing context
docs/requirements/            user requirements
docs/superpowers/specs/       design docs
docs/superpowers/plans/       implementation plans
docs/git-journal.md           plain-English log of every Git step we took
.claude/agents/               project subagents (with model per agent)
.github/workflows/            CI: verify.yml runs `npm run verify` on pull requests
site/                         the Astro Starlight website
  src/content/docs/           lessons (Markdown/MDX)
  src/data/exams/             exam skill lists extracted from Microsoft Learn
  src/data/names.ts           default name tokens
  src/components/             interactive lesson components
evaluation/rubrics/           one rubric per lesson (checks + self-check), read by check.py
learner-template/             starter repo structure a learner copies
```

## Commands

```
cd site
npm install              # install dependencies
npm run dev              # local dev server with live reload
npm run build            # production build into site/dist (also checks internal links)
npm run preview          # serve the built site locally
npm test                 # unit tests
npm run test:e2e         # browser smoke tests
npm run check:content    # validate lesson frontmatter and content rules
npm run check:coverage   # every exam skill and Learn module has a status (covered / planned / excluded)
npm run build:rubrics    # compile evaluation/rubrics/*.yml for check.py (run after editing a rubric)
npm run check:rubrics    # fail if the compiled rubrics are stale or invalid
npm run verify           # everything above in order; must exit 0 before merging
```

If the dev server is already running on 4321, run e2e/verify on another port, e.g. `E2E_PORT=4329 npm run verify`.
