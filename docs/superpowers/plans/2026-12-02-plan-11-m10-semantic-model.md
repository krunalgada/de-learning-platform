# Plan 11 — M10 Semantic Model, DAX and Power BI Report Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship module M10 in 19 lessons. FreshMart (and then SwiftShip) puts a semantic model on top of the M09 warehouse star and reports from it:
- choose a storage mode and build a Direct Lake model, kept as a Power BI project (PBIP) in Git
- a star with relationships, a bridge table and first DAX measures; margin (SwiftShip: on-time rate) after one new star column
- a thin report from the shared model: descriptive and diagnostic analysis, a what-if parameter and a forecast, a custom theme, a template and a data source file
- DAX Studio and Tabular Editor 2 over the XMLA endpoint: query, deploy
- a model for a very large dataset: DirectQuery with Dual dimensions, an Import aggregation table with incremental refresh
- preparing the model for AI, and a read-only look at Fabric IQ

The module covers its 14 exam skills (all DP-600) and 5 Learn modules (2 of them read-only). It appends M10-L06 to DP-600 2.3.2.

**Architecture:**
- **Task 1 (data):** one new star column per company (FreshMart `dim.product.unit_cost`, SwiftShip `fact.parcels.is_on_time`) and a stdlib script that computes every number a lesson quotes, with a Vitest test that recomputes the key ones on its own.
- **Task 2 (tested model code):**
  - "Lesson code is tested code" extends to DAX, Power Query M and JSON. Titled blocks must equal reference files.
  - Reference TMDL folders are the model's source of truth. A consistency test ties every reference measure to the TMDL, and every `Table[column]` to a real column.
  - `check.py` gains one check type, `tmdl_defines`, that reads a PBIP semantic model folder.
- **Task 3 (rubrics):** rubrics, SwiftShip answers (including TMDL), samples.
- **Lessons:** the Plan 10 content pipeline: lesson-author → lesson-reviewer → commit, two at a time.
- **Finish:** navigation, the Opus branch review and the PR.

Nothing runs against Fabric or Power BI in CI. Azure SQL is never woken in M10.

**Tech Stack:**
- Microsoft Fabric (trial capacity): semantic models (Direct Lake on OneLake), web modeling, the Power BI service, the XMLA endpoint, capacity settings
- Power BI Desktop (installed in M01): live editing, Power BI Project (PBIP, TMDL, PBIR), DAX query view, Power Query, Manage aggregations, Incremental refresh, Performance analyzer
- DAX Studio and Tabular Editor 2 (free, installed with `winget` in L12)
- Fabric Warehouse T-SQL (the M09 rules), Python stdlib, Vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md` §5.1 (use cases), §5.2 (lesson anatomy), §5.4 (M10: DP-600), and the explainer rows "Compare: Import vs DirectQuery vs Direct Lake | M10" and "Flow: Star schema and how a DAX measure filters through relationships | M10". Also:
- `site/src/data/exams/coverage.yml`: every `module: M10` row and its `note:`
- `docs/exam-map/proposed-mapping.md` (M10 rows; the two Fabric IQ modules are read-only)
- `CLAUDE.md` and `docs/context/content-authoring-guide.md` (S24 time rule, §9a)
- the requirement packs: FreshMart R2, R3, R9; SwiftShip R2, R3, R10; N1, N2, N5 for both
- `docs/handoff/2026-12-02-after-plan-10.md` ("Lessons learned in Plan 10")
- Learn pages read for this plan (2026-12-02):
  - "Direct Lake overview", "Develop Direct Lake semantic models", "How Direct Lake works" (fallback), "Direct Lake in web modeling", "Direct Lake in Power BI Desktop", "Direct Lake in Power BI Project (preview)"
  - "Power BI Desktop project semantic model folder" (TMDL)
  - "Semantic model connectivity with the XMLA endpoint"
  - "User-defined aggregations"
  - "Configure incremental refresh and real-time data" (Convert DateTime to integer)
  - "Large semantic models"
  - "Copilot for Power BI overview" (trial capacities are not supported)
  - "Prepare your data for AI"
  - "Try Microsoft Fabric for free" (the trial gives a Power BI individual trial, PPU rights)

## Global Constraints

- **Learning rules.** Every lesson obeys the CLAUDE.md learning rules and authoring guide §9a:
  - a TL;DR, and one action per step
  - "You should now see:" in every `<Step>`
  - Stage 3 inside `<SwiftShip>`, with cleanup first
  - Stage 4 with the "Checked against docs only. Not run on a real laptop." label and "How the exam asks about this"
- **Time (S24).** Stage 1 + Stage 2 must fit 25 minutes or less, and the SwiftShip turn is stated on its own line. Aim for 10–12 one-action steps; a repeated screen is one step per screen; waits are stated separately. A writer who can't fit stops and proposes a split, and the run session rules on it as a provisional ruling.
- **DAX is new.** The learner knows only SQL. Teach the minimum DAX in a `<ConceptBridge lang="dax">` with this lesson's data:
  - a measure vs a column
  - filter context in one paragraph (the L03 Flow carries the picture)
  - `SUM`, `COUNTROWS`, `DISTINCTCOUNT`, `DIVIDE`, `CALCULATE` with one filter, and `SUMX` + `RELATED` (L06 only)
  - `EVALUATE` / `SUMMARIZECOLUMNS` for queries
  
  Say once (L04 Stage 4) that DP-600 3.1.5/3.1.6 go deeper in the DAX track (M23). Power Query M appears only in L15–L16 and is explained line by line.
- **Name tokens only.** Use `{{WORKSPACE}}`, `{{LAKEHOUSE}}`, `{{WAREHOUSE}}`, `{{REPO}}`. Semantic models, reports, model tables, measures and files are fixed course names (ruling SM3). No new token.
- **Money.**
  - Everything runs on the **trial capacity** (point back to M07-L01 for the 60-day limit).
  - No lesson sets a scheduled refresh. L16 refreshes once by hand.
  - L13's copy of the model is deleted in the same lesson.
  - **Azure SQL is never woken in M10.**
- **Security.**
  - Sign-in is Microsoft Entra only (the M01 work user) in Power BI Desktop, DAX Studio and Tabular Editor 2.
  - Never use keys, passwords or SQL logins.
  - L13 sets the XMLA endpoint back to **Read Only** before it ends (N2: no more access than the job needs).
- **Warehouse rules from M09 still hold** for the two new star scripts: the `warehouse-sql.test.ts` lint, "run it again, same counts", never quote a surrogate key, no writes to the lakehouse.
- **Exams.**
  - Each lesson's frontmatter tags only the skills it really teaches.
  - Coverage moves `planned → covered` in the same commit as the lesson (ruling P5 of Plan 10: a skill is `covered` from its first lesson, and its `lessons` list grows).
  - The two Fabric IQ modules stay `delivery: read-only`.
- **Rubrics.** ASCII only; hints never list answers; `section` starts with the lesson id. SwiftShip answers live only in `evaluation/reference/swiftship/`.
- **Branch.** Use `feat/m10-semantic-model` in the main checkout (the plan commit is its first commit). Push after every lesson batch. Ship through a pull request with a green `verify`; the owner merges.
- **Session rules.** This plan runs in a **new Sonnet 5.5 / medium run session**. Judgement calls are recorded as *provisional rulings* (P1, P2, …) in the execution record. The `branch-reviewer` (Opus) confirms them. Start a fresh run session at a batch boundary once context passes ~200k tokens.

## Rulings made while writing this plan (owner can override)

- **SM1 Nineteen lessons:**

  | Lesson | Topic | Exam skills (DP-600) | Learn modules |
  |---|---|---|---|
  | L01 | Choose a storage mode and create the model | 3.1.1 | — |
  | L02 | Keep the model in Git: export a Power BI project | 1.3.2 | — |
  | L03 | Shape the star: relationships, keys, the date table | 3.1.3 | design-semantic-models-scale |
  | L04 | First measures (DAX) and the R2/R9 checks | 3.1.3 | — |
  | L05 | A bridge table: many-to-many through the bridge | 3.1.4 | — |
  | L06 | The star needs a new column: margin | 3.1.3; 2.3.2 (append M10-L06) | — |
  | L07 | A thin report on the shared model | 1.3.6, 4.1.1, 1.3.2 | — |
  | L08 | Descriptive and diagnostic analysis | 4.1.1 | — |
  | L09 | What-if and forecast | 4.1.2 | — |
  | L10 | A custom report theme | 1.1.4 | — |
  | L11 | Reusable assets: template, data source file, shared model | 1.3.6 | — |
  | L12 | DAX Studio over the XMLA endpoint | 4.2.3, 3.1.2 | — |
  | L13 | Tabular Editor 2: deploy through XMLA | 1.3.5, 3.1.2 | — |
  | L14 | A composite model: DirectQuery facts, Dual dimensions | 3.1.8, 3.1.1 | — |
  | L15 | An aggregation table | 3.1.8, 3.1.7 | — |
  | L16 | Incremental refresh | 3.2.4, 3.1.7 | — |
  | L17 | A very large model: size, speed and guardrails | 3.1.7 | optimize-semantic-model-performance |
  | L18 | Prepare the model for AI | — | fabric-prepare-semantic-layer |
  | L19 | Fabric IQ and ontologies (read-only) | — | understand-fabric-iq-fundamentals, create-ontology-with-fabric-iq |

- **SM2 Storage mode: Direct Lake on OneLake.**
  - `sm_sales` is created from `{{WAREHOUSE}}` with **New semantic model**. In the Direct Lake type dialog, choose **Direct Lake on OneLake**. Learn: it is "the recommended Direct Lake option" for new models: no DirectQuery fallback, and composite models are allowed.
  - L01 selects all seven tables at creation (W4 names: `dim.calendar`, `dim.store`, `dim.product`, `dim.customer`, `fact.sales`, `dim.product_range`, `dim.product_range_bridge`), so no later lesson adds a table to `sm_sales`.
  - L01's `Compare` (`m10-l01-storage-modes`) covers Import, DirectQuery, Direct Lake on OneLake and Direct Lake on SQL, including fallback on a SQL view (`rpt.v_sales` is the example: why the model uses tables, not the M09 views).
- **SM3 Fixed course names.**

  | Item | FreshMart | SwiftShip |
  |---|---|---|
  | Direct Lake model | `sm_sales` | `sm_parcels` |
  | Model tables (renamed in L03) | Calendar, Store, Product, Customer, Sales, Product range, Product range bridge | Calendar, Depot, Route, Customer, Parcels, Route group, Route group bridge |
  | L04 measures | Sales amount, Order lines, Order count | Parcel count, Shipment count, Total weight kg |
  | L06 star column | `dim.product.unit_cost` (`12-add-unit-cost.sql`) | `fact.parcels.is_on_time` (`12-add-on-time.sql`) |
  | L06 measures | Cost, Margin, Margin % | Delivered shipments, On-time shipments, On-time rate |
  | What-if (L09) | table Price change, measure Sales at new price | table Volume growth, measure Parcels with growth |
  | Report | `rep_sales` | `rep_parcels` |
  | Theme, data source file, template | `freshmart-theme.json`, `freshmart-warehouse.pbids`, `rep_sales.pbit` | `swiftship-theme.json`, `swiftship-warehouse.pbids`, `rep_parcels.pbit` |
  | XMLA copy (L13, deleted) | `sm_sales_xmla` | `sm_parcels_xmla` |
  | Large model (L14–L16) | `sm_sales_large` | `sm_parcels_large` |
  | Aggregation table (L15) | Sales agg (grain `date_key`, `store_key`) | Parcels agg (grain `date_key`, `route_key`) |

  Model table names are the source names with `_` read as a space and the first letter in capitals, so `check.py` matches both spellings (SM6). Measure names never equal a table name.
- **SM4 The PBIP is the model's home after L02.**
  - L02 opens `sm_sales` in Power BI Desktop (**Edit in Desktop**) and does **File → Export → Power BI Project** into `{{REPO}}/m10-semantic-model/`. Learn marks this export as preview: say so.
  - From then on, every change to `sm_sales` is made by opening `sm_sales.pbip` in Desktop (remote modeling). Each lesson ends with **Save** and a commit.
  - Never **Open data model** in the web for `sm_sales` after L02. Learn: opening the PBIP overwrites the workspace model with the local files, so a web edit would be lost (Review Focus 1).
  - The PBIP's own `.gitignore` keeps `.pbi/localSettings.json` and `.pbi/cache.abf` out of Git. L02 checks it.
  - Reports (`rep_sales`) are a separate PBIP with a live connection to `sm_sales`. They are published from Desktop. The model itself cannot be published from Desktop (Learn), and doesn't need to be.
- **SM5 One new star column per company (L06).** This is how a report requirement reaches back into the warehouse.
  - FreshMart R3 (margin):
    - `12-add-unit-cost.sql` = `ALTER TABLE dim.product ADD unit_cost decimal(10,2) NULL;` (run once, like `10-add-department.sql`; a Troubleshoot box covers "already exists").
    - The final `06-usp-load-dim-product.sql` also sets `unit_cost` from `{{LAKEHOUSE}}.silver.supplier_prices.cost_price` (one price per product, checked in M08) **(superseded by P1)**. It is still Type 1 and updates only when a value differs, NULL-safe (the Plan 10 review fix for `department`).
    - Stage 4: real margin uses the cost valid on the sale date (a fact column, like Type 2). One price list makes the simple way honest here.
  - SwiftShip R3 (on-time rate):
    - `12-add-on-time.sql` adds `fact.parcels.is_on_time bit NULL`.
    - The final `08-usp-load-fact-parcels.sql` sets it from `{{LAKEHOUSE}}.silver.shipments`: NULL when not delivered, 1 when `CAST(delivered_ts AS date) <= promised_date`, else 0.
    - On-time rate counts **shipments**, not parcels: `DISTINCTCOUNT` of `shipment_id`.
  - Then Desktop's **Refresh** (a schema refresh, Learn) brings the new column into the model.
- **SM6 `check.py` gains `tmdl_defines`** (Task 2). It reads a `*.SemanticModel` folder (or its `definition` folder) and checks named tables, measures, relationships, relationships that filter both ways, table storage modes, refresh policies and descriptions. Names compare case-insensitively, with `_` and space equal and quotes removed. No other new check type.
- **SM7 The large model is a separate Desktop model** (L14–L16): `sm_sales_large` connects to the warehouse's SQL connection in **DirectQuery** for `fact.sales` and `dim.*` (dimensions then set to **Dual**). Sales agg is an **Import** table built by a Power Query **Group By** that folds; **Manage aggregations** maps it to Sales. Learn: the detail table must be DirectQuery.
  - L16 adds incremental refresh to Sales agg. `RangeStart` and `RangeEnd` are turned into `yyyymmdd` integers (Learn's "Convert DateTime to integer"). The policy archives 3 years and refreshes the last 10 days, with no real-time option.
  - Then publish to `{{WORKSPACE}}`, set the data source credentials (OAuth, the work user), **Refresh now** once, and read the partitions in Tabular Editor 2 (read-only XMLA).
  - FreshMart's data is frozen in Sept–Nov 2026, so the 10-day window holds no new rows: say so. Partition counts depend on the run date, so never quote them.
- **SM8 XMLA.**
  - L12 uses the default read-only endpoint (Learn: read-only is on by default) for DAX Studio queries. The connection string is the workspace's `powerbi://api.powerbi.com/v1.0/myorg/{{WORKSPACE}}`.
  - L13 has the learner, who is the trial capacity admin (M04-L04), set **XMLA Endpoint → Read Write** in the capacity's Power BI workloads. Tabular Editor 2 then opens `sm_sales` from the endpoint and deploys a copy as `sm_sales_xmla`. The learner checks the copy in the workspace, deletes it, and sets XMLA back to **Read Only**.
  - Never save a Tabular Editor change into `sm_sales` itself (it would diverge from the PBIP).
  - If the trial capacity does not show the XMLA setting, L13's deploy becomes read-only with a Troubleshoot box, and the run session records a provisional ruling.
- **SM8b Copilot is not on trial capacities** (Learn, "Copilot for Power BI overview").
  - L18 does by hand what works without Copilot: descriptions on tables and measures, clear names, hidden technical columns, Q&A synonyms.
  - The Copilot-only parts are a read-only walkthrough with a Learn link: AI data schema, AI instructions, verified answers, **Approved for Copilot**.
- **SM9 Fabric IQ is read-only** (the coverage note). L19 explains an ontology with FreshMart's entities (Store, Product, Customer, Sale) bound to `sm_sales`, with no Fabric steps. SwiftShip writes a Mermaid ontology sketch.
- **SM10 Evidence in the SwiftShip repo:** everything goes under `m10-semantic-model/`:
  - the PBIP folders: `sm_parcels.*`, `rep_parcels.*`, `sm_parcels_large.*`
  - `queries/*.dax`
  - the theme, `.pbids` and `.pbit`
  - Markdown notes
  
  The two warehouse scripts sit in `m09-warehouse/` (W2: scripts run in number order).
- **SM11 The real run** gets a **Part G**: M10-L01–L19 on the Fabric trial, after Part F.

## Review Focus

- **A web edit after the PBIP export is lost.** Opening `sm_sales.pbip` overwrites the workspace model. Every lesson from L03 on starts with "open `sm_sales.pbip`" and ends with **Save** and a commit. L03's first step has a Troubleshoot box ("Desktop warns that the definitions differ": choose the PBIP, which holds your committed work). The lesson-reviewer rejects any L03–L18 step that edits `sm_sales` in the browser.
- **The relationship goes the wrong way, or filters both ways where it shouldn't.** L03's relationship steps state from-table (many), to-table (one) and **Single** direction. L05 sets **Both** only on Product range bridge → Product. The L03 and L05 rubrics check this, and so does the FreshMart reference TMDL test. Each lesson has a "You should now see" number from `m10-expected.json`: R2 `23.15`; for ranges, row sum `8270.46` vs total `7137.67`.
- **A titled change to a file an earlier lesson quotes breaks that lesson.** L06 changes `06-usp-load-dim-product.sql` (quoted by M09-L15). Task 2 first copies the current file to `stages/M09-L15/m09-warehouse/`, and `lesson-code-sync.test.ts` stays green after every lesson commit.
- **The new column doesn't appear in the model.** It means the learner skipped **Refresh** or ran only `12-…` without `EXEC`. L06's model step has a Troubleshoot box: run `EXEC etl.usp_load_dim_product`, check `products_with_cost`, then **Refresh** in Desktop. SwiftShip: `EXEC etl.usp_load_fact_parcels`.
- **Sign-in or credentials fail in a desktop tool** (Desktop publish, DAX Studio, Tabular Editor 2, the published `sm_sales_large`). Each first sign-in step has a Troubleshoot box:
  - use the work user, not a personal account
  - the workspace name from My Names
  - for L16: **Edit credentials → OAuth2** in the semantic model settings

---

### Task 1: Star columns and expected numbers

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `site/public/datasets/m10_expected.py` (stdlib; reads the dataset CSVs, the M08 cleaning rules it needs, `m08-expected.json` and `m09-expected.json`). Its output is `site/public/datasets/m10-expected.json`.
- Create `site/tests/unit/m10-expected.test.ts`.
- Add `m10-expected.json` to the determinism exclusions in `datasets.test.ts` (the P3 way).

**Interfaces — Produces** `m10-expected.json`. Lessons quote these keys; nothing else restates them. Values shown are known. `0`, `""` and `{}` are computed.

```json
{
  "freshmart": {
    "model":    { "tables_at_creation": 7, "relationships": 6, "star_relationships": 4 },
    "measures": { "sales_amount": "38505.36", "order_lines": 5790, "order_count": 2200,
                  "store_7_2026_10_15_sales": "23.15", "all_stores_2026_10_15_sales": "500.17",
                  "sales_by_region": {}, "sales_by_category": {}, "sales_by_month": {} },
    "bridge":   { "sales_by_range": {}, "range_rows_sum": "8270.46", "range_total": "7137.67" },
    "margin":   { "products_with_cost": 88, "cost_total": "", "margin_total": "", "margin_pct": "",
                  "example_product_id": 0, "example_product_name": "", "example_sales": "", "example_cost": "", "example_margin": "",
                  "margin_by_category": {} },
    "analysis": { "top_region": "", "top_store_in_top_region": {}, "sales_by_department": {} },
    "what_if":  { "min": -10, "max": 10, "increment": 1, "default": 0, "sales_at_plus_5_pct": "" },
    "large":    { "sales_rows": 5790, "sales_agg_rows": 1520, "sales_agg_total": "38505.36" }
  },
  "swiftship": {
    "model":    { "tables_at_creation": 7, "relationships": 6, "star_relationships": 4 },
    "measures": { "parcel_count": 2746, "shipment_count": 1650, "total_weight_kg": "",
                  "route_4_2026_09_01_shipments": 1, "all_routes_2026_09_01_shipments": 34,
                  "parcels_by_account_type": {}, "parcels_by_month": {} },
    "bridge":   { "parcels_by_group": {}, "group_rows_sum": 3354, "group_total": 2204 },
    "on_time":  { "parcels_with_flag": 0, "delivered_shipments": 0, "on_time_shipments": 0, "on_time_rate": "",
                  "route_4_on_time_rate": "", "on_time_rate_by_from_depot": {} },
    "analysis": { "top_area": "", "top_depot_in_top_area": {}, "parcels_by_area": {} },
    "what_if":  { "min": -10, "max": 10, "increment": 1, "default": 0, "parcels_at_plus_10_pct": "" },
    "large":    { "parcels_rows": 2746, "parcels_agg_rows": 1161, "parcels_agg_count": 2746 }
  }
}
```

Definitions (also the spec for the Task 2 reference DAX, which must compute the same thing):
- Money is `sum(quantity * unit_price)` rounded half-up to 2 places, as a string. Percentages are strings with one decimal and `%` (`"31.4%"`).
- `cost_total` = Σ `quantity * cost_price` over all 5790 lines (every product has one price). **(superseded by P1)** `margin_total` = `sales_amount - cost_total`. `margin_pct` = `margin_total / sales_amount`.
- `example_product_id` = the product with the most order lines (lowest id on a tie). Its sales, cost and margin are the R3 check.
- `top_region` = the region with the highest sales. `top_store_in_top_region` = `{store_id, store_name, sales}` of its best store. `sales_by_department` must equal the `m09-expected.json` value. SwiftShip is the same by area and depot.
- `sales_at_plus_5_pct` = `sales_amount * 1.05`, rounded half-up. `parcels_at_plus_10_pct` = `2746 * 1.10` as a string with one decimal.
- On-time (SM5):
  - `parcels_with_flag` = parcels whose shipment is delivered.
  - `delivered_shipments` / `on_time_shipments` count distinct shipments.
  - `on_time_rate` = on time / delivered.
  - `route_4_on_time_rate` is for route 4. `on_time_rate_by_from_depot` is keyed by depot name.
- `range_rows_sum`/`range_total` must equal `m09-expected.json` `sum_of_range_sales`/`sales_in_any_range`. The SwiftShip group values equal `sum_of_group_parcels`/`parcels_in_any_group`.
- `sales_agg_rows`/`parcels_agg_rows` must equal `m08-expected.json` `daily_store_sales`/`daily_route_shipments` (one number, three layers).

- [ ] **Step 1: Failing test** `m10-expected.test.ts`:
  - The JSON has exactly the keys above, and every known value matches.
  - Recomputed independently in TypeScript from the CSVs, and equal to the JSON: `cost_total`, `example_product_id` and `example_margin`, `on_time_rate`, `route_4_on_time_rate`, `sales_agg_rows`, `top_region`.
  - The cross-file equalities listed above.
  - A second run of `m10_expected.py` gives a byte-identical file.
- [ ] **Step 2: See it fail, write the script, see it pass.** `cd site && npx vitest run tests/unit/m10-expected.test.ts tests/unit/datasets.test.ts tests/unit/m09-expected.test.ts`. Delete `site/public/datasets/__pycache__` before committing.
- [ ] **Step 3: Commit** `feat(data): M10 expected numbers (margin, on-time rate, model checks)`.

### Task 2: Tested model code, `tmdl_defines` and the star columns

Model: Sonnet 5.5 `implementer`.

**Files:**
- **First, protect earlier lessons:** copy the current `evaluation/reference/freshmart/m09-warehouse/06-usp-load-dim-product.sql` to `evaluation/reference/freshmart/stages/M09-L15/m09-warehouse/`. Run `npx vitest run tests/unit/lesson-code-sync.test.ts` → green before any other change.
- Warehouse (FreshMart reference, SM5): create `m09-warehouse/12-add-unit-cost.sql` and update `06-usp-load-dim-product.sql` to the final version. Both pass `warehouse-sql.test.ts` unchanged. The procedure still ends with its row-count `SELECT`.
- Create `evaluation/reference/freshmart/m10-semantic-model/`:

  | Path | Lesson | Contents |
  |---|---|---|
  | `measures/01-sales-amount.dax` … `03-order-count.dax` | L04 | one measure each, as typed in the formula bar: `Name = expression` |
  | `measures/04-cost.dax` … `06-margin-pct.dax` | L06 | `SUMX` + `RELATED`, `DIVIDE` |
  | `measures/07-sales-at-new-price.dax` | L09 | uses the what-if value measure |
  | `queries/r2-r9-check.dax` | L04 | `EVALUATE` + `SUMMARIZECOLUMNS`: store 7 on 2026-10-15, then all stores that day |
  | `queries/range-check.dax` | L05 | sales by range and the total |
  | `queries/xmla-check.dax` | L12 | the R2 query, run from DAX Studio |
  | `freshmart-theme.json` | L10 | `name`, `dataColors` (8 hex colours), `background`, `foreground`, `tableAccent` |
  | `freshmart-warehouse.pbids` | L11 | `version "0.1"`, one `tds` connection to `<your-warehouse-sql-connection-string>`, database `{{WAREHOUSE}}` |
  | `power-query/sales-agg.pq` | L15 | the Group By query (`fact_sales` → `date_key`, `store_key`, sum `line_amount`, sum `quantity`, count rows) |
  | `power-query/date-key.pq`, `power-query/sales-agg-incremental.pq` | L16 | the `DateKey` function (Learn) and the agg query with the `RangeStart`/`RangeEnd` filter placed before Group By so it folds |
  | `sm_sales.SemanticModel/definition/…` | final | TMDL for the final `sm_sales`: `database.tmdl`, `model.tmdl`, `relationships.tmdl`, `tables/<Table>.tmdl` (columns, partitions `mode: directLake`, the measures above with `///` descriptions as in L18, the Price change table) |
  | `sm_sales_large.SemanticModel/definition/…` | final | TMDL: Sales `directQuery`, four dims `dual`, Sales agg `import` with a `refreshPolicy` |

  The implementer copies TMDL syntax from Learn's TMDL overview and the PBIP semantic model folder page. These are hand-written references, not exports; the run session flags any doubt as a provisional ruling and the real-run watch list.
- Modify `learner-template/check.py`: add `check_tmdl_defines(check, repo, names)` and register it. Modify `site/src/lib/rubric-schema.ts`:

  ```ts
  z.object({ ...base, type: z.literal('tmdl_defines'), path,
    tables: z.array(z.string().min(1)).optional(),
    measures: z.array(z.string().min(1)).optional(),
    relationships: z.array(z.tuple([z.string().min(1), z.string().min(1)])).optional(), // [many-side table, one-side table]
    both_directions: z.array(z.tuple([z.string().min(1), z.string().min(1)])).optional(),
    modes: z.record(z.string().min(1), z.enum(['directLake', 'directQuery', 'import', 'dual'])).optional(),
    refresh_policy: z.array(z.string().min(1)).optional(),
    described: z.array(z.string().min(1)).optional(), // tables or measures with a /// description
  }),
  ```

  A rubric with none of the optional keys (or only empty ones) is rejected with "tmdl_defines needs at least one thing to check".

  Parser rules (line-based; read every `*.tmdl` under `definition/`, UTF-8 with or without BOM):
  - `table <name>`: a table. `measure <name> =` or `measure <name>`: a measure in the current table. `partition … ` then an indented `mode: <x>`: that table's mode. `refreshPolicy`: that table has a policy.
  - `relationship <id>` block: `fromColumn: <T>.<c>`, `toColumn: <T>.<c>`, optional `crossFilteringBehavior: bothDirections`.
  - Names are bare or `'quoted'` (`''` is one quote). Compare them lower-cased, with `_` and spaces equal.
  - A description is one or more `///` lines directly above a `table` or `measure` line.
  - Messages:
    - the path has no `definition` folder but has `model.bim`: "save the project in TMDL format (see M10-L02 Troubleshoot)"
    - no folder: "no semantic model folder at <path>"
    - otherwise each missing item: "no measure Order count", "no relationship Sales -> Store", "Product range bridge -> Product does not filter both ways", "Sales is import, not directQuery"
- Modify `site/tests/unit/lesson-code-sync.test.ts`. Titled blocks `m10-semantic-model/<path>` are checked against `evaluation/reference/freshmart/m10-semantic-model/` and `stages/<lessonId>/m10-semantic-model/` for the languages `dax`, `powerquery` and `json`. Reuse `syncProblems(files, ref, stagesDir, lang, 'm10-semantic-model', 'm10-semantic-model')`.
- Create `site/tests/unit/semantic-model.test.ts`, applied to the FreshMart reference (Task 3 adds the SwiftShip answers to the same test, with the SwiftShip names):
  - every `measures/*.dax` file is one `Name = expression`, and the TMDL has `measure <Name> = <expression>` with the same expression after whitespace is normalised
  - every `Table[column]` / `'Table'[column]` in the measures and queries names a column the TMDL declares; every bare `[Name]` names a measure or a column of the table in context
  - parentheses balance in every `.dax` and `.pq` file
  - `sm_sales` TMDL: the 7 source tables plus Price change, 6 relationships, every source-table partition `directLake` (Price change is a calculated table), only Product range bridge → Product filters both ways
  - `sm_sales_large` TMDL: the SM7 modes and one `refreshPolicy`
  - the theme parses as JSON with ≥ 6 `#RRGGBB` `dataColors`; the `.pbids` parses with `version` `"0.1"` and `protocol` `"tds"`
  - `.pq` files reference `RangeStart` and `RangeEnd` (incremental one only), and the filter step comes before `Table.Group`
- Create `site/tests/unit/check-py-tmdl.test.ts` (the `check-py-mermaid.test.ts` pattern). Fixtures:
  - a good model
  - a missing measure
  - a reversed relationship
  - a missing both-ways filter
  - a wrong mode
  - no `refreshPolicy`
  - a measure without `///`
  - `model.bim` only
  - a quoted name with `''`
  - names spelled `route_group_bridge` vs `Route group bridge`
- Confirm a titled ` ```dax ` and ` ```powerquery ` block builds (Shiki ships both grammars; TMDL has none, so lessons show TMDL in ` ```text `).
- Modify `CLAUDE.md` "Project conventions": add a **Semantic model lessons (Plan 11)** bullet summarising SM3, SM4, SM6 and the tested-code rule for `dax`/`powerquery`/`json`.

- [ ] **Step 1: Stage snapshot**; sync test green.
- [ ] **Step 2: Write the tests and fixtures.** Run `npx vitest run tests/unit/check-py-tmdl.test.ts tests/unit/semantic-model.test.ts tests/unit/lesson-code-sync.test.ts` → the fixtures fail as expected.
- [ ] **Step 3: Write `check_tmdl_defines`, the schema entry, the warehouse scripts and the reference files.** Each implements the Task 1 definitions. Run the tests again → pass, plus `npx vitest run tests/unit/warehouse-sql.test.ts tests/unit/rubrics.test.ts`.
- [ ] **Step 4: Conventions.** `npm run check:content && npm run check:rubrics`.
- [ ] **Step 5: Commit** `feat(test): model code is tested code; check.py tmdl_defines; M10 star columns`.

### Task 3: Rubrics, SwiftShip answers and samples

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `evaluation/rubrics/M10-L01.yml` … `M10-L19.yml`.
- Create the SwiftShip answers that the good sample copies:
  - `evaluation/reference/swiftship/m09-warehouse/12-add-on-time.sql`, and the final `08-usp-load-fact-parcels.sql`
  - `evaluation/reference/swiftship/m10-semantic-model/`: the SM3 SwiftShip names; `sm_parcels.pbip`, `sm_parcels.SemanticModel/` (TMDL), `rep_parcels.pbip`, `rep_parcels.Report/definition.pbir`, `sm_parcels_large.*`, `queries/*.dax`, `swiftship-theme.json`, `swiftship-warehouse.pbids`, a placeholder `rep_parcels.pbit`, and the Markdown notes
  - every number from `m10-expected.json`
  - they pass the warehouse lint, and `semantic-model.test.ts` once it is extended to them (same rules, SwiftShip names, Route group bridge → Route both ways)
- Extend the sample generator and `site/tests/unit/samples.test.ts` with the 19 ids. The broken sample lacks `m10-semantic-model/swiftship-theme.json` and nothing else.

**Checks** (paths in the SwiftShip repo under `m10-semantic-model/`; `M` = `sm_parcels.SemanticModel`, `L` = `sm_parcels_large.SemanticModel`):

| Lesson | Check |
|---|---|
| L01 | `file_exists` `storage-mode.md` |
| L02 | `file_exists` `sm_parcels.pbip`, `M/definition/model.tmdl` |
| L03 | `tmdl_defines` M: tables Calendar, Depot, Route, Customer, Parcels; relationships Parcels→each of the four; modes Parcels `directLake` |
| L04 | `tmdl_defines` M: measures Parcel count, Shipment count, Total weight kg; `file_exists` `queries/r2-r10-check.dax` |
| L05 | `tmdl_defines` M: relationships Route group bridge→Route, Route group bridge→Route group; both_directions Route group bridge→Route |
| L06 | `file_exists` `../m09-warehouse/12-add-on-time.sql`; `tmdl_defines` M: measures Delivered shipments, On-time shipments, On-time rate |
| L07 | `file_exists` `rep_parcels.pbip`, `rep_parcels.Report/definition.pbir` |
| L08 | `file_exists` `diagnostic-notes.md` |
| L09 | `tmdl_defines` M: tables Volume growth; measures Parcels with growth; `file_exists` `what-if-and-forecast.md` |
| L10 | `file_exists` `swiftship-theme.json` |
| L11 | `file_exists` `rep_parcels.pbit`, `swiftship-warehouse.pbids` |
| L12 | `file_exists` `queries/xmla-check.dax`, `dax-studio.md` |
| L13 | `file_exists` `xmla-deploy.md` |
| L14 | `tmdl_defines` L: modes Parcels `directQuery`, Calendar/Depot/Route/Customer `dual` |
| L15 | `tmdl_defines` L: tables Parcels agg; modes Parcels agg `import` |
| L16 | `tmdl_defines` L: refresh_policy Parcels agg |
| L17 | `file_exists` `large-model.md` |
| L18 | `tmdl_defines` M: described Parcels, Parcel count, Shipment count, On-time rate |
| L19 | `ontology-sketch.md`: `mermaid_entities` [DEPOT, ROUTE, PARCEL, CUSTOMER] |

Self-check examples stay FreshMart (Plan 8 ruling T20). Every rubric has at least one self-check on a number the learner saw (`23.15`, `8270.46` vs `7137.67`, the margin of the example product, rows in Sales agg).

- [ ] **Step 1:** Write the rubrics and answers, then `npm run build:rubrics && npm run check:rubrics`.
- [ ] **Step 2:** `npx vitest run tests/unit/samples.test.ts tests/unit/rubrics.test.ts tests/unit/no-reference-leak.test.ts tests/unit/semantic-model.test.ts tests/unit/check-py-tmdl.test.ts tests/unit/warehouse-sql.test.ts` → pass. `check.py M10` passes the good sample and fails only L10 on the broken one.
- [ ] **Step 3: Commit** `feat(eval): M10 rubrics, SwiftShip answers and samples`.

## Lesson tasks (4–13)

Each lesson task follows the Plan 10 steps:
1. `lesson-author` writes the lesson and runs its own fast checks.
2. The run session adds the glossary entries in A–Z place.
3. `lesson-reviewer` gives a PASS. Cap fix rounds at two.
4. Coverage moves `planned → covered` for the lesson's skills and Learn modules. For DP-600 2.3.2, append M10-L06 to its `lessons`.
5. Commit one lesson per commit, and update the progress page.
6. After each batch of two: `site-tester` runs `E2E_PORT=4329 npm run verify`, then the run session pushes the branch.

**Writer brief.** The run session writes `.superpowers/sdd/2026-12-02-plan-11-m10-semantic-model/lesson-common-brief.md`, copied from the Plan 10 brief, with an M10 section that gives:
- the Global Constraints and rulings SM2–SM10
- the key names in `m10-expected.json` (and the `m08`/`m09` keys it repeats)
- the titled-block rule for `sql`, `dax`, `powerquery` and `json`. A titled measure block is labelled `m10-semantic-model/measures/<nn>-<name>.dax`, and the lesson says it is typed into the formula bar, not saved as a file. Query, theme and `.pbids` blocks are real files the learner saves.
- the "open `sm_sales.pbip` first, **Save** and commit last" rule (SM4)
- **Plan 10's lessons learned, up front:**
  - never derive a count in prose
  - no hidden action inside "You should now see"
  - a Troubleshoot recovery must still work at that point in the course
  - name the activity, not "steps 3 to 6"
  - glossary anchors are heading slugs
  - one time rule (25 minutes, waits separate, guide 9a)
  - a Compare for every choice; tag only what the lesson really teaches

**Fabric and Power BI labels.** Writers check every label against Learn and say "labels may differ slightly; match by meaning". Stage 4 lists the labels that couldn't be confirmed, including DAX Studio and Tabular Editor 2 labels: check those on each tool's own docs and list them as unconfirmed. Writers confirm `winget` package ids with `winget search` wording from the tools' docs. The lesson-reviewer also checks that every Stage 3 SwiftShip number comes from `m10-expected.json`.

| Task | Batch | Lesson | Must teach (FreshMart, Stage 1) | SwiftShip Stage 3 |
|---|---|---|---|---|
| 4 | 1 | M10-L01 Choose a storage mode | What a semantic model is (the layer between the star and every report); Compare `m10-l01-storage-modes` (SM2); open `{{WAREHOUSE}}` → **New semantic model** `sm_sales`, Direct Lake on OneLake, the seven tables; it opens in web modeling (viewing mode); look, don't edit; write `storage-mode.md` (choice + one reason) | `sm_parcels`; `storage-mode.md` |
| 4 | 1 | M10-L02 Keep the model in Git | **Edit in Desktop** (sign in as the work user); **File → Export → Power BI Project** to `{{REPO}}/m10-semantic-model/`; open the folder in VS Code: `.pbip`, `.SemanticModel/definition/tables/*.tmdl`, `.gitignore` (what it keeps out, and why); read one table file (TMDL in plain words); commit (link to M02). Troubleshoot: export menu missing (update Desktop), TMDL vs `model.bim` | The same for `sm_parcels` |
| 5 | 2 | M10-L03 Shape the star | Open `sm_sales.pbip` (Review Focus 1); Flow `m10-l03-measure-filter` (spec Flow row: a slicer on Store filters Sales through the relationship); rename the seven tables (SM3; one form-screen step); four relationships Sales → Calendar/Store/Product/Customer (many-to-one, Single), one step per relationship; hide key columns; **Mark as date table** on Calendar (`calendar_date`); sort `month_name` by `month_number`; Save, commit. Stage 4: why `customer_key` makes Type 2 work in the model | The SwiftShip star |
| 5 | 2 | M10-L04 First measures | ConceptBridge DAX (Global Constraints); three measures from `measures/01–03` with format strings; DAX query view: run `queries/r2-r9-check.dax` → `23.15` and `500.17` (R2, R9: the same numbers as M08 and M09); save the query file; Save, commit | `Parcel count`, `Shipment count`, `Total weight kg`; R2/R10 `1` and `34` |
| 6 | 3 | M10-L05 A bridge table | Many-to-many recap (M09-L16); relationships Product range bridge → Product (**Both**), Product range bridge → Product range (Single); a matrix in DAX query view or `queries/range-check.dax`: rows sum to `range_rows_sum`, total is `range_total`, and why the total is right (each line once); Compare `m10-l05-bridge-vs-m2m` (bridge vs a direct many-to-many relationship, Learn); Save, commit | Route groups: `3354` vs `2204` |
| 6 | 3 | M10-L06 The star needs a new column | Story (R3 margin); in the warehouse: run `12-add-unit-cost.sql`, replace `06-usp-load-dim-product.sql` (final), `EXEC` → `products_with_cost`; `EXEC` again → 0 updated; open `sm_sales.pbip`, **Refresh** (schema refresh, Learn); measures `04–06` (`SUMX` + `RELATED` explained); check the example product's margin (R3) and `margin_pct`; Save, commit. Stage 4: cost at sale date (SM5) | `is_on_time`, the on-time measures, route 4 rate |
| 7 | 4 | M10-L07 A thin report | Compare `m10-l07-thin-report` (one shared model + thin reports vs a model per report); new Desktop window: **OneLake catalog** → `sm_sales` → **Connect** (live connection); three visuals (card Sales amount, column chart by region, matrix category × month); **Save as** `rep_sales.pbip` in the repo; **Publish** to `{{WORKSPACE}}`; open it in the browser; commit | `rep_parcels` with the same three visuals |
| 7 | 4 | M10-L08 Descriptive and diagnostic analysis | Descriptive (what happened: the L07 visuals) vs diagnostic (why); drill down region → store; a decomposition tree Sales amount by region → store → department (`sales_by_department`); find `top_store_in_top_region`; write `diagnostic-notes.md`; Save, publish, commit | By area → depot |
| 8 | 5 | M10-L09 What-if and forecast | Open `sm_sales.pbip`: **New parameter → Numeric range** Price change (`what_if` values) (verify Direct Lake allows it; else a provisional ruling); measure `07`; Save; in `rep_sales`: slicer + card, set +5% → `sales_at_plus_5_pct`; a line chart of daily Sales amount with **Forecast** (Analytics pane, 14 days) and what the shaded band means; never quote forecast values; `what-if-and-forecast.md`; Save, publish, commit | Volume growth +10% → `parcels_at_plus_10_pct` |
| 8 | 5 | M10-L10 A custom theme | What a theme file is; save `freshmart-theme.json` (titled `json`); **View → Themes → Browse for themes**; see the colours change; Save, publish, commit. Stage 4: theme vs per-visual formatting | `swiftship-theme.json` |
| 9 | 6 | M10-L11 Reusable assets | **File → Export → Power BI template** `rep_sales.pbit`; copy the warehouse SQL connection string; save `freshmart-warehouse.pbids` (replace the placeholder); double-click it and see Desktop open the connection (cancel); what each asset is for (template, data source file, shared model); commit | The SwiftShip three |
| 9 | 6 | M10-L12 DAX Studio over XMLA | Compare `m10-l12-tools` (DAX Studio vs Tabular Editor 2 vs SSMS: when to use which, 3.1.2); install both with `winget` (one step each); workspace connection string (**Workspace settings**, verify label); DAX Studio → Power BI / connect to `sm_sales`; run `queries/xmla-check.dax` → `23.15`; **Server Timings** on, run again, read it in plain words; `dax-studio.md`; commit | The same on `sm_parcels` |
| 10 | 7 | M10-L13 Deploy through XMLA | Admin portal → capacity → **XMLA Endpoint → Read Write** (SM8); Tabular Editor 2 → open `sm_sales` from the endpoint; read the tree; **Deploy** as `sm_sales_xmla`; see it in `{{WORKSPACE}}`; delete it; set XMLA back to **Read Only**; `xmla-deploy.md`. Stage 4: what XMLA deploy is for (CI/CD in M14), and why never to edit `sm_sales` here | `sm_parcels_xmla`, deleted |
| 10 | 7 | M10-L14 A composite model | Story: "if Sales had a billion rows"; new Desktop file; **OneLake catalog → `{{WAREHOUSE}}`** → SQL connection, **DirectQuery**, the five tables; relationships (as L03); set the four dimensions to **Dual** (one form-screen step); measure Sales amount; R9 check `500.17`; **Save as** PBIP `sm_sales_large`; commit | `sm_parcels_large` |
| 11 | 8 | M10-L15 An aggregation table | Why aggregations (Learn's 10× rule, and why ours is smaller: honest); Power Query: duplicate Sales as Sales agg, Group By (`power-query/sales-agg.pq`), **Import**; relationships to Calendar and Store; **Manage aggregations** (Sum → Sales[line_amount], Count table rows → Sales); DAX Studio on the Desktop model, Server Timings: sales by region uses the agg (no SQL query), sales by product doesn't; rows = `sales_agg_rows`; Save, commit | Parcels agg `1161` |
| 11 | 8 | M10-L16 Incremental refresh | `RangeStart`/`RangeEnd` parameters; `DateKey` function and filter (`power-query/date-key.pq`, `sales-agg-incremental.pq`); **Incremental refresh** policy (SM7) and why the 10-day window is empty here; Save, commit; **Publish** `sm_sales_large`; credentials (OAuth2); **Refresh now** once; Tabular Editor 2 (read-only) → Sales agg partitions; total still `sales_agg_total`. Stage 4: why you never republish from Desktop afterwards (Learn) | The SwiftShip agg |
| 12 | 9 | M10-L17 A very large model | Checklist for scale, each tied to something they did: keys and columns kept narrow, measures not calculated columns, aggregations, incremental refresh, Direct Lake guardrails (Learn table; the trial is F64-sized, verify); DAX Studio **View Metrics** on `sm_sales` (biggest column in plain words); **Performance analyzer** on `rep_sales` (one visual's DAX time); check **Large semantic model storage format** in `sm_sales` settings; `large-model.md` | The same notes for SwiftShip |
| 12 | 9 | M10-L18 Prepare the model for AI | Why AI tools need a clean model; open `sm_sales.pbip`: descriptions on the five star tables and every measure (one form-screen step per table), hide technical columns left visible, Q&A synonyms for three terms (verify label); Save, commit; read-only walkthrough of **Prep data for AI** (SM8b, Learn link, "trial capacities aren't supported") | Descriptions on `sm_parcels` |
| 13 | 10 | M10-L19 Fabric IQ (read-only) | Read-only lesson (no Fabric steps): what an ontology is, entity types, relationships and properties, binding to a semantic model, with FreshMart's Store, Product, Customer and Sale; a Mermaid sketch in the lesson; Learn links; why read-only (SM9) | `ontology-sketch.md` (Mermaid) |

If a writer splits a lesson, renumber the later lessons, rubrics and samples in the same commit, and record a provisional ruling. L07, L13, L14 and L16 are the most likely to run long.

### Task 14: Navigation and finish

- [ ] Add the sidebar entry `M10 — Semantic model, DAX and Power BI` in `site/astro.config.mjs`, and a start-here route step 11. In e2e `overview.spec.ts`: M10 count = 19 (or the final number), and the "not written yet" check moves to M11.
- [ ] Update `docs/status/progress-data.js` after every task. Add real-run **Part G** to the todo list.
- [ ] Dispatch `branch-reviewer` (Opus, high) on the whole branch with the provisional rulings. Then do one fix wave (`implementer`) and its re-check (`task-reviewer`), and run `E2E_PORT=4329 npm run verify` → exit 0.
- [ ] Execution record (below), then update:
  - the CLAUDE.md status
  - a new handoff note `docs/handoff/<date>-after-plan-11.md` with the Part G watch list:
    - the Direct Lake type dialog
    - PBIP export (preview) and remote modeling
    - XMLA Read Write on a trial capacity
    - Tabular Editor 2 deploy of a Direct Lake model
    - the what-if parameter in a Direct Lake model
    - forecast on a live-connected report
    - aggregation hits once published (Learn: SSO sources are ignored)
    - incremental refresh against the warehouse SQL connection
    - every Stage 4 unconfirmed label
  - the Git journal
  - memory
- [ ] Push the branch and open the PR. Print the NEXT SESSION block (P4, owner merges; then the Plan 12 (M11) plan session on Opus). After the merge: `git switch main && git pull`, then `git branch -d feat/m10-semantic-model`.

## Rulings made during execution (owner can override)

(Run session: add provisional rulings P1, P2, … here. The branch review marks each one confirmed or changed.)

- **P1 (provisional) Margin with missing and multiple costs.** SM5 assumed one supplier price per product; the data has 120 (supplier, product) rows: only 88 products have a cost and 28 of them have two or three. Ruled:
  - `dim.product.unit_cost` = the lowest `cost_price` per product (`MIN ... GROUP BY product_id` in the loader), NULL when no supplier lists it.
  - Margin counts only lines whose product has a cost: `Margin` = `CALCULATE([Sales amount], NOT ISBLANK('Product'[unit_cost])) - [Cost]`; `Margin %` = margin / the same covered sales.
  - `m10-expected.json` `freshmart.margin`: `products_with_cost` 88, plus new keys `lines_with_cost` and `covered_sales`; `margin_total` = `covered_sales - cost_total`; the example product is the most-ordered product that has a cost. `margin_by_category` uses covered lines.
  - L06 says this plainly (R3: a product with a known price and cost shows the right margin) and Stage 4 names what a real company would do (preferred supplier, cost valid on the sale date).
  - Cost if wrong: rework of the loader, three measures and L06's numbers. The seed data is not changed, because M06–M08 quote it.
- **P2 (provisional) L05's range total comes from a filtered query.** With no filter on Product range, the total of Sales amount is all sales (38505.36), because products in no range count too. `queries/range-check.dax` gets `range_total` (7137.67) by filtering to the real ranges. L05 teaches both numbers and why; L04/L05 explain `TREATAS`, `FILTER` and `VALUES` where they first appear (they are outside the minimum-DAX list).
- **P3 (provisional) Task 2 judgement calls accepted:** `m10` lessons' warehouse `sql` blocks are sync-tested; both reference models carry an `expressions.tmdl`; `check.py` counts a partition with no `mode:` as `import`; `RangeStart`/`RangeEnd` are 2026-11-01/2026-12-01 (L16 never quotes `sales_agg_rows` before the service refresh). The TMDL that no Learn example confirms (Direct Lake entity partition, `refreshPolicy`, `alternateOf`, date table marking, what-if calculated table, money data types) goes on the real-run Part G watch list.
- **P4 (provisional) XMLA stays Read Write while `sm_sales` is edited in Desktop (changes SM8).** Learn, "Direct Lake in Power BI Desktop" → Requirements (re-read 2026-12-03): live editing a Direct Lake model needs the capacity's XMLA endpoint set to **Read Write**; the default is read-only. So:
  - L02 sets it to Read Write (the learner is the trial capacity admin) and says why and until when.
  - L12 queries work with it as it is. L13 does not turn it on or off: it explains the setting, which is already Read Write.
  - L18, the last lesson that edits `sm_sales` / `sm_parcels`, sets it back to **Read Only** as the last step of its SwiftShip turn (and says to turn it on again before reopening either `.pbip`). N2 still holds: the access ends when the job ends.
  - Cost if wrong: edits to L02, L13 and L18.
- **P5 (provisional) L02 has the learner create `m10-semantic-model/.gitignore`.** Desktop writes the PBIP `.gitignore` only when none exists in the folder or the parent repo, and the learner repos have a root one.
- **P6 (provisional) L06 is split; M10 has 20 lessons.** The writer could not fit warehouse work, a model refresh and three measures into 25 minutes (about 18 one-action steps).
  - M10-L06 keeps the title: `12-add-unit-cost.sql`, the final loader, two `EXEC`s, **Refresh**, Save, commit (DP-600 2.3.2). SwiftShip: `12-add-on-time.sql`, final `08`.
  - New M10-L07 "Margin measures and the R3 check": measures `04–06`, a new `queries/r3-check.dax`, Save, commit (DP-600 3.1.3). SwiftShip: the on-time measures.
  - Plan lessons L07–L19 become L08–L20 (rubrics, samples, mentions renumbered). **Lesson numbers in the rulings and table above are the old ones**; P4's "L13 / L18" now means L14 / L19.
  - Cost if wrong: one more short lesson; merging them back means renumbering again.

- **P7 (provisional) Run session 3 worked in a worktree** on a local branch `m10-run-3`, pushed to `feat/m10-semantic-model`, because that branch was checked out in the main folder. The main folder needs `git pull`.
- **P8 (provisional) The what-if and forecast lesson is split; M10 has 21 lessons.** One lesson needs about 20 steps (32-35 minutes).
  - M10-L10 "What-if: a price change slicer" (DP-600 4.1.2): open `sm_sales.pbip`, New parameter, measure, format, Save; in `rep_sales.pbip` new page, slicer (style **Dropdown**), card (Display units None), pick 5 (`40430.63`), Save, publish, commit. Flow `m10-l10-what-if-path`; Compare what-if vs a typed number. Rubric keeps `what-if-model` and `plus-five`, plus one new self-check. SwiftShip: `Volume growth` +10 gives `3020.6`.
  - New M10-L11 "Forecast daily sales" (DP-600 4.1.2): only `rep_sales.pbip`; line chart, Forecast 14 days, `what-if-and-forecast.md`, Save, publish, commit; never quote forecast values. Compare forecast vs trend line. Rubric takes `what-if-note-exists` and `forecast-band`, plus one new self-check.
  - Old M10-L11..L20 become L12..L21: rubric files, ids and sections (then `npm run build:rubrics`), `site/tests/unit/samples.test.ts`, `evaluation/samples/build-samples.mjs` comment, `evaluation/samples/README.md`, lesson mentions in L01, L02, L04, L05, L07 (re-grep all M10 lessons). In P4, "L13 / L18" now means L15 / L20.
  - Learn, read 2026-12-03: Direct Lake on OneLake allows what-if parameters ("Direct Lake overview"); live-editing changes reach the workspace at once and **Save** writes only the PBIP files ("Direct Lake in Power BI Desktop"); a numeric slicer defaults to **Between** ("Slicer visual"); Forecast is for line charts only and names **Forecast length** and **Confidence interval** ("Analytics pane"), the band and units box are unconfirmed.
  - New glossary entries needed: "What-if parameter", "Forecast", "Confidence band".
  - Cost if wrong: one more short lesson; merging back means renumbering again.

- **P9 (provisional)** L12 teaches Design ribbon > Import theme (current Learn); the old View > Themes path is in Troubleshoot.
- **P10 (provisional)** L13 keeps the `.pbit` export of the live-connected `rep_sales`, with a design-only-template fallback (Part G watch list).
- **P11 (provisional)** L16 connects through the L13 `.pbids` (DirectQuery); the other routes are in Troubleshoot and Stage 4.
- **P12 (provisional)** L16 does not hide keys, mark the date table or sort months in `sm_sales_large`; it has 16 steps.
- **P13 (provisional)** The aggregation lesson is split: L17 build the table, L18 map it and prove it (M10 = 22).
- **P14 (provisional)** Incremental refresh is split: L19 set up in Desktop, L20 publish and refresh once (M10 = 23).
- **P15 (provisional)** Publish-and-refresh is split again: L20 publish and refresh once, L21 look at the partitions with Tabular Editor 2 (M10 = 24). Very large model = L22, prepare for AI = L23 (now P4's "XMLA back to Read Only" lesson), Fabric IQ = L24. Cost if wrong: merge back and renumber.
- **P16 (provisional)** No hands-on Q&A synonyms (Learn: Q&A goes away in February 2027). L24 names the box, says leave it, and explains in Stage 4. This drops the synonyms part of the plan row. Cost if wrong: one step per company.
- **P17 (provisional)** Prep data for AI stays a read-only walkthrough: it is a preview, service-only for a Direct Lake model, and Copilot is not on trial capacities. Cost if wrong: wording only.
- **P18 (provisional)** "Prepare for AI" is split: L23 describe the tables, L24 describe the measures and prepare for AI (M10 = 25). L24 is now the "XMLA back to Read Only" lesson (P4); Fabric IQ = L25. Cost if wrong: merge back and renumber.

- **P19 (provisional)** The unit-test time limit is 30 s (`site/vitest.config.ts`), not Vitest's 5 s: two full `verify` runs each lost one Python-spawning test to a timeout (a different one each time) while every assertion passed. Added after the Opus review. Cost if wrong: a hung test takes longer to fail.

## Execution record

- **Built by:** ten Sonnet run sessions; `lesson-author` + `lesson-reviewer` per lesson (Sonnet), `implementer` + `task-reviewer` for code, renumbering and the fix wave, one Opus `branch-reviewer` pass.
- **Result:** M10 Semantic model, DAX and Power BI = 25 lessons (L01-L25), each with a `lesson-reviewer` PASS. 109 lessons in total. 78 of 179 exam skills covered (14 new, all DP-600) and 5 more Learn modules (the two Fabric IQ ones read-only).
- **Rulings:** SM1-SM11 stand, with SM8 changed by P4 and the synonyms part of SM8b dropped by P16. The Opus review confirmed P1-P18. Six lessons were split for time (P6, P8, P13, P14, P15, P18), so the plan's 19 became 25.
- **Branch review (Opus):** no Critical. 2 Important (this record, the handoff note and CLAUDE.md status were not yet written; CLAUDE.md lacked the M10 state later modules rely on) and 4 Minor, plus 1 Important from the Task 14 task review (start-here step 11 used unexplained terms). Fixed in one wave together with two older wording slips (the Fabric trial size in M03-L01 and M04-L04; a module number in M05-L10). The two Important docs findings were fixed by the controller in the closing docs commit.
- **Deferred minor items:** reviewer-exact wording applied by the controller in L20, L21, L24 and L25 was not separately re-reviewed (the branch review re-read L20, L21 and L24).
- **Real-run watch list (Part G):** in `docs/handoff/2026-12-04-after-plan-11.md`.
- **Process notes:** writers underestimate form-heavy Desktop and service steps; a writer told to stop and propose a split gave better results than a cramming fix round. `check:content` does not validate `lifecycle` values (only the site build does).
