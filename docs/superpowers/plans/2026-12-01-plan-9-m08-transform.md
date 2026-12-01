# Plan 9 — M08 Transform with Notebooks (PySpark) and Dataflow Gen2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship module M08 in 15 lessons. FreshMart (and then SwiftShip) turns bronze into silver and a first gold layer:
- notebooks in PySpark and Spark SQL: profile, clean, type, fix duplicates and nulls, handle late rows with `MERGE`, join and flatten, aggregate, de-aggregate, partition
- Dataflow Gen2: the reference tables and the promotions, with profiling, merges and a schedule
- one pipeline that runs the dataflow and the notebooks in order, plus a notebook schedule

The module covers its 17 exam skills (DP-600 ×12, DP-700 ×5) and 3 Learn modules.

**Architecture:**
- **Task 1 (data):** a stdlib script computes every number a lesson quotes, and a Vitest test recomputes the key ones on its own.
- **Task 2 (tested notebook code):** the Plan 6/7 "lesson code is tested code" rule extends to notebook cells. Titled `python` and `sql` blocks must equal reference cell files. Python cells must parse. Table names come from a fixed list, and no cell may write to bronze or append.
- **Task 3 (rubrics):** rubrics and the SwiftShip answers.
- **Lessons:** the Plan 8 content pipeline: lesson-author → lesson-reviewer → commit, two at a time.
- **Finish:** navigation, the Opus branch review and the PR.

There is no new `check.py` check type. Spark itself never runs in CI.

**Tech Stack:**
- Microsoft Fabric (trial capacity): notebooks on the starter pool (PySpark, Spark SQL, Delta tables), lakehouse schemas
- Dataflow Gen2 (Power Query Online) with a lakehouse destination
- Pipelines: Notebook and Dataflow activities, base parameters
- Schedules for notebooks and dataflows
- Python stdlib (the expected-numbers script and the parse test), Vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md` §5.1 (the use cases), §5.2 (the lesson anatomy), §5.4 (M08: DP-700, DP-600), and the Flow row "Spark: partitions, transformations, actions, shuffle | M08". Also:
- `site/src/data/exams/coverage.yml`: every `module: M08` row and its `note:`
- `docs/exam-map/proposed-mapping.md` (rows 2.1.3–4.1.3 for DP-600 and 2.2.2–2.2.9 for DP-700)
- `CLAUDE.md` and `docs/context/content-authoring-guide.md` (the S24 time rule, §9a)
- the requirement packs: FreshMart R2, R5, R6, R7, R9; SwiftShip R2, R5, R6, R7, R8, R10
- `docs/handoff/2026-11-25-after-plan-8.md` ("For later plans")

## Global Constraints

- **Learning rules.** Every lesson obeys the CLAUDE.md learning rules and authoring guide §9a:
  - a TL;DR, and one action per step
  - "You should now see:" in every `<Step>`
  - Stage 3 inside `<SwiftShip>`, with cleanup first
  - Stage 4 with the "Checked against docs only. Not run on a real laptop." label and "How the exam asks about this"
- **Time (S24).** Stage 1 + Stage 2 must fit 25 minutes or less, and the SwiftShip turn is stated on its own line. Fabric UI lessons run long, so plan for about 10–12 one-action steps. Use form-screen bullet lists and navigation sentences from the start (guide §9a). A writer who can't fit stops and proposes a split, and the run session rules on it as a provisional ruling.
- **Concept bridges (learning rule 5).** The learner knows SQL only. Python and PySpark are taught in `<ConceptBridge lang="python">` / `lang="spark"` boxes the first time each idea appears, using the lesson's own data: a variable, a string, a list, a function call with named arguments, `import`, method chaining, a DataFrame. Never assume the M20/M21 tracks; they aren't written yet.
- **Name tokens only.** Use `{{WORKSPACE}}`, `{{LAKEHOUSE}}`, `{{ENV}}`, `{{REPO}}`. Notebook, dataflow and pipeline names are fixed course names (ruling T4).
- **Money.**
  - Notebooks and dataflows run on the **trial capacity**: free, but limited, and it ends 60 days after the trial started (point back to M07-L01).
  - Every notebook lesson ends with a **Stop session** step quoting the real status text.
  - Every schedule gets an end date the same day and is turned off in the same lesson.
  - **M08 never wakes the Azure SQL database** (ruling T3). The only exception is the M07-L08 optional path that L01 may send a learner back to, and that path has its own Paused check.
- **Security.** Sign-in is Microsoft Entra only (Organizational account). Never use keys, SAS tokens or SQL logins.
- **Bronze stays raw (FreshMart R7, SwiftShip R8).** No lesson writes to a `bronze.` table.
- **Exams.** Each lesson's frontmatter tags only the skills it really teaches. Coverage moves `planned → covered` in the same commit as the lesson. Follow every `note:`.
- **Rubrics.** ASCII only; hints never list answers; `section` starts with the lesson id. SwiftShip answers live only in `evaluation/reference/swiftship/`.
- **Branch.** Use `feat/m08-transform` in the main checkout (the plan commit is its first commit). Push after every lesson batch. Ship through a pull request with a green `verify`; the owner merges.
- **Session rules.** This plan runs in a **new Sonnet 5.5 / medium run session**. Judgement calls are recorded as *provisional rulings* (P1, P2, …) in the execution record. The `branch-reviewer` (Opus) confirms them. Start a fresh run session at a batch boundary once context passes ~200k tokens.

## Rulings made while writing this plan (owner can override)

- **T1 Eleven lessons:**

  | Lesson | Topic | Exam skills | Learn modules |
  |---|---|---|---|
  | L01 | Your first notebook (check bronze) | none | — |
  | L02 | Profile the orders: summary, null counts, walk-ins | DP-600 4.1.3 | — |
  | L03 | Profile the price lists: duplicates, DD/MM dates | DP-600 4.1.3 | — |
  | L04 | Clean the price lists in PySpark | DP-600 2.3.1, 2.3.7, 2.3.8, 2.3.9; DP-700 2.2.6, 2.2.9 | fabric-transform-data-notebooks |
  | L05 | Orders to silver with Spark SQL (types, nulls) | DP-600 2.3.7, 2.3.8; DP-700 2.2.6 | — |
  | L06 | Late orders: `MERGE` with a lookback window | DP-700 2.2.9; DP-600 2.3.7 | — |
  | L07 | Choose a tool, then your first Dataflow Gen2 | DP-700 2.2.2; DP-600 4.1.3, 2.3.1, 2.3.8 | fabric-transform-data-dataflows, use-dataflow-gen-2-fabric |
  | L08 | Send the dataflow to silver | DP-600 2.1.1, 2.2.2 (already covered; append M08-L08) | — |
  | L09 | Promotions in a dataflow: merge and filter | DP-600 2.3.6, 2.3.9 | — |
  | L10 | Schedule a dataflow, then turn it off | DP-600 2.2.5 | — |
  | L11 | Join and flatten: one wide sales table | DP-600 2.3.4, 2.3.6, 2.1.5; DP-700 2.2.7, 2.2.6 | — |
  | L12 | Daily sales: aggregate and partition | DP-600 2.3.5, 2.1.3; DP-700 2.2.8 | — |
  | L13 | Promotion days: de-aggregate and enrich | DP-600 2.3.5, 2.1.5 | — |
  | L14 | Build the pipeline | DP-600 2.2.3 | — |
  | L15 | Run it, read it, schedule it | DP-600 2.2.5 (notebook half) | — |

  The note on DP-600 2.3.5 and DP-700 2.2.8 says to teach them once and point out both exams. L12 does that.
- **T2 Where the tables go.** Everything is in `{{LAKEHOUSE}}`, the same lakehouse as M07.
  - **Silver** is cleaned, typed, one row per real thing.
  - **Gold** is shaped for a report question.
  - M08 builds the first gold tables in the lakehouse. M09 builds the warehouse star schema from silver.
  - **Fix M07-L03:** step 11 says "M08 fills `silver` and M09 fills `gold`". Change it to "M08 fills `silver` and starts `gold`; M09 adds the warehouse". This goes in Task 2, and the lesson keeps its PASS (a one-line fact fix).
- **T3 No Azure SQL in M08.** Bronze is an exact copy of the source (M07), so the R9/R10 "match the till" checks compare gold with bronze totals. The database stays paused all module.
- **T4 Fixed course names.**

  | Item | FreshMart | SwiftShip |
  |---|---|---|
  | Notebook L01–L03 | `nb_explore_bronze` | `nb_explore_bronze` |
  | Notebook L04 | `nb_silver_supplier_prices` | `nb_silver_rate_cards` |
  | Notebook L05–L06 | `nb_silver_orders` | `nb_silver_shipments` |
  | Dataflow L07–L08 | `df_silver_reference` (products, stores, customers) | `df_silver_reference` (routes, depots, customers) |
  | Dataflow L09–L10 | `df_silver_promotions` | `df_silver_fuel_surcharges` |
  | Notebook L11 | `nb_silver_sales_lines` | `nb_silver_parcel_shipments` |
  | Notebook L12 | `nb_gold_daily_sales` | `nb_gold_daily_routes` |
  | Notebook L13 | `nb_gold_promotions` | `nb_gold_parcel_surcharges` |
  | Pipeline L14 | `pl_bronze_to_gold` | `pl_bronze_to_gold` |

- **T5 The table list** (the Task 2 test allows only these names):
  - FreshMart:
    - bronze `orders, order_lines, products, stores, customers, supplier_price_lists, promotions`
    - silver `supplier_prices, orders, order_lines, products, stores, customers, promotions, sales_lines, promotion_days`
    - gold `daily_store_sales, product_promo_sales`
  - SwiftShip:
    - bronze `shipments, parcels, routes, depots, customers, rate_cards, fuel_surcharges`
    - silver `rate_cards, shipments, parcels, routes, depots, customers, fuel_surcharges, parcel_shipments, surcharge_days`
    - gold `daily_route_shipments, parcel_surcharges`
- **T6 "Late" without new data.** L05 builds `silver.orders` and `silver.order_lines` **as they stood on 31 October**, with a filter `order_ts < '2026-11-01'`. The story: silver was first built at the end of October.
  - L06 is "a week later". The November rows already in bronze (M07-L08) are the late arrivals.
  - A `MERGE` takes a **lookback window** of bronze rows: `order_ts >= newest silver order_ts minus lookback_days`, with `lookback_days = 7`. It updates only rows whose values differ and inserts the new ones.
  - The first run inserts 200 orders and 521 lines, and updates 0. A rerun changes 0. Stage 4 links this back to M07-L08's "What a watermark cannot see".
  - In L14, `lookback_days` becomes the notebook's parameter cell, and the pipeline passes it as a base parameter.
  - The final notebook must also work on an empty silver, so the L14 pipeline never breaks. It keeps `CREATE TABLE IF NOT EXISTS`, and the window uses `COALESCE(MAX(order_ts), TIMESTAMP '1900-01-01')`.
  - SwiftShip does the same on `booked_ts`: 150 shipments and 255 parcels.
- **T7 Nulls are decided per column, not blanket-filled.**
  - A blank `customer_id` is a **walk-in**. Silver keeps the NULL and adds `customer_type` (`walk-in` / `member`).
  - SwiftShip's blank `delivered_ts` means not delivered yet. Silver keeps it and adds `is_delivered`.
  - Stage 4 shows the three choices: drop, fill, or flag.
  - L13's left join shows a real missing value: SwiftShip parcels booked before the first surcharge week (2026-09-07) get no surcharge, and the lesson decides what to do with them.
- **T8 Dates in two formats** are parsed with `coalesce(to_date(col, 'yyyy-MM-dd'), to_date(col, 'dd/MM/yyyy'))`. The lesson then checks that 0 rows have a null `valid_from`. Bronze columns from the CSV copy may be strings, so every silver cell casts explicitly (`cast("decimal(10,2)")`, `cast("int")`).
- **T9 Partitioning (DP-600 2.1.3)** is taught honestly. L12 writes `gold.daily_store_sales` with `partitionBy("order_month")` (3 folders). The learner opens it in the lakehouse **Files** view of the table's folder (writer verifies the view on Learn). Stage 4 explains that tiny data should *not* be partitioned by day: the small-file problem, linked forward to M15.
- **T10 Dataflow Gen2 destination.**
  - The **Lakehouse** destination needs **Navigate using full hierarchy** (advanced options of the connection) to see the `silver` schema. Confirmed on Learn, "Dataflow Gen2 data destinations and managed settings".
  - Use **automatic settings** (Replace).
  - Stage 4 explains that Replace drops and recreates the table.
  - The source is the same lakehouse's bronze tables through the Lakehouse connector.
- **T11 Evidence in the SwiftShip repo** under `m08-transform/`:
  - **Notebooks** are exported as `.ipynb` (Learn: "How to use Microsoft Fabric notebooks → Export a notebook"; the writer confirms the menu path).
  - **Dataflows and the pipeline** are Markdown notes: queries, steps, destination settings and row counts.
  - Everything in Fabric is SelfCheck. `check.py` checks only that the files exist. Real item definitions come with Git integration in M14.
- **T12 Transformation tool choice (DP-700 2.2.2)** is a Compare in L07: notebook (PySpark / Spark SQL) vs Dataflow Gen2 vs T-SQL in a warehouse (M09) vs KQL (M11). The learner writes `transform-tool-choice.md` for SwiftShip.
- **T13 Spark Flow** (spec §6): `m08-l01-spark-basics` in L01 Stage 4 covers driver, executors, partitions, lazy transformations, actions and shuffle, on `bronze.orders`.
- **T14 The real run** gets a **Part E**: M08-L01–L15 on the Fabric trial, after Part D. If the owner's trial runs out before then, Part E starts with a new trial (M01-L05 says how).

## Review Focus

- **Bronze column types aren't what the cell expects.** The CSV-copied tables may hold every column as a string, so a cast or `to_date` silently gives NULL. Every silver cell casts explicitly. L04 and L05 each have a check step that "0 rows have a NULL in <column>" after the cast, and Task 1 publishes those zeros. The lesson-reviewer checks for this step in Tasks 4–5.
- **The learner skipped the November lines** (`bronze.order_lines` = 5269, not 5790). L01's count step has a Troubleshoot box that sends them to M07-L08 Stage 4 "Add the order lines", including its Paused check. SwiftShip gets the same for 2491 and 2746 parcels (Task 4).
- **Rerunning a notebook doubles the rows.** Silver and gold cells only overwrite or `MERGE`, never append. The Task 2 test rejects `mode("append")` and `INSERT INTO` in reference cells. Every notebook lesson ends with a "run it again, same count" step (Tasks 4–8).
- **The dataflow can't see the `silver` schema,** or writes into `dbo`. L08's destination step has a Troubleshoot box naming **Navigate using full hierarchy**, and the check step names the schema (Task 6).
- **Something keeps running on the trial:** a Spark session, the dataflow schedule (L10) or the notebook schedule (L15). Each lesson ends with Stop session or turn-off steps quoting the real status text. The lesson-reviewer checks for these in every task.

---

### Task 1: Expected numbers for every M08 check

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `site/public/datasets/m08_expected.py` (stdlib only; reads the CSVs, the landing files and the increment `.sql` rows from `generate_data.py`'s functions, or by parsing the files).
- Create its output, `site/public/datasets/m08-expected.json`.
- Create `site/tests/unit/m08-expected.test.ts`.

**Interfaces — Produces** `m08-expected.json`. Lessons quote these keys; nothing else may restate them.

```json
{
  "freshmart": {
    "bronze":  { "orders": 2200, "order_lines": 5790, "order_lines_without_november": 5269, "products": 0, "stores": 0, "customers": 0, "supplier_price_lists": 126, "promotions": 30 },
    "profile": { "price_list_duplicate_rows": 6, "price_list_ddmm_dates": 0, "walk_in_orders_to_oct": 0, "walk_in_orders": 0 },
    "silver":  { "supplier_prices": 120, "supplier_prices_null_dates": 0, "orders_to_oct": 2000, "order_lines_to_oct": 5269,
                 "merge_orders_inserted": 200, "merge_orders_updated": 0, "merge_order_lines_inserted": 521,
                 "orders": 2200, "order_lines": 5790, "sales_lines": 5790, "promotions": 30, "promotion_days": 0 },
    "gold":    { "daily_store_sales": 0, "daily_store_sales_partitions": 3, "store_7_2026_10_15_sales": "0.00",
                 "all_stores_2026_10_15_sales": "0.00", "product_promo_sales": 0, "product_promo_sales_on_promotion": 0 }
  },
  "swiftship": {
    "bronze":  { "shipments": 1650, "parcels": 2746, "parcels_without_november": 2491, "routes": 0, "depots": 0, "customers": 0, "rate_cards": 42, "fuel_surcharges": 9 },
    "profile": { "rate_card_duplicate_rows": 6, "rate_card_ddmm_dates": 0, "not_delivered": 0 },
    "silver":  { "rate_cards": 36, "rate_cards_null_dates": 0, "shipments_to_oct": 1500, "parcels_to_oct": 2491,
                 "merge_shipments_inserted": 150, "merge_shipments_updated": 0, "merge_parcels_inserted": 255,
                 "parcel_shipments": 2746, "fuel_surcharges": 9, "surcharge_days": 63 },
    "gold":    { "daily_route_shipments": 0, "daily_route_shipments_partitions": 3, "route_4_2026_09_01_shipments": 0,
                 "all_routes_2026_09_01_shipments": 0, "parcel_surcharges": 2746, "parcels_without_surcharge": 0 }
  }
}
```

The script computes every `0` placeholder. The non-zero values above are already known, and the test asserts them.

The definitions follow. They are the spec for the SQL/PySpark reference cells in Task 2, which must compute the same thing:
- `price_list_duplicate_rows` = rows minus distinct rows over all three files. `*_ddmm_dates` = rows whose `valid_from` contains `/`, counted *with* duplicates.
- `walk_in_orders*` = orders with a blank `customer_id`. `not_delivered` = shipments with a blank `delivered_ts`, including November.
- `*_to_oct` uses `order_ts < 2026-11-01` / `booked_ts < 2026-11-01`. The merge numbers follow T6: the window starts 7 days before the newest `*_to_oct` timestamp, rows match on the key, and an update happens only if a value differs.
- `sales_lines` = order lines inner-joined to orders, products and stores, and left-joined to customers.
- `parcel_shipments` = the same join for parcels, shipments, routes, depots (the from depot) and customers.
- `daily_store_sales` = distinct `(store_id, order_date)` over all 2200 orders. The amounts are `sum(quantity * unit_price)` rounded half-up to 2 places, as a string. Partitions = distinct `order_month` values.
- `daily_route_shipments` = distinct `(route_id, booked_date)` over all 1650 shipments. Counts are shipments.
- `promotion_days` = Σ (`ends_on` − `starts_on` + 1). `surcharge_days` = 9 × 7.
- `product_promo_sales` = distinct `(product_id, order_date)` from sales lines whose product has at least one promotion. `_on_promotion` counts those rows whose date falls inside one of that product's promotions.
- `parcels_without_surcharge` = parcels whose shipment's `booked_date` is before the first `week_starting`.

- [ ] **Step 1: Failing test** `m08-expected.test.ts`:
  - The JSON exists and has exactly the keys above.
  - Every known non-zero value matches the plan.
  - These are recomputed independently in TypeScript from the CSVs and landing files, and equal the JSON: `price_list_duplicate_rows`, `walk_in_orders_to_oct`, `promotion_days`, `daily_store_sales`, `store_7_2026_10_15_sales`, `rate_card_duplicate_rows`, `route_4_2026_09_01_shipments`, `parcels_without_surcharge`.
  - A second run of the script gives a byte-identical JSON.
  - Existing dataset files stay byte-identical (the existing determinism test still passes).
- [ ] **Step 2: See it fail, write the script, see it pass.** `cd site && npx vitest run tests/unit/m08-expected.test.ts tests/unit/datasets.test.ts`.
- [ ] **Step 3: Commit** `feat(data): expected numbers for the M08 transform lessons`.

### Task 2: Tested notebook code, the coverage note and the M07-L03 fix

Model: Sonnet 5.5 `implementer`.

**Files:**
- Modify `site/tests/unit/lesson-code-sync.test.ts`. Add `python` and `sql` blocks titled `m08-transform/<notebook>/<nn>-<name>.py|.sql`, checked against `evaluation/reference/freshmart/m08-transform/` and its stage snapshots under `evaluation/reference/freshmart/stages/<lessonId>/m08-transform/`. Reuse `syncProblems(files, ref, stagesDir, lang, folder)`.
- Create `site/tests/unit/notebook-cells.test.ts`.
- Create the FreshMart reference cells for every notebook in T4, under `evaluation/reference/freshmart/m08-transform/<notebook>/`:
  - Number the cells `01-…`, `02-…`.
  - A Spark SQL cell is a `.sql` file whose first line is `%%sql`.
  - A Python cell is a `.py` file with no `%` magics.
  - `nb_silver_orders/01-parameters.py` holds exactly `lookback_days = 7`.
  - The L05 (CREATE, as-at-31-October) version of `nb_silver_orders` goes in `stages/M08-L05/m08-transform/nb_silver_orders/`.
- Modify `site/src/data/exams/coverage.yml`: change the DP-600 2.2.3 note to "Notebook and dataflow activities are taught in M08-L14; M09 adds the stored-procedure step once the warehouse exists." The status stays `planned` until L14 lands (the 2.2.5 notebook half follows in L15).
- Modify `site/src/content/docs/modules/m07-fabric-lakehouse/l03-onelake-and-your-lakehouse.mdx` step 11 (T2).
- Modify `CLAUDE.md` "Project conventions": add a **Notebook lessons (Plan 9)** bullet summarising T5, T8 and the cell rules below.

**Rules the `notebook-cells.test.ts` enforces on every reference cell** (FreshMart and the SwiftShip `.ipynb` code cells from Task 3):
- Every `.py` cell, and every Python code cell in the SwiftShip `.ipynb` answers (skip cells whose first line starts with `%%`), parses: spawn `python -I -c "import ast,sys; ast.parse(open(sys.argv[1],encoding='utf-8').read())"`.
- Every `bronze.x` / `silver.x` / `gold.x` name is in the T5 list for that company.
- No cell writes to bronze: the patterns `saveAsTable("bronze.`, `INTO bronze.`, `TABLE bronze.`, and `MERGE INTO bronze.`.
- No cell appends: `mode("append")`, `.mode('append')` and `INSERT INTO` are rejected.
- Every `saveAsTable(` names a schema (`silver.` or `gold.`), so nothing lands in `dbo`.
- Every `.sql` cell starts with `%%sql`.

- [ ] **Step 1: Write the tests with fixtures:**
  - a good cell
  - a bronze write
  - an append
  - an unknown table `silver.order`
  - a bare `saveAsTable("orders")`
  - a Python syntax error
  - a titled block that differs from its reference

  Run `npx vitest run tests/unit/notebook-cells.test.ts tests/unit/lesson-code-sync.test.ts` and see the fixtures fail as expected.
- [ ] **Step 2: Write the reference cells.**
  - Each implements the Task 1 definitions, using `pyspark.sql.functions as F`.
  - Comments are short and beginner-plain.
  - Each writing cell ends with a `display(spark.sql("SELECT COUNT(*) …"))` or `.count()` check.
  - Run the tests again → pass.
- [ ] **Step 3: Coverage note and M07-L03.** Make both edits, then run `npm run check:coverage && npm run check:content`.
- [ ] **Step 4: Commit** `feat(test): notebook cells are tested code; M08 reference notebooks`.

### Task 3: Rubrics, SwiftShip answers and samples

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `evaluation/rubrics/M08-L01.yml` … `M08-L15.yml`.
- Create the answer files the good sample copies, under `evaluation/reference/swiftship/m08-transform/`:
  - Each `.ipynb` is valid nbformat 4 JSON holding the SwiftShip cells.
  - The `.md` notes give queries, steps, settings and counts from `m08-expected.json`.
- Extend the sample generator and `site/tests/unit/samples.test.ts` with the 15 ids. The broken sample lacks `nb_gold_daily_routes.ipynb` and nothing else.

**Checks (`file_exists` only, plus SelfCheck), path `m08-transform/…`:**

| Lesson | File |
|---|---|
| L01 | `nb_explore_bronze.ipynb` |
| L02 | `profile-notes.md` (each problem found in the shipments, its column and its count) |
| L03 | `profile-notes.md` (the rate-card findings added to the same file) |
| L04 | `nb_silver_rate_cards.ipynb` |
| L05 | `nb_silver_shipments.ipynb` |
| L06 | none (SelfCheck only: the same notebook changed) |
| L07 | `transform-tool-choice.md` |
| L08 | `df_silver_reference.md` |
| L09 | `df_silver_fuel_surcharges.md` |
| L10 | `df_silver_fuel_surcharges.md` (its Schedule section; check id `fuel-schedule-note-exists`) |
| L11 | `nb_silver_parcel_shipments.ipynb` |
| L12 | `nb_gold_daily_routes.ipynb` |
| L13 | `nb_gold_parcel_surcharges.ipynb` |
| L14 | none (SelfCheck only) |
| L15 | `pl_bronze_to_gold.md` |

Self-check examples stay FreshMart (Plan 8 ruling T20).

- [ ] **Step 1:** Write the rubrics and answers, then run `npm run build:rubrics && npm run check:rubrics`.
- [ ] **Step 2:** Run `npx vitest run tests/unit/samples.test.ts tests/unit/rubrics.test.ts tests/unit/no-reference-leak.test.ts tests/unit/notebook-cells.test.ts` → pass. `check.py M08` passes the good sample and fails only L12 on the broken one.
- [ ] **Step 3: Commit** `feat(eval): M08 rubrics, SwiftShip answers and samples`.

## Lesson tasks (4–9)

Each lesson task follows the Plan 8 steps:
1. `lesson-author` writes the lesson and runs its own fast checks.
2. The run session adds the glossary entries.
3. `lesson-reviewer` gives a PASS.
4. Coverage moves `planned → covered` for the lesson's skills and Learn modules. For DP-600 2.1.1 and 2.2.2 (already covered by M07-L05), append M08-L08 to their `lessons` and M08-L04 (ruling P12, changed by the branch review).
5. Commit one lesson per commit, and update the progress page.
6. After each batch of two: `site-tester` runs `E2E_PORT=4329 npm run verify`, then the run session pushes the branch.

**Writer brief.** The run session writes `.superpowers/sdd/2026-12-01-plan-9-m08-transform/lesson-common-brief.md`. It is copied from the Plan 8 brief, with an M08 section that gives:
- the Global Constraints and rulings T2–T13
- the key names in `m08-expected.json`
- the cell file rules from Task 2: a titled block must equal its reference cell. A lesson that needs a different version of a cell uses a stage snapshot.
- the "Stop session" and "run it again" rules

**Fabric UI labels.** Writers verify every label against Learn and say "labels may differ slightly; match by meaning". The lesson-reviewer also checks that the Stage 3 SwiftShip numbers come from `m08-expected.json`.

| Task | Batch | Lesson | Must teach (FreshMart, Stage 1) | SwiftShip Stage 3 |
|---|---|---|---|---|
| 4 | 1 | M08-L01 Your first notebook | New item → Notebook `nb_explore_bronze`; add `{{LAKEHOUSE}}` as the default lakehouse; the starter pool starts a session; ConceptBridge Python (a variable, a string, calling a function) and Spark (a DataFrame is a table you hold in code); `df = spark.read.table("bronze.orders")`, `df.count()` = 2200; `bronze.order_lines` = 5790 (Troubleshoot for 5269); `display(df)`; a `%%sql` cell with the same count; why `bronze.orders` and not `orders` (bare names go to `dbo`); **Stop session**. Stage 4: the Spark Flow (T13) | The same on `lh_ss`: shipments 1650, parcels 2746 (Troubleshoot for 2491); export `nb_explore_bronze.ipynb` |
| 4 | 1 | M08-L02 Profile the orders | In `nb_explore_bronze` on `bronze.orders`: Inspect, `df.summary()` and the table view's column statistics (verify the label); null count per column with a list comprehension (ConceptBridge: a list and a loop); walk-ins → `walk_in_orders`; start `profile-notes.md` in the FreshMart repo too; each finding is mapped to the R5 requirement it breaks; Stop session | Shipments: `not_delivered`; start `profile-notes.md` |
| 4 | 1 | M08-L03 Profile the price lists | In `nb_explore_bronze` on the price lists: duplicate rows = `count()` − `dropDuplicates().count()` → `price_list_duplicate_rows`; DD/MM dates → `price_list_ddmm_dates`; add the findings to `profile-notes.md`, each mapped to R5; Stop session. Stage 4: Data Wrangler as an alternative (read-only), and the dataflow profile coming in L07 | Rate cards duplicates and DD/MM; add to `profile-notes.md` |
| 5 | 2 | M08-L04 Clean the price lists | `nb_silver_supplier_prices`: read → `dropDuplicates()` → parse two date formats (T8) → cast `product_id` int, `cost_price` decimal(10,2) → filter `cost_price > 0` → `saveAsTable("silver.supplier_prices")` with `mode("overwrite")`; checks: 120 rows, 0 null dates, R5's "each supplier and product once" query; run again → still 120; Stop session | `nb_silver_rate_cards` → `silver.rate_cards` 36, R6 check |
| 5 | 2 | M08-L05 Orders to silver with Spark SQL | `nb_silver_orders` in `%%sql` cells: `CREATE OR REPLACE TABLE silver.orders AS SELECT` with `CAST`, `customer_type` via `CASE WHEN customer_id IS NULL` (T7), filter as at 31 October (T6); `silver.order_lines` the same way; checks 2000 / 5269 / walk-ins `walk_in_orders_to_oct` / 0 null timestamps; Stop session. Stage 4: PySpark vs Spark SQL for the same cell | `nb_silver_shipments` with `is_delivered`, 1500 / 2491 |
| 6 | 3 | M08-L06 Late orders: MERGE | Turn `nb_silver_orders`'s first cell into a parameter cell (`lookback_days = 7`, **Toggle parameter cell**); replace the create cells with `MERGE INTO silver.orders … WHEN MATCHED AND <values differ> THEN UPDATE … WHEN NOT MATCHED THEN INSERT`; the output row shows 200 inserted / 0 updated, then lines 521; run again → 0; `DESCRIBE HISTORY silver.orders` shows the MERGE; Stop session. Stage 4: why the window, the watermark link to M07-L08, how much lookback | `nb_silver_shipments` MERGE on `booked_ts`: 150 / 255 |
| 6 | 3 | M08-L07 Choose a tool, then your first Dataflow Gen2 | Compare `m08-l06-transform-tools` (T12); New item → Dataflow Gen2 `df_silver_reference`; Get data → Lakehouse → bronze `products`, `stores`, `customers`; **View → Column quality / Column distribution / Column profile** (4.1.3); change types (`is_active` → True/False, dates → Date); **Save** | `df_silver_reference` queries for routes, depots, customers; `transform-tool-choice.md` |
| 6 | 4 | M08-L08 Send the dataflow to silver | In `df_silver_reference`: a Lakehouse data destination on each of the three queries → **Navigate using full hierarchy** → `silver` (T10); automatic settings (Replace); **Save and run**; read **Recent runs**; check the three silver row counts in the SQL analytics endpoint; **Refresh now** → the same counts | Destinations for routes, depots, customers; `df_silver_reference.md` |
| 7 | 5 | M08-L09 Promotions in a dataflow: merge and filter | `df_silver_promotions`: bronze `promotions` → types → **Merge queries** with `products` (left outer) to add `product_name` → filter out promotions with `discount_pct` 0 or empty (state that the count stays 30; it is a guard for later files) → destination `silver.promotions`; run; check the count in the SQL analytics endpoint; `df_silver_promotions` notes | `df_silver_fuel_surcharges`: one value per week (R7: remove duplicates on `week_starting`), merge not needed, destination `silver.fuel_surcharges`, run; `df_silver_fuel_surcharges.md` |
| 7 | 5 | M08-L10 Schedule a dataflow, then turn it off | Workspace ellipsis → **Schedule** on `df_silver_promotions`; toggle **On**; refresh every few minutes, end date today; see the scheduled run in **Recent runs** or the next run time (verify labels); `silver.promotions` still 30 (Replace, not append); turn the schedule off and check no new run. Stage 4: schedule vs pipeline trigger, refresh limits, auto-pause after failures | The same for `df_silver_fuel_surcharges`, then off; add a Schedule section to `df_silver_fuel_surcharges.md` |
| 8 | 6 | M08-L11 Join and flatten | `nb_silver_sales_lines`: PySpark `join` (inner for orders, products, stores; **left** for customers: why), select a flat column list, add `line_amount = quantity * unit_price` and `order_date` (enrich, 2.1.5); `saveAsTable("silver.sales_lines")` overwrite; 5790 rows; walk-ins have NULL `first_name`; run again; Stop session. Stage 4: denormalize vs keep separate (M09 star schema) | `nb_silver_parcel_shipments` 2746 |
| 8 | 6 | M08-L12 Daily sales: aggregate and partition | `nb_gold_daily_sales`: `groupBy(store_id, store_name, region, order_date).agg(F.sum, F.countDistinct)`, add `order_month`, `partitionBy("order_month")` → `gold.daily_store_sales`; R2 check (store 7, 2026-10-15 = `store_7_2026_10_15_sales`); R9 check (all stores that day = the bronze total from the same day); open the table folder and see 3 month folders (T9); point out both exams (2.3.5 / 2.2.8); Stop session | `nb_gold_daily_routes`, route 4 on 2026-09-01, 3 folders |
| 9 | 7 | M08-L13 Promotion days | `nb_gold_promotions`: de-aggregate `silver.promotions` to one row per day with `F.explode(F.sequence(starts_on, ends_on))` → `silver.promotion_days` (`promotion_days`); join to sales lines → `gold.product_promo_sales` with `on_promotion` (R6); checks; Stop session. Stage 4: aggregate vs de-aggregate, granularity | `nb_gold_parcel_surcharges`: weeks → days (63), left join parcels, `parcels_without_surcharge` decided (T7) |
| 9 | 7 | M08-L14 Build the pipeline | `pl_bronze_to_gold`: Dataflow activity (`df_silver_reference`), then Dataflow (`df_silver_promotions`), then Notebook activities on success (`nb_silver_supplier_prices`, `nb_silver_orders` with base parameter `lookback_days` = 7, `nb_silver_sales_lines`, `nb_gold_daily_sales`, `nb_gold_promotions`); save and validate (7 activities, ~30 steps). Stage 4: notebook vs pipeline; the M09 stored-procedure step to come | SwiftShip pipeline built the same way (SelfCheck only, no file) |
| 10 | 8 | M08-L15 Run it, read it, schedule it | Run the whole pipeline; read it in Monitor; check the row counts; schedule `nb_gold_daily_sales` itself (Run, Schedule, end today), then turn it off with proof; `pl_bronze_to_gold` notes. Stage 4: notebook vs pipeline schedule | `pl_bronze_to_gold.md` for SwiftShip + notebook schedule then off |

If a writer splits a lesson, renumber the later lessons, rubrics and samples in the same commit, and record a provisional ruling.

### Task 10: Navigation and finish

- [ ] Add the sidebar entry `M08 — Transform: notebooks and dataflows` in `site/astro.config.mjs`, and a start-here route step 9. In e2e `overview.spec.ts`: M08 count = 15 (or the final number), and the "not written yet" check moves to M09.
- [ ] Update `docs/status/progress-data.js` after every task. Add the real-run **Part E** to the todo list.
- [ ] Dispatch `branch-reviewer` (Opus, high) on the whole branch with the provisional rulings. This is its first use (model-routing.md item 2). If the dispatch doesn't run on Opus, say so and ask the owner to switch the session to Opus for the review only. Then do one fix wave (`implementer`) and its re-check (`task-reviewer`), and run `E2E_PORT=4329 npm run verify` → exit 0.
- [ ] Execution record (below), then update:
  - the CLAUDE.md status
  - a new handoff note `docs/handoff/<date>-after-plan-9.md`
  - the Git journal
  - memory
  - the model-routing re-measure note (main-session share and median context versus Plans 1–8)
- [ ] Push the branch and open the PR. Print the NEXT SESSION block (P4, owner merges; then the Plan 10 plan session on Opus). After the merge: `git switch main && git pull`, then `git branch -d feat/m08-transform`.

## Rulings made during execution (owner can override)

(Run session: add provisional rulings P1, P2, … here. The branch review marks each one confirmed or changed.)

- **P1 (provisional)** `notebook-cells.test.ts` tolerates the SwiftShip answers folder being absent until Task 3 creates it (task order; no cost if wrong). **Branch review: confirmed.**
- **P2 (provisional)** SwiftShip full silver shipments/parcels after the MERGE equal `bronze.shipments` / `bronze.parcels`; lessons quote the bronze keys instead of adding two JSON keys (cost if wrong: two extra keys). **Branch review: confirmed.**
- **P3 (provisional)** `datasets.test.ts` excludes `m08-expected.json` from the determinism check because `m08_expected.py` generates it, not `generate_data.py` (one-line test change if wrong). **Branch review: confirmed.**
- **P4 (provisional)** MERGE child rows (order_lines/parcels) are merged for parents inside the lookback window; an update counts only when a value differs; the cells match. **Branch review: confirmed.**
- **P5 (provisional)** A SQL write cell may be followed by a separate check cell instead of ending with `COUNT(*)` (MERGE prints its own counts), so each cell stays one action. **Branch review: confirmed.**
- **P6 (provisional)** The lookback window reaches the `%%sql` MERGE cells through a temp view `orders_window` created in Python cell 04; L06 teaches it. **Branch review: confirmed.**
- **P7 (provisional) Split L02.** Review found 18 steps / ~28 min. L02 = Profile the orders; new L03 = Profile the price lists; later lessons +1; M08 = 12 lessons. **Branch review: confirmed.**
- **P8 (provisional)** Fabric Runtime 2.0 (Spark 4.1) keeps `spark.sql.ansi.enabled=false`, so a failed cast or `to_date` gives NULL, not an error; lessons never claim `CAST_INVALID_INPUT` by default and every silver cell has a "0 NULL after the cast" check. **Branch review: confirmed.**
- **P9 (provisional) Split L07.** The writer found ~22 steps / ~30 min. L07 = choose a tool + build the dataflow queries; new L08 = destinations to silver and run; later lessons +1; M08 = 13 lessons. **Branch review: confirmed.**
- **P10 (provisional)** DP-600 2.3.1 is not tagged on L07 (it only changes types, 2.3.8); 2.3.1 stays with M08-L04. **Branch review: confirmed.**
- **P11 (provisional) Split L09.** The writer found ~15 steps / ~29 min. L09 = promotions dataflow: merge, filter, destination and run; new L10 = schedule the dataflow, see a run, turn it off (DP-600 2.2.5, dataflow part; L14 keeps the notebook part); the schedule-off self-check moves to the new M08-L10 rubric, whose check is the Schedule section of `df_silver_fuel_surcharges.md`; later lessons +1; M08 = 14 lessons. **Branch review: confirmed.**
- **P12 (provisional)** M08-L11 does not tag DP-600 2.1.1 / 2.2.2 (the notebook way is only a Stage 4 sentence there: an over-tag). The step "append M08-L11" in the Lesson-tasks section is not followed; coverage keeps M07-L05 + M08-L08. The branch review decides whether a notebook lesson (L04/L05) should carry the notebook way. **Branch review: changed**: L04, not L11, carries the notebook way of DP-600 2.1.1/2.2.2.
- **P13 (provisional) Split L14.** The writer found ~30 steps / 35-45 min. L14 = Build the pipeline: create `pl_bronze_to_gold`, add the 7 activities (2 Dataflow + 5 Notebook), base parameter `lookback_days` = 7 on `nb_silver_orders`, chain with On success, save and validate (DP-600 2.2.3); new L15 = run it, read it in Monitor, check counts, schedule `nb_gold_daily_sales` (end date today) then turn it off with proof (DP-600 2.2.5, notebook half). The `pl_bronze_to_gold.md` file check and the schedule-off self-check move to the new M08-L15 rubric; L14 keeps self-checks only; batch 7 = L13 + L14, batch 8 = L15 with Task 10; M08 = 15 lessons. **Branch review: confirmed.**
- **P14 (provisional, confirmed)** L06's `DESCRIBE HISTORY` moved from Stage 1 to an optional Stage 4 section, for time.
- **P15 (provisional, confirmed)** Seven keys were added to `m08-expected.json` beyond the Task 1 list: sales_lines_walk_in, sales_lines_walk_in_with_name, sales_lines_member, sales_lines_member_with_name, promotions_with_product_name, fuel_surcharges_distinct_weeks and parcel_shipments_without_name.

## Execution record

- **Built by:** run session 1 (Tasks 1–3, L01–L07) and run session 2 (L08–L15, navigation, fixes), both Sonnet 5.5 medium; Opus branch review once.
- **Result:** 15 lessons (plan said 11) in 7 lesson batches; every lesson has a `lesson-reviewer` PASS. 17 exam skills and 3 Learn modules covered (56 of 179 skills in total). `verify` green after every batch and after the fix wave.
- **Rulings:** P1–P15 above, each marked by the branch review (all confirmed except P12, changed). Four splits for time (P7, P9, P11, P13).
- **Branch review:** no Critical findings. 4 Important and 10 Minor fixed in one fix wave and re-checked.
- **Deferred / for the real run (Part E):** check `spark.sql.ansi.enabled` in the first M08-L01 session (P8); confirm the unconfirmed Fabric labels listed in each lesson's Stage 4; time L12, L14 (24 steps) and L15 (about 5 minutes of waiting) against the 25-minute budget.
- **Process notes:** writers' reports are in `.superpowers/sdd/2026-12-01-plan-9-m08-transform/` (git-ignored). Reviewers kept finding derived counts, hidden actions in "You should now see", unexplained jargon, and over-tagged exam skills; the next plan's writer brief should list them up front.
