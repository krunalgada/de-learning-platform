# Plan 16 — M15 Monitoring and optimisation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship module M15 in 31 lessons. FreshMart (then SwiftShip) meets a new requirement, R16 (SwiftShip R17): "the data team hears about a failed load within minutes, can find and fix the cause, and keeps the slow parts fast enough". The learner:
- tunes the Azure SQL source:
  - checks that the database size fits the work
  - reads an execution plan
  - finds slow queries with DMVs and Query Store
  - rewrites FreshMart's slowest procedure, proves it returns the same answer, and ships it through the M14 release path
- learns isolation levels, then causes, finds and ends **blocking** and a **deadlock**, all inside rolled-back transactions
- sends the database's logs to **Log Analytics** with an Azure Monitor **diagnostic setting**, reads them with KQL, and switches them off
- watches Fabric with the **Monitor hub**, the refresh histories, **workspace monitoring** and an **Activator job alert**
- breaks and fixes one pipeline, one notebook, one dataflow, the eventstream and the eventhouse, each on purpose, and puts each back exactly as it was
- tunes Delta files (OPTIMIZE, V-Order, VACUUM), a notebook, a dataflow, the pipeline, the warehouse and the real-time path
- finds slow report visuals with Performance analyzer and DAX Studio, and fixes one Best Practice Analyzer finding in the model through a pull request.

The module covers the 24 skills planned for M15 and 3 Learn modules:
- DP-600: 2.4.1–2.4.3, 3.2.1, 3.2.3
- DP-700: 3.1.1–3.1.4, 3.2.1–3.2.5, 3.3.1–3.3.4, 3.3.6
- DP-800: 2.2.1–2.2.4, 2.4.6

The total becomes **169 of 179**, and 228 lessons.

**Architecture:**
- **Task 1 (numbers, simulator, requirements):**
  - The till and GPS simulators gain `--scenario bad`.
  - `m15_expected.py` writes the few numbers lessons quote (bad events per seed, fixed test inputs).
  - The requirement packs gain R16/R17.
- **Task 2 (tested code):** every script the learner runs becomes tested code under `m15-monitoring/`. That covers:
  - Azure SQL diagnosis and concurrency scripts
  - Log Analytics and diagnostic-setting PowerShell
  - KQL for Log Analytics, workspace monitoring and the eventhouse
  - table-health notebook cells
  - warehouse scripts
  - the rewritten procedure and its unit test in the M05 project
  - one TMDL fix
  
  A new lint `monitoring.test.ts` checks them, together with the existing KQL, notebook, warehouse, PowerShell, CI/CD and code-sync tests. `check.py` needs no new kind. There is one new name token.
- **Task 3:** rubrics, SwiftShip answers, samples.
- **Lessons:** the Plan 15 content pipeline (lesson-author → lesson-reviewer → commit), two at a time.
- **Finish:** navigation, the Opus branch review and the PR.

Nothing runs against Azure, Fabric or Power BI in this repo's CI. Lessons quote numbers only from `m15-expected.json`. They never quote durations, reads, CU, file counts or sizes: they describe them as "fewer", "shorter" or "the same".

**Tech Stack:**
- Azure SQL Database free tier:
  - execution plans in the VS Code MSSQL extension, `SET STATISTICS IO/TIME`
  - DMVs, Query Store and Query Performance Insight
  - Extended Events (ring buffer)
  - isolation levels (RCSI is on by default; optimized locking is always on)
- Azure Monitor: a Log Analytics workspace, diagnostic settings, KQL. Azure CLI and PowerShell 5.1/7.
- Fabric:
  - Monitor hub and job alerts
  - workspace monitoring (preview), plus Real-Time hub **Job events** with Activator
  - eventstream Data insights and Runtime logs, eventhouse `.show ingestion failures`
  - lakehouse table maintenance; Spark run details and the Spark UI
  - Dataflow Gen2 refresh history and staging
  - pipeline run history and session sharing (high concurrency)
  - warehouse DMVs, `queryinsights`, statistics
  - the Fabric Capacity Metrics app
- Power BI: Performance analyzer (web), DAX Studio (M10-L14), Tabular Editor 2 Best Practice Analyzer with Microsoft's `BPARules.json`, TMDL under `fabric/`.
- Vitest, Playwright, Python 3 stdlib.

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md`:
- §5.4 M15 row: "Monitoring and optimisation", DP-700, DP-800
- §5.3 reporting cycle "… → publish → monitor"

Also:
- `site/src/data/exams/coverage.yml`: every `module: M15` row (24 skills; Learn modules `monitor-fabric-items`, `monitor-fabric-data-warehouse`, `optimize-database-performance`).
- `docs/exam-map/proposed-mapping.md` (owner-approved): M15 = 5 + 14 + 5 skills, all hands-on. 3.2.3 "use Tabular Editor to find unused columns" is a suggestion, not a rule (MO14).
- `docs/handoff/2026-12-15-after-plan-15.md` ("State later modules rely on").
- CLAUDE.md:
  - "What M13 leaves behind" and "What M14 leaves behind"
  - Fabric lesson rules (nothing left running; Paused check)
  - real-time rules (no pause switch on custom endpoints; stop the sender)
- `docs/context/content-authoring-guide.md` (S24 time rule, §9a); learning rule 8.

**Learn pages read for this plan (2026-12-15):**
- **Fabric monitoring and alerts**
  - "Monitor activities in Microsoft Fabric": Monitor hub; Activator responds to Fabric job events.
  - "Set up job alerts in the Monitor hub (preview)":
    - **Schedule failure emails** are free but cover scheduled runs only.
    - **Activator-based alerts** need workspace monitoring.
    - Recipients must be Entra users or groups.
  - "Set alerts on Job events in Real-Time hub": **Real-Time → Fabric events → Job events → Set alert**.
  - "What is workspace monitoring (preview)":
    - It is a monitoring item with an eventhouse, and collection is off when the item is created.
    - There is no backfill. Retention is 30 days. It uses capacity.
    - The tables include pipeline, Dataflow Gen2, semantic model, warehouse, eventstream and eventhouse logs.
  - "Eventhouse monitoring": **Monitoring → + Eventhouse**.
  - "Eventstream workspace monitoring":
    - It needs the tenant setting **Workspace admins can turn on monitoring for their workspaces**.
    - **Log Eventstream activity** must be on for each existing eventstream.
    - Tables: `EventStreamErrorMetrics`, `EventStreamDiagnosticLogs`.
  - "Monitor the status and performance of an eventstream": **Data insights** (data conversion and deserialization errors) and **Runtime logs** for event-processing destinations.
- **Dataflow and warehouse monitoring**
  - "View refresh history and monitor your dataflows": per-table drill-down and the workspace **Status** column.
  - "Monitor a Microsoft Fabric data warehouse" (module):
    - the Capacity Metrics app
    - DMVs `sys.dm_exec_connections`, `sessions` and `requests`
    - `queryinsights.exec_requests_history`, `long_running_queries`, `frequently_run_queries`
    - query labels `OPTION (LABEL = '…')`
  - "Install the Microsoft Fabric capacity metrics app": needs capacity admin (the trial starter is admin) and a Power BI licence (Pro, PPU or the individual trial).
- **Delta tables**
  - "Run Delta table maintenance in lakehouse", "Delta table maintenance", "Optimize Delta Lake tables with V-order":
    - **Maintenance** dialog; `OPTIMIZE … VORDER`, `ZORDER BY`
    - `VACUUM` refuses retention under 7 days by default
    - `DESCRIBE DETAIL`, `DESCRIBE HISTORY`
  - "Spark monitoring and performance optimization best practices": V-Order is **off by default on new workspaces**; auto compaction; adaptive target file size.
- **Power BI**
  - "Use Performance Analyzer": in the web it is under **Edit → View → Performance analyzer**.
  - Best Practice Analyzer: Microsoft's rules on GitHub (`microsoft/Analysis-Services/BestPracticeRules`), run in Tabular Editor.
- **Azure SQL**
  - "Optimize database performance" (module): service and compute tiers, isolation levels, execution plans and DMVs, Query Store and Query Performance Insight, blocking and deadlocks.
  - "Analyze and prevent deadlocks in Azure SQL Database":
    - XEvents session `sqlserver.database_xml_deadlock_report` to `package0.ring_buffer`
    - **optimized locking is always on**, so deadlocks are rarer but can still happen
    - RCSI is on by default
    - error 1205
    - the lowest-risk prevention is index tuning
  - "Configure streaming export of diagnostic telemetry":
    - categories `QueryStoreRuntimeStatistics`, `QueryStoreWaitStatistics`, `Errors`, `DatabaseWaitStatistics`, `Timeouts`, `Blocks`, `Deadlocks`, `AutomaticTuning`, `SQLInsights`, and the `Basic` metric
    - destinations: storage, event hub, Log Analytics

## Global Constraints

- **Learning rules.** Every lesson obeys the CLAUDE.md learning rules and authoring guide §9a:
  - a TL;DR, one action per step, and "You should now see:" in every `<Step>`
  - Stage 3 inside `<SwiftShip>`, with cleanup first
  - Stage 4 with the "Checked against docs only. Not run on a real laptop." label and "How the exam asks about this"
- **Time (S24).** Stage 1 + Stage 2 fit 25 minutes or less, and the SwiftShip turn is stated on its own line.
  - Aim for 9–11 one-action steps.
  - Waits are stated separately:
    - a pipeline run (5–15 minutes for `pl_bronze_to_gold`)
    - a tenant setting (up to 15 minutes)
    - Log Analytics data arriving (5–15 minutes)
    - a database waking (about a minute)
  - A writer who can't fit stops and proposes a split; the run session rules on it as a provisional ruling.
- **Every break is undone in the same lesson.** A lesson that breaks something on purpose ends with it exactly as before, and a check proves it:
  - **Pipeline, notebook or dataflow:** **Source control** shows no change for the item.
  - **KQL function:** it equals the M11 reference again.
  - **Transaction:** no open transaction is left in either query window (`SELECT @@TRANCOUNT` = 0 in both).
- **Nothing left running (Plan 8 rule).** Whatever a lesson turns on is turned off in the same lesson, or the lesson says which later lesson turns it off. L31 checks all of it again. That covers:
  - the XEvents session (dropped in L10)
  - the diagnostic setting and Log Analytics workspace (deleted in L12)
  - workspace monitoring collection (L15 → turned off in L31)
  - the Activator job alert (L16 → stopped in L17)
  - the `till_lakehouse` destination (activated and deactivated in L20)
  - the simulators (they stop by themselves)
  
  Every lesson that wakes a database ends with the M05 Paused check.
- **Rule 8 holds literally.**
  - **Azure SQL:** the only change to `{{SQL_DB_TEST}}` and `{{SQL_DB_PROD}}` is the L07 procedure change, through pull request → `sql-cd.yml` → `release.yml` with the `prod` approval. Diagnosis, demos and experiments run in **dev** `{{SQL_DB}}` only. No `ALTER PROCEDURE` or `CREATE INDEX` is run by hand anywhere.
  - **Fabric:** tuning and breaks happen in the dev workspace `{{WORKSPACE}}` only.
    - UI-built items are committed from the workspace (CD13).
    - TMDL changes go branch → pull request → **Update all** (M14).
    - Nothing is deployed to test or production in M15 (MO11).
- **Concurrency demos never change data.**
  - Every `UPDATE` in `m15-monitoring/sql/` sits between `BEGIN TRAN` and `ROLLBACK` in the same file, and no file contains `COMMIT`.
  - The deadlock and blocking demos use no-op updates (`SET unit_price = unit_price`).
  - Only the isolation lesson changes a value, by `+ 0.01`, and rolls it back.
  - The demos never use `KILL`; the blocker is ended by `ROLLBACK` in its own window. Stage 4 explains `KILL`.
- **New ideas, taught in place**, the first time they appear, with this lesson's data:

  | Lesson | New ideas |
  |---|---|
  | L01 | monitoring, baseline, alert, service level |
  | L02 | service tier, compute tier, vCore, DTU, resource limit |
  | L03 | execution plan, operator, logical read, index seek and scan, key lookup |
  | L04 | DMV, plan cache, missing index suggestion |
  | L05 | Query Store, plan regression, forced plan, automatic tuning |
  | L08 | isolation level, row versioning, RCSI, snapshot isolation, optimized locking |
  | L09 | lock, blocking, blocking chain |
  | L10 | deadlock, deadlock victim, Extended Events |
  | L11 | Azure Monitor, diagnostic setting, Log Analytics workspace, resource log, metric |
  | L13 | Monitor hub, activity run |
  | L15 | workspace monitoring, monitoring eventhouse |
  | L16 | job event |
  | L17 | rerun from failed activity |
  | L18 | Spark application, driver log |
  | L20 | data conversion error, deserialization error |
  | L21 | ingestion failure |
  | L22 | small files, compaction, V-Order, VACUUM, retention |
  | L23 | Spark job, stage, action |
  | L24 | staging, query folding |
  | L25 | session sharing (high concurrency) |
  | L26 | capacity unit, smoothing, throttling, query insights, query label |
  | L27 | statistics |
  | L28 | ingestion batching, caching policy |
  | L29 | Performance analyzer, storage engine and formula engine (recap) |
  | L30 | Best Practice Analyzer |

  KQL gets a short recap in L12 (Log Analytics uses the same language as M11's eventhouse); no new language track.
- **Name tokens.**
  - Use `{{RG}}`, `{{SQL_SERVER}}`, `{{SQL_DB}}`, `{{SQL_DB_TEST}}`, `{{SQL_DB_PROD}}`, `{{WORKSPACE}}`, `{{LAKEHOUSE}}`, `{{WAREHOUSE}}`, `{{EVENTHOUSE}}`, `{{REPO}}`, and the new `{{LOG_WORKSPACE}}` (MO6).
  - Placeholders stay literal: `<your-work-user>`, `<subscription-id>`, and `<session id>` (read, never typed into code).
- **Money (N1).**
  - M15 creates one billable thing: a Log Analytics workspace with a diagnostic setting for about one hour. Log Analytics includes 5 GB of free ingestion a month per billing account; the lesson sends a few megabytes, then deletes both.
  - Everything else is free: the Fabric trial, workspace monitoring and Activator on the trial capacity, the Capacity Metrics app (with a Power BI licence), XEvents, Query Store, and the free databases.
  - The two releases in L07 use the Azure DevOps free tier (CD16 applies: a learner without pay-as-you-go stops at the test database).
- **Security (N2).**
  - No key, token or password in any file or log.
  - No `az monitor log-analytics workspace get-shared-keys`; no storage keys.
  - The diagnostic setting sends to the workspace by resource id.
  - Alert recipients are typed only into Fabric's form.
- **Script rules.**
  - Reference files follow the learner repo layout:
    - `m15-monitoring/` for everything new
    - `m05-source-db/` for the rewritten procedure
    - `m14-cicd/sql-tests/unit/` for its test
    - `m09-warehouse/` for warehouse changes, continuing at `17-`
    - TMDL under the reference model (MO14)
  - Every script is safe to run twice. Never `TRUNCATE`, never `DROP TABLE`.
- **Exams.** Tag only what a lesson really teaches. Coverage moves `planned → covered` in the same commit as the lesson; a Learn module moves with the lesson named in MO1.
- **Rubrics.** ASCII only; hints never list answers; `section` starts with the lesson id. SwiftShip answers live only in `evaluation/reference/swiftship/`.
- **Branch.** `feat/m15-monitoring` (the plan commit is its first commit). Push after every lesson batch. Ship through a pull request with a green `verify`; the owner merges.
- **Session rules.** A new **Sonnet 5.5 / medium run session** executes this plan.
  - Judgement calls are provisional rulings (P1, P2, …) in the execution record; the `branch-reviewer` (Opus) confirms them.
  - Start a fresh run session at a batch boundary once context passes ~200k tokens.

## Rulings made while writing this plan (owner can override)

- **MO1 Thirty-one lessons**, smallest logical lessons, split in advance where Plan 15 had to split later.
  - **Order:** Azure SQL first (L02–L12), then Fabric (L13–L30). A learner whose Fabric trial has ended can still do L01–L12.
  - **Phases:** each Fabric part goes watch → fix → tune.
  - **Learn modules:** each moves to `covered` with the lesson in the table.

  | Lesson | Topic | Exam skills | Learn module | Where am I |
  |---|---|---|---|---|
  | L01 | Monitoring and tuning for FreshMart: R16, what to watch, the baseline | — | — | `requirements` |
  | L02 | Is the database the right size? | DP-800 2.2.1 | — | `azure-sql` |
  | L03 | Read an execution plan | DP-800 2.2.3 | — | `azure-sql` |
  | L04 | Find the slow queries with DMVs | DP-800 2.2.3 | — | `azure-sql` |
  | L05 | Query Store and Query Performance Insight | DP-800 2.2.3 | — | `azure-sql` |
  | L06 | Rewrite the slow procedure and prove the answer | DP-800 2.2.3 | — | `azure-sql` |
  | L07 | Ship the faster procedure to test and production | DP-800 2.2.3 | — | `git-repo` |
  | L08 | Isolation levels and row versions | DP-800 2.2.2 | — | `azure-sql` |
  | L09 | Find and end blocking | DP-800 2.2.4 | — | `azure-sql` |
  | L10 | Catch a deadlock | DP-800 2.2.4 | optimize-database-performance | `azure-sql` |
  | L11 | Send the database's logs to Log Analytics | DP-800 2.4.6 | — | `azure-foundations` |
  | L12 | Read the logs with KQL, then switch them off | DP-800 2.4.6 | — | `azure-foundations` |
  | L13 | The Monitor hub: one full run, end to end | DP-700 3.1.1, 3.1.2 | — | `lakehouse-silver` |
  | L14 | Watch the semantic model refreshes | DP-700 3.1.3 | — | `semantic-model` |
  | L15 | Workspace monitoring with KQL | DP-700 3.1.1, 3.1.2, 3.1.3 | — | `eventhouse` |
  | L16 | An alert when a job fails | DP-700 3.1.4 | monitor-fabric-items | `lakehouse-gold` |
  | L17 | Fix a failing pipeline | DP-700 3.2.1, 3.1.4 | — | `lakehouse-gold` |
  | L18 | Fix a failing notebook | DP-700 3.2.3 | — | `lakehouse-silver` |
  | L19 | Fix a failing dataflow | DP-700 3.2.2 | — | `lakehouse-silver` |
  | L20 | Eventstream problems | DP-700 3.2.5 | — | `eventhouse` |
  | L21 | Eventhouse problems | DP-700 3.2.4 | — | `eventhouse` |
  | L22 | Delta file sizes: compact, V-Order, vacuum | DP-700 3.3.1, DP-600 2.4.3 | — | `lakehouse-gold` |
  | L23 | A slow notebook: find it, fix it | DP-600 2.4.1, 2.4.2 | — | `lakehouse-silver` |
  | L24 | A slow dataflow: find it, fix it | DP-600 2.4.1, 2.4.2 | — | `lakehouse-silver` |
  | L25 | Faster, cheaper pipeline runs | DP-700 3.3.2 | — | `lakehouse-gold` |
  | L26 | Watch the warehouse: capacity, DMVs, query insights | DP-700 3.3.6, DP-600 2.4.1 | monitor-fabric-data-warehouse | `warehouse` |
  | L27 | Tune warehouse tables and queries | DP-700 3.3.3, 3.3.6, DP-600 2.4.2 | — | `warehouse` |
  | L28 | Tune the real-time path | DP-700 3.3.4, 3.3.6 | — | `eventhouse` |
  | L29 | Slow visuals: Performance analyzer and DAX Studio | DP-600 3.2.1 | — | `power-bi` |
  | L30 | Best Practice Analyzer and one model fix | DP-600 3.2.3, 3.2.1 | — | `semantic-model` |
  | L31 | Review: what runs, what is off, what R16 proved | — | — | `requirements` |

  `lifecycle` (values from `site/src/data/lifecycles.ts`):
  - `project`: `handover`, except `deploy` for L07
  - `sdlc`: `maintain`, except `release` for L07 and `test` for L06
  - `dataEngineering`, by lesson:
    - `source`: L02–L12
    - `ingest`: L13, L17, L20, L25
    - `transform`: L18, L19, L23, L24
    - `store`: L15, L21, L22, L28
    - `serve`: L26, L27
    - `null`: the rest
  - `reporting`: `monitor` for L14, L29, L30, L31; otherwise `null`.

  Every "Where am I" value above already exists in `site/src/data/platform-map.yaml`.
- **MO2 FreshMart's slow query is a real one already in the project.**
  - **The procedure:** `dbo.usp_top_customers_by_region` (M05) computes each customer's spend in a **correlated subquery** that calls the scalar function `dbo.fn_line_total`. It runs once for each of the 500 customers.
    - SwiftShip's twin is `dbo.usp_late_shipments_by_depot`, with a correlated `COUNT(*)` for each route.
  - **Diagnosis (L03–L05), in dev only:**
    - L03: the actual plan of `EXEC dbo.usp_top_customers_by_region @region = N'North', @top_n = 5;` in VS Code, plus `SET STATISTICS IO ON`.
    - L04: the plan-cache DMVs find it near the top by logical reads.
    - L05: Query Store shows its runtime statistics and plans; Query Performance Insight shows it in the portal.
  - **The fix (L06): a set-based rewrite**, with one `JOIN` and one `GROUP BY`, still calling `dbo.fn_line_total` so the money rule stays in one place.
    - **No new index:** the existing `ix_orders_customer_id` and `ix_order_lines_product_id` are enough. A new near-duplicate index could never be removed later, because `drift-check.ps1 -DropsOnly` blocks a release that drops an object (M14 P7).
    - **Testing in dev without changing dev:** L06 runs the rewritten body as an ad hoc query (`m15-monitoring/sql/06-top-customers-rewrite.sql`) next to the `EXEC`. Then `06-same-answer.sql` puts both results into temp tables and compares them with `EXCEPT` in both directions (0 rows each). It compares logical reads only as "fewer".
  - **Shipping (L07):** the new `m05-source-db/Procedures/usp_top_customers_by_region.sql` and a unit test go through the M14 route. M05-L15 shows the old text and must keep matching, so the old text becomes its stage snapshot `stages/M05-L15/m05-source-db/Procedures/usp_top_customers_by_region.sql`. Task 2 also checks M13-L17 and M14-L05, which name the procedure.
    - The unit test `m14-cicd/sql-tests/unit/06-top-customers-same-answer.sql` follows CD6. Inside `BEGIN TRAN … ROLLBACK` it inserts one customer, two orders in a fixed North store and their lines (inputs from `m15-expected.json`). It reads each product's price from `dbo.products`, then checks that the procedure returns that customer with the computed spend. `THROW 50100` if not.
    - The route: branch `perf/top-customers` → pull request (`sql-ci` green) → merge (`sql-cd` deploys to test and runs every test) → `release.yml` by hand → `prod` approval → production. This is the **second release** M14-L28 promised.
    - A learner without pay-as-you-go stops after test (CD16).
    - No new object is added, so `02-objects-exist.sql` is unchanged.
- **MO3 Configuration (L02) is read, compared and written down, never changed.** The free database is serverless General Purpose with the free limit; changing tier would lose the free offer.
  - `02-config.sql` reads four things:
    - `DATABASEPROPERTYEX(DB_NAME(), 'ServiceObjective')`, `'Edition'`
    - `sys.dm_user_db_resource_governance` (max workers, log rate)
    - `sys.database_scoped_configurations` (MAXDOP and the rest)
    - the last hour of `sys.dm_db_resource_stats`
  - The Compare `m15-l02-sql-tiers` covers:
    - DTU vs vCore
    - General Purpose vs Business Critical vs Hyperscale
    - provisioned vs serverless
    - elastic pool
    - read scale-out
  - `sql-config-notes.md` records the recommendation per environment (dev, test and prod stay free here; a real FreshMart prod would be General Purpose provisioned, with the reason).
- **MO4 Concurrency demos (L08–L10) use two VS Code query windows on dev**, named Window A and Window B in every step.
  - **Rows:** two fixed products (`m15-expected.json` `freshmart.concurrency.product_a`, `product_b`; SwiftShip uses two fixed routes, which Task 2 chooses after checking the table has no trigger that writes elsewhere).
  - **The price trigger:** FreshMart's `tr_products_price_change` fires inside the rolled-back transaction, so its log row is rolled back too. Stage 4 says so.
  - **L08:** `is_read_committed_snapshot_on` and `snapshot_isolation_state_desc` from `sys.databases`.
    - Window A changes product A's price by `+ 0.01` in an open transaction.
    - Window B reads it: under RCSI it sees the old price and is not blocked.
    - Window B reads again `WITH (READCOMMITTEDLOCK)`: it waits.
    - Window A rolls back, and Window B gets the old price.
    - Window B tries `SET TRANSACTION ISOLATION LEVEL SNAPSHOT` and an update conflict (error 3960), then rolls back.
    - The Compare `m15-l08-isolation-levels` sets the five levels side by side.
  - **L09:**
    - Window A runs a no-op update in an open transaction.
    - Window B updates the same row and waits.
    - A third window runs `09-find-blocking.sql` (`sys.dm_exec_requests.blocking_session_id`, `wait_type`, `sys.dm_tran_locks`, the blocker's last statement through `sys.dm_exec_input_buffer`).
    - Window A rolls back, and Window B finishes and rolls back.
    - Stage 4 covers `KILL`, short transactions and indexes as prevention.
  - **L10:** `10-deadlock-session.sql` creates the session `deadlocks` (`ON DATABASE`, `database_xml_deadlock_report`, `ring_buffer`, `STARTUP_STATE = OFF`).
    - Window A updates product A then B, and Window B updates B then A (no-op updates, step by step).
    - One window gets error 1205.
    - `10-read-deadlocks.sql` shows the graph XML (victim, both statements, both resources).
    - Both windows roll back.
    - The fix is written in `tuning-notes.md`: always touch products in `product_id` order.
    - `10-drop-session.sql` stops and drops the session.
    - The Learn module `optimize-database-performance` moves to covered with L10.
- **MO5 Azure Monitor (L11–L12) is hands-on, short-lived and keyless.**
  - **L11:** `m15-monitoring/scripts/11-send-logs.ps1` makes the workspace and the diagnostic setting, both guarded:
    - `az monitor log-analytics workspace create` with `{{LOG_WORKSPACE}}` in `{{RG}}` and `--retention-time 30`
    - `az monitor diagnostic-settings create` named `diag-to-log` on the **dev** database
    - logs `Errors`, `Deadlocks`, `Blocks`, `Timeouts`, `QueryStoreRuntimeStatistics`, `QueryStoreWaitStatistics`, and the `Basic` metric
    
    The Compare `m15-l11-log-destinations` covers Log Analytics vs storage (M13 auditing) vs event hub, and resource logs vs metrics vs auditing. The learner then reruns the L10 deadlock steps once (no XEvents session needed this time) and waits.
  - **L12:**
    - `m15-monitoring/kql/log-analytics/` queries: errors in the last hour, the deadlock row (`AzureDiagnostics`, `Category == "Deadlocks"`), top Query Store queries by duration.
    - The **Metrics** blade (CPU %, deadlocks).
    - `12-stop-logs.ps1` deletes the diagnostic setting, then the workspace (plain delete, which is soft delete; nothing bills after it).
    - Stage 4 shows an alert rule and an action group, and database watcher, as read-only (DP-800 2.4.6 asks for settings, not alerts).
  - The writer confirms whether Azure SQL rows land in `AzureDiagnostics` or the resource-specific `AzureSQL*` tables by default. Task 2's KQL uses `AzureDiagnostics` unless Learn shows otherwise (provisional ruling).
- **MO6 Names.**
  - New token (add it to `names.ts` with its label, to the authoring guide token table and to `names.test.ts`):

  | Token | Default | Label |
  |---|---|---|
  | `LOG_WORKSPACE` | `log-{{PROJECT}}-{{ENV}}` | Log Analytics workspace |

  - Fixed course names:

  | Item | FreshMart | SwiftShip |
  |---|---|---|
  | Notes (learner repo) | `m15-monitoring/monitoring-plan.md`, `sql-config-notes.md`, `tuning-notes.md`, `incident-log.md`, `monitoring-review.md` | same |
  | Procedure tuned | `dbo.usp_top_customers_by_region` | `dbo.usp_late_shipments_by_depot` |
  | Unit test | `unit/06-top-customers-same-answer.sql` | `unit/06-late-shipments-same-answer.sql` |
  | Branch | `perf/top-customers` | `perf/late-shipments` |
  | XEvents session | `deadlocks` | same |
  | Diagnostic setting | `diag-to-log` | same |
  | Activator item, rule | `act_job_alerts`, rule `pl_bronze_to_gold failed` | `act_job_alerts`, rule for the SwiftShip pipeline |
  | Monitoring notebook | `nb_table_health` | same |
  | Workspace monitoring queries | `m15-monitoring/kql/workspace-monitoring/NN-name.kql` | same |
  | Query label prefix (warehouse) | `m15-` | same |
  | Pipeline / notebook / dataflow broken on purpose | `pl_bronze_to_gold`, `nb_gold_daily_sales`, `df_silver_promotions` | `pl_bronze_to_gold` (SwiftShip), `nb_gold_daily_routes`, `df_silver_fuel_surcharges` |

- **MO7 Fabric watching (L13–L16).**
  - **L13:** run `pl_bronze_to_gold` once (it is safe to run twice: MERGE and overwrite only, W9). Wait (stated) and read it in the **Monitor hub**:
    - the run row, duration, **Activity runs**, the longest activity
    - the notebook activity's **Spark application** link
    - the dataflow's **Recent runs**
    
    Fill `monitoring-plan.md`: for each item, what success looks like, its normal duration as a baseline (the learner's own numbers), and who must be told. The lesson quotes no durations.
  - **L14:** refresh `sm_sales` (Direct Lake: the refresh is a reframe) and read its **Refresh history**. Then read `sm_sales_large`'s history from M10-L20 and its incremental refresh; no new refresh of `sm_sales_large` (its policy rule, M10).
    - Stage 4 explains a scheduled refresh and failure notifications.
    - Monitor hub filter: Semantic model.
  - **L15:** check the tenant setting **Workspace admins can turn on monitoring for their workspaces** (stated wait). Then **Workspace settings → Monitoring** on `{{WORKSPACE}}`:
    - Turn collection on (diagnostic data on; AI investigation off).
    - Turn on **Log Eventstream activity** for `es_till`.
    - Run `pl_source_check` (M14, short) and refresh `sm_sales` once, because there is no backfill.
    - After the stated wait, run three KQL queries in the monitoring database (`m15-monitoring/kql/workspace-monitoring/01-jobs.kql`, `02-semantic-model.kql`, `03-failures.kql`).
    
    Exact table and column names are confirmed by Task 2 on Learn (real-run watch). Collection stays on until L31; the lesson says so. The monitoring item is not committed to Git (Stage 4 explains why).
  - **L16:** **Real-Time → Fabric events → Job events → Set alert**:
    - source: the `{{WORKSPACE}}` job events for `pl_bronze_to_gold`
    - condition: the failed event type (exact label from Learn)
    - action: **Email** to the work user
    - saved in a new `act_job_alerts`
    
    Plan 12 ruling P6 applies: the work user may have no mailbox, so the proof is the rule's firing history in Activator, not the email.
    - The Compare `m15-l16-failure-alerts` covers schedule failure emails (free, scheduled runs only), Activator job alerts, an Outlook or Teams activity inside the pipeline, and workspace monitoring alerts.
    - The rule stays **started** until L17, which fires it and stops it.
- **MO8 Every Fabric failure is one realistic, reversible change.**

  | Lesson | Break | Where the learner finds it | Fix |
  |---|---|---|---|
  | L17 | In `pl_bronze_to_gold`, change the procedure name in the fact-load step (`etl.usp_load_fact_sales` → `etl.usp_load_fact_sale`), save, run | Monitor hub → failed run → failed activity → error "Could not find stored procedure"; the Activator rule fires | Correct the name, save, **Rerun from failed activity** (earlier activities are skipped); **Source control** shows no change (or **Undo**). Stop the rule. |
  | L18 | Remove `{{LAKEHOUSE}}` as the default lakehouse of `nb_gold_daily_sales` (a classic after-deployment failure, linked to M14 deployment rules) | Pipeline run → failed notebook activity → the notebook snapshot with the failing cell and its error; Monitor hub → Spark application → driver log | Add the lakehouse back as default; **Rerun from failed activity**; Source control clean |
  | L19 | In `df_silver_promotions`, rename the column a later step uses, in one step | Workspace **Status** column or **Recent runs** → the failed table → the error | Undo the rename; refresh; Status clean; Source control clean |

  The writer confirms each error text on Learn or marks it unconfirmed. If the dataflow fails at save or validation instead of refresh, that is the lesson (both show in the Status column), recorded as a provisional ruling.
  - Every incident adds an entry to `incident-log.md`: what failed, where it showed, cause, fix, how to prevent it.
- **MO9 Real-time problems (L20, L21) use the simulator's new `--scenario bad`.** The scenario sends the normal events plus a fixed number of bad ones (`m15-expected.json` `freshmart.bad_events.wrong_type`, `.not_json`), with a fixed seed:
  - **Wrong type:** `quantity` is text such as `"two"`.
  - **Not JSON:** one plain text line.
  
  - **L20:**
    - activate `till_lakehouse` (event processing, so Data insights and Runtime logs apply)
    - run the simulator with `--scenario bad`
    - read **Data insights** (data conversion and deserialization errors) and **Runtime logs** on `till_lakehouse`, plus `EventStreamErrorMetrics` in workspace monitoring
    - fix it by stopping the bad sender and rerunning with `--scenario normal`: the errors stop rising
    - deactivate `till_lakehouse`
    
    Stage 4: no pause switch on the custom endpoint; stop the sender.
  - **L21:**
    - `21-break-parse.kql` alters `ParseTillEvents` so its output has one extra column. The update policy is non-transactional (M11), so `TillEvents` still grows while `TillSales` doesn't.
    - Run the simulator (normal).
    - `21-ingestion-failures.kql` (`.show ingestion failures`, last hour) shows the update-policy failure. The eventhouse **Monitoring** pane shows it too.
    - `21-restore-parse.kql` puts the M11 function back (its body equals `m11-real-time/kql/03-till-sales.kql`'s function, which a test checks).
    - Send again: `TillSales` grows by the run's rows (counts from `m11-expected.json`, filtered by `run_id`).
    - The wrong-type events of L20 are explained as a data-quality issue (`toint("two")` is null, not an error). The check query `21-null-quantity.kql` counts them, filtered by `run_id`, and equals `wrong_type`.
- **MO10 Fabric tuning (L22–L28) changes only safe things, and commits UI changes from the workspace.**
  - **L22, notebook `nb_table_health`** (cells under `m15-monitoring/nb_table_health/`; allowed statements only: `DESCRIBE DETAIL`, `DESCRIBE HISTORY`, `OPTIMIZE`, `VACUUM`, `SELECT`):
    - `DESCRIBE DETAIL` on `gold.daily_sales` (partitioned by `order_month` in M08-L12) and `bronze.till_events` (stream micro-batches), to read `numFiles` and `sizeInBytes`.
    - `OPTIMIZE gold.daily_sales VORDER`, then `DESCRIBE DETAIL` again ("fewer files").
    - `VACUUM silver.orders` with the default retention.
    - The lakehouse **Maintenance** dialog on `bronze.till_events` (compaction on, V-Order on, vacuum on, 7 days).
    - Never a retention under 168 hours; never `retentionDurationCheck`.
    - Stage 4: over-partitioning a small table (the M08-L12 choice), Z-order, liquid clustering, auto compaction, V-Order off by default, and DP-600's "Delta file sizes".
  - **L23:**
    - Monitor hub → `nb_silver_sales_lines` run → Spark run details (jobs, stages, the longest stage) and the Spark UI.
    - One fix, which Task 2 chooses by reading the reference cells. It must not change any table's content and must cut the number of Spark actions: for example, two separate `count()` checks become one aggregation, or a DataFrame used by several actions is cached. The new cell is the reference. The old one becomes the stage snapshot of the M08 lesson that shows it (`stages/M08-L11/m08-transform/nb_silver_sales_lines/…`), so M08-L11 still matches. L23 shows the old cell only in an untitled block.
    - Run again and compare the run details ("fewer jobs").
    - Commit from the workspace.
  - **L24:**
    - `df_silver_reference` → **Recent runs** → per-table duration.
    - Query folding indicators in the editor.
    - Turn **Enable staging** off for the queries that write straight to the lakehouse and don't need it (Task 2 names them by reading M08-L07/L08).
    - Refresh and compare ("shorter"). Commit from the workspace.
    - The Compare `m15-l24-dataflow-speed` covers staging on/off, Fast copy, folding, and incremental refresh.
  - **L25:**
    - Read the run history of `pl_bronze_to_gold` for its longest and its waiting activities.
    - Change one thing: turn on session sharing for notebook activities (the workspace setting for high concurrency in pipelines, plus a session tag on the notebook activities; exact labels from Learn).
    - Where two activities don't depend on each other, run them side by side (Task 2 names the pair from the M08-L14 / M09-L17 dependency list).
    - Run and compare. Commit from the workspace.
    - Stage 4: copy activity speed settings (intelligent throughput optimization, parallel copies) on `pl_sql_full_to_bronze`, read but not changed.
  - **L26:**
    - Install the **Fabric Capacity Metrics** app (MO12) and find the warehouse's CU.
    - `m15-monitoring/warehouse/26-live-activity.sql` (DMVs).
    - Run two labelled report queries (`OPTION (LABEL = 'm15-sales-by-region')`, …) against the M09 views.
    - `26-query-insights.sql` (`exec_requests_history` by label, `long_running_queries`, `frequently_run_queries`; completed queries can take up to 15 minutes to appear, stated as a wait).
  - **L27:**
    - `m09-warehouse/17-statistics.sql`: `CREATE STATISTICS` on the fact table's join and filter columns (guarded by `sys.stats`), then `UPDATE STATISTICS`.
    - One query rewrite that selects fewer columns and filters before joining, compared by label in query insights.
    - Result set caching only if Learn shows it as generally available (the writer records it).
    - Commit from the workspace if Source control shows the warehouse changed.
  - **L28:**
    - Eventstream **settings → event throughput**: read it, keep it at Low, and Stage 4 explains the cost.
    - `28-batching-policy.kql`: `.alter table TillEvents policy ingestionbatching` with a shorter batching time; Stage 4 covers the latency vs cost trade-off.
    - `28-show-policy.kql`.
    - Two KQL query pairs compared with `.show queries` (CPU, memory): `contains` vs `has`, and the time filter last vs first.
    - Reading `SalesPerStore5m` instead of summarizing raw rows.
    - The KQL lint gains `.alter table … policy ingestionbatching` and `.alter table … policy caching`.
- **MO11 M15 deploys nothing to Fabric test or production.** The dev workspace is where FreshMart watches and tunes. Stage 4 of L31 says the next deployment pipeline run will carry the tuned items, and lists what to check after it.
- **MO12 The Capacity Metrics app needs a Power BI licence.** The Fabric trial includes the individual Power BI trial, which may have ended by M15.
  - L26 starts with a check. If the app won't install, the learner reads the app part as a walkthrough (a stated alternative with the Learn screenshots named), and the DMV and query insights parts stay hands-on.
  - The paid-tier follow-up list gains this item.
- **MO13 Report performance (L29) changes nothing.**
  - Open `rep_sales` in the dev workspace, **Edit → View → Performance analyzer**, **Start recording**, **Refresh visuals**.
  - Find the slowest visual and **Copy query**.
  - Leave **without saving** (a Troubleshoot box covers "Save" by mistake: Source control → Undo).
  - Run the copied query in DAX Studio over XMLA (Read Only is enough, M10-L14) with **Server Timings**.
  - Record in `tuning-notes.md`: the visual, total, storage engine vs formula engine, and which part to tune.
- **MO14 The model fix (L30) is a Best Practice Analyzer finding, fixed in TMDL through a pull request.**
  - **Running BPA:** in Tabular Editor 2, connect to `sm_sales` over XMLA (read). Load Microsoft's `BPARules.json` (download step with the source and size stated), then run **Best Practice Analyzer**.
  - **Choosing the finding:** Task 2 opens the current `BPARules.json` and the reference TMDL, then picks one **Performance**-category rule that the reference model really breaks and that a metadata-only fix can satisfy. It must not touch the `WorkspaceId`/`WarehouseId` parameters or any measure expression. The default candidate is "Set IsAvailableInMdx to false on non-attribute columns" for hidden key columns. Task 2 records the rule, the objects and the TMDL lines (provisional ruling).
  - **The fix route:** branch `perf/model-bpa` → edit `fabric/sm_sales.SemanticModel/definition/tables/<table>.tmdl` → pull request → merge → **Update all** → run BPA again (the finding is gone) → Performance analyzer once more.
  - **M14 notes:** M14's `Store manager` check applies. XMLA stays Read Only (P25).
  - **Scope of 3.2.3:** the "unused columns" idea from the mapping note is Stage 4 (VertiPaq Analyzer in DAX Studio, **View Metrics**), not a model change. Removing a column could break the report.
- **MO15 Exam coverage.** All 24 skills and 3 Learn modules move to `covered` with the MO1 lessons. Result: 169 of 179.
- **MO16 The real run** gets a **Part L**: M15-L01–L31, after Part K. L13–L30 need a live Fabric trial; L07's production half and L11–L12 need pay-as-you-go.

## Review Focus

- **A demo leaves a lock or changes data.** A concurrency script that commits, an open transaction left in a window, or a value change outside a rolled-back transaction.
  - **Guards in `monitoring.test.ts`, for files under `m15-monitoring/sql/`:**
    - every `UPDATE|INSERT|DELETE|MERGE` is between `BEGIN TRAN` and `ROLLBACK` in the same file
    - no `COMMIT` and no `KILL`
    - `UPDATE` sets a column to itself, except one file (`08-window-a.sql`) that may add `0.01`
    - no `READ_COMMITTED_SNAPSHOT OFF`
    - no `AUTOMATIC_TUNING … CREATE_INDEX = ON`
    - no `ALTER PROCEDURE` or `CREATE INDEX` outside `m05-source-db/`
  - **Other guards:** each of L08–L10 ends with `SELECT @@TRANCOUNT` in both windows (0), and the rubric self-check asks for it.
- **Something is left running or billing.** The XEvents session, the diagnostic setting, the Log Analytics workspace, workspace monitoring collection, the Activator rule, the reactivated `till_lakehouse`, or a sleeping database.
  - **Guards in `monitoring.test.ts`:**
    - every `CREATE EVENT SESSION` has a matching `DROP EVENT SESSION` file
    - `12-stop-logs.ps1` deletes exactly what `11-send-logs.ps1` creates, checked against a fake `az` in `powershell-scripts.test.ts`
  - **In the lessons:** L17 stops the rule; L20 deactivates the destination; L31 has the full checklist and the Paused checks.
- **A tuning change bypasses the release path or breaks M14.** A hand `ALTER PROCEDURE` in test or production, automatic index tuning (it would create drift that M14 blocks), a new index that can never be removed, or a model edit by XMLA.
  - **Guards:**
    - the lint above
    - `cicd.test.ts` still passes with the new unit test (CD6 rules)
    - `sql-projects.test.ts` builds the changed project
    - `lesson-code-sync.test.ts` ties the L06 ad hoc query to the L07 procedure body (same text after the header)
    - L30's TMDL change goes through a pull request
- **A break is not undone.** A pipeline still pointing at the wrong procedure, a notebook without its lakehouse, a dataflow step renamed, or `ParseTillEvents` left broken (`TillSales` silently stops growing).
  - **Guards:**
    - L17–L19 end with Source control showing no change
    - a test checks that `21-restore-parse.kql`'s function body equals M11's
    - L21's check query counts new `TillSales` rows for the run (`m11-expected.json`)
    - the rubric for L21 uses `kql_defines` on the restored function
    - the lesson-reviewer rejects a lesson whose break has no undo step
- **A lesson quotes a number that will differ.** Durations, CU, logical reads, file counts, Spark job counts and BPA counts change with every tenant and run.
  - **Guards:**
    - `m15-expected.json` holds only seed-fixed simulator counts and fixed test inputs
    - the writer brief says "compare, never quote"
    - Task 1's test checks the bad-event counts by running the simulator with `--dry-run --scenario bad --seed <fixed>`

---

### Task 1: Simulator bad scenario, expected numbers and requirement packs

Model: Sonnet 5.5 `implementer`.

**Files:**
- Modify `site/public/streaming/till_simulator.py` and `gps_simulator.py`:
  - `--scenario` gains `bad`
  - with a seed, a fixed number of the events are wrong-type (`quantity` / the GPS equivalent as text) or a plain text line instead of JSON, mixed in at fixed positions
  - caps and Entra sign-in unchanged; stdlib only
- Modify the simulator tests (`site/tests/unit/streaming-*.test.ts` or wherever M11 tested them).
- Create `site/public/datasets/m15_expected.py` → `site/public/datasets/m15-expected.json`, and add it to the determinism exclusions in `datasets.test.ts` (the Plan 13 P3 way).
- Create `site/tests/unit/m15-expected.test.ts`.
- Modify the requirement packs with **R16** (FreshMart) and **R17** (SwiftShip):
  - Requirement: "The data team hears about a failed load within minutes, can find where and why it failed, and puts it right without losing data; the slowest queries and report visuals are found and made faster, and every change ships through the release path."
  - Test: "Break the pipeline on purpose: an alert fires and the failed step and its error can be found in under five minutes; after the fix the rerun succeeds and nothing was lost. The slowest procedure returns the same answer with fewer reads after the change, and reaches production only through an approved release."
  - The diagrams sentence names R16 in Module 15.

**Interfaces — Produces** (lessons quote these keys and nothing else):

```json
{
  "freshmart": {
    "bad_events": { "seed": 1515, "max_events": 0, "wrong_type": 0, "not_json": 0 },
    "concurrency": { "product_a": 0, "product_b": 0 },
    "top_customers": { "region": "North", "top_n": 5 },
    "unit_test": { "customer_id": 0, "store_id": 0, "lines": [ { "product_id": 0, "quantity": 0 } ] }
  },
  "swiftship": { "...": "the same shape: bad_events from gps_simulator; concurrency route_a/route_b; late_shipments depot_id; unit_test inputs" }
}
```

`max_events`, `wrong_type` and `not_json` are computed by running the simulator's event generator with `--seed 1515 --scenario bad`; the other values are fixed inputs, checked to exist in the reference data (`store_id` is in the North region; `customer_id` is unused by the seed data).

- [ ] **Step 1: Failing tests.**
  - `m15-expected.test.ts`:
    - exactly these keys
    - `wrong_type + not_json > 0`
    - running each simulator with `--dry-run --scenario bad --seed 1515` prints that many bad lines
    - products and routes exist; the store is North; the unit-test customer id is not in the seed customers
    - a second run of `m15_expected.py` is byte-identical
  - Simulator tests:
    - `bad` with a seed is deterministic
    - `normal` output is unchanged (the M11 expected numbers still hold)
- [ ] **Step 2:** `cd site && npx vitest run tests/unit/m15-expected.test.ts tests/unit/datasets.test.ts` and the simulator tests fail. Write the code. They pass, and `m11-expected.test.ts` still passes. Delete any `__pycache__`.
- [ ] **Step 3:** `npm run check:content`.
- [ ] **Step 4: Commit** `feat(m15): bad-event scenario, M15 expected numbers, R16/R17`.

### Task 2: Tested monitoring and tuning code; the lint; token

Model: Sonnet 5.5 `implementer`.

**Files** — create the FreshMart reference files (paths under `evaluation/reference/freshmart/`):

| Path | Lesson | Contents |
|---|---|---|
| `m15-monitoring/sql/02-config.sql` | L02 | MO3 (read-only) |
| `m15-monitoring/sql/03-plan.sql` | L03 | `SET STATISTICS IO, TIME ON;` + the `EXEC` (MO2) |
| `m15-monitoring/sql/04-top-queries.sql`, `04-missing-indexes.sql` | L04 | `sys.dm_exec_query_stats` + `sys.dm_exec_sql_text` top 10 by logical reads; `sys.dm_db_missing_index_details/groups/group_stats` |
| `m15-monitoring/sql/05-query-store.sql`, `05-tuning-recommendations.sql` | L05 | `sys.database_query_store_options`; `sys.query_store_query_text/query/plan/runtime_stats` for the procedure; `sys.dm_db_tuning_recommendations` (read only) |
| `m15-monitoring/sql/06-top-customers-rewrite.sql`, `06-same-answer.sql` | L06 | MO2 |
| `m05-source-db/Procedures/usp_top_customers_by_region.sql` (rewritten; old text to `stages/M05-L15/`), `m14-cicd/sql-tests/unit/06-top-customers-same-answer.sql` | L07 | MO2 |
| `m15-monitoring/sql/08-check-isolation.sql`, `08-window-a.sql`, `08-window-b.sql`, `08-window-b-snapshot.sql` | L08 | MO4 |
| `m15-monitoring/sql/09-window-a.sql`, `09-window-b.sql`, `09-find-blocking.sql` | L09 | MO4 |
| `m15-monitoring/sql/10-deadlock-session.sql`, `10-window-a.sql`, `10-window-b.sql`, `10-read-deadlocks.sql`, `10-drop-session.sql` | L10 | MO4 |
| `m15-monitoring/scripts/11-send-logs.ps1`, `12-stop-logs.ps1` | L11, L12 | MO5 |
| `m15-monitoring/kql/log-analytics/01-errors.kql`, `02-deadlocks.kql`, `03-top-queries.kql` | L12 | MO5 |
| `m15-monitoring/kql/workspace-monitoring/01-jobs.kql`, `02-semantic-model.kql`, `03-failures.kql`, `04-eventstream-errors.kql` | L15, L20 | MO7, MO9 |
| `m15-monitoring/kql/eventhouse/21-break-parse.kql`, `21-ingestion-failures.kql`, `21-restore-parse.kql`, `21-null-quantity.kql`, `28-batching-policy.kql`, `28-show-policy.kql`, `28-compare-queries.kql` | L21, L28 | MO9, MO10 |
| `m15-monitoring/nb_table_health/01-describe.sql`, `02-optimize.sql`, `03-vacuum.sql` | L22 | MO10 |
| the improved `m08-transform/nb_silver_sales_lines/<cell>` (old cell to `stages/M08-L11/`) | L23 | MO10 |
| `m15-monitoring/warehouse/26-live-activity.sql`, `26-labelled-queries.sql`, `26-query-insights.sql`, `m09-warehouse/17-statistics.sql`, `m15-monitoring/warehouse/27-rewrite.sql` | L26, L27 | MO10 |
| the MO14 TMDL change in the reference `m10-semantic-model/sm_sales.SemanticModel/…` (as in M14 P3) | L30 | MO14 |

**Lint and test changes:**
- Create `site/tests/unit/monitoring.test.ts` (FreshMart now; Task 3 adds SwiftShip):
  - **Concurrency SQL:** the Review Focus rules. The XEvents session file uses `ON DATABASE`, `database_xml_deadlock_report`, `ring_buffer`, and has a matching drop file.
  - **Read-only SQL:** `02-`, `03-`, `04-`, `05-`, `06-` and `26-` files contain no `INSERT|UPDATE|DELETE|MERGE|ALTER|CREATE|DROP|EXEC sp_`, except the `EXEC dbo.usp_top_customers_by_region` call and temp tables in `06-same-answer.sql`.
  - **Rewrite:**
    - the procedure has no correlated subquery in its `SELECT` list (no `SELECT` inside the outer `SELECT` list)
    - it still calls `dbo.fn_line_total`
    - its body after `AS BEGIN` equals `06-top-customers-rewrite.sql` (parameters as variables, after a header)
  - **Unit test:** CD6 rules (also enforced by `cicd.test.ts`). The inputs equal `m15-expected.json`; no hard-coded price.
  - **PowerShell:**
    - `11-send-logs.ps1` creates exactly one workspace and one diagnostic setting, both guarded, with resource ids from `az … show --query id`
    - the categories are the MO5 list
    - no `get-shared-keys`, `--storage-account`, `-AccountKey`, `primarySharedKey`
    - `12-stop-logs.ps1` deletes the same two names
  - **KQL folders:**
    - `log-analytics/` and `workspace-monitoring/` contain no control commands (no line starting with `.`)
    - `eventhouse/` allows only `.create-or-alter function`, `.show ingestion failures`, `.show queries`, `.show table … policy`, `.alter table … policy ingestionbatching|caching`
    - `21-restore-parse.kql`'s function body equals the one in `m11-real-time/kql/03-till-sales.kql`
    - `21-break-parse.kql` differs from it only by one added projected column
    - check queries filter `run_id`
  - **Notebook cells:** `nb_table_health` allows only `DESCRIBE DETAIL|DESCRIBE HISTORY|OPTIMIZE|VACUUM|SELECT`; no `RETAIN` under 168 hours; no `retentionDurationCheck`; T5 table names only.
  - Fixtures for each failure.
- Modify these existing tests:
  - `kql.test.ts` (or the M11 KQL lint): accept the `m15-monitoring/kql/eventhouse/` allow-list.
  - `notebook-cells.test.ts`: include `m15-monitoring/nb_table_health/` with its own allow-list. The changed `nb_silver_sales_lines` cell still passes the M08 rules.
  - `warehouse-sql.test.ts`: allow `CREATE STATISTICS` / `UPDATE STATISTICS` in `m09-warehouse/17-statistics.sql`, guarded by `sys.stats`; `m15-monitoring/warehouse/` is read-only, plus `OPTION (LABEL = 'm15-…')`.
  - `powershell-scripts.test.ts`: the two scripts parse in PowerShell 7 and 5.1 syntax. Against the fake `az`, `11-send-logs.ps1` calls exactly the expected subcommands, and a second run creates nothing. `12-stop-logs.ps1` deletes both and is safe when they're already gone.
  - `sql-projects.test.ts`: both projects still build. `cicd.test.ts`: the new unit tests pass the CD6 lint.
  - `semantic-model.test.ts`: the MO14 change is present and touches no measure expression or parameter.
  - `lesson-code-sync.test.ts`: titled `sql`, `powershell`, `kql`, `python`, `dax` and `text` blocks under `m15-monitoring/`, the changed `m05-source-db/` and `m08-transform/` files, the new unit test, `m09-warehouse/17-statistics.sql` and the TMDL file are checked against the reference and its stages.
  - `no-reference-leak.test.ts`: fail on `primarySharedKey`, `SharedKey`, `workspaceKey`.
- Modify these data and docs files:
  - `site/src/data/names.ts`, `docs/context/content-authoring-guide.md` (token table), `names.test.ts` (MO6 token).
  - `site/src/data/exams/coverage.yml`: the DP-700 3.1.4 note names Plan 12 P6 (mailbox) and MO7; the DP-600 3.2.3 note names MO14. Statuses move with the lessons.
  - `CLAUDE.md` "Project conventions", two bullets:
    - **Monitoring lessons (Plan 16):**
      - breaks are undone in the same lesson
      - concurrency demos roll back
      - diagnosis only in dev, fixes only through the release path
      - quote nothing from a run
      - Log Analytics deleted in the lesson that made it
    - **What M15 leaves behind:**
      - `usp_top_customers_by_region` is set-based (its unit test guards the answer)
      - `nb_table_health` exists
      - workspace monitoring is off but its item exists
      - `act_job_alerts` exists, stopped
      - `TillEvents` has a shorter ingestion batching policy
      - `17-statistics.sql` ran in the dev warehouse
      - the BPA fix is in `fabric/`

- [ ] **Step 1: Write the tests and fixtures.** Run `cd site && npx vitest run tests/unit/monitoring.test.ts tests/unit/powershell-scripts.test.ts tests/unit/cicd.test.ts tests/unit/sql-projects.test.ts tests/unit/semantic-model.test.ts tests/unit/lesson-code-sync.test.ts tests/unit/no-reference-leak.test.ts` plus the KQL, notebook and warehouse lints. They fail as expected.
- [ ] **Step 2: Write the reference files, the scripts and the schema entries.** Run the tests again: they pass. Also run `npx vitest run tests/unit/names.test.ts tests/unit/check-coverage.test.ts tests/unit/rubrics.test.ts`.
- [ ] **Step 3:** `npm run check:content && npm run check:rubrics && npm run check:coverage`.
- [ ] **Step 4: Commit** `feat(test): M15 monitoring and tuning code is tested; monitoring lint; LOG_WORKSPACE token`.

### Task 3: Rubrics, SwiftShip answers and samples

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `evaluation/rubrics/M15-L01.yml` … `M15-L31.yml`, then `npm run build:rubrics`.
- Create the SwiftShip answers under `evaluation/reference/swiftship/`, mirroring Task 2 with the MO6 SwiftShip names:
  - `usp_late_shipments_by_depot` rewritten, with its unit test
  - routes for the concurrency demos
  - `nb_silver_parcel_shipments` (or whichever SwiftShip notebook mirrors `nb_silver_sales_lines`)
  - `VanPings` / `ParseVanPings` for L21 and L28
  - the `sm_parcels` TMDL fix
  
  Every number comes from `m15-expected.json`. They must pass the extended lints.
- Extend the sample generator and `site/tests/unit/samples.test.ts` with the 31 ids. The broken sample lacks `m15-monitoring/incident-log.md` and nothing else, so it fails only L17.

**Checks** (paths in the SwiftShip repo):

| Lesson | Check |
|---|---|
| L01 | `text_has` `m15-monitoring/monitoring-plan.md`: `baseline`, `alert` |
| L02 | `file_exists` `m15-monitoring/sql-config-notes.md`, `m15-monitoring/sql/02-config.sql` |
| L03 | `file_exists` `m15-monitoring/sql/03-plan.sql`; `text_has` `m15-monitoring/tuning-notes.md`: `logical reads` |
| L04 | `file_exists` `m15-monitoring/sql/04-top-queries.sql` |
| L05 | `file_exists` `m15-monitoring/sql/05-query-store.sql` |
| L06 | `file_exists` `m15-monitoring/sql/06-same-answer.sql` |
| L07 | `git_branch_merged` `perf/late-shipments`; `file_exists` `m14-cicd/sql-tests/unit/06-late-shipments-same-answer.sql`; `text_has` the procedure file: `GROUP BY` |
| L08 | `file_exists` `m15-monitoring/sql/08-window-a.sql` |
| L09 | `file_exists` `m15-monitoring/sql/09-find-blocking.sql` |
| L10 | `file_exists` `m15-monitoring/sql/10-drop-session.sql`; `text_has` `tuning-notes.md`: `deadlock` |
| L11 | `file_exists` `m15-monitoring/scripts/11-send-logs.ps1` |
| L12 | `file_exists` `m15-monitoring/scripts/12-stop-logs.ps1`, `m15-monitoring/kql/log-analytics/02-deadlocks.kql` |
| L13 | `text_has` `monitoring-plan.md`: the SwiftShip pipeline name |
| L14 | `text_has` `monitoring-plan.md`: `sm_parcels` |
| L15 | `file_exists` `m15-monitoring/kql/workspace-monitoring/01-jobs.kql` |
| L16 | `text_has` `monitoring-plan.md`: `act_job_alerts` |
| L17–L19 | `text_has` `m15-monitoring/incident-log.md`: the pipeline / notebook / dataflow name |
| L20 | `text_has` `incident-log.md`: `es_vans` |
| L21 | `kql_defines` `m11-real-time/kql`: function ParseVanPings; `text_has` `incident-log.md`: `ingestion failures` |
| L22 | `file_exists` `m15-monitoring/nb_table_health/02-optimize.sql` |
| L23–L25 | `text_has` `tuning-notes.md`: the notebook / dataflow / pipeline name |
| L26 | `file_exists` `m15-monitoring/warehouse/26-query-insights.sql` |
| L27 | `file_exists` `m09-warehouse/17-statistics.sql` |
| L28 | `file_exists` `m15-monitoring/kql/eventhouse/28-batching-policy.kql` |
| L29 | `text_has` `tuning-notes.md`: `Performance analyzer` |
| L30 | `git_branch_merged` `perf/model-bpa`; `text_has` the changed `fabric/sm_parcels.SemanticModel/…` file: the MO14 property |
| L31 | `file_exists` `m15-monitoring/monitoring-review.md` |

Self-check examples stay FreshMart (Plan 8 ruling T20). Every rubric has at least one self-check on something only a real run shows. Examples:
- Azure SQL: the plan's operator names, the 1205 message, `@@TRANCOUNT` = 0 in both windows, the `Deadlocks` row in Log Analytics, "Deleted" for both Azure resources, the second release's approval.
- Fabric: the failed activity's error text, the Activator firing history, Source control clean after each break, the Data insights error count, `.show ingestion failures` naming the update policy, "fewer files" after OPTIMIZE.
- Reports: the slowest visual's name, BPA showing the finding gone.

- [ ] **Step 1:** Write the rubrics and answers, then `npm run build:rubrics && npm run check:rubrics`.
- [ ] **Step 2:** `npx vitest run tests/unit/samples.test.ts tests/unit/rubrics.test.ts tests/unit/no-reference-leak.test.ts tests/unit/monitoring.test.ts tests/unit/cicd.test.ts tests/unit/powershell-scripts.test.ts tests/unit/sql-projects.test.ts` → pass. `check.py M15` passes the good sample and fails only L17 on the broken one.
- [ ] **Step 3: Commit** `feat(eval): M15 rubrics, SwiftShip answers and samples`.

## Lesson tasks (4–19)

Each lesson task follows the Plan 15 steps:
1. `lesson-author` writes the lesson (and its Flow/Compare data files) and runs its own fast checks.
2. The run session adds the glossary entries in A–Z place.
3. `lesson-reviewer` gives a PASS. Cap fix rounds at two.
4. Coverage moves `planned → covered` for the lesson's skills and its MO1 Learn module.
5. Commit one lesson per commit, and update the progress page.
6. After each batch of two: `site-tester` runs `E2E_PORT=4329 npm run verify`, then the run session pushes the branch.

**Writer brief.** The run session writes `.superpowers/sdd/2026-12-15-plan-16-m15-monitoring/lesson-common-brief.md`, copied from the Plan 15 brief, with an M15 section that gives:
- the Global Constraints and rulings MO2–MO14
- the `m15-expected.json` keys, and **"compare, never quote"**: durations, reads, CU, file counts, Spark jobs and BPA counts are described as fewer, shorter or the same, never as numbers
- the titled-block rule for `sql`, `powershell`, `kql`, `python`, `dax` and `text` (TMDL)
- **where things run:**
  - Azure SQL diagnosis and demos only in dev
  - fixes to test and prod only through the M14 pipelines
  - Fabric only in the dev workspace
  - every step that changes a setting names the site (Azure portal, Fabric, Power BI, GitHub, Azure DevOps) and the account
- **two-window steps:** every concurrency step names Window A, Window B or Window C. A step never asks for two actions in two windows. "Wait" and "now switch to Window B" are separate steps.
- **break → find → fix → prove it's back:** every break lesson has all four, the proof is Source control clean (or the KQL check), and `incident-log.md` gets one entry
- waits are their own line, never inside a step
- the connect-and-pause routine from M05-L03 for every database the lesson wakes
- Plan 11–15 lessons learned, up front:
  - fewer steps on form-heavy screens, and propose a split instead of cramming
  - no hidden action in "You should now see"
  - a recovery must not lose work
  - Stage 3 says where every file is created
  - glossary anchors are heading slugs
  - a Compare for every choice
  - tag only what the lesson really teaches
  - Fabric, Azure portal and Power BI labels verified on Learn and listed as unconfirmed in Stage 4

`<SwiftShip>` turns use the SwiftShip database, items and repository (MO6), never the FreshMart ones.

| Task | Batch | Lesson | Must teach (FreshMart, Stage 1) | SwiftShip Stage 3 |
|---|---|---|---|---|
| 4 | 1 | M15-L01 Monitoring and tuning for FreshMart | R16 story. Watch → alert → find → fix → prevent in plain words. Flow `m15-l01-incident-path`. Compare `m15-l01-monitoring-tools` (Monitor hub, workspace monitoring, Capacity Metrics, Query Store, Azure Monitor: what each sees). Start `monitoring-plan.md` (items, success, baseline column empty, who is told). No cloud change. | R17; its `monitoring-plan.md` |
| 4 | 1 | M15-L02 Is the database the right size? | MO3. Paused check. | SwiftShip dev database |
| 5 | 2 | M15-L03 Read an execution plan | MO2 L03: run `03-plan.sql`, actual plan, the operators (Nested Loops per customer, the lookups), logical reads in Messages; first `tuning-notes.md` entry. Paused check. | `usp_late_shipments_by_depot` |
| 5 | 2 | M15-L04 Find the slow queries with DMVs | `04-top-queries.sql`, `04-missing-indexes.sql` (read the suggestion; why the course doesn't follow it blindly: MO2). Paused check. | SwiftShip |
| 6 | 3 | M15-L05 Query Store and Query Performance Insight | `05-query-store.sql`; the portal **Query Performance Insight**; plan regressions and forcing (read); automatic tuning settings read, `CREATE_INDEX` left off (why: M14 drift). Paused check. | SwiftShip |
| 6 | 3 | M15-L06 Rewrite the slow procedure and prove the answer | MO2 L06. Paused check. | SwiftShip rewrite |
| 7 | 4 | M15-L07 Ship the faster procedure | MO2 L07: branch, project file, unit test, PR, CI, merge, CD to test, release with approval (CD16 stop for free-trial learners); `tuning-notes.md` closes the entry. Paused checks for test and prod. | `perf/late-shipments` |
| 7 | 4 | M15-L08 Isolation levels and row versions | MO4 L08; Compare `m15-l08-isolation-levels`. Paused check. | SwiftShip routes |
| 8 | 5 | M15-L09 Find and end blocking | MO4 L09; Flow `m15-l09-blocking-chain`. Paused check. | SwiftShip |
| 8 | 5 | M15-L10 Catch a deadlock | MO4 L10. Paused check. | SwiftShip |
| 9 | 6 | M15-L11 Send the database's logs to Log Analytics | MO5 L11; Compare `m15-l11-log-destinations`. Paused check. | SwiftShip dev database (the same workspace may receive both; the lesson says so) |
| 9 | 6 | M15-L12 Read the logs, then switch them off | MO5 L12; the KQL recap. Paused check. | SwiftShip |
| 10 | 7 | M15-L13 The Monitor hub | MO7 L13. | SwiftShip pipeline |
| 10 | 7 | M15-L14 Watch the semantic model refreshes | MO7 L14. | `sm_parcels` |
| 11 | 8 | M15-L15 Workspace monitoring with KQL | MO7 L15. | `ws-ss-dev` |
| 11 | 8 | M15-L16 An alert when a job fails | MO7 L16; Compare `m15-l16-failure-alerts`. | SwiftShip rule |
| 12 | 9 | M15-L17 Fix a failing pipeline | MO8 L17; Flow `m15-l17-rerun-from-failed`; stop the rule. | SwiftShip pipeline |
| 12 | 9 | M15-L18 Fix a failing notebook | MO8 L18. | `nb_gold_daily_routes` |
| 13 | 10 | M15-L19 Fix a failing dataflow | MO8 L19. | `df_silver_fuel_surcharges` |
| 13 | 10 | M15-L20 Eventstream problems | MO9 L20. | `es_vans` with the GPS simulator |
| 14 | 11 | M15-L21 Eventhouse problems | MO9 L21. | `ParseVanPings` |
| 14 | 11 | M15-L22 Delta file sizes | MO10 L22. | `gold.daily_routes` and the van stream table |
| 15 | 12 | M15-L23 A slow notebook | MO10 L23. | the SwiftShip notebook |
| 15 | 12 | M15-L24 A slow dataflow | MO10 L24; Compare `m15-l24-dataflow-speed`. | the SwiftShip dataflow |
| 16 | 13 | M15-L25 Faster, cheaper pipeline runs | MO10 L25. | SwiftShip pipeline |
| 16 | 13 | M15-L26 Watch the warehouse | MO10 L26, MO12. | SwiftShip warehouse |
| 17 | 14 | M15-L27 Tune warehouse tables and queries | MO10 L27. | SwiftShip warehouse |
| 17 | 14 | M15-L28 Tune the real-time path | MO10 L28. | `VanPings` |
| 18 | 15 | M15-L29 Slow visuals | MO13. | `rep_parcels` |
| 18 | 15 | M15-L30 Best Practice Analyzer and one model fix | MO14. | `sm_parcels`, `perf/model-bpa` |
| 19 | 16 | M15-L31 Review | Each R16 test line → the lesson that proved it (`monitoring-review.md`). The off-list: workspace monitoring collection off (**Workspace settings → Monitoring**), the rule stopped, `till_lakehouse` inactive, no diagnostic setting, no Log Analytics workspace (`az monitor log-analytics workspace list` empty for `{{RG}}`), no XEvents session (`sys.database_event_sessions`), Paused checks for all three databases. What the next deployment pipeline run will carry (MO11). | SwiftShip `monitoring-review.md` |

If a writer splits a lesson, renumber the later lessons, rubrics and samples in the same commit, and record a provisional ruling. The lessons most likely to run long:
- L07: three sites and two waits
- L11: two Azure resources and a wait
- L15: a tenant setting, a wait and KQL
- L17: a full pipeline run and a rerun
- L20: two simulator runs
- L30: a download, BPA, a PR and Update all

### Task 20: Navigation and finish

- [ ] Add the sidebar entry `M15 — Monitoring and optimisation` in `site/astro.config.mjs` and a start-here route step 16. In e2e `overview.spec.ts`, set the M15 count to 31 (or the final number), and move the "not written yet" check to M16 (in batch 1 if `verify` needs it, as Plan 13 P9). Update the M15 row's status text in `docs/exam-map/proposed-mapping.md` if it shows coverage.
- [ ] Update `docs/status/progress-data.js` after every task. Add real-run **Part L** to the todo list. Add the MO12 Capacity Metrics item to the paid-tier follow-up.
- [ ] Dispatch `branch-reviewer` (Opus, high) on the whole branch with the provisional rulings. Then run one fix wave (`implementer`) and its re-check (`task-reviewer`), and `E2E_PORT=4329 npm run verify` → exit 0.
- [ ] Write the execution record (below). Then update the CLAUDE.md status and write a new handoff note `docs/handoff/<date>-after-plan-16.md` with the **Part L watch list**:
  - **Azure SQL:**
    - the actual-plan button and Messages tab in the VS Code MSSQL extension
    - whether `sys.dm_user_db_resource_governance` and Query Performance Insight show data on the free serverless database
    - the 1205 deadlock with no-op updates under optimized locking
    - the ring-buffer XML query
    - `az monitor diagnostic-settings create` categories on a free database
    - which Log Analytics table the rows land in, and how long they take
    - the second release's deploy report (only the procedure)
  - **Fabric:**
    - the workspace monitoring tenant setting and Monitoring page labels, and the monitoring table names
    - Job events **Set alert** labels and the failed event type name
    - "Rerun from failed activity" label
    - the notebook error shown in the snapshot when the default lakehouse is missing
    - where a dataflow column error surfaces (save, validation or refresh)
    - `till_lakehouse` Data insights for wrong-type and not-JSON events
    - `.show ingestion failures` for a non-transactional update-policy failure
    - the Maintenance dialog
    - the session-sharing setting labels
    - the Capacity Metrics app on a trial (licence)
    - the `queryinsights` delay
    - eventstream throughput labels
  - **Power BI:**
    - Performance analyzer in the web without saving
    - TE2 loading `BPARules.json` over a read-only XMLA connection
    - Update all applying the TMDL property
  - **Time fit** of L07, L11, L15, L17, L20, L30
  - every label listed as unconfirmed in a lesson's Stage 4

  Also update the Git journal and memory.
- [ ] Push the branch and open the PR. Print the NEXT SESSION block (the owner merges; then the Plan 17 (M16 AI-assisted development) plan session on Opus). After the merge the owner runs `git -C "D:\claude_code\learning_module" pull` (never `git switch main`).

## Rulings made during execution (owner can override)

(The run session records provisional rulings P1, P2, … here; the branch review confirms or changes each. These override the text above.)

**Task 2 (Sonnet run session; task review PASS):**

- **P1 Log Analytics table.** Azure SQL rows land in `AzureDiagnostics` by default (resource-specific `AzureSQL*` tables need `--export-to-resource-specific true`, which the lint forbids). Column names (`error_number_d`, `Severity`, `Message`, `deadlock_xml_s`, `query_hash_s`, `duration_d`, `DatabaseName_s`) are from memory: UNCONFIRMED, verify in the real run.
- **P2 Workspace monitoring.** Tables `ItemJobEventLogs` (columns `Timestamp, ItemName, ItemKind, JobType, JobStatus, DurationMs`; failed status text `"Failed"`), `SemanticModelLogs` (`OperationName, DurationMs, ItemName`), `EventStreamErrorMetrics` (no column named; query orders by `Timestamp` and takes 50). `EventStreamErrorMetrics` and `EventStreamDiagnosticLogs` come from the plan header; the other two and all columns are UNCONFIRMED.
- **P3 L23 cell (MO10).** Remove the lone `lines.count()` from `02-read.py` and note that reading is lazy. It is an extra Spark action that reads all of `silver.order_lines` just to print a number; the count in cell 4 still proves the result and no table changes. M08-L11 keeps the old cell through its stage file. M08-L11 text says "5790 under cell 2" and its Troubleshoot box mentions a 5269 count in cell 2: those lines are about the OLD cell and stay true, because M08-L11 quotes the stage file. The L23 writer shows the new cell in a titled block.
- **P4 L30 BPA fix (MO14).** Rule "Set IsAvailableInMdx to false on non-attribute columns" (Performance). Change: `isAvailableInMdx: false` on the six hidden `Sales` columns (`date_key`, `store_key`, `product_key`, `customer_key`, `order_id`, `line_no`) in `Sales.tmdl`, right after `isHidden`. No measure, parameter or other table is touched (test-enforced). The exact rule expression in `BPARules.json` is UNCONFIRMED: the writer must open the current file and confirm these columns are flagged. If not, pick another hidden-key rule and change only the property lines.
- **P5 No error 3960 demo.** MO4 asked for a snapshot update conflict in `08-window-b-snapshot.sql`. That needs the other window to COMMIT, which the lint forbids. The file shows a snapshot picture that does not change and does not wait; Stage 4 explains 3960 in words.
- **P6 Table variables, not temp tables.** `06-same-answer.sql` uses `DECLARE @old TABLE` / `@new TABLE`, so the file is safe to run twice with no DROP. The read-only lint allows only `INSERT INTO @...` in that one file.
- **P7 `nb_table_health`.** The gold table is `gold.daily_store_sales` (the plan said `gold.daily_sales`, which does not exist). One statement per cell (a Fabric `%%sql` cell may show only the last result), so a fourth cell `04-describe-stream.sql` (`DESCRIBE DETAIL bronze.till_events`) was added after the three named ones. L22 reruns cell 1 after cell 2 to see "fewer files".
- **P8 Lock timeouts.** Every waiting window (`08-window-b`, `09-window-b`, both `10-window-*`) sets `LOCK_TIMEOUT` (60 or 120 s) and resets it to -1, so no learner can hang for ever. Linted.
- **P9 Leak lint.** A bare `SharedKey` is not a key leak (M06-L01 queries the storage setting `SharedKey:allowSharedKeyAccess`), so the lint matches key forms only: `primarySharedKey`, `secondarySharedKey`, `workspaceKey`, `Authorization: SharedKey`, `"sharedKey":`, `SharedKey=<20+ chars>`.
- **P10 PowerShell JSON.** The diagnostic-setting categories go through two small temp files (`--logs "@file"`), because Windows PowerShell 5.1 strips double quotes from JSON typed on the command line. Temp folder removed afterwards. Parameters: `-ResourceGroup -SqlServer -Database -LogWorkspace [-SettingName diag-to-log]`; both scripts take the same four. Workspace delete is plain `--yes` (soft delete), never `--force`.
- **P11 Unit test shape.** `usp_top_customers_by_region @top_n = 100000` so the new test customer is always in the result; the result is read with `IF NOT EXISTS (SELECT 1 FROM @result) INSERT INTO @result EXEC ...` to satisfy the CD6 "every INSERT is guarded" rule. Customer 900001, store 1 (North), product 10 x 2 and product 20 x 1 in two orders; prices come from `dbo.products`.
- **P12 02-config.sql.** `sys.dm_user_db_resource_governance` is read with `SELECT *` (column names for max workers and log rate not confirmed). UNCONFIRMED.
- **P13 17-statistics.sql.** `CREATE STATISTICS st_sales_<column> ON fact.sales (<col>) WITH FULLSCAN` for `date_key, store_key, product_key, customer_key`, each guarded by `sys.stats`, then `UPDATE STATISTICS fact.sales`. Fabric syntax (`WITH FULLSCAN`, `sys.stats`) UNCONFIRMED against Learn. Other UNCONFIRMED items: `queryinsights.exec_requests_history` columns (`label, start_time, total_elapsed_time_ms, row_count, status`), `.show queries` columns (`StartedOn, Text, Duration, TotalCpu, MemoryPeak`), `.show ingestion failures` columns (`FailedOn, Table, FailureKind, OriginatesFromUpdatePolicy, Details`), `DATABASEPROPERTYEX(..., 'IsOptimizedLockingOn')`.
- **P14 KQL lint scope.** `kql-scripts.test.ts` gained an M15 rule set (`.create-or-alter function ParseTillEvents()`, `.show ingestion failures`, `.show queries`, `.show table T policy ingestionbatching|caching`, `.alter table T policy ingestionbatching|caching`) plus the column words of the two `.show` commands; M11 files still use the M11 rules. `log-analytics/` and `workspace-monitoring/` are checked in `monitoring.test.ts` (no control command, table allow-list), without a column check, since their columns are unconfirmed.
- **P15 LOG_WORKSPACE pattern.** 4-63 letters, digits and hyphens, starting and ending with a letter or digit (Log Analytics rule).
- **P16 `21-null-quantity.kql`** filters `run_id == "M15-L20"` (the L20 run id the writer must use for the bad scenario).

- **P17 Minors parked from the Task 2 review.** (a) L11 Troubleshoot covers a soft-deleted workspace name conflict (recover or pick a new `{{LOG_WORKSPACE}}`); (b) L21 Troubleshoot covers Kusto rejecting the `ParseTillEvents` alter; add to Part L watch list; (c) L08 must not claim `08-window-b-snapshot.sql` proves a frozen picture; (d) the SwiftShip unit test joins `cicd.test.ts` in Task 3.

**Task 3 (task review PASS after one fix wave):**

- **P18 RESOLVED (fix wave).** The plan contradicted its own table: L17-L21 all read `incident-log.md`, so deleting the file failed five checks. The table stays; the sample changed. `broken-m15` now keeps the log but drops only the `## L17` pipeline entry, so only L17 fails (L18-L21 entries name no pipeline).
- **P19 SwiftShip "penny" is +1 km.** `routes.distance_km` is an int, so `+ 0.01` would change nothing. `08-window-a.sql` adds 1 to route 1 inside the rolled-back transaction; the lint takes the allowed change as a parameter, and nothing else in `sql/` may add to `distance_km`.
- **P20 SwiftShip unit test counts the change, not an absolute value.** There are no prices in SwiftShip, and the dev data may hold late shipments already, so the test runs the report before and after inserting two late delivered shipments (routes 1 and 28, parcels 2.0 and 3.0 kg) and expects +1 on each route.
- **P21 Names.** Stream table `bronze.van_pings`, gold table `gold.daily_route_shipments`, vacuumed `silver.shipments`; check query `21-null-lat.kql` (latitude is the wrong-type field of the GPS bad scenario, run id `M15-L20`); compare queries use `status contains "deliver"` vs `has "delivered"`; warehouse rewrite compares `rpt.v_parcels` for depot_id 9 with the narrow `dim.depot` + `fact.parcels` join (natural key only); L24 tuning note names `df_silver_reference` (the SwiftShip twin of FreshMart's L24 dataflow); statistics are `st_parcels_<column>`.
- **P22 L23 SwiftShip notebook.** `nb_silver_parcel_shipments` is the twin of `nb_silver_sales_lines`; the SwiftShip answer drops its `parcels.count()`. No stage snapshot (only FreshMart code is quoted by lessons).
- **P23 BPA fix mirrors P4.** Same rule on `Parcels` hidden keys: date_key, depot_key, route_key, customer_key, shipment_id, parcel_id. Still UNCONFIRMED against the current `BPARules.json`, as in P4.
- **P24 `broken-m15` is a copy of `good` plus a commit**, not a full rebuild (saves a minute per test run).

**Lesson batches:**

- **P25 e2e check moved.** `overview.spec.ts` "not written yet" check moved from M15 to M16 in batch 1 (as Plan 13 P9), because M15 now has lessons.
- **P26 L01 and L02 shapes.** L01 Compare merges Query Store and Azure Monitor into one option (cap is 4). L02 has two Compares (`m15-l02-sql-tiers`, `m15-l02-sql-compute`) for the same reason; its Stage 1 was cut to 12 steps and Stage 2 to 6 questions to fit 25 minutes. The FreshMart `sql-config-notes.md` has no reference file (learner-written).

- **P27 L07 split; M15 is 32 lessons.** L07 needs about 25 one-action steps (32-35 min). It becomes L07 "ship it to test" (branch, project file, unit test, pull request, merge, CD; keeps the planned L07 rubric and DP-800 2.2.3; a free-trial learner ends here, CD16) and L08 "release it to production" (release.yml, prod approval, checks, closes tuning-notes; new rubric, no new exam skill). Every later lesson moves up one (old L08 to L31 become L09 to L32). Lesson numbers in the plan's text above mean the OLD numbers. Learner-repo file names keep their old prefixes (08-window-a.sql, 21-null-quantity.kql and so on): they are names, not lesson ids. Totals: M15 32 lessons, 229 lessons in the course. Cost if wrong: renumbering back.

- **P28 Isolation lesson split; M15 is 33 lessons.** The isolation lesson needed 21 steps (30-35 min). It becomes L09 "Read beside an unsaved change" and L10 "Snapshot isolation: one picture for a whole transaction", both DP-800 2.2.2. Final numbering (old -> new): L01-L07 unchanged, L08 is the new release lesson (P27), old L08 -> L09 (+ new L10), old L09..L31 -> L11..L33. Run ids and incident-log headings follow the new numbers; learner-repo file names keep their old prefixes. Totals: M15 33 lessons, 230 in the course. Cost if wrong: renumbering back.

- **P29 Minor exact-text review fixes** (two sentences in L07) were applied by the run session without another review round. Cost if wrong: two sentences.

- **P30 Deadlock lesson split; M15 is 34 lessons.** The deadlock lesson needed 22 steps (28-32 min). It becomes L12 "Cause a deadlock" and L13 "Record it and read the report", both DP-800 2.2.4. Old L13..L33 -> L14..L34. Totals: M15 34 lessons, 231 in the course. Cost if wrong: renumbering back.
- **P31 Deadlock report query.** Query 3 of both `10-read-deadlocks.sql` reads the table name from `UnderlyingResource` when `object_name` is empty (`xactlock` under optimized locking). XML shape UNCONFIRMED. Cost if wrong: a NULL column.
- **P32 SwiftShip has its own Log Analytics workspace** (its resource group is separate), not the plan's shared one; L15 deletes both. Cost if wrong: one extra workspace.
- **P33 P1 confirmed.** The L15 writer confirmed `AzureDiagnostics` and the column names used by the queries on Learn. Database watcher (MO5) is being retired (2027-04-30), and L15 says so.

- **P34 The alert item stays out of Git.** `act_job_alerts` holds the learner's email, so M15-L19 says never to commit or Undo it; every later lesson that checks Source control says "clean except `act_job_alerts`" (narrows MO8's clean proof). Cost if wrong: a committed email address or one extra sentence per lesson.
- **P35 L20 keeps 19 Stage 1 steps** (guide 11-13): small one-action steps, about 22-25 active minutes plus a stated wait; the reviewer found no split needed. Cost if wrong: one lesson split and renumbering.
- **P36 L22 (16 steps) and L23 (15 steps) keep their length**; reviewers found the 25-minute fit holds. L23 uses run ids `M15-L23` and `M15-L23-fixed` (supersedes the `M15-L20` text in P16 and P21); retries add `-b`. Cost if wrong: one split, or a query returning 0 rows.
- **P37 Dataflow staging demo (M15-L27).** Learn says staging is off by default for lakehouse destinations, so MO10's "turn Enable staging off" has nothing to turn off: the lesson turns it on, measures, then turns it off again, ending at the default. UI behaviour UNCONFIRMED. Cost if wrong: a few extra steps.

- **P38 L29 trimmed to 13 steps, not split.** Splitting would renumber L30-L34 for little gain; the writer cut it to 13 steps. Cost if wrong: a long lesson, or one split and a renumbering.
- **P39 The Best Practice Analyzer lesson is split.** L33 "Find a model problem" (run the rules, read the report) and L34 "Fix the model problem through a pull request"; the review becomes L35. M15 = 35 lessons, 232 in the course. Cost if wrong: renumbering back.
- **P40 L32 (slow visuals) keeps 13 steps** with a "Where you start" navigation sentence (guide 9a) instead of a split. Cost if wrong: one sentence to promote to a step.
- **P41 L32 and L33 do not commit their notes; L34 commits both** (`git add m15-monitoring/`), so the model-fix pull request carries the notes. Cost if wrong: notes left uncommitted if a learner stops after L33.

## Execution record

Branch `feat/m15-monitoring`, run in 16 batches by Sonnet run sessions; every lesson had a `lesson-reviewer` PASS (at most two fix rounds). Final Opus whole-branch review: NOT READY with three small Important findings and minor ones; one fix wave (L28 `nb_silver_supplier_prices` link to `nb_silver_sales_lines` and its flow edge; the `TillEvents` batching-policy sentence in L35 and CLAUDE.md; plan rulings P38-P41; coverage and progress-page counts; L34 no longer claims DP-600 3.2.1; L35 step 2 split). The reviewer confirmed P1-P15 and P17-P40 (P16 superseded by P36, P21 run ids by P36) and changed P41 to the wording above.

Result: M15 = 35 lessons, 232 in the course; 24 exam skills + the Learn modules `monitor-fabric-items` and `monitor-fabric-data-warehouse` covered, 169 of 179 skills.

Deferred minor items (go to the real run, not fixed):
- Time fit: L13 has 21 steps for about 24 minutes; L14, L20 and L27 have 18-19; L07, L11, L15, L17, L30 are also on the Part L watch list.
- Table and column names of Log Analytics and workspace monitoring are UNCONFIRMED until the real run (P1, P2).
- The CLAUDE.md "leaves behind" list names the leftovers: high concurrency for pipelines is on, `pl_bronze_to_gold` notebooks run side by side (L28), **Log Eventstream activity** is on for `es_till`.
- Capacity Metrics app (MO12) is a paid-tier follow-up item.

