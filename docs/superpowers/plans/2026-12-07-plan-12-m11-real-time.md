# Plan 12 — M11 Real-Time: Eventstream, Eventhouse and KQL Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship module M11 in 14 lessons. FreshMart (then SwiftShip) builds its real-time requirement R4 end to end:
- a till simulator on the laptop sends live sales to a Fabric **eventstream** (Microsoft Entra sign-in, no keys in Git)
- the eventstream groups events into time windows and routes them to an **eventhouse** (KQL database) and to the lakehouse
- KQL: first queries, an update policy, a materialized view and the R4 "stock-out risk" function
- a **Real-Time Dashboard** and an **Activator** alert that fires during a staged sales spike (the R4 test)
- **Spark Structured Streaming** from the lakehouse table into silver
- **change event streaming** from the Azure SQL source into an eventstream: a test order is inserted, changed and deleted, and the stream is turned off again

The module covers 7 exam skills (DP-700 2.1.3, 2.3.1–2.3.5; DP-800 2.4.7) and 4 Learn modules. It appends an M11 lesson to DP-700 2.2.6 (the KQL part).

**Architecture:**
- **Task 1 (simulators and numbers):** two stdlib-only Python scripts the learner downloads (`till_simulator.py`, `gps_simulator.py`). They embed the seed stores, products, prices, depots and routes, and send JSON events through the Event Hubs REST API. A dry-run mode makes every event reproducible, so `m11_expected.py` can compute each number a lesson quotes.
- **Task 2 (tested code):** "lesson code is tested code" extends to KQL (`kql` blocks), to the M11 notebook cells and to the Azure SQL change-streaming scripts. A KQL lint enforces names, idempotent commands and `run_id` filters. `check.py` gains `kql_defines` and `git_ignored`.
- **Task 3:** rubrics, SwiftShip answers, samples.
- **Lessons:** the Plan 11 content pipeline (lesson-author → lesson-reviewer → commit), two at a time.
- **Finish:** navigation, the Opus branch review and the PR.

Nothing runs against Fabric or Azure in CI. The simulators are tested against a local fake HTTP server and a fake `az`. Azure SQL is woken in one lesson only (L13), which ends with a Paused check.

**Tech Stack:**
- Microsoft Fabric (trial capacity): Real-Time Intelligence (Eventstream, Eventhouse/KQL database, KQL queryset, Real-Time Dashboard, Activator), lakehouse, notebooks (Spark Structured Streaming)
- Azure SQL Database (free offer, M05): change event streaming (preview) with the server's managed identity
- Python 3 stdlib (simulators), Azure CLI (`az account get-access-token`), Vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md`:
- §5.1 (use cases), §5.2 (lesson anatomy), §5.4 (M11: DP-700, DP-600)
- **§5.9 "Streaming at zero cost (module M11)"**: the source of this plan
- §5.10 explainer row "Flow: Streaming windows: tumbling, hopping, session | M11"

Also:
- `site/src/data/exams/coverage.yml`: every `module: M11` row, plus DP-700 2.2.6 (note), 2.3.4 and 2.3.5 (RT5)
- `docs/exam-map/proposed-mapping.md`: M11 rows and the Gaps row DP-800 2.4.7
- the requirement packs: FreshMart R4, SwiftShip R4; N1, N2, N5 for both
- `docs/handoff/2026-12-04-after-plan-11.md` ("Lessons learned in Plan 11")
- `CLAUDE.md` and `docs/context/content-authoring-guide.md` (S24 time rule, §9a)
- Learn pages read for this plan (2026-12-07):
  - "Add a custom endpoint or custom app source to an eventstream" (Entra ID authentication needs workspace Member and the tenant setting **Service principals can call Fabric public APIs**)
  - "Connect to Eventstream using Microsoft Entra ID authentication"
  - "Send batch events" (Event Hubs REST; `Authorization: Bearer <Entra token>` is allowed)
  - "Add Azure SQL Database CDC source to an eventstream" (**Basic authentication only**; "Don't enable mirroring")
  - "Stream SQL Change Events to Eventstream", "What is change event streaming (preview)?", "Configure change event streaming" (Azure SQL Database: `@destination_type = N'AzureEventHubs'`, `WITH IDENTITY = 'Managed Identity'`; AMQP deprecated from 2026-08-15; no CES with mirroring or CDC; no `TRUNCATE` on a streamed table)
  - "CREATE MASTER KEY" (the password is optional in SQL Database)
  - "Add a lakehouse destination to an eventstream", "Add an Eventhouse destination to an eventstream"
  - "Create a table update policy", "Create and edit materialized views", "Real-Time Intelligence tutorial parts 4–5"
  - "Create Activator alerts from a KQL Queryset" (a query every 1 or 5 minutes keeps the eventhouse always on; stop the rule after testing)
  - "Overview of Structured Streaming", "Triggers and output modes" (`availableNow=True` processes what exists and stops)

## Global Constraints

- **Learning rules.** Every lesson obeys the CLAUDE.md learning rules and authoring guide §9a:
  - a TL;DR, and one action per step
  - "You should now see:" in every `<Step>`
  - Stage 3 inside `<SwiftShip>`, with cleanup first
  - Stage 4 with the "Checked against docs only. Not run on a real laptop." label and "How the exam asks about this"
- **Time (S24).** Stage 1 + Stage 2 must fit 25 minutes or less, and the SwiftShip turn is stated on its own line.
  - Aim for 10–12 one-action steps. A repeated screen is one step per screen.
  - Waits are stated separately (a simulator run is a wait).
  - A writer who can't fit stops and proposes a split. The run session rules on it as a provisional ruling.
- **KQL is new.** The learner knows only SQL. Teach the minimum KQL in a `<ConceptBridge lang="kql">` with this lesson's data:
  - L04: the pipe `|`, `take`, `where`, `count`, `summarize … by`, `ago()`, and a SQL ↔ KQL side-by-side
  - L06: `extend`, `project`, `todouble`/`toint`, functions
  - L07: `bin()`, `arg_max()`, `let`, `join`
  
  Say once (L07 Stage 4) that the KQL track (M22) goes deeper.
- **Python is still new.** L02 has a `<ConceptBridge lang="python">`: running a script, arguments (`--max-events`), what a `.env` file is. The simulator is read, never written, by the learner. L11 builds on the M08 notebook bridge.
- **Name tokens.** Use `{{WORKSPACE}}`, `{{LAKEHOUSE}}`, `{{SQL_SERVER}}`, `{{SQL_DB}}`, `{{REPO}}`, and the new `{{EVENTHOUSE}}` (RT4). Everything else in the workspace is a fixed course name (RT4).
- **Money (N1).**
  - Everything Fabric runs on the **trial capacity** (point back to M07-L01 for the 60-day limit).
  - The simulators stop by themselves: default `--max-events 5000 --per-second 5`, hard caps 20 000 and 20.
  - The Activator rule is stopped in the lesson that creates it (L09).
  - Change event streaming is turned on and off in the same lesson (L13), which ends with the M05 Paused check.
  - L14 pauses the eventstream and checks the trial days left.
  - **Azure SQL is woken only in L13.**
- **Security (N2).**
  - The simulators sign in with the learner's work user through `az` (Microsoft Entra). The `.env` file holds only the endpoint names. A shared-access key is a Troubleshoot fallback, and it stays in the git-ignored `.env` file.
  - No token or key is ever printed, logged or committed. `m11-real-time/.env` is git-ignored from L02 on, and `check.py` checks it (RT10).
  - Change event streaming uses the SQL server's managed identity (made in M07-L11). There is no SQL login and no password; `CREATE MASTER KEY` has no password (Learn: optional in SQL Database).
- **Warehouse and notebook rules from M08/M09 still hold** for M11 cells: the `notebook-cells.test.ts` rules, plus the M11 streaming rules (RT8).
- **Exams.**
  - Each lesson's frontmatter tags only the skills it really teaches.
  - Coverage moves `planned → covered` in the same commit as the lesson (Plan 10 ruling P5: a skill is `covered` from its first lesson, and its `lessons` list grows).
  - RT5 moves DP-700 2.3.4 and 2.3.5 to M11.
- **Rubrics.** ASCII only; hints never list answers; `section` starts with the lesson id. SwiftShip answers live only in `evaluation/reference/swiftship/`.
- **Branch.** Use `feat/m11-real-time` (the plan commit is its first commit). Push after every lesson batch. Ship through a pull request with a green `verify`; the owner merges.
- **Session rules.** This plan runs in a **new Sonnet 5.5 / medium run session**. Judgement calls are recorded as *provisional rulings* (P1, P2, …) in the execution record. The `branch-reviewer` (Opus) confirms them. Start a fresh run session at a batch boundary once context passes ~200k tokens.

## Rulings made while writing this plan (owner can override)

- **RT1 Fourteen lessons.** Plan 11 planned 19 and shipped 25, so these lessons are planned smaller (about 10 steps each).

  | Lesson | Topic | Exam skills | Learn modules |
  |---|---|---|---|
  | L01 | Batch or stream? Choose an engine, design the flow, create the eventhouse | DP-700 2.3.1, 2.1.3 | get-started-kusto-fabric |
  | L02 | The till simulator on your laptop | DP-700 2.1.3 | — |
  | L03 | Your first eventstream: a custom endpoint with Entra sign-in | DP-700 2.3.2 | explore-event-streams-microsoft-fabric |
  | L04 | Into the eventhouse, and your first KQL | DP-700 2.3.2, 2.3.4 | — |
  | L05 | Time windows in the eventstream | DP-700 2.3.5, 2.3.2 | — |
  | L06 | Shape the events with an update policy | DP-700 2.3.4; 2.2.6 (append) | — |
  | L07 | A materialized view and the R4 stock-out function | DP-700 2.3.4, 2.3.5 | — |
  | L08 | A Real-Time Dashboard | — | create-real-time-dashboards-microsoft-fabric |
  | L09 | An Activator alert and the R4 test | — | use-fabric-activator |
  | L10 | Also into the lakehouse | DP-700 2.3.2 | — |
  | L11 | Spark Structured Streaming into silver | DP-700 2.3.3 | — |
  | L12 | Change event streaming: get Fabric ready | DP-800 2.4.7 | — |
  | L13 | Change event streaming: a test order, then turn it off | DP-800 2.4.7 | — |
  | L14 | Pause the stream, and what happens when the trial ends | DP-700 2.1.3 | — |

  L01 is short on hands-on work on purpose: it is the "choose and design" lesson. Lessons that run the simulator state its run time as a wait.
- **RT2 R4 in course time.**
  - FreshMart R4 says "the last hour vs the same hour over the past 4 weeks". A trial eventhouse has minutes of history, not weeks.
  - So the KQL function is `StockOutRisk(window:timespan, lookback:timespan)`. It is called with `(5m, 30m)` in the course, and Stage 4 shows the real call `(1h, 28d)` with `hourofday()`.
  - A (store, product) pair is flagged when its items in the last `window` are **at least 2×** its average items per `window` over the `lookback` (the last window left out), **and at least 10 items**. The floor stops one sale of a slow product counting as a spike: L07 says so plainly.
  - SwiftShip R4 is `LateShipments()`: the latest ping per shipment (`arg_max`) is not `delivered`, and `promised_date` is before today (UTC).
  - The R4 test is a simulator scenario: `--scenario spike` (store 7 and one fixed product sell 5× faster for the last 2 minutes of an 8-minute run) and `--scenario late` (three shipments pass their promised date undelivered). Exactly the expected pair and the three shipments are flagged (Task 1 proves this offline).
- **RT3 The simulators** (`site/public/streaming/till_simulator.py`, `gps_simulator.py`). Each is one self-contained, stdlib-only file. The learner downloads it into `{{REPO}}/m11-real-time/`.
  - **Data:** embedded tables of stores (id), products (id, price) and order-line weights; depots, routes and route weights for SwiftShip. A test proves they equal the seed CSVs ("same stores, products and prices as the seed data", spec §5.9).
  - **CLI (both scripts):** `[--dry-run | --to-files DIR] [--max-events N=5000] [--per-second N=5] [--seed N] [--run-id ID] [--scenario normal|spike|late] [--auth entra|key] [--env-file PATH=.env next to the script] [--start ISO8601 (dry-run only)]`. `spike` belongs to the till simulator and `late` to the gps simulator. The other script rejects it with exit 2.
  - **FreshMart event** = one till line: `event_id`, `run_id`, `basket_id`, `store_id`, `product_id`, `quantity`, `unit_price`, `till_ts` (event time, UTC, ends in `Z`), `sent_ts` (arrival at the endpoint). About 2% of events are sent 1–4 minutes late (`till_ts` < `sent_ts`), so L01's "event time vs arrival time" is visible in L04.
  - **SwiftShip event** = one van ping: `event_id`, `run_id`, `van_id`, `route_id`, `shipment_id` (live ids from 500001, never a seed id), `status` (`out_for_delivery`, `failed_attempt`, `delivered`), `promised_date`, `lat`, `lon` (the route's depots), `ping_ts`, `sent_ts`.
  - **Send:** every second, one HTTPS POST of `--per-second` events to `https://<namespace>/<hub>/messages`, `Content-Type: application/vnd.microsoft.servicebus.json`, body `[{"Body": "<event json>"}, …]` (Learn "Send batch events").
    - `--auth entra` (default) runs `az account get-access-token --resource https://eventhubs.azure.net --query accessToken -o tsv` once and sends `Authorization: Bearer …`.
    - `--auth key` builds a SAS token with `hmac`/`hashlib` from `EVENTSTREAM_CONNECTION_STRING`.
  - **`.env` keys:** `EVENTSTREAM_NAMESPACE` (host only, `….servicebus.windows.net`), `EVENTSTREAM_HUB`, and for key auth only `EVENTSTREAM_CONNECTION_STRING`.
  - **Output:** prints the run id, "Stop any time with Ctrl+C", one progress line every 100 events, and "Sent N events in run <id>". It never prints a token, key or connection string.
  - **Exit codes:** 0 done or Ctrl+C; 2 bad arguments or a missing `.env` key (the message names the key); 3 HTTP 401/403 ("see the Troubleshoot box: sign-in"); 4 any other network error after 3 retries.
  - **`--dry-run`** prints the events as JSON lines and sends nothing; with `--start`, its `sent_ts` timeline is exact. **`--to-files`** writes the same events as JSON-lines files of 100 events each (the spec's fallback).
- **RT4 Names.**
  - New token `EVENTHOUSE` = `eh_{{PROJECT}}` (Fabric rule: letters, digits, underscores). The eventhouse creates a KQL database with the same name. Add it to `site/src/data/names.ts` and the authoring guide token table.
  - Fixed course names (the Plan 11 SM3 precedent):

  | Item | FreshMart | SwiftShip |
  |---|---|---|
  | Simulator | `till_simulator.py` | `gps_simulator.py` |
  | Eventstream (L03) | `es_till` | `es_vans` |
  | Custom endpoint source | `till_app` | `van_app` |
  | Raw KQL table (L04) | `TillEvents` | `VanPings` |
  | Window output table (L05) | `TillSales1m` (1-minute tumbling: items, sales by store) | `VanPings1m` (pings by route) |
  | Update policy target and function (L06) | `TillSales`, `ParseTillEvents()` | `VanStatus`, `ParseVanPings()` |
  | Materialized view, R4 function (L07) | `SalesPerStore5m`, `StockOutRisk()` | `PingsPerRoute5m`, `LateShipments()` |
  | KQL queryset | `kqs_till` | `kqs_vans` |
  | Real-Time Dashboard (L08) | `rtd_till` | `rtd_vans` |
  | Activator (L09) | `act_stock_out` | `act_late_shipments` |
  | Lakehouse tables (L10, L11) | `bronze.till_events`, `silver.till_sales_live` | `bronze.van_pings`, `silver.van_status_live` |
  | Notebook (L11) | `nb_till_stream` | `nb_van_stream` |
  | CES eventstream, source, group (L12–L13) | `es_order_changes`, `orders_ces`, `sg_orders` | `es_shipment_changes`, `shipments_ces`, `sg_shipments` |
  | CES test row (L13) | order `900001` | shipment `900001` |

- **RT5 Exam coverage.**
  - Covered by M11: DP-700 2.1.3, 2.3.1, 2.3.2, 2.3.3, DP-800 2.4.7, and the four Learn modules in RT1.
  - **DP-700 2.3.4 (KQL on streaming data) and 2.3.5 (time windows) move from M22 to M11.** M11 really teaches both, and the spec puts the windows Flow in M11. Their notes become "Covered in M11; the KQL track (M22) appends its lessons." The Plan 8 move of DP-600 2.2.3 is the precedent.
  - DP-700 2.2.6 appends M11-L06. Its note becomes "PySpark and SQL in M08; KQL in M11-L06; M22 appends."
  - `query-data-kql-database-microsoft-fabric` and `work-delta-lake-tables-fabric` stay with M22/M21.
  - Task 2 updates `docs/exam-map/proposed-mapping.md` to match: the 2.3.4 and 2.3.5 rows, the M11 and M22 module counts, and the DP-800 2.4.7 Gaps row (now: change event streaming, RT6).
  - Result: 85 of 179 skills.
- **RT6 Change event streaming, not the CDC connector** (DP-800 2.4.7, "change streams, CDC or triggers").
  - Learn: the Eventstream Azure SQL CDC source supports **Basic authentication only**. The M05 server is Entra-only (M05-L02), so the connector cannot sign in. Change event streaming (CES, preview) supports Microsoft Entra through the server's managed identity, and it writes straight into an eventstream custom endpoint.
  - **L12 (Fabric only; Azure SQL stays asleep):**
    - create `es_order_changes` with a custom endpoint source `orders_ces`, then publish
    - give the SQL server's identity **Contributor** on `{{WORKSPACE}}`
    - copy the Entra details (namespace and event hub) into `m11-real-time/sql/01-enable-ces.sql`. These are endpoint names, not secrets.
  - **L13:** run three scripts in VS Code, then do the M05 Paused check.
    1. `01-enable-ces.sql`:
       - stop with a clear message if mirroring's change feed is still on (`sys.databases.is_change_feed_enabled`); the Troubleshoot box is the M07-L12 recovery
       - `CREATE MASTER KEY` only if there is none, with no password
       - a database scoped credential `WITH IDENTITY = 'Managed Identity'`
       - `sys.sp_enable_event_stream`
       - `sys.sp_create_event_stream_group` `sg_orders`, `@destination_type = N'AzureEventHubs'`, location `<namespace>:9093/<hub>`
       - `sys.sp_add_object_to_event_stream_group` for `dbo.orders` only
       - each step is guarded so the script is safe to run twice
    2. `02-test-order.sql`: delete order 900001 if a half-finished run left it, insert it (store 7, `card`, `SYSUTCDATETIME()`), update its `payment_method` to `mobile`, delete it. The eventstream's Data preview shows three events: `INS`, `UPD`, `DEL`. The source ends exactly as it started.
    3. `03-disable-ces.sql`: remove the table from the group, drop the group, `sys.sp_disable_event_stream`, drop the credential. It is safe to run twice.
  - Stage 4 has a Compare `m11-l13-change-capture`: CES vs the CDC connector (Basic only, and CDC blocks CES) vs mirroring (M07) vs a trigger (M05-L16).
  - SwiftShip does the same on `dbo.shipments` with test shipment 900001 (a real customer and route id from the seed, `status` `booked`).
- **RT7 What stays on between lessons.**
  - `es_till` stays published from L03 to L14. It costs no money on the trial, and every CostNote says so and links to L14's pause steps for a long break.
  - The Activator rule is created, tested and **stopped** in L09.
  - Dashboard auto refresh is left at its default (it runs only while the page is open).
  - L14 deactivates the eventstream sources and destinations ("Pause and resume data streams"), and also pauses `es_order_changes`. It reads the trial days left and explains what happens to the items when the trial ends.
- **RT8 Spark Structured Streaming (L10–L11).**
  - L10 adds a lakehouse destination to `es_till`: table `bronze.till_events` in `{{LAKEHOUSE}}`, JSON input. The writer confirms on Learn that a schema-enabled lakehouse lets the destination pick the `bronze` schema. If not, it is a provisional ruling (Review Focus 4).
  - L11's notebook `nb_till_stream` reads `bronze.till_events` with `readStream`. It casts, adds `line_amount`, and writes `silver.till_sales_live` with `writeStream`:
    - `.outputMode("append")`
    - `.option("checkpointLocation", "Files/checkpoints/till_sales_live")`
    - `.trigger(availableNow=True)`
    - `.toTable("silver.till_sales_live")`, then `awaitTermination()`
  - Running the cell twice adds 0 rows the second time: the checkpoint remembers. This is the lesson's "run it again" proof, and why a streaming append is not the batch append M08 forbids.
- **RT9 KQL is tested code.**
  - A titled ` ```kql ` block `m11-real-time/kql/<path>` equals `evaluation/reference/freshmart/m11-real-time/kql/<path>`, or its stage snapshot under `stages/<lessonId>/m11-real-time/`.
  - Command files are safe to run twice: `.create-merge table`, `.create-or-alter function`, `.create-or-alter materialized-view`, `.alter table … policy update`. Never `.create table`, `.drop`, `.set-or-replace`, `.purge` or `.clear`.
  - Every check query that counts or sums `TillEvents`/`VanPings` (or a table fed from them) filters on `run_id`. Rerunning a lesson adds rows, so lessons only ever quote per-run numbers.
  - If Shiki has no `kql` grammar, use `kusto` and record a provisional ruling.
- **RT10 `check.py` gains two check types** (Task 2):
  - `kql_defines` reads every `*.kql` under a folder and checks named `tables` (`.create-merge table X`), `functions` (`.create-or-alter function X`), `materialized_views` and `update_policies` (`.alter table X policy update`). Names compare without case.
  - `git_ignored` checks that a path is ignored (`git check-ignore`) and not tracked (`git ls-files`). The message for a tracked file says "remove it from Git with git rm --cached, then commit". The file need not exist.
- **RT11 Evidence in the SwiftShip repo:** everything goes under `m11-real-time/`:
  - `gps_simulator.py` and `.gitignore`
  - `kql/` command and query files, and `kql/dashboard/` tile queries
  - `sql/` (the three CES scripts)
  - `nb_van_stream.ipynb` (exported, as M08 did)
  - Markdown notes
- **RT12 The real run** gets a **Part H**: M11-L01–L14 on the Fabric trial, after Part G.

## Review Focus

- **A secret reaches Git or the screen.** The learner pastes a connection string into a committed file, or the simulator prints a token.
  - Task 1 tests that no output line contains the token from the fake `az`, `SharedAccessKey` or `SharedAccessSignature`.
  - The L02 rubric `git_ignored` `m11-real-time/.env`.
  - The `no-reference-leak` scan also fails a lesson or reference file containing `SharedAccessKey=`.
- **Something is left running.** A simulator with no cap, an Activator rule left on, CES left enabled (the free database never pauses and its log grows), or a streaming query without `availableNow`.
  - The caps are tested (Task 1). The notebook lint rejects a `writeStream` without `availableNow=True` and `checkpointLocation` (Task 2).
  - The SQL test checks that `03-disable-ces.sql` drops the group and disables streaming.
  - The lesson-reviewer checks each lesson's Cleanup and the L09 stop step and L13 Paused check.
- **Numbers double after a rerun.** A lesson quotes `TillEvents | count` and the learner ran the simulator twice. Every quoted number is per `run_id` (RT9). The lint checks the `kql/checks/*.kql` files, and each Troubleshoot box says "filter on your run id".
- **The Fabric screen differs** (preview features: the Entra tab of a custom endpoint, the lakehouse destination's schema choice, CES into a custom endpoint, Activator from a queryset).
  - Each such step has a Troubleshoot box with the fallback: `--auth key`, the `--to-files` upload, or the Real-Time Dashboard alert route.
  - Stage 4 lists every label that couldn't be confirmed, and each one goes on the Part H watch list.
- **Event time vs arrival time confuses the checks.** About 2% of events arrive late. Windows use `till_ts`, so a 1-minute window can change after it first appears.
  - L05 says so, and its check compares the run's total items, not one window.
  - Every timestamp is UTC with `Z`, and the dashboard shows UTC: L08 says so. Task 1 tests the `Z` and the late share.

---

### Task 1: Simulators and expected numbers

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `site/public/streaming/till_simulator.py`, `site/public/streaming/gps_simulator.py` (RT3).
- Create `site/public/datasets/m11_expected.py` (stdlib; imports nothing from the simulators, runs them with `--dry-run`). Its output is `site/public/datasets/m11-expected.json`. Add it to the determinism exclusions in `datasets.test.ts` (the P3 way).
- Create `site/tests/unit/streaming-simulators.test.ts` and `site/tests/unit/m11-expected.test.ts`.
- Fixtures: a fake `az` (`.cmd` on Windows, shell script elsewhere, the Plan 7 pattern) that prints a fixed fake token. The test HTTP server is Node's `http`, recording each request.

**Interfaces — Produces:**
- The simulator CLI and event fields in RT3. Lessons and the notebook use these field names.
- `m11-expected.json`. Lessons quote these keys; nothing else restates them. `0` and `""` are computed.

```json
{
  "freshmart": {
    "runs": {
      "M11-L03": { "seed": 3,  "max_events": 200, "events": 200, "late_events": 0, "stores": 0, "items_store_7": 0, "sales_amount": "" },
      "M11-L04": { "seed": 4,  "max_events": 300, "events": 300, "late_events": 0, "stores": 0, "items_store_7": 0, "sales_amount": "" },
      "M11-L05": { "seed": 5,  "max_events": 300, "events": 300, "late_events": 0, "items_total": 0 },
      "M11-L06": { "seed": 6,  "max_events": 300, "events": 300, "sales_amount": "", "top_product_id": 0 },
      "M11-L10": { "seed": 10, "max_events": 200, "events": 200, "sales_amount": "" }
    },
    "r4": { "window": "5m", "lookback": "30m", "min_items": 10, "spike_store_id": 7, "spike_product_id": 0,
            "spike_run": { "seed": 9, "per_second": 5, "minutes": 8, "events": 0 }, "flagged": [[7, 0]] },
    "ces": { "test_order_id": 900001, "events": 3, "operations": ["INS", "UPD", "DEL"] }
  },
  "swiftship": {
    "runs": { "M11-L03": {}, "M11-L04": {}, "M11-L05": {}, "M11-L06": {}, "M11-L10": {} },
    "r4": { "late_run": { "seed": 9, "per_second": 5, "minutes": 8, "events": 0 }, "late_shipment_ids": [] },
    "ces": { "test_shipment_id": 900001, "events": 3, "operations": ["INS", "UPD", "DEL"] }
  }
}
```

Definitions:
- `run_id` = the lesson id (`M11-L04`). The seeds and sizes are as shown.
- SwiftShip runs have the same seeds and sizes, with keys `events`, `late_events`, `routes`, `pings_route_4`, `delivered`.
- `sales_amount` = Σ `quantity * unit_price`, rounded half-up to 2 places, as a string.
- `spike_product_id` = the product with the most order lines in store 7 in the seed data (lowest id on a tie).
- `flagged` = the RT2 rule applied at the run's last event time: `window` 5 minutes, `lookback` 30 minutes. The test's own TypeScript copy of the rule must give exactly `[[7, spike_product_id]]`.
- `late_shipment_ids` = the three shipments of `--scenario late`, sorted. The test's own copy of `LateShipments()` (with "today" = the run's last `ping_ts` date) must give exactly these.

- [ ] **Step 1: Failing tests.**
  - `streaming-simulators.test.ts`, for both scripts:
    - the embedded tables equal `stores.csv`/`products.csv`/`order_lines.csv` weights (FreshMart) and `depots.csv`/`routes.csv` (SwiftShip)
    - `--dry-run --seed 4 --max-events 300 --start 2026-12-07T10:00:00Z` gives 300 JSON lines with exactly the RT3 fields, every `till_ts`/`ping_ts` ends in `Z`, and the late share is between 1% and 4%
    - the same command twice gives identical output
    - the defaults are 5000 and 5; `--max-events 20001` and `--per-second 21` exit 2
    - `--scenario spike` on the gps script exits 2, and so does `late` on the till script
    - a missing `.env` key exits 2 and names the key
    - against the fake server, `--auth entra` with the fake `az` on `PATH` sends `Bearer <fake token>`, the batch content type and `Body` items
    - `--auth key` with a fake connection string sends `SharedAccessSignature sr=…&sig=…&se=…&skn=…`
    - a 401 exits 3
    - no stdout or stderr line contains the fake token, `SharedAccessKey` or `SharedAccessSignature`
    - `--to-files` writes files of at most 100 events
  - `m11-expected.test.ts`: the JSON has exactly the keys above, the known values match, the RT2 rule and `LateShipments()` recomputed in TypeScript match `flagged` and `late_shipment_ids`, and a second run of `m11_expected.py` gives a byte-identical file.
- [ ] **Step 2: See them fail, write the scripts, see them pass.** `cd site && npx vitest run tests/unit/streaming-simulators.test.ts tests/unit/m11-expected.test.ts tests/unit/datasets.test.ts`. Delete any `__pycache__` before committing.
- [ ] **Step 3: Commit** `feat(m11): till and gps simulators, M11 expected numbers`.

### Task 2: Tested KQL, notebook and SQL code; `kql_defines`, `git_ignored`; token and coverage

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `evaluation/reference/freshmart/m11-real-time/`:

  | Path | Lesson | Contents |
  |---|---|---|
  | `kql/checks/01-first-look.kql` | L04 | `TillEvents \| where run_id == "M11-L04"` count, items by store, sales amount |
  | `kql/checks/02-windows.kql` | L05 | `TillSales1m` items for the run = `items_total` |
  | `kql/03-till-sales.kql` | L06 | `.create-merge table TillSales`, `.create-or-alter function ParseTillEvents()`, `.alter table TillSales policy update` |
  | `kql/checks/03-till-sales.kql` | L06 | the run's rows and sales amount, top product |
  | `kql/04-sales-per-store-5m.kql` | L07 | `.create-or-alter materialized-view SalesPerStore5m` (`bin(till_ts, 5m)`) |
  | `kql/05-stock-out-risk.kql` | L07 | `.create-or-alter function StockOutRisk(window:timespan, lookback:timespan)` (RT2) |
  | `kql/dashboard/01-sales-per-store.kql` … `03-stock-out-risk.kql` | L08 | three tile queries |
  | `kql/alert-stock-out.kql` | L09 | `StockOutRisk(5m, 30m)`, returns rows only when flagged |
  | `nb_till_stream/01-read-stream.py`, `02-shape.py`, `03-write-stream.py`, `04-check.sql` | L11 | RT8 |
  | `sql/01-enable-ces.sql`, `02-test-order.sql`, `03-disable-ces.sql` | L12–L13 | RT6; the namespace and hub are `<your-eventstream-namespace>` / `<your-event-hub>` placeholders |

- Create `site/tests/unit/kql-scripts.test.ts`, applied to the FreshMart reference (Task 3 adds the SwiftShip answers):
  - every name used is in the RT4 list, plus a column list per table
  - balanced `()` `[]` `{}` and ```` ``` ```` blocks
  - only the RT9 commands
  - every file under `kql/checks/` filters `run_id`
  - `StockOutRisk` has the `window` and `lookback` parameters and the 2× and 10 numbers
  - the materialized view uses `bin(` on the event-time column
- Modify `site/tests/unit/notebook-cells.test.ts`:
  - TABLES gains `bronze.till_events`/`silver.till_sales_live` (FreshMart) and `bronze.van_pings`/`silver.van_status_live` (SwiftShip)
  - the cell folders include `m11-real-time/`
  - new rule: a cell with `writeStream` must contain `availableNow=True`, `checkpointLocation` and `toTable("silver.`, otherwise "a stream must stop by itself and remember where it was (RT8)"
  - fixtures for the new failure
- Modify `site/tests/unit/lesson-code-sync.test.ts`: titled blocks `m11-real-time/<path>` in `kql`, `python` and `sql` are checked against `evaluation/reference/freshmart/m11-real-time/` and `stages/<lessonId>/m11-real-time/`. Reuse `syncProblems`/`orphanProblems` and add `kql: ['.kql']` to `EXTENSIONS`.
- Create `site/tests/unit/ces-sql.test.ts`:
  - `01` contains the change-feed guard, `CREATE MASTER KEY` with no `PASSWORD`, `IDENTITY = 'Managed Identity'`, `N'AzureEventHubs'`, and exactly one `sp_add_object_to_event_stream_group`
  - `02` inserts, updates and deletes only id 900001 and starts with its delete
  - `03` calls `sp_drop_event_stream_group` and `sp_disable_event_stream`
  - no file contains `TRUNCATE`, `PASSWORD` or `SECRET`
- Modify `site/tests/unit/no-reference-leak.test.ts`: any lesson `.mdx` or reference file that contains `SharedAccessKey=` or `SharedAccessSignature sr=` fails (Review Focus 1). A fixture proves it.
- Modify `learner-template/check.py`: add `check_kql_defines` and `check_git_ignored` (RT10) and register them. Modify `site/src/lib/rubric-schema.ts`:

  ```ts
  z.object({ ...base, type: z.literal('kql_defines'), path,
    tables: z.array(z.string().min(1)).optional(),
    functions: z.array(z.string().min(1)).optional(),
    materialized_views: z.array(z.string().min(1)).optional(),
    update_policies: z.array(z.string().min(1)).optional(),
  }),
  z.object({ ...base, type: z.literal('git_ignored'), path }),
  ```

  A `kql_defines` with nothing to check is rejected: "kql_defines needs at least one thing to check".
- Create `site/tests/unit/check-py-kql.test.ts` (the `check-py-tmdl.test.ts` pattern). Fixtures:
  - a good folder
  - a missing function
  - `.create table` instead of `.create-merge table` (still counts as the table; the lint, not `check.py`, rejects it)
  - a materialized view with `with (…)` options
  - a policy on the wrong table
  - names in another case
  - for `git_ignored`: ignored and untracked passes; tracked fails with the `git rm --cached` message; not ignored fails
- Modify `site/src/data/names.ts` (`EVENTHOUSE`, RT4), `docs/context/content-authoring-guide.md` (token table), and `names.test.ts` if it lists tokens.
- Modify `site/src/data/exams/coverage.yml` notes only (RT5: the 2.3.4/2.3.5 `module: M11`, the 2.2.6 note). Statuses move with the lessons. Update `docs/exam-map/proposed-mapping.md` (RT5).
- Confirm a titled ` ```kql ` block builds (RT9).
- Modify `CLAUDE.md` "Project conventions": add a **Real-time lessons (Plan 12)** bullet summarising RT3 (simulators, `.env`, Entra), RT6 (CES on and off in one lesson), RT7, RT8 and RT9.

- [ ] **Step 1: Write the tests and fixtures.** Run `cd site && npx vitest run tests/unit/kql-scripts.test.ts tests/unit/notebook-cells.test.ts tests/unit/lesson-code-sync.test.ts tests/unit/ces-sql.test.ts tests/unit/check-py-kql.test.ts` → they fail as expected.
- [ ] **Step 2: Write the reference files, the two check types and the schema entries.** The KQL computes what Task 1 defines. Run the tests again → pass, plus `npx vitest run tests/unit/rubrics.test.ts tests/unit/names.test.ts tests/unit/check-coverage.test.ts`.
- [ ] **Step 3: Conventions.** `npm run check:content && npm run check:rubrics && npm run check:coverage`.
- [ ] **Step 4: Commit** `feat(test): KQL, streaming cells and CES scripts are tested code; check.py kql_defines and git_ignored; EVENTHOUSE token`.

### Task 3: Rubrics, SwiftShip answers and samples

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `evaluation/rubrics/M11-L01.yml` … `M11-L14.yml`, then `npm run build:rubrics`.
- Create the SwiftShip answers in `evaluation/reference/swiftship/m11-real-time/`, which the good sample copies:
  - the RT4 SwiftShip names
  - `kql/…` mirroring the FreshMart files (`LateShipments()` per RT2)
  - `sql/` on `dbo.shipments`
  - `nb_van_stream.ipynb`
  - a `.gitignore` with `.env`
  - the Markdown notes
  - a copy of `gps_simulator.py` (the sample generator copies it from `site/public/streaming/`; no second source)
  - every number comes from `m11-expected.json`
  - the answers pass `kql-scripts.test.ts`, `ces-sql.test.ts` and the notebook rules, once extended to them
- Extend the sample generator and `site/tests/unit/samples.test.ts` with the 14 ids. The broken sample lacks `m11-real-time/kql/05-late-shipments.kql` and nothing else.

**Checks** (paths in the SwiftShip repo under `m11-real-time/`):

| Lesson | Check |
|---|---|
| L01 | `file_exists` `streaming-design.md` |
| L02 | `file_exists` `gps_simulator.py`; `command_works` `python m11-real-time/gps_simulator.py --dry-run --max-events 3`; `git_ignored` `m11-real-time/.env` |
| L03 | `file_exists` `eventstream-notes.md`; `git_ignored` `m11-real-time/.env` |
| L04 | `file_exists` `kql/checks/01-first-look.kql` |
| L05 | `file_exists` `kql/checks/02-windows.kql`, `windows-notes.md` |
| L06 | `kql_defines` `kql`: tables VanStatus; functions ParseVanPings; update_policies VanStatus |
| L07 | `kql_defines` `kql`: materialized_views PingsPerRoute5m; functions LateShipments |
| L08 | `file_exists` `kql/dashboard/01-pings-per-route.kql`, `dashboard-notes.md` |
| L09 | `file_exists` `kql/alert-late-shipments.kql`, `alert-notes.md` |
| L10 | `file_exists` `lakehouse-destination.md` |
| L11 | `file_exists` `nb_van_stream.ipynb` |
| L12 | `file_exists` `sql/01-enable-ces.sql`, `ces-setup.md` |
| L13 | `file_exists` `sql/02-test-shipment.sql`, `sql/03-disable-ces.sql`, `ces-test.md` |
| L14 | `file_exists` `trial-end.md` |

Self-check examples stay FreshMart (Plan 8 ruling T20). Every rubric has at least one self-check on something the learner saw. Examples:
- the run's event count
- a late event's two timestamps
- the flagged pair (7, product)
- the three CES operations
- "0 new rows on the second run"
- "Paused" after L13

- [ ] **Step 1:** Write the rubrics and answers, then `npm run build:rubrics && npm run check:rubrics`.
- [ ] **Step 2:** `npx vitest run tests/unit/samples.test.ts tests/unit/rubrics.test.ts tests/unit/no-reference-leak.test.ts tests/unit/kql-scripts.test.ts tests/unit/ces-sql.test.ts tests/unit/notebook-cells.test.ts tests/unit/check-py-kql.test.ts` → pass. `check.py M11` passes the good sample and fails only L07 on the broken one.
- [ ] **Step 3: Commit** `feat(eval): M11 rubrics, SwiftShip answers and samples`.

## Lesson tasks (4–10)

Each lesson task follows the Plan 11 steps:
1. `lesson-author` writes the lesson and runs its own fast checks.
2. The run session adds the glossary entries in A–Z place.
3. `lesson-reviewer` gives a PASS. Cap fix rounds at two.
4. Coverage moves `planned → covered` for the lesson's skills and Learn modules. For DP-700 2.2.6, append M11-L06 to its `lessons`.
5. Commit one lesson per commit, and update the progress page.
6. After each batch of two: `site-tester` runs `E2E_PORT=4329 npm run verify`, then the run session pushes the branch.

**Writer brief.** The run session writes `.superpowers/sdd/2026-12-07-plan-12-m11-real-time/lesson-common-brief.md`, copied from the Plan 11 brief, with an M11 section that gives:
- the Global Constraints and rulings RT2–RT11
- the simulator commands (RT3) and the `m11-expected.json` keys
- the titled-block rule for `kql`, `python` and `sql` (RT9). Lessons show the simulator commands in untitled `powershell` blocks: they are commands, not files.
- the "quote only per-run numbers" rule (RT9)
- **Plan 11's lessons learned, up front:**
  - plan fewer steps for form-heavy screens, and stop and propose a split instead of cramming
  - no hidden action inside "You should now see"; one action per step
  - a recovery must not lose unsaved work, and must still work at that point in the course
  - Stage 3 says where every file is created
  - `lifecycle.reporting` is only model, visualise, secure, publish or monitor. M11 uses `dataEngineering` ingest, store, transform or serve, and `reporting` visualise or monitor.
  - never derive a count in prose; glossary anchors are heading slugs; a Compare for every choice; tag only what the lesson really teaches

**Fabric labels.** Writers check every label against Learn and say "labels may differ slightly; match by meaning". Stage 4 lists the labels that couldn't be confirmed. The lesson-reviewer also checks that every Stage 3 SwiftShip number comes from `m11-expected.json`.

`whereAmI` is `eventhouse` for L01, L03–L09 and L14, `laptop` for L02, `lakehouse-bronze` for L10, `lakehouse-silver` for L11, and `azure-sql` for L12–L13.

| Task | Batch | Lesson | Must teach (FreshMart, Stage 1) | SwiftShip Stage 3 |
|---|---|---|---|---|
| 4 | 1 | M11-L01 Batch or stream? | R4 story (stock-out risk every hour). Flow `m11-l01-batch-vs-stream`: one till sale as an event; event time vs arrival time. Compare `m11-l01-engines`: Eventstream + Eventhouse (KQL), Spark Structured Streaming, a pipeline every hour (2.3.1). Write `streaming-design.md`: source, engine, where events are stored, why (2.1.3). Create `{{EVENTHOUSE}}` (one form step) and look at its KQL database. | R4 late shipments; `streaming-design.md`; their eventhouse |
| 4 | 1 | M11-L02 The till simulator | ConceptBridge python (Global Constraints). Download `till_simulator.py` into `{{REPO}}/m11-real-time/`. Create `m11-real-time/.gitignore` with `.env` (why, N2). Run `--dry-run --max-events 5`, read one event field by field, find `till_ts` vs `sent_ts`. `--dry-run --seed 4 --max-events 300` and the "same seed, same events" idea. `git status` shows no `.env`. Commit. | `gps_simulator.py`, `.gitignore`, dry run |
| 5 | 2 | M11-L03 Your first eventstream | Tenant setting **Service principals can call Fabric public APIs** (one step; the work user is Fabric Administrator, M04-L04). New eventstream `es_till`, **Use custom endpoint** `till_app`, **Publish**. **Entra ID Authentication** tab: copy the namespace and event hub into `.env` (endpoint names, not secrets). `az login` check. Run `--run-id M11-L03 --seed 3 --max-events 200` (a wait). **Data preview** shows events. `eventstream-notes.md`, commit. Troubleshoot: 401/403 → tenant setting, wait, then the `--auth key` fallback with the connection string in `.env` only. | `es_vans`, `van_app` |
| 5 | 2 | M11-L04 Into the eventhouse | Add the **Eventhouse** destination (direct ingestion) → table `TillEvents`; publish. Run M11-L04 (300). ConceptBridge kql (L04 list). Run `kql/checks/01-first-look.kql` in `kqs_till` → `events`, `items_store_7`, `sales_amount`. Find one late event. Save the query file, commit. | `VanPings`, `pings_route_4` |
| 6 | 3 | M11-L05 Time windows | Flow `m11-l05-windows` (tumbling, hopping, session; spec §5.10). In `es_till` edit mode: **Group by** (sum of `quantity`, count) by `store_id`, tumbling 1 minute, on `till_ts` → derived stream → eventhouse table `TillSales1m`; publish. Run M11-L05. `kql/checks/02-windows.kql` → total = `items_total`. Why one window can change (late events). `windows-notes.md`. | `VanPings1m` by route |
| 6 | 3 | M11-L06 Shape with an update policy | Why: raw JSON columns → typed rows with `line_amount`. Run `kql/03-till-sales.kql` (one step per command). Run M11-L06. `kql/checks/03-till-sales.kql` → `sales_amount`, `top_product_id`. Run the command file again: nothing breaks (idempotent). Commit. | `VanStatus`, `ParseVanPings()` |
| 7 | 4 | M11-L07 Materialized view and the R4 function | `bin()` and `arg_max()` (ConceptBridge). `04-sales-per-store-5m.kql`, then `05-stock-out-risk.kql` (RT2 in plain words, and the floor). Run `StockOutRisk(5m, 30m)` on the data so far: it may be empty, and that is right. Stage 4: the real call `(1h, 28d)` with `hourofday()`, and the KQL track. Commit. | `PingsPerRoute5m`, `LateShipments()` |
| 7 | 4 | M11-L08 A Real-Time Dashboard | New **Real-Time Dashboard** `rtd_till`; three tiles from `kql/dashboard/*.kql` (one step per tile); a 30-second auto refresh, explained (it only runs while open); times are UTC. Run the simulator (default size) and watch it fill. `dashboard-notes.md`, commit. | `rtd_vans` |
| 8 | 5 | M11-L09 An Activator alert and the R4 test | Open `kqs_till`, run `kql/alert-stock-out.kql`, **Set alert**: every 1 minute, email to yourself, a new activator `act_stock_out`. Run `--scenario spike` (8-minute wait). The alert names store 7 and `spike_product_id`. **Stop** the rule (why: it keeps the eventhouse always on). `alert-notes.md`, commit. Troubleshoot: no email → the activator's history, then the dashboard tile alert route. | `--scenario late`; the three `late_shipment_ids` |
| 8 | 5 | M11-L10 Also into the lakehouse | Compare `m11-l10-destinations` (eventhouse vs lakehouse: query speed vs Delta for Spark and the warehouse). Add a **Lakehouse** destination: `{{LAKEHOUSE}}`, `bronze` schema, table `till_events`, JSON; publish. Run M11-L10 (200). Check the table in the lakehouse (row count for the run). `lakehouse-destination.md`, commit. | `bronze.van_pings` |
| 9 | 6 | M11-L11 Spark Structured Streaming | New notebook `nb_till_stream`; four cells (RT8), one step each; explain `readStream`, the checkpoint and `availableNow`. Run → `silver.till_sales_live` has the L10 run's rows and `sales_amount`. Run cell 03 again → 0 new rows. Export the `.ipynb`; commit. Stage 4: a continuous trigger, and why the course never leaves one running. | `nb_van_stream`, `silver.van_status_live` |
| 9 | 6 | M11-L12 Change event streaming: Fabric side | Story: the till database itself (M05) sends every change. Why not the CDC connector (RT6). New eventstream `es_order_changes`, custom endpoint `orders_ces`, publish. **Manage access**: add the SQL server's identity as Contributor. Copy the namespace and hub into `sql/01-enable-ces.sql` (titled). `ces-setup.md`, commit. Azure SQL is not woken. | `es_shipment_changes`, `shipments_ces` |
| 10 | 7 | M11-L13 A test order, then turn it off | Connect in VS Code (wakes the database). Run `01-enable-ces.sql`. Run `02-test-order.sql`. **Data preview** shows INS, UPD, DEL (read `operation` and the row values). Run `03-disable-ces.sql`. Confirm `is_event_stream_enabled = 0`, disconnect, and do the Paused check (M05-L03 way). Compare `m11-l13-change-capture` (RT6). `ces-test.md`, commit. | `dbo.shipments`, shipment 900001 |
| 10 | 7 | M11-L14 Pause the stream; when the trial ends | Cleanup lesson: deactivate the `es_till` source and destinations, then pause `es_order_changes`. Check that no activator rule is running. Read the trial days left. Write `trial-end.md`: what stops, what stays, how to resume. Update `streaming-design.md` with what was built (2.1.3). Commit. | The same for SwiftShip |

If a writer splits a lesson, renumber the later lessons, rubrics, samples and `run_id` keys in the same commit, and record a provisional ruling. L03, L09 and L13 are the most likely to run long.

### Task 11: Navigation and finish

- [ ] Add the sidebar entry `M11 — Real-time: Eventstream, Eventhouse and KQL` in `site/astro.config.mjs`, and a start-here route step 12. Add links to the two simulators on the M11 overview page. In e2e `overview.spec.ts`: M11 count = 14 (or the final number), and the "not written yet" check moves to M12.
- [ ] Update `docs/status/progress-data.js` after every task. Add real-run **Part H** to the todo list.
- [ ] Dispatch `branch-reviewer` (Opus, high) on the whole branch with the provisional rulings. Then do one fix wave (`implementer`) and its re-check (`task-reviewer`), and run `E2E_PORT=4329 npm run verify` → exit 0.
- [ ] Write the execution record (below), then update:
  - the CLAUDE.md status
  - a new handoff note `docs/handoff/<date>-after-plan-12.md` with the Part H watch list:
    - the custom endpoint's Entra tab and the tenant setting
    - REST batch send with a Bearer token to a Fabric custom endpoint, and how `Body` becomes columns
    - the eventhouse destination's table creation
    - the Group by window labels
    - the lakehouse destination's schema choice
    - Activator **Set alert** on a queryset with a 1-minute frequency
    - CES into a custom endpoint with `AzureEventHubs` + Managed Identity on the free database
    - whether CES keeps the database awake
    - L14's pause labels
    - every Stage 4 unconfirmed label
  - the Git journal
  - memory
- [ ] Push the branch and open the PR. Print the NEXT SESSION block (owner merges; then the Plan 13 (M12) plan session on Opus). After the merge: `git switch main && git pull`, then `git branch -d feat/m11-real-time`.

## Rulings made during execution (owner can override)

- **P1** SwiftShip CES test (L13 Stage 3) updates promised_date, not status: a status change fires the M05 trigger, whose log row's foreign key would block the final delete. *Branch review: confirmed.*
- **P2** m11-expected.json gains an M11-L02 run for both companies (seed 4, 300 events, the late example event and its delay), because L02 quotes one late event; every quoted number must come from that file. *Branch review: confirmed.*
- **P3** (L05) The eventstream Group by windows on arrival time, not till_ts: Learn gives no event-time setting for Group by. Late lines are counted in their arrival minute and none are dropped, so the run total still equals items_total. L06+/L07 KQL windows can still use till_ts. *Branch review: confirmed.*
- **P4** (L08) Learn shows 'Live refresh' on Real-Time Dashboards instead of an auto-refresh interval: the lesson sets Live refresh 30 seconds with a fallback box. RT7 'leave auto refresh at default' is replaced by this. *Branch review: confirmed (replaces the RT7 auto-refresh wording).*
- **P5** (L10) Learn shows no schema choice on the eventstream lakehouse destination: pick bronze if a Schema box exists, else the table lands in dbo and the learner adds a table shortcut bronze.till_events, so L11 stays unchanged. Part H watch list: the same-lakehouse shortcut and readStream over it. *Branch review: confirmed.*
- **P6** (L09) The course work user likely has no mailbox, so the alert's proof is the query rows plus the rule's firing history, not the email. Table tiles cannot alert, so the dashboard fallback uses a Stat tile. *Branch review: confirmed.*
- **P5 addendum** (L10) Part H watch: the destination-written table might show under Unidentified in a schema-enabled lakehouse (not confirmable on Learn; no lesson text added).
- **P7** (L14) Learn: custom endpoint sources and direct-ingestion destinations have no pause switch. L14 stops the senders and deactivates the other destinations. Earlier lessons (L03, L09, L10, L12) that promise a pause must be reworded (fix wave). *Branch review: changed: wider scope (L01, L03-L12 and the SwiftShip trial-end.md answer reworded).*

## Execution record

- **Done:** Tasks 1-11. M11 has 14 lessons (no splits), each with a `lesson-reviewer` review; 123 lessons in total, 85 of 179 exam skills covered.
- **Review:** the Opus whole-branch review found no Critical problem and two Important ones (the "pause it" wording, the SwiftShip trial-end answer). One fix wave fixed all seven findings, with a scoped re-check.
- **Process note:** the L11-L14 review fixes were exact text and were applied without a lesson re-review; the branch review read those lessons.
- **Deferred minor fixes:** a UTF-16 `.env` without a byte-order mark gives a "Missing EVENTSTREAM_NAMESPACE" message; the simulator prints "Stopped." to stdout in one path and stderr in another; the progress-line test checks only the 100 threshold.
- **Not run on a real tenant:** everything; see the Part H watch list in `docs/handoff/2026-12-08-after-plan-12.md`.
