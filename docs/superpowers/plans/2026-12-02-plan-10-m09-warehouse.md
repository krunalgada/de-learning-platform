# Plan 10 — M09 Warehouse and T-SQL Serving Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship module M09 in 17 lessons. FreshMart (and then SwiftShip) turns silver into a star schema in a Fabric warehouse and serves it with T-SQL:
- query the lakehouse and the warehouse with SQL and the visual query editor
- design and build a star: a calendar, Type 1 dimensions, a Type 2 customer dimension driven by a real change in the source database, and a fact table
- views, an inline function and stored procedures, window functions for rankings and running totals
- a category tree walked with a recursive CTE in Azure SQL (the warehouse cannot recurse), copied into the warehouse by a pipeline, a department roll-up and a bridge table
- stored-procedure steps added to `pl_bronze_to_gold`

The module covers its 8 exam skills (DP-600 ×5, DP-700 ×1, DP-800 ×2), appends to DP-600 2.2.2 and 2.2.3, and covers 5 Learn modules.

**Architecture:**
- **Task 1 (data):** the generator gains the source reference tables and the December change scripts; a stdlib script computes every number a lesson quotes; a Vitest test recomputes the key ones on its own.
- **Task 2 (tested warehouse code):** the "lesson code is tested code" rule extends to warehouse T-SQL. Titled `sql` blocks `m09-warehouse/<path>` must equal the reference files. A new lint test rejects T-SQL the Fabric warehouse doesn't support. The reference Azure SQL projects gain the new source tables and view (built by the existing dotnet test). The `{{WAREHOUSE}}` name token is added.
- **Task 3 (rubrics):** rubrics with real `sql_defines` and `mermaid_*` checks, the SwiftShip answers and samples.
- **Lessons:** the Plan 9 content pipeline: lesson-author → lesson-reviewer → commit, two at a time.
- **Finish:** navigation, the Opus branch review and the PR.

No new `check.py` check type. Nothing runs against Fabric or Azure in CI.

**Tech Stack:**
- Microsoft Fabric (trial capacity): Warehouse, the lakehouse SQL analytics endpoint, the SQL query editor and visual query editor, cross-database queries, pipelines (Copy activity into a warehouse, Stored procedure activity)
- Fabric Warehouse T-SQL: `MERGE`, `IDENTITY` (bigint), `IDENTITY_INSERT`, `DBCC CHECKIDENT(…, RESEED)`, views, inline table-valued functions, stored procedures, window functions, CTEs
- Azure SQL Database (the free M05 source database) and its SQL project (`dotnet build`, publish as in M05-L05)
- Python stdlib (generator, expected numbers), Vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md` §5.1 (use cases), §5.2 (lesson anatomy), §5.4 (M09: DP-700, DP-600) and the Compare row "Slowly changing dimensions type 1 vs type 2 | M09". Also:
- `site/src/data/exams/coverage.yml`: every `module: M09` row and its `note:`, plus the DP-600 2.2.3 note
- `docs/exam-map/proposed-mapping.md` (M09 rows; DP-800 1.3.1/1.3.2 moved into M09)
- `CLAUDE.md` and `docs/context/content-authoring-guide.md` (S24 time rule, §9a)
- the requirement packs: FreshMart R2, R3 (department roll-up only), R9, N5, N6; SwiftShip R2, R10, N5, N6
- `docs/handoff/2026-12-02-after-plan-9.md` ("Lessons learned in Plan 9")
- Learn pages read for this plan: "T-SQL surface area in Fabric Data Warehouse", "IDENTITY columns in Fabric Data Warehouse", "Data types in Fabric Data Warehouse", "Dimensional modeling in Microsoft Fabric Warehouse" (dimension tables, load tables), "Use the stored procedure activity", "Data Warehouse connector overview"

## Global Constraints

- **Learning rules.** Every lesson obeys the CLAUDE.md learning rules and authoring guide §9a:
  - a TL;DR, and one action per step
  - "You should now see:" in every `<Step>`
  - Stage 3 inside `<SwiftShip>`, with cleanup first
  - Stage 4 with the "Checked against docs only. Not run on a real laptop." label and "How the exam asks about this"
- **Time (S24).** Stage 1 + Stage 2 must fit 25 minutes or less, and the SwiftShip turn is stated on its own line. Aim for 10–12 one-action steps; a repeated screen is one step per screen. A writer who can't fit stops and proposes a split, and the run session rules on it as a provisional ruling.
- **T-SQL beyond basic SQL is a new term.** The learner knows `SELECT … FROM … WHERE … GROUP BY` and the M05 objects (view, scalar and table-valued function, stored procedure, trigger). Explain every new keyword the first time: `MERGE` in T-SQL (they met it in Spark SQL in M08-L06; say so), `IDENTITY`, `IDENTITY_INSERT`, CTE, `OVER (PARTITION BY … ORDER BY …)`, `ROWS BETWEEN …`, three-part names, `CROSS APPLY` if used.
- **Fabric Warehouse T-SQL limits (Learn, read 2026-12-02).** No recursive queries, no triggers, no `nvarchar`/`nchar`/`datetime`/`smalldatetime`/`datetimeoffset`/`money`/`smallmoney`/`tinyint`/`text`/`ntext`/`image`/`xml`/`geography`/`geometry` in tables, `IDENTITY` only as `bigint` with no seed or increment, primary keys only `NOT ENFORCED`, `datetime2` up to 6 digits. The lakehouse SQL analytics endpoint is read-only for tables (views, functions and procedures are allowed there). Task 2's lint test enforces this.
- **Never quote a surrogate key value.** `IDENTITY` values have gaps and no order. Lessons find rows by natural key (`store_id = 7`, `customer_id = …`), never "store_key 7". The unknown member is the only fixed key: `-1`.
- **Name tokens only.** Use `{{WORKSPACE}}`, `{{LAKEHOUSE}}`, `{{WAREHOUSE}}` (new, Task 2), `{{SQL_SERVER}}`, `{{SQL_DB}}`, `{{REPO}}`. Warehouse schemas, tables, procedures, views and the pipeline are fixed course names (ruling W4).
- **Money.**
  - The warehouse runs on the **trial capacity**: free, limited, and it ends 60 days after the trial started (point back to M07-L01).
  - Warehouse queries leave nothing running. No lesson creates a schedule; L17 reuses the M08 pipeline and runs it once by hand.
  - **Azure SQL is woken only in L07, L12, L13 and L14.** Each of those lessons ends with the Paused check from M05-L03.
- **Security.** Sign-in is Microsoft Entra only (Organizational account). Never use keys, SAS tokens or SQL logins.
- **Bronze stays raw; silver and gold in the lakehouse are not written by M09.** M09 writes only to the warehouse (`{{WAREHOUSE}}`) and, in L07/L12/L13, to the Azure SQL source through its documented scripts and the SQL project.
- **Exams.** Each lesson's frontmatter tags only the skills it really teaches. Coverage moves `planned → covered` in the same commit as the lesson. Follow every `note:` (the DP-800 1.3.1 note is corrected in Task 2, ruling W3).
- **Rubrics.** ASCII only; hints never list answers; `section` starts with the lesson id. SwiftShip answers live only in `evaluation/reference/swiftship/`.
- **Branch.** Use `feat/m09-warehouse` in the main checkout (the plan commit is its first commit). Push after every lesson batch. Ship through a pull request with a green `verify`; the owner merges.
- **Session rules.** This plan runs in a **new Sonnet 5.5 / medium run session**. Judgement calls are recorded as *provisional rulings* (P1, P2, …) in the execution record. The `branch-reviewer` (Opus) confirms them. Start a fresh run session at a batch boundary once context passes ~200k tokens.

## Rulings made while writing this plan (owner can override)

- **W1 Seventeen lessons:**

  | Lesson | Topic | Exam skills | Learn modules |
  |---|---|---|---|
  | L01 | Query the lakehouse with SQL and the visual query editor | DP-600 4.2.1 | — |
  | L02 | Your first warehouse, and a cross-database query | DP-600 4.2.2 | get-started-data-warehouse |
  | L03 | Design the FreshMart star | DP-700 2.1.2 | design-dimensional-models-fabric |
  | L04 | Create the star tables and the calendar | DP-600 2.3.2 | — |
  | L05 | Type 1 dimensions with a stored procedure | DP-600 2.3.2, 2.1.4 | fabric-transform-data-tsql |
  | L06 | The customer dimension: Type 2, first load | DP-600 2.3.2, 2.1.4 | — |
  | L07 | December: the source changes | none | — |
  | L08 | Apply the changes: Type 1 and Type 2 side by side | DP-600 2.3.2 | — |
  | L09 | Load the fact table | DP-600 2.3.2; DP-700 2.1.2 | load-data-into-microsoft-fabric-data-warehouse |
  | L10 | Views and a function for the report | DP-600 2.1.4 | — |
  | L11 | Rankings and running totals (window functions) | DP-800 1.3.2; DP-600 4.2.2 | query-data-warehouse-microsoft-fabric |
  | L12 | Merchandising tables in the source database | none | — |
  | L13 | Walk the category tree: CTEs and recursion in Azure SQL | DP-800 1.3.1 | — |
  | L14 | Copy the tree into the warehouse with a pipeline | DP-600 2.2.2 (append M09-L14) | — |
  | L15 | A department roll-up from the tree | DP-700 2.1.2; DP-600 2.3.2 | — |
  | L16 | A bridge table: product ranges | DP-600 2.3.3 | — |
  | L17 | Load the warehouse from the pipeline | DP-600 2.2.3 (append M09-L17) | — |

- **W2 Where things live.**
  - One warehouse `{{WAREHOUSE}}` (default `wh_{{PROJECT}}`) in `{{WORKSPACE}}`, the same workspace as `{{LAKEHOUSE}}`, so three-part cross-database names work: `{{LAKEHOUSE}}.silver.stores`.
  - Warehouse schemas: `dim`, `fact`, `etl` (procedures), `rpt` (views, functions), `stg` (copied reference tables).
  - The warehouse reads silver from the lakehouse and never writes to it.
  - Learner evidence goes in `m09-warehouse/` of the learner repo as `.sql` files run in the warehouse in number order. Real warehouse source control comes with Git integration in M14.
- **W3 Recursion runs in Azure SQL.** Fabric Warehouse doesn't support recursive queries (Learn, "T-SQL surface area", Limitations). L13 teaches a plain CTE (works in both) and then the recursive CTE in the M05 Azure SQL database, saved as the view `dbo.v_category_paths` in the SQL project. L14 copies that view's flat result into the warehouse. Correct the DP-800 1.3.1 note in `coverage.yml` to: "Include recursive CTEs (FreshMart product-category tree). They run on Azure SQL (M09-L13). Fabric Warehouse does not support recursive queries: say so, and show the plain CTE working in both." The DP-800 1.3.2 note stays (window functions do work in both).
- **W4 Fixed course names.**

  | Item | FreshMart | SwiftShip |
  |---|---|---|
  | Calendar | `dim.calendar` | `dim.calendar` |
  | Type 1 dimensions | `dim.store`, `dim.product` | `dim.depot`, `dim.route` |
  | Type 2 dimension | `dim.customer` | `dim.customer` |
  | Fact | `fact.sales` (grain: one order line) | `fact.parcels` (grain: one parcel) |
  | Load procedures | `etl.usp_load_dim_store`, `etl.usp_load_dim_product`, `etl.usp_load_dim_customer`, `etl.usp_load_fact_sales`, `etl.usp_load_product_ranges` | `etl.usp_load_dim_depot`, `etl.usp_load_dim_route`, `etl.usp_load_dim_customer`, `etl.usp_load_fact_parcels`, `etl.usp_load_route_groups` |
  | Report objects | `rpt.v_sales`, `rpt.fn_store_day_sales` | `rpt.v_parcels`, `rpt.fn_route_day_shipments` |
  | Source tree table, view | `dbo.product_categories`, `dbo.v_category_paths` | `dbo.network_areas`, `dbo.v_area_paths` |
  | Source group tables | `dbo.product_ranges`, `dbo.product_range_members` | `dbo.route_groups`, `dbo.route_group_members` |
  | Staging copies | `stg.category_paths`, `stg.product_ranges`, `stg.product_range_members` | `stg.area_paths`, `stg.route_groups`, `stg.route_group_members` |
  | Hierarchy column | `dim.product.department` | `dim.depot.area` |
  | Bridge | `dim.product_range`, `dim.product_range_bridge` | `dim.route_group`, `dim.route_group_bridge` |
  | Pipeline | `pl_reference_to_warehouse` (new, L14); `pl_bronze_to_gold` (M08, extended in L17) | same names |

- **W5 The star columns** (the SwiftShip star mirrors it: depot ↔ store, route ↔ product, parcel ↔ order line, `account_type` ↔ `loyalty_tier`).
  - `dim.calendar`: `date_key int` (YYYYMMDD, Learn's one exception to meaningless keys), `calendar_date date`, `year smallint`, `month_number smallint`, `month_name varchar(10)`, `day_name varchar(10)`, `is_weekend bit`. One row per day of 2026 (365), built from a `VALUES` digits cross join (no recursion, no system tables).
  - Every other dimension: `<name>_key bigint IDENTITY`, the natural key (`store_id int`, …), the attributes as `varchar`/`int`/`bit`, and an unknown member with key `-1` inserted with `SET IDENTITY_INSERT … ON`, then `DBCC CHECKIDENT('…', RESEED)`.
  - `dim.customer` adds `valid_from date`, `valid_to date`, `is_current bit` (the unknown member is always current, 1900-01-01 to 9999-12-31). **Type 2 columns:** `loyalty_tier`, `city` (SwiftShip `account_type`, `city`). **Type 1 column:** `first_name`, overwritten in every version.
  - `fact.sales`: `date_key int`, `store_key bigint`, `product_key bigint`, `customer_key bigint`, `order_id int`, `line_no int` (a degenerate dimension: explain it), `quantity int`, `unit_price decimal(10,2)`, `line_amount decimal(12,2)`. SwiftShip `fact.parcels`: `date_key`, `depot_key` (the from depot), `route_key`, `customer_key`, `shipment_id`, `parcel_id`, `weight_kg decimal(6,1)`, `is_delivered bit`.
  - Primary keys are added `NOT ENFORCED`, with one sentence on what that means (Fabric doesn't check them; the load must).
- **W6 Type 2 rules.**
  - First load: every customer gets one version with `valid_from = '1900-01-01'`, `valid_to = '9999-12-31'`, `is_current = 1`.
  - A later run with `@load_date date = NULL` (NULL means today, `CAST(SYSUTCDATETIME() AS date)`):
    1. updates `first_name` in all versions where it differs (Type 1);
    2. expires the current version when `loyalty_tier` or `city` differs: `valid_to = DATEADD(day, -1, @load_date)`, `is_current = 0`;
    3. inserts a new current version for every expired one and for new customers.
  - It is one procedure with three statements, not one `MERGE`: say why in Stage 4 (one `MERGE` can't both expire and insert the same key).
  - Facts join the version that was valid on the order date: `order_date BETWEEN valid_from AND valid_to`. All FreshMart orders are September–November 2026, so every fact line keeps the **old** version after the December change. L09 says so, and Stage 4 explains why that's the point of Type 2.
- **W7 The December change is real.** Task 1 generates `site/public/datasets/<company>/sql/increments/customers_2026-12-changes.sql` (the M07-L08 increments pattern):
  - FreshMart: 6 customers change `loyalty_tier`, 2 other customers move `city`, 1 store is renamed, and `scd2_example_customer_id` (one of the 6) also gets a `first_name` spelling fix, so its history shows Type 1 and Type 2 together: two versions, both with the new spelling.
  - SwiftShip: 6 `account_type` changes, 2 city moves, 1 depot renamed, and the same name fix on its example customer.
  - Every statement is an `UPDATE … WHERE <key> = n` to a fixed value, so running it twice changes nothing more.
  - L07 runs it in the Azure SQL query editor, runs `pl_sql_full_to_bronze` (M07-L07) and then **Refresh now** on `df_silver_reference` (M08-L08), and ends with the Paused check. The expected result: 8 new customer versions (`dim.customer` 501 → 509), 40 stores still 40.
- **W8 Reference data enters through the source database** (L12) as SQL project tables seeded by `Scripts/PostDeployment.sql` `MERGE`, the M05-L09 way. They are not run as ad-hoc scripts.
  - FreshMart `dbo.product_categories (category_id int PK, category_name varchar(50), parent_category_id int NULL)`, exactly these 12 rows: 1 All products (root); 2 Fresh food, 3 Cupboard, 4 Home (parent 1); 5 Produce, 6 Chilled (parent 2); 7 Fruit, 8 Vegetables (parent 5); 9 Dairy (parent 6); 10 Bakery (parent 2); 11 Drinks (parent 3); 12 Household (parent 4). The six leaves equal `products.category`. Depth is ragged: Fruit, Vegetables and Dairy at depth 3; Bakery, Drinks and Household at depth 2.
  - SwiftShip `dbo.network_areas (area_id, area_name, parent_area_id)`, these 19 rows: 1 UK network; 2 England, 3 Scotland, 4 Wales (parent 1); 5 North England, 6 Midlands, 7 South England (parent 2); leaves are the 12 depot cities: Leeds, Manchester, Newcastle, Sheffield (5); Birmingham, Nottingham (6); Bristol, London, Southampton (7); Glasgow, Edinburgh (3); Cardiff (4).
  - FreshMart `dbo.product_ranges (range_id, range_name)`: 5 ranges (Breakfast, Lunchbox, Healthy choice, Baking, Cleaning). `dbo.product_range_members (range_id, product_id)`: the generator picks a deterministic set, with every range holding 5–10 products and at least 6 products in two ranges. SwiftShip `dbo.route_groups`: 4 groups (Night trunk, Scotland link, Coastal, Express corridor) and `route_group_members` with at least 4 routes in two groups.
  - The department (area) of a leaf = its depth-1 ancestor (Fresh food / Cupboard / Home; England / Scotland / Wales).
- **W9 Fact load is truncate-and-insert; dimensions never are.** Learn: never truncate a dimension with surrogate keys. Facts are small here and fully rebuilt by `etl.usp_load_fact_sales`; Stage 4 quotes Learn's "load incrementally when you can" and links forward to M15. The lint test rejects `TRUNCATE TABLE dim.` except the two bridge tables.
- **W10 Visual query editor (4.2.1/4.2.2).** L01 and L02 build one query each in the visual query editor and open its SQL (writer verifies the label on Learn, "Query using the visual query editor"). Both lessons note that DP-600 4.2.1 and 4.2.2 are one SQL skill on two layers (the coverage note).
- **W11 Evidence in the SwiftShip repo:**
  - warehouse scripts and queries in `m09-warehouse/` (checked with `sql_defines` and `file_exists`)
  - the star diagram in `m09-warehouse/star-schema.md` (checked with `mermaid_entities`, `mermaid_relationships`, `mermaid_keys`)
  - source-project changes in `m05-source-db/` (checked with `sql_defines`)
  - pipeline and change notes as Markdown
- **W12 The real run** gets a **Part F**: M09-L01–L17 on the Fabric trial, after Part E.

## Review Focus

- **A changed reference file breaks an earlier lesson.** L12 changes `Scripts/PostDeployment.sql` in both reference SQL projects, and L15 changes `etl.usp_load_dim_product`. Before changing a file an earlier lesson quotes, copy its current version into that lesson's stage folder (`stages/<lessonId>/…`). Task 2 does this first, and `lesson-code-sync.test.ts` must stay green after every lesson commit.
- **Rerunning a load procedure doubles rows.** Every `etl.` procedure must be safe to run twice. Each lesson that runs one has a "run it again, same counts" step. Task 1 publishes the counts, and Task 2's reference procedures are checked by the lint rules (no `INSERT INTO dim.` without a `NOT EXISTS`/`MERGE` guard; no `TRUNCATE` of dimensions).
- **The learner skipped L07, or didn't refresh silver.** Then `etl.usp_load_dim_customer` finds 0 changes and `dim.customer` stays 501, not 509. L08's first check step has a Troubleshoot box that sends them to L07 steps 3–6 (including the Paused check) and says the script is safe to run again.
- **The warehouse can't see the lakehouse.** A different workspace or name gives "Invalid object name" on `{{LAKEHOUSE}}.silver.…`. L02's cross-database step has a Troubleshoot box (same workspace, the name from My Names, the lakehouse added in the explorer).
- **Azure SQL habits in warehouse code** (`nvarchar`, `datetime`, `IDENTITY(1,1)`, a recursive CTE, a trigger, a write to the read-only endpoint). The Task 2 lint test rejects these in reference and SwiftShip answer files; the lesson-reviewer checks prose and untitled blocks.

---

### Task 1: Source reference data, December changes and expected numbers

Model: Sonnet 5.5 `implementer`.

**Files:**
- Modify `site/public/datasets/generate_data.py`: add the W7 change scripts and the W8 reference rows. Existing outputs stay byte-identical.
- Create `site/public/datasets/<company>/product_categories.csv`, `product_ranges.csv`, `product_range_members.csv` (FreshMart) and `network_areas.csv`, `route_groups.csv`, `route_group_members.csv` (SwiftShip), for the data dictionary and the tests.
- Create `site/public/datasets/<company>/sql/increments/customers_2026-12-changes.sql` (W7).
- Create `site/public/datasets/m09_expected.py` (stdlib; reads the CSVs, the increments and `m08-expected.json`) and its output `site/public/datasets/m09-expected.json`.
- Create `site/tests/unit/m09-expected.test.ts`.
- Modify the two data dictionary pages (`use-cases/*/data-dictionary.mdx`) with the new tables.

**Interfaces — Produces** `m09-expected.json`. Lessons quote these keys; nothing else restates them. Values shown are known; `0` and `""` are computed.

```json
{
  "freshmart": {
    "source":    { "product_categories": 12, "category_leaves": 6, "category_max_depth": 3, "fresh_food_descendants": 6,
                   "product_ranges": 5, "product_range_members": 0, "products_in_two_ranges": 0,
                   "december_tier_changes": 6, "december_city_moves": 2, "december_name_fixes": 1, "december_store_renames": 1,
                   "scd2_example_customer_id": 0, "scd2_example_old_tier": "", "scd2_example_new_tier": "",
                   "scd2_example_old_first_name": "", "scd2_example_new_first_name": "",
                   "renamed_store_id": 0, "renamed_store_new_name": "" },
    "warehouse": { "calendar": 365, "dim_store": 41, "dim_product": 121, "dim_customer_first_load": 501,
                   "dim_customer_after_december": 509, "dim_customer_current": 501, "dim_customer_expired": 8,
                   "fact_sales": 5790, "fact_sales_unknown_customer": 0, "fact_sales_null_keys": 0, "fact_sales_on_expired_versions": 0,
                   "fact_sales_total": "0.00", "store_7_2026_10_15_sales": "0.00", "all_stores_2026_10_15_sales": "0.00",
                   "top_store_per_region_2026_10": {}, "store_7_running_total_to_2026_10_15": "0.00",
                   "products_with_department": 120, "sales_by_department": {},
                   "dim_product_range": 6, "product_range_bridge": 0,
                   "sum_of_range_sales": "0.00", "sales_in_any_range": "0.00" }
  },
  "swiftship": {
    "source":    { "network_areas": 19, "area_leaves": 12, "area_max_depth": 3, "england_descendants": 12,
                   "route_groups": 4, "route_group_members": 0, "routes_in_two_groups": 0,
                   "december_account_type_changes": 6, "december_city_moves": 2, "december_name_fixes": 1, "december_depot_renames": 1,
                   "scd2_example_customer_id": 0, "scd2_example_old_type": "", "scd2_example_new_type": "",
                   "scd2_example_old_first_name": "", "scd2_example_new_first_name": "",
                   "renamed_depot_id": 0, "renamed_depot_new_name": "" },
    "warehouse": { "calendar": 365, "dim_depot": 13, "dim_route": 31, "dim_customer_first_load": 401,
                   "dim_customer_after_december": 409, "dim_customer_current": 401, "dim_customer_expired": 8,
                   "fact_parcels": 2746, "fact_parcels_unknown_customer": 0, "fact_parcels_null_keys": 0, "fact_parcels_on_expired_versions": 0,
                   "route_4_2026_09_01_shipments": 0, "all_routes_2026_09_01_shipments": 0,
                   "top_route_per_from_depot_2026_09": {}, "route_4_running_shipments_to_2026_09_15": 0,
                   "depots_with_area": 12, "parcels_by_area": {},
                   "dim_route_group": 5, "route_group_bridge": 0,
                   "sum_of_group_parcels": 0, "parcels_in_any_group": 0 }
  }
}
```

Definitions (also the spec for the Task 2 reference T-SQL, which must compute the same thing):
- `fresh_food_descendants` / `england_descendants` = nodes below that node at any depth.
- `fact_sales_unknown_customer` = order lines whose order has a blank `customer_id` (walk-ins), over all 2200 orders.
- `fact_sales_on_expired_versions` = lines of the 8 changed customers: after the December change their `customer_key` points at the now-expired version (W6). SwiftShip the same for parcels.
- `dim_customer_current` counts `is_current = 1` rows including the unknown member (which is always current).
- `*_2026_10_15_sales`, `route_4_…`, `all_routes_…` must equal the same-named `m08-expected.json` values (the test asserts it: one number, three layers).
- `top_store_per_region_2026_10` = for each region, `{store_id, store_name, sales}` of the store ranked 1 by October 2026 sales (`RANK`; ties list both). SwiftShip: per from-depot, the route ranked 1 by September 2026 shipment count.
- `store_7_running_total_to_2026_10_15` = store 7's cumulative sales from 2026-10-01 through 2026-10-15. SwiftShip: route 4's cumulative shipments from 2026-09-01 through 2026-09-15.
- `sales_by_department` = `{department: sales}` over all 5790 lines. SwiftShip `parcels_by_area` = `{area: parcels}` by the from depot.
- `dim_product_range` / `dim_route_group` include the unknown member (5 + 1, 4 + 1).
- `sum_of_range_sales` = Σ over ranges of the sales of that range's products (counts a product once per range). `sales_in_any_range` = sales of products in at least one range (each line once). The difference is the double count L16 shows. SwiftShip: parcels the same way.
- Money is `sum(quantity * unit_price)` rounded half-up to 2 places, as a string.

- [ ] **Step 1: Failing test** `m09-expected.test.ts`:
  - The JSON has exactly the keys above, and every known value matches.
  - The tree CSVs equal the W8 rows exactly, and the six FreshMart leaves equal the distinct `products.category` values (SwiftShip: the 12 depot cities).
  - The change scripts contain only `UPDATE` statements, each with a `WHERE <key> = <n>`, and touch the W7 counts of distinct rows.
  - Recomputed independently in TypeScript from the CSVs and scripts, and equal to the JSON: `fresh_food_descendants`, `dim_customer_after_december`, `fact_sales_unknown_customer`, `top_store_per_region_2026_10` for one region, `store_7_running_total_to_2026_10_15`, `sum_of_range_sales`, `sales_in_any_range`, `route_4_running_shipments_to_2026_09_15`.
  - The three-layer equality with `m08-expected.json`.
  - A second run of `m09_expected.py` and of the generator gives byte-identical files; existing dataset files are unchanged (`datasets.test.ts` still passes; exclude `m09-expected.json` from its determinism list the way P3 did for M08).
- [ ] **Step 2: See it fail, write the generator change and the script, see it pass.** `cd site && npx vitest run tests/unit/m09-expected.test.ts tests/unit/datasets.test.ts tests/unit/m08-expected.test.ts`. Delete `site/public/datasets/__pycache__` before committing.
- [ ] **Step 3: Commit** `feat(data): M09 source reference data, December changes and expected numbers`.

### Task 2: Tested warehouse code, the warehouse token and the source projects

Model: Sonnet 5.5 `implementer`.

**Files:**
- Modify `site/src/data/names.ts` (+ its tests and anything generated from it, such as `learner-template/checks/names.json` and the hard-coded-name rule in `check:content`): add `WAREHOUSE` = `wh_{{PROJECT}}`, label "Warehouse", help "Starts with a letter; letters, digits and underscores only." `check.py --online` needs no change.
- **First, protect earlier lessons:** for every file below that an existing lesson quotes (at least `Scripts/PostDeployment.sql` in both reference projects), copy the current file into that lesson's stage folder. Run `npx vitest run tests/unit/lesson-code-sync.test.ts` → green before any other change.
- Modify both reference SQL projects (`evaluation/reference/<company>/m05-source-db/`): add the W8 tables under `Tables/`, the seed `MERGE`s in `Scripts/PostDeployment.sql`, and `Views/v_category_paths.sql` / `Views/v_area_paths.sql` (the recursive CTE: `category_id, category_name, depth, path, department`, with `OPTION (MAXRECURSION …)` left out of the view and explained in the lesson). Update the `MERGED` list in `sql-projects.test.ts`. The FreshMart project's state before L12 is the M05 final state; the L12-only state (tables, no view) is a stage snapshot under `stages/M09-L12/`.
- Create the FreshMart warehouse reference scripts in `evaluation/reference/freshmart/m09-warehouse/`:

  | File | Lesson | Contents |
  |---|---|---|
  | `queries/lakehouse-checks.sql` | L01 | R2 check on `gold.daily_store_sales`, the same total from `silver.sales_lines` (runs in the SQL analytics endpoint, two-part names) |
  | `queries/first-warehouse-query.sql` | L02 | a cross-database `SELECT` from `{{LAKEHOUSE}}.gold.daily_store_sales` |
  | `01-schemas.sql` | L04 | `CREATE SCHEMA` dim, fact, etl, rpt, stg |
  | `02-tables.sql` | L04 | W5 tables, `NOT ENFORCED` primary keys |
  | `03-calendar.sql` | L04 | fills `dim.calendar` (365 rows) |
  | `04-unknown-members.sql` | L04 | the `-1` rows, `IDENTITY_INSERT`, `DBCC CHECKIDENT` |
  | `05-usp-load-dim-store.sql` | L05 | `MERGE` from `{{LAKEHOUSE}}.silver.stores`, update only when a value differs |
  | `06-usp-load-dim-product.sql` | L05 (final version L15) | the same for products; the L15 version adds `department` from `stg.category_paths` (stage snapshot `stages/M09-L05/`) |
  | `07-usp-load-dim-customer.sql` | L06 | W6 |
  | `08-usp-load-fact-sales.sql` | L09 | `TRUNCATE TABLE fact.sales` + `INSERT … SELECT` from `{{LAKEHOUSE}}.silver.sales_lines` with key lookups, the W6 point-in-time join and `-1` for walk-ins |
  | `queries/customer-history.sql` | L08 | the versions of `scd2_example_customer_id` |
  | `09-report-objects.sql` | L10 | `rpt.v_sales`, `rpt.fn_store_day_sales(@store_id int, @day date)` (inline) |
  | `queries/store-rankings.sql` | L11 | a CTE of daily or monthly store totals, then `RANK`/`DENSE_RANK`/`ROW_NUMBER` per region and a running total with `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` |
  | `10-add-department.sql` | L15 | `ALTER TABLE dim.product ADD department varchar(50) NULL` |
  | `11-ranges-bridge.sql` | L16 | `dim.product_range`, `dim.product_range_bridge`, `etl.usp_load_product_ranges` |
  | `queries/range-sales.sql` | L16 | sales by range through the bridge, and the double-count comparison |

  Use `CREATE OR ALTER` for procedures, views and functions where Fabric supports it (writer of Task 2 checks Learn; otherwise `DROP … IF EXISTS` then `CREATE`). Name tokens `{{LAKEHOUSE}}` and `{{WAREHOUSE}}` stay literal in reference files (lessons render them).
- Modify `site/tests/unit/lesson-code-sync.test.ts`: `sql` blocks titled `m09-warehouse/<path>` are checked against `evaluation/reference/freshmart/m09-warehouse/` and `stages/<lessonId>/m09-warehouse/`, reusing `syncProblems(files, ref, stagesDir, 'sql', 'm09-warehouse', 'm09-warehouse')`.
- Create `site/tests/unit/warehouse-sql.test.ts`, applied to every `.sql` under the FreshMart `m09-warehouse` reference and stages, and the SwiftShip `m09-warehouse` answers. After stripping comments and string literals (reuse the `check.py` rule: `'…'`, `--…`, `/*…*/`):
  - none of the W-limit types appear as whole words: `nvarchar nchar datetime smalldatetime datetimeoffset money smallmoney tinyint text ntext image xml geography geometry` (`datetime2` is fine)
  - `IDENTITY` appears only as `bigint IDENTITY` with no `(seed, increment)`
  - no CTE references its own name inside its body (no recursion)
  - no `CREATE TRIGGER`, `SET TRANSACTION ISOLATION LEVEL`, `CREATE SYNONYM`, `CREATE MATERIALIZED VIEW`
  - no write to the lakehouse: no `INSERT INTO`, `UPDATE`, `MERGE INTO`, `DELETE FROM`, `TRUNCATE TABLE` whose target starts with `{{LAKEHOUSE}}.` or `lh_`
  - `TRUNCATE TABLE` only on `fact.` tables and `dim.*_bridge`
  - every `INSERT INTO dim.` sits in a statement with `NOT EXISTS` or is inside a `MERGE`, or is the unknown-member insert (`IDENTITY_INSERT` on), or fills a `dim.*_bridge` table right after its `TRUNCATE` in the same procedure
  - every two-part name with schema `dim|fact|etl|rpt|stg` and every three-part `{{LAKEHOUSE}}.<schema>.<table>` name is in the W4/W5 list (plus the M08 T5 silver and gold tables)
- Modify `site/src/data/exams/coverage.yml`: the DP-800 1.3.1 note (W3).
- Modify `CLAUDE.md` "Project conventions": add a **Warehouse lessons (Plan 10)** bullet summarising W2, W3, W5–W6, W9 and the lint rules.

- [ ] **Step 1: Stage snapshots** for files earlier lessons quote; sync test green.
- [ ] **Step 2: Write the tests with fixtures:** one good script; one each with `nvarchar`, `IDENTITY(1,1)`, a recursive CTE, a write to `{{LAKEHOUSE}}.silver.stores`, `TRUNCATE TABLE dim.store`, an unknown table `dim.stores`; a titled block that differs from its reference. Run `npx vitest run tests/unit/warehouse-sql.test.ts tests/unit/lesson-code-sync.test.ts` → the fixtures fail as expected.
- [ ] **Step 3: Write the reference scripts and source-project changes.** Each implements the Task 1 definitions. Comments are short and beginner-plain. Each load procedure ends with a `SELECT` of the row counts it changed. Run the tests again → pass. Run `npx vitest run tests/unit/sql-projects.test.ts` → pass (needs `dotnet`; CI always has it).
- [ ] **Step 4: Token, note and conventions.** Run `npx vitest run tests/unit/names.test.ts && npm run check:coverage && npm run check:content`.
- [ ] **Step 5: Commit** `feat(test): warehouse T-SQL is tested code; M09 reference scripts and source tables`.

### Task 3: Rubrics, SwiftShip answers and samples

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `evaluation/rubrics/M09-L01.yml` … `M09-L17.yml`.
- Create the SwiftShip answers the good sample copies: `evaluation/reference/swiftship/m09-warehouse/` (the W4 SwiftShip scripts, numbered like FreshMart, passing the Task 2 lint) and the `.md` notes, with numbers from `m09-expected.json`. The SwiftShip `m05-source-db` answer project gains the W8 tables and `v_area_paths` in Task 2 already.
- Extend the sample generator and `site/tests/unit/samples.test.ts` with the 17 ids. The broken sample lacks `m09-warehouse/08-usp-load-fact-parcels.sql` and nothing else.

**Checks** (paths in the SwiftShip repo):

| Lesson | Check |
|---|---|
| L01 | `file_exists` `m09-warehouse/queries/lakehouse-checks.sql` |
| L02 | `file_exists` `m09-warehouse/queries/first-warehouse-query.sql` |
| L03 | `star-schema.md`: `mermaid_entities` [CALENDAR, DEPOT, ROUTE, CUSTOMER, FACT_PARCELS], `mermaid_relationships` (each dimension to FACT_PARCELS), `mermaid_keys` |
| L04 | `sql_defines` on `m09-warehouse`: tables `calendar`, `depot`, `route`, `customer`, `parcels` |
| L05 | `sql_defines`: procedures `usp_load_dim_depot`, `usp_load_dim_route` |
| L06 | `sql_defines`: procedure `usp_load_dim_customer` |
| L07 | `file_exists` `m09-warehouse/december-changes.md` |
| L08 | `file_exists` `m09-warehouse/queries/customer-history.sql` |
| L09 | `sql_defines`: procedure `usp_load_fact_parcels` |
| L10 | `sql_defines`: view `v_parcels`, function `fn_route_day_shipments` |
| L11 | `file_exists` `m09-warehouse/queries/route-rankings.sql` |
| L12 | `sql_defines` on `m05-source-db`: tables `network_areas`, `route_groups`, `route_group_members` |
| L13 | `sql_defines` on `m05-source-db`: view `v_area_paths` |
| L14 | `file_exists` `m09-warehouse/pl_reference_to_warehouse.md` |
| L15 | `file_exists` `m09-warehouse/10-add-area.sql` |
| L16 | `sql_defines`: tables `route_group`, `route_group_bridge`, procedure `usp_load_route_groups` |
| L17 | `file_exists` `m09-warehouse/orchestration.md` |

Self-check examples stay FreshMart (Plan 8 ruling T20). Every rubric has at least one self-check on a number the learner saw (row counts after a rerun, 509, the double count).

- [ ] **Step 1:** Write the rubrics and answers, then `npm run build:rubrics && npm run check:rubrics`.
- [ ] **Step 2:** `npx vitest run tests/unit/samples.test.ts tests/unit/rubrics.test.ts tests/unit/no-reference-leak.test.ts tests/unit/warehouse-sql.test.ts tests/unit/check-py-mermaid.test.ts` → pass. `check.py M09` passes the good sample and fails only L09 on the broken one.
- [ ] **Step 3: Commit** `feat(eval): M09 rubrics, SwiftShip answers and samples`.

## Lesson tasks (4–12)

Each lesson task follows the Plan 9 steps:
1. `lesson-author` writes the lesson and runs its own fast checks.
2. The run session adds the glossary entries.
3. `lesson-reviewer` gives a PASS.
4. Coverage moves `planned → covered` for the lesson's skills and Learn modules. For DP-600 2.2.2 append M09-L14, and for 2.2.3 append M09-L17, to their `lessons` lists.
5. Commit one lesson per commit, and update the progress page.
6. After each batch of two: `site-tester` runs `E2E_PORT=4329 npm run verify`, then the run session pushes the branch.

**Writer brief.** The run session writes `.superpowers/sdd/2026-12-02-plan-10-m09-warehouse/lesson-common-brief.md`, copied from the Plan 9 brief, with an M09 section that gives:
- the Global Constraints and rulings W2–W11
- the key names in `m09-expected.json` (and the `m08-expected.json` keys L01, L09 and L11 reuse)
- the titled-block rule: a titled `sql` block must equal its reference file; a lesson that needs an earlier version uses a stage snapshot
- the "run it again, same counts" rule, and the Paused check for L07, L12, L13, L14
- **Plan 9's reviewer findings, up front:** never derive a count in prose ("twice as many", not "2 × 120 = 240"); no hidden action inside "You should now see"; explain every term; a Compare for every choice; tag only skills the lesson really teaches.

**Fabric UI labels.** Writers verify every label against Learn and say "labels may differ slightly; match by meaning". Stage 4 lists the unconfirmed ones. The lesson-reviewer also checks that every Stage 3 SwiftShip number comes from `m09-expected.json`.

| Task | Batch | Lesson | Must teach (FreshMart, Stage 1) | SwiftShip Stage 3 |
|---|---|---|---|---|
| 4 | 1 | M09-L01 Query the lakehouse with SQL | Open `{{LAKEHOUSE}}`'s SQL analytics endpoint; **New SQL query**; R2 check on `gold.daily_store_sales` (store 7, 2026-10-15 = `store_7_2026_10_15_sales`); the same total from `silver.sales_lines` with `GROUP BY`; build that query in the visual query editor and open its SQL (W10); try `CREATE TABLE` and read the read-only error; save `queries/lakehouse-checks.sql` in the repo and commit | Route 4 on 2026-09-01 both ways; `lakehouse-checks.sql` |
| 4 | 1 | M09-L02 Your first warehouse | Compare `m09-l02-endpoint-vs-warehouse` (read-only endpoint vs read-write warehouse; links M07-L03); **New item → Warehouse** `{{WAREHOUSE}}`; add `{{LAKEHOUSE}}` in the explorer; cross-database `SELECT` with a three-part name (Troubleshoot: Review Focus 4); the same query in the visual query editor; save `first-warehouse-query.sql` | `{{WAREHOUSE}}` for SwiftShip; the same query on `gold.daily_route_shipments` |
| 5 | 2 | M09-L03 Design the FreshMart star | No Fabric. Grain ("one order line"), facts vs dimensions, natural vs surrogate keys, the unknown member, the degenerate dimension; Compare `m09-l03-scd-types` (Type 1 vs Type 2, spec Compare row) applied column by column to customers; write `m09-warehouse/star-schema.md` (Mermaid `erDiagram`, entities CALENDAR, STORE, PRODUCT, CUSTOMER, FACT_SALES, with PKs) and a "silver column → star column" table; commit | `star-schema.md` for parcels (W11) |
| 5 | 2 | M09-L04 Create the star tables | Run `01-schemas.sql`, `02-tables.sql`, `03-calendar.sql`, `04-unknown-members.sql` in order, one step each; explain `bigint IDENTITY`, `NOT ENFORCED`, `IDENTITY_INSERT`, `RESEED`; checks: `dim.calendar` = 365, each dimension has its `-1` row, the explorer shows five schemas; run `03-calendar.sql` again → still 365 (the script must be rerun-safe) | The SwiftShip tables, 365 days, unknown members |
| 6 | 3 | M09-L05 Type 1 dimensions with a stored procedure | Create `etl.usp_load_dim_store` and `etl.usp_load_dim_product` (`MERGE`, update only when a value differs); `EXEC` each; counts 41 / 121; `EXEC` again → 0 inserted, 0 updated; the unknown member is untouched | `usp_load_dim_depot` 13, `usp_load_dim_route` 31 |
| 6 | 3 | M09-L06 The customer dimension: Type 2 | Create `etl.usp_load_dim_customer` (W6, explained statement by statement); `EXEC` → 501; every row current with `valid_from` 1900-01-01; `EXEC` again → 0 changes. Stage 4: why not one `MERGE` | SwiftShip customers 401 |
| 7 | 4 | M09-L07 December: the source changes | The story (W7); wake the database; run `customers_2026-12-changes.sql` in the query editor; run `pl_sql_full_to_bronze`; **Refresh now** on `df_silver_reference`; check in the SQL analytics endpoint that `silver.customers` shows `scd2_example_new_tier` for `scd2_example_customer_id` and `renamed_store_new_name`; Paused check; write `december-changes.md` | SwiftShip's script, the same reruns, Paused check, `december-changes.md` |
| 7 | 4 | M09-L08 Apply the changes | `EXEC etl.usp_load_dim_store` → 41 rows, the store renamed in place (Type 1); `EXEC etl.usp_load_dim_customer` → 509 rows, 8 expired, 501 current (Troubleshoot: Review Focus 3); `customer-history.sql` shows two versions of `scd2_example_customer_id`: the tier changed between them (Type 2), the first name is the new spelling in both (Type 1); `EXEC` again → no change. Stage 4: Type 3 in one paragraph | `account_type` history; 409 |
| 8 | 5 | M09-L09 Load the fact table | Create `etl.usp_load_fact_sales` (key lookups, point-in-time join, `-1` for walk-ins: `fact_sales_unknown_customer`); `EXEC`; checks: 5790 rows, `fact_sales_null_keys` = 0, R9 (all stores on 2026-10-15 = `all_stores_2026_10_15_sales`, the same number as M08), `fact_sales_on_expired_versions` lines point at an old customer version (W6); `EXEC` again → still 5790. Stage 4: incremental fact loads (Learn), forward link to M15 | `usp_load_fact_parcels` 2746, R10 for 2026-09-01 |
| 8 | 5 | M09-L10 Views and a function | `rpt.v_sales` (fact + dimension names); `rpt.fn_store_day_sales` and the R2 check through it; one step: the same `CREATE VIEW` works in the lakehouse SQL analytics endpoint (views are allowed there; tables aren't), so 2.1.4's "lakehouse or warehouse" is both shown; save the scripts | `rpt.v_parcels`, `rpt.fn_route_day_shipments` |
| 9 | 6 | M09-L11 Rankings and running totals | `store-rankings.sql`: a CTE of monthly store totals; `RANK()` per region → `top_store_per_region_2026_10`; `ROW_NUMBER` vs `RANK` vs `DENSE_RANK` on a tie (explain with the data or a two-row example from it); a running total for store 7 → `store_7_running_total_to_2026_10_15`; say the same T-SQL runs on Azure SQL, where DP-800 tests it | `route-rankings.sql`, route 4 running count |
| 9 | 6 | M09-L12 Merchandising tables in the source | Story: merchandising keeps the category tree and ranges in the shop database; add the three `Tables/*.sql` and the seed `MERGE`s to the SQL project (M05-L09 way); build; publish (M05-L05 way); query the 12 rows; Paused check | The SwiftShip three tables, 19 areas |
| 10 | 7 | M09-L13 Walk the category tree | In Azure SQL: a plain CTE first (and the note that it also runs in the warehouse); the recursive CTE: anchor, recursive member, `depth`, `path`; all nodes under Fresh food (`fresh_food_descendants`); what `MAXRECURSION` guards; save `Views/v_category_paths.sql` in the project, build, publish; Paused check. Stage 4: why the warehouse can't run it (W3, Learn link) and what we do instead | `v_area_paths`, `england_descendants` |
| 10 | 7 | M09-L14 Copy the tree into the warehouse | `pl_reference_to_warehouse`: Copy activity from the M07-L06 Azure SQL connection (view `dbo.v_category_paths`, then the two range tables) to `{{WAREHOUSE}}` schema `stg`, auto-create tables (verify label); run; counts in `stg`; Paused check; `pl_reference_to_warehouse.md`. Stage 4: why a separate pipeline (it wakes the database; the daily one must not) | The SwiftShip three tables |
| 11 | 8 | M09-L15 A department roll-up | Run `10-add-department.sql` (`ALTER TABLE … ADD`); replace `etl.usp_load_dim_product` with the final version (reads `stg.category_paths`); `EXEC` → 120 products with a department; sales by department (`sales_by_department`); a ragged hierarchy flattened to one column is "shaping for a dimensional model" (DP-700 2.1.2) | `10-add-area.sql`, `parcels_by_area` |
| 11 | 8 | M09-L16 A bridge table | Many-to-many in plain words (a product in two ranges); run `11-ranges-bridge.sql`; `EXEC etl.usp_load_product_ranges`; counts `dim_product_range`, `product_range_bridge`; sales by range; `sum_of_range_sales` vs `sales_in_any_range`: why summing across ranges double-counts, and what M10's semantic model will do with it | Route groups, the double count in parcels |
| 12 | 9 | M09-L17 Load the warehouse from the pipeline | Open `pl_bronze_to_gold`; add five Stored procedure activities after `nb_gold_promotions` (`dim_store` → `dim_product` → `dim_customer` → `product_ranges` → `fact_sales`), each with the warehouse connection, chained On success; save, validate, run once; read it in Monitor; counts unchanged (5790, 509); `orchestration.md`. Stage 4: why the reference copy stays a separate pipeline; how the M08 dataflow and notebooks plus these steps make one nightly run | The SwiftShip pipeline the same way, `orchestration.md` |

If a writer splits a lesson, renumber the later lessons, rubrics and samples in the same commit, and record a provisional ruling. L04, L09 and L17 are the most likely to run long.

### Task 13: Navigation and finish

- [ ] Add the sidebar entry `M09 — Warehouse and T-SQL serving` in `site/astro.config.mjs`, and a start-here route step 10. In e2e `overview.spec.ts`: M09 count = 17 (or the final number), and the "not written yet" check moves to M10.
- [ ] Update `docs/status/progress-data.js` after every task. Add real-run **Part F** to the todo list.
- [ ] Dispatch `branch-reviewer` (Opus, high) on the whole branch with the provisional rulings. Then do one fix wave (`implementer`) and its re-check (`task-reviewer`), and run `E2E_PORT=4329 npm run verify` → exit 0.
- [ ] Execution record (below), then update:
  - the CLAUDE.md status
  - a new handoff note `docs/handoff/<date>-after-plan-10.md`
  - the Git journal
  - memory
- [ ] Push the branch and open the PR. Print the NEXT SESSION block (P4, owner merges; then the Plan 11 (M10) plan session on Opus). After the merge: `git switch main && git pull`, then `git branch -d feat/m09-warehouse`.

## Rulings made during execution (owner can override)

(Run session: add provisional rulings P1, P2, … here. The branch review marks each one confirmed or changed.)

- **P1 DROP + CREATE.** Procedures, views and functions use `DROP … IF EXISTS` then `CREATE` in the reference scripts, because `CREATE OR ALTER` support in Fabric Warehouse was not confirmed on Learn. Lessons may mention `CREATE OR ALTER` in Stage 4. *(Task 2)*
- **P2 Task 2 deviations.** Extra file `queries/sales-by-department.sql` (L15 needs it); SwiftShip view column named `area`; `sql-projects.test.ts` treats SQL `NULL` as equal to an empty CSV cell; no `stages/M09-L12/` (the L12 files equal the final files). `SET IDENTITY_INSERT` and `DBCC CHECKIDENT … RESEED` confirmed supported on Learn (2026-12-02).
- **P3 L02 step shape.** The visual query (W10) stays in L02. Open-canvas and add-table are two steps; the two filter conditions are one form-screen step (guide 9a) with a Troubleshoot box if the screen takes one condition at a time. 10 Stage 1 steps, `estMinutes` 25, untimed.
- **P4 L01 step shape.** After two review rounds that pulled in opposite directions (too long vs several actions in one step), L01 is 12 steps with two separate filter steps; the FreshMart git commit moved to Stage 3's submit (a pointer to M02). `estMinutes` 25, untimed, tight.
- **P5 Coverage with a growing lessons list.** `check:coverage` forces a skill to `covered` as soon as one lesson tags it, so DP-700 2.1.2 (L03, then L09, L15) and DP-600 2.3.2 (L04, L05, L06, L08, L09, L15) are `covered` with a `lessons` list that grows as each lesson teaches more of the skill.

## Execution record

- **Built by:** Sonnet 5.5 run sessions (Tasks 1-3, lessons L01-L17, navigation), `lesson-author` + `lesson-reviewer` per lesson (Sonnet), `site-tester` (Haiku) for every `verify`, one Opus `branch-reviewer` pass and one `implementer` fix wave.
- **Result:** M09 Warehouse and T-SQL serving = 17 lessons (L01-L17), each with a `lesson-reviewer` PASS. 84 lessons in total. 64 of 179 exam skills covered (8 new: DP-600 2.1.4, 2.2.3 appended, 2.3.2, 2.3.3, 4.2.1, 4.2.2; DP-700 2.1.2; DP-800 1.3.1, 1.3.2) and 5 Learn modules. Warehouse T-SQL is tested code (`warehouse-sql.test.ts`); `{{WAREHOUSE}}` token added. `npm run verify` green: 585 unit tests, 102 pages, 75 browser tests.
- **Rulings:** W1-W12 stand as written. P1-P5 above are confirmed by the Opus review (P1 changed in its reason only: Learn does list `CREATE [OR ALTER]`, but the tested pattern stays `DROP ... IF EXISTS` + `CREATE`). Lessons that needed 15-22 Stage 1 steps (L12 17, L13 15, L14 16, L17 22) were judged to fit 25 minutes because the extra steps are repeats of one action or form screens (guide 9a), with run waits stated separately and a split point recorded in each lesson report; the real run will show whether any needs splitting.
- **Branch review (Opus):** 1 Critical, 6 Important, 8 Minor, all fixed in one wave. Critical: `01-schemas.sql` ran five `CREATE SCHEMA` statements in one batch, which T-SQL rejects; now `IF SCHEMA_ID('x') IS NULL EXEC('CREATE SCHEMA x');` in both companies and L04. Important: the M05 `MERGE` rerun by the L12/L13 publish silently put store 31 (depot 12) back to its old name, so each lesson now reruns the December script; the L06 delete-and-reload recovery cannot work after December (replaced by a DELETE/UPDATE recovery in L08, history-lost note in L08/L10); two Learn modules still `planned`; wrong L07 step ranges in L08; an L13 ordering sentence; the L15 fallback `<>` never updated a NULL `department`.
- **Deferred minor items:** L09 step 7 runs two queries in one **Run** (acceptable, could be split); L12 and L13 each gained a step without re-timing; the optional glossary entry "Stored procedure activity" was not added.
- **Real-run watch list (Part F):** `MERGE ... WHEN MATCHED AND EXISTS (SELECT ... EXCEPT SELECT ...)`, `SET IDENTITY_INSERT` and `DBCC CHECKIDENT ... RESEED` (Learn only), Copy activity into the warehouse (staging, `@item()` in destination and pre-copy script), the Stored procedure activity field names, `ALTER TABLE ... ADD` on a populated table, all UI labels listed in each lesson's Stage 4.
- **Process notes:** reviewers oscillate between "too long" and "too many actions in one step"; the shared brief and a consistent rule (25 minutes, waits separate, guide 9a) cut that to one fix round per lesson. A bad glossary anchor (`#cte`) failed the link check once, so glossary anchors are the heading slug (`#common-table-expression-cte`). `ConceptBridge` language must be `tsql`. Stale e2e specs must be updated when a module gets lessons.
