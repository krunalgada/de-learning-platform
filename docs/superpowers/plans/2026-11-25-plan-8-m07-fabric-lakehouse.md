# Plan 8 — M07 Fabric Workspace, Lakehouse and Pipelines Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship module M07 in 9 lessons. FreshMart (and then SwiftShip) gets a Fabric workspace and a lakehouse with medallion schemas. The data gets in four ways:
- a shortcut to the M06 landing zone
- pipelines that copy the landing files and the Azure SQL tables into bronze
- an incremental (changes-only) orders load
- schedules, an event trigger, and mirroring of the Azure SQL source

The module covers its 19 exam skills (one moves to M08) and 6 Learn modules.

**Architecture:** There is one small data task: a deterministic "first week of November" increment, so the incremental load has new rows. After that come the rubrics, then the content pipeline from Plan 7 (lesson-author with a shell → lesson-reviewer → verify → commit), then navigation. There is no new check.py code. The Fabric state is SelfCheck plus files the learner commits; online Fabric checks wait for M14 Git integration.

**Tech Stack:**
- Microsoft Fabric (trial capacity): workspace settings, lakehouse with schemas, OneLake shortcuts
- Data Factory pipelines: Copy, Lookup and ForEach activities, dynamic content, schedules
- Activator storage-event triggers
- Mirroring for Azure SQL Database
- The Azure CLI, for the SQL server settings
- Python stdlib (the generator), Vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md` §5.1 (the use cases), §5.2 (the lesson anatomy), §5.4 (M07: DP-700, DP-600). Also:
- `site/src/data/exams/coverage.yml`: every `module: M07` row and its `note:`
- `docs/exam-map/proposed-mapping.md`
- `CLAUDE.md` and `docs/context/content-authoring-guide.md` (the S24 time rule)
- the FreshMart and SwiftShip requirement packs (R1–R7 / R1–R8, N5)
- `docs/handoff/2026-11-25-after-plan-7.md`

## Global Constraints

- **Learning rules.** Every lesson obeys the CLAUDE.md learning rules and authoring guide §9a:
  - a TL;DR, and one action per step
  - "You should now see:" in every `<Step>`
  - Stage 3 inside `<SwiftShip>`, with cleanup first
  - Stage 4 with the "Checked against docs only. Not run on a real laptop." label and "How the exam asks about this"
- **Time (S24).** Stage 1 + Stage 2 must fit 25 minutes or less. The SwiftShip turn is stated on its own line.
- **Name tokens only.** Use `{{WORKSPACE}}` (`ws-{{PROJECT}}-{{ENV}}`), `{{LAKEHOUSE}}` (`lh_{{PROJECT}}`), `{{STORAGE}}`, `{{RG}}`, `{{SQL_SERVER}}`, `{{SQL_DB}}`, `{{REGION}}`, `{{ENV}}`, `{{REPO}}`. Pipeline names are fixed course names: `pl_land_to_bronze`, `pl_sql_full_to_bronze`, `pl_orders_incremental`.
- **Money.**
  - Fabric work runs on the **trial capacity**, which is free for 60 days. Say when the trial ends and what then stops.
  - The Azure SQL free tier pays for each time the database wakes up: any pipeline run, schedule or mirroring that touches it uses free vCore seconds. Every lesson that touches Azure SQL ends with "check the database pauses".
  - Budgets alert; they don't stop spending.
- **Security.** Sign-in is Microsoft Entra only (Organizational account). Never use SQL logins, account keys or SAS tokens.
- **Exams.** Each lesson's frontmatter tags only the skills it really teaches. Coverage moves `planned → covered` in the same commit as the lesson. Follow every `note:`.
- **Rubrics.** ASCII only; hints never list answers; `section` starts with the lesson id. SwiftShip answers live only in `evaluation/reference/swiftship/`.
- **Branch.** Use `feat/m07-fabric-lakehouse` in the main checkout. Ship it through a pull request with a green `verify`; the owner merges. The uncommitted Plan 7 log lines on `main` go into the first commit.

## Rulings made while writing this plan (owner can override)

- **T1 Nine lessons:**

  | Lesson | Topic | Exam skills |
  |---|---|---|
  | L01 | Your Fabric workspace | DP-600 1.2.4 |
  | L02 | Workspace settings tour (Spark, OneLake, domains, data workflows) | DP-700 1.1.1–1.1.4 |
  | L03 | OneLake, choosing a store, the lakehouse with medallion schemas | DP-700 2.2.1 |
  | L04 | A shortcut to the landing zone | DP-600 2.1.2, DP-700 2.2.3 |
  | L05 | Choosing a copy method, plus the first pipeline (landing files → bronze) | DP-600 2.2.1, 2.1.1, 2.2.2; DP-700 2.2.5 |
  | L06 | Azure SQL → bronze, full load | DP-700 2.1.1, full part |
  | L07 | Changes-only load with a watermark and dynamic content | DP-700 2.1.1, 1.4.3 |
  | L08 | Schedules, an event trigger, choosing an orchestration tool | DP-600 2.2.4; DP-700 1.4.2, 1.4.1 |
  | L09 | Mirroring the FreshMart database | DP-700 2.2.4 |

  A writer who can't fit 25 minutes stops and proposes a split (S24), and the controller rules on it.
- **T2 One lakehouse per company.**
  - The lakehouse is `{{LAKEHOUSE}}`, with lakehouse schemas on (the Fabric default) and schemas `bronze`, `silver`, `gold`.
  - M07 fills `bronze` only; silver comes in M08 and gold in M09.
  - The landing shortcut sits under **Files** as `landing`.
  - Bronze table names are the source names, for example `bronze.orders` and `bronze.supplier_price_lists`.
- **T3 Fabric to Azure SQL.**
  - L06 turns on **"Allow Azure services and resources to access this server"** on `{{SQL_SERVER}}`. This adds the rule `0.0.0.0–0.0.0.0`; it is not a client-IP range.
  - Explain plainly that any Azure service can now *reach* the server, but every sign-in still needs Entra. M13 replaces this with private networking.
  - The M05-L03 online check (no rule ending at 255.255.255.255) still passes.
- **T4 Pipeline sign-in** uses the learner's **Organizational account**. A workspace identity is mentioned as the production choice and comes back in M13.
- **T5 Incremental load.** The watermark is `orders.order_ts` (SwiftShip: `shipments.booked_ts`).
  - A Lookup reads the newest value already in `bronze.orders` (through the lakehouse SQL analytics endpoint; the writer confirms the exact supported way on Learn).
  - A Copy with a query `WHERE order_ts > '@{...}'` appends only the newer rows.
  - The learner runs the Task 1 increment script on Azure SQL, then reruns the pipeline and sees only the new rows arrive.
  - Copy job's built-in incremental mode is the Compare alternative.
- **T6 DP-600 2.2.3** (stored procedures, notebooks and dataflows as pipeline steps) **moves to M08**: notebook and dataflow steps go there, and the stored-procedure step comes in M09 once a warehouse exists. Writing a log into the *source* database would be bad practice. Update `coverage.yml` in Task 2.
- **T7 Schedules and the free tier.**
  - L08 creates a schedule with an **end date the same day** and then turns it off.
  - The event trigger fires on files arriving in `{{STORAGE}}/landing` (Azure Blob Storage events) and runs `pl_land_to_bronze`, which doesn't touch Azure SQL.
  - The lesson ends by **stopping the Activator rule and deleting the eventstream**, so the trial capacity isn't drained.
  - The Event Grid cost is stated as tiny.
- **T8 Mirroring** (L09) is hands-on and time-boxed:
  - turn on the server's system-assigned managed identity
  - mirror the five FreshMart tables
  - query one in the SQL analytics endpoint
  - **Stop replication** at the end, and check the database pauses

  Explain that mirroring compute is free in Fabric but reading changes keeps Azure SQL busy, using free vCore seconds. If the free limit runs out, the database pauses until next month and *nothing is billed*.
- **T9 Domains (DP-700 1.1.2).**
  - Hands-on if the learner is a Fabric admin in their own tenant: create a domain `FreshMart` and assign the workspace.
  - Otherwise read-only, with a clear "why".
  - Data workflows (Apache Airflow job, 1.1.4) are read-only, per the coverage note.
- **T10 Evidence in the SwiftShip repo.** The learner commits short Markdown notes and the pipeline JSON (from the pipeline's JSON view, if Learn confirms it exists) under `m07-lakehouse/`. `check.py` checks they exist. Everything in Fabric is SelfCheck. Online Fabric checks are deferred to M14, where Git integration puts item definitions in the repo.
- **T11 SwiftShip gets its own workspace** `{{WORKSPACE}}` and lakehouse `{{LAKEHOUSE}}` (they resolve to `ws-ss-dev` and `lh_ss` inside `<SwiftShip>`), on the same trial capacity.
- **T12 The real run** gets a **Part D**: M07-L01–L09, after Parts A and C.

## Review Focus

- **The free-tier database never pausing,** because of a schedule, mirroring or a pipeline left running. Every lesson that touches Azure SQL ends with a "check it pauses" step quoting the real status text. L08 and L09 have explicit turn-off steps. Lesson-reviewer checks for this in Tasks 8–11.
- **Fabric can't reach Azure SQL** (a firewall error mentioning the client IP). L06's Troubleshoot names the "Allow Azure services" setting and the exact error wording from Learn (Task 8).
- **The incremental load re-copying everything, or copying nothing,** because the timezone or format of the watermark doesn't match. The lesson shows the watermark value, and the rerun's row count must equal the increment's row count (Task 1 publishes that count, and Task 9 quotes it).
- **The trial expired, or the workspace isn't on the trial capacity** ("upgrade to Fabric" banners). L01 checks the license mode, and every lesson has a Troubleshoot box pointing back to L01 (Task 3).
- **A learner with different names.** Lessons use tokens only, and the content check's hard-coded-name rule is extended to `ws-fm`, `ws-ss`, `lh_fm`, `lh_ss` in M07 files (Task 2).

---

### Task 1: The November increment for the incremental load

Model: Sonnet 5.5 implementer.

**Files:**
- Modify `site/public/datasets/generate_data.py` and `site/tests/unit/datasets.test.ts`.
- Create the generated files:
  - `site/public/datasets/freshmart/sql/increments/orders_2026-11-w1.sql`
  - `site/public/datasets/freshmart/sql/increments/order_lines_2026-11-w1.sql`
  - `site/public/datasets/swiftship/sql/increments/shipments_2026-11-w1.sql`
  - `site/public/datasets/swiftship/sql/increments/parcels_2026-11-w1.sql`
  - `site/public/datasets/increments.json`: `{ "freshmart": { "orders": N, "order_lines": M }, "swiftship": { "shipments": N2, "parcels": M2 } }`

**Interfaces — Produces:**
- FreshMart orders continue the ids from 2001 and SwiftShip shipments from 1501.
- Every timestamp is between `2026-11-01T00:00:00` and `2026-11-07T23:59:59`, after every existing `order_ts` / `booked_ts`.
- Foreign keys point at existing stores, products, customers and routes. Walk-in orders (`customer_id` blank) keep about the existing 30 % share.
- The insert format is the same as the existing `sql/*.sql` (at most 1,000 rows per `VALUES`).
- About 200 orders and 150 shipments. The exact counts go in `increments.json`; lessons quote them from there.

- [ ] **Step 1: Failing tests** in `datasets.test.ts`:
  - The four files exist, and their row counts equal `increments.json`.
  - The ids are contiguous from 2001 / 1501.
  - Every timestamp is inside the first week of November and greater than the max in `orders.csv` / `shipments.csv`.
  - Every `order_lines.order_id` / `parcels.shipment_id` exists in the increment.
  - **Existing files stay byte-identical.** Use a separate `random.Random(SEED + 1)` stream for the increment, so the existing determinism test still passes.
  - A second generator run gives identical increment files.
- [ ] **Step 2: See them fail, implement, see them pass.** Run `cd site && npx vitest run tests/unit/datasets.test.ts`.
- [ ] **Step 3: Commit** `feat(data): first-week-of-November increment for the M07 incremental load`. Include the Plan 7 log lines that are uncommitted on `main` (`docs/git-journal.md`, `docs/status/progress-data.js`, `CLAUDE.md`), in a separate first commit `docs: log the Plan 7 merge`.

### Task 2: Coverage move, name rule, rubrics and samples

Model: Sonnet 5.5 implementer.

**Files:**
- Modify `site/src/data/exams/coverage.yml`. Set `'DP-600:2.2.3'` to `{ status: planned, module: M08, note: "Moved from M07 (Plan 8 T6): teach notebook and dataflow activities as pipeline steps in M08; add the stored-procedure step in M09 once the warehouse exists." }`.
- Modify `site/scripts/check-content.mjs` and its test: flag literal `ws-fm`, `ws-ss`, `lh_fm` and `lh_ss` (and their test/prod variants) in M07+ lesson files.
- Create `evaluation/rubrics/M07-L01.yml` … `M07-L09.yml` and `evaluation/reference/swiftship/m07-lakehouse/` (the answer notes the good sample copies).
- Extend the sample generator and `site/tests/unit/samples.test.ts` with the 9 ids.

**Checks (file_exists only, plus SelfCheck), path `m07-lakehouse/…`:**

| Lesson | File |
|---|---|
| L01 | `workspace.md` (name, license mode, capacity) |
| L02 | `workspace-settings.md` (what each setting does and its value) |
| L03 | `store-choice.md` (lakehouse vs warehouse vs eventhouse for SwiftShip, with reasons) |
| L04 | none (SelfCheck only) |
| L05 | `copy-method-choice.md`, plus `pl_land_to_bronze.json` |
| L06 | `pl_sql_full_to_bronze.json` |
| L07 | `pl_shipments_incremental.json` (SwiftShip name) |
| L08 | `orchestration-choice.md` |
| L09 | none (SelfCheck only) |

If the Task 5 writer finds no way to export pipeline JSON, the controller rules on replacing the `.json` checks with `.md` notes.

- [ ] **Step 1:** Write the content-rule test, see it fail, implement it, see it pass.
- [ ] **Step 2:** Write the rubrics and the reference notes, then run `npm run build:rubrics && npm run check:rubrics`. Run `npx vitest run tests/unit/samples.test.ts tests/unit/rubrics.test.ts tests/unit/check-content.test.ts` → pass.
- [ ] **Step 3:** Run `npm run check:coverage`. Commit `feat(eval): M07 rubrics and samples; DP-600 2.2.3 moves to M08; Fabric name rule`.

## Lesson tasks (3–11)

Each lesson task follows the same steps (the Plan 7 pipeline):
1. lesson-author writes the lesson and runs its own fast checks.
2. The controller adds the glossary entries.
3. lesson-reviewer gives a PASS.
4. Coverage moves `planned → covered` for the lesson's skills and Learn modules.
5. `verify` runs once after each batch of lessons.
6. Commit one lesson per commit.

The shared writer brief is `.superpowers/sdd/2026-11-25-plan-8-m07-fabric-lakehouse/lesson-common-brief.md`, copied from Plan 7's brief with an M07 section. Writers verify every Fabric UI label against Learn and say "labels may differ slightly; match by meaning". Writers run two at a time, on lessons that don't depend on each other's wording.

| Task | Lesson | Must teach (FreshMart, Stage 1) | SwiftShip Stage 3 | Exam skills / Learn modules → covered |
|---|---|---|---|---|
| 3 | M07-L01 Your Fabric workspace | Check the trial (and its end date); create `{{WORKSPACE}}`; License mode = Trial and what the other modes mean; what a capacity is (link M04-L04) | `ws-ss-…` workspace + `workspace.md` | DP-600 1.2.4; introduction-end-analytics-use-microsoft-fabric |
| 4 | M07-L02 Workspace settings tour | Spark settings (starter pool, runtime; change one safe setting and say why); OneLake settings; domains (T9); data workflows read-only (1.1.4 note) | SwiftShip settings notes | DP-700 1.1.1, 1.1.2, 1.1.3, 1.1.4 (read-only) |
| 5 | M07-L03 OneLake and your lakehouse | OneLake = one lake per tenant; a Compare of lakehouse vs warehouse vs eventhouse vs SQL database; create `{{LAKEHOUSE}}` with schemas `bronze`/`silver`/`gold`; a Flow of the medallion layers on FreshMart order 1042 | `lh_ss` + schemas + `store-choice.md` | DP-700 2.2.1; discover-data-onelake, get-started-lakehouses, choose-data-store-fabric, describe-medallion-architecture |
| 6 | M07-L04 A shortcut to your landing zone | Files → New shortcut → ADLS Gen2 → DFS URL `https://{{STORAGE}}.dfs.core.windows.net`, Organizational account, pick `landing`; see the files without copying; delete-the-shortcut-keeps-the-data demo; Stage 4 says this is the payoff of M06's exam note | SwiftShip shortcut to its own `landing` | DP-600 2.1.2, DP-700 2.2.3 |
| 7 | M07-L05 Your first pipeline: landing files to bronze | A Compare of copy methods (shortcut, pipeline Copy activity, Copy job, Dataflow Gen2, notebook, mirroring): when each fits; build `pl_land_to_bronze`: Copy from `Files/landing/supplier_price_lists` → `bronze.supplier_price_lists` (+ promotions JSON), run, check the row counts; save the pipeline JSON | `pl_land_to_bronze` for rate cards + fuel surcharges | DP-600 2.2.1, 2.1.1, 2.2.2; DP-700 2.2.5; use-data-factory-pipelines-fabric |
| 8 | M07-L06 Azure SQL to bronze: full load | Turn on "Allow Azure services" (T3); the Azure SQL connection with Organizational account; copy the 5 FreshMart tables to `bronze.*` (Copy assistant multi-table or ForEach), Overwrite; row counts equal M05-L10; check the DB pauses | SwiftShip 5 tables | DP-700 2.1.1 (full) |
| 9 | M07-L07 Only the new orders: incremental load | Watermark idea (Flow); `pl_orders_incremental`: Lookup max `order_ts` from `bronze.orders` → Copy with a dynamic `WHERE` → Append; parameters and dynamic content `@{activity(...).output...}`; run the Task 1 increment in Azure SQL; rerun → exactly the `increments.json` count; Copy job incremental as the alternative | `pl_shipments_incremental` on `booked_ts` | DP-700 2.1.1, 1.4.3 |
| 10 | M07-L08 Run on a timetable or when a file lands | A Compare of orchestration tools (pipeline vs notebook vs Airflow) → DP-700 1.4.1; a schedule on `pl_orders_incremental` with an end date today, then turn it off (T7); an event trigger: new file in `{{STORAGE}}/landing/promotions` → runs `pl_land_to_bronze`; test by uploading a renamed promotions file with the M06 script; then stop the rule and delete the eventstream | SwiftShip schedule + event trigger on `fuel_surcharges` + turn-offs | DP-600 2.2.4; DP-700 1.4.2, 1.4.1 |
| 11 | M07-L09 Mirroring the FreshMart database | Turn on the server's managed identity (`az sql server update --assign-identity` or the portal; verify on Learn); New item → Mirrored Azure SQL Database → Organizational account → pick the 5 tables; watch replication; query `orders` in the SQL analytics endpoint; insert one test order in Azure SQL and see it arrive; **Stop replication**; check the DB pauses; Stage 4 compares mirroring with pipeline copies | Mirror SwiftShip, then stop it | DP-700 2.2.4 |

### Task 12: Navigation and finish

- [ ] Add the sidebar entry 'M07 — Fabric lakehouse and pipelines' in `site/astro.config.mjs` and a start-here route step 8. In e2e `overview.spec.ts`: M07 count = 9, and the "not written yet" check moves to M08.
- [ ] Update `docs/status/progress-data.js` after every task. Add the real-run **Part D** to the todo list.
- [ ] Opus whole-branch review, one fix wave, then `E2E_PORT=4329 npm run verify` → exit 0.
- [ ] Execution record, then update CLAUDE.md status, a new handoff note `docs/handoff/<date>-after-plan-8.md`, the Git journal and memory.
- [ ] Push the branch and open the PR (owner's go). After the owner merges: `git switch main && git pull`, `git branch -d feat/m07-fabric-lakehouse`.

## Rulings made during execution (owner can override)

- **T13 M07 has 12 lessons, not 9** (S24: split, don't stretch). There were three time splits, and the final map is:

  | Lesson | Topic | Exam skills |
  |---|---|---|
  | L01 | Workspace | DP-600 1.2.4 |
  | L02 | Settings tour | DP-700 1.1.1–1.1.4 |
  | L03 | Lakehouse | DP-700 2.2.1 |
  | L04 | Shortcut | DP-600 2.1.2, DP-700 2.2.3 |
  | L05 | First pipeline | DP-600 2.2.1, 2.1.1, 2.2.2; DP-700 2.2.5 |
  | L06 | Let Fabric reach Azure SQL | none |
  | L07 | Full load | DP-700 2.1.1 |
  | L08 | Incremental load | DP-700 2.1.1, 1.4.3 |
  | L09 | Run on a timetable | DP-700 1.4.1, 1.4.2; DP-600 2.2.4 |
  | L10 | Run when a file lands | DP-700 1.4.2; DP-600 2.2.4 |
  | L11 | Mirroring setup | DP-700 2.2.4 |
  | L12 | Test and stop the mirror | DP-700 2.2.4 |

- **T14 Pipelines read the landing files through an ADLS Gen2 connection**, not the container-root shortcut. Learn says Copy doesn't work on a shortcut that points straight at a container. The shortcut stays as the exam skill.
- **T15 Pipeline evidence is a Markdown note** (activities, settings, row counts), because Learn documents no UI way to export a pipeline's JSON. The real JSON comes with Git integration in M14.
- **T16 The increment uses `random.Random(SEED + 2)`.** SEED + 1 is already SwiftShip's stream.
- **T17 L08 loads only orders in Stage 1.** The order lines are an optional Stage 4 path, and M08 starts by checking `bronze.order_lines` = 5790.
- **T18 Mirroring is split into L11 (set up) and L12 (test and stop).** L11 ends with "do L12 today, or Stop replication now".
- **T19 The L12 later check** happens 20 minutes after Stop replication, outside `estMinutes`. If the database stays Online, the fallback is to delete the mirror, then run `sp_change_feed_disable_db`.
- **T20 Self-check examples stay FreshMart** (S12), even in SwiftShip-titled rubrics.

## Execution record (2026-11-25)
- **Built:**
  - 12 M07 lessons, each with a lesson-reviewer PASS after 1–3 fix rounds
  - the November increment data
  - 12 rubrics with samples
  - the Fabric name content rule
  - about 40 glossary terms
  - Flow and Compare data
  - navigation
- **Coverage:** 18 skills and 6 Learn modules, 39/179 in total. DP-600 2.2.3 moved to M08.
- **Reviews:** the Opus whole-branch review found 1 Critical issue (the L12 SwiftShip cleanup would have deleted a real November shipment) and 6 Important ones. All were fixed in one wave and re-reviewed. One residual is parked: the SwiftShip guard assumes the increment was loaded.
- **Interruptions:** two usage-limit stops and one network outage. Every agent was resumed, and nothing was lost.
- **Not done:** the owner's real run, Part D.
- **Deferred minor fixes:** see the handoff note.
