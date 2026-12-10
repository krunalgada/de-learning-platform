# Exam mapping (approved 2026-11-17)

Status: APPROVED by the owner on 2026-11-17. Every skill is "planned". None is "covered" yet (no lessons exist) and none is "excluded": a skill that cannot be done hands-on on free or trial resources becomes a read-only lesson part instead.

How to read this: each exam skill is something Microsoft may test. For each one we name the course module that will teach it, whether it is taught hands-on or as a read-only walkthrough, how sure we are (high, medium, low), and why. Low confidence means the skill has no natural place in the FreshMart/SwiftShip story yet. Those are listed under Gaps.

`site/src/data/exams/coverage.yml` is the source of truth. Entries there can carry `delivery: read-only` and a `note` for the lesson author (Plan 4). The tables below are generated from that file, so they match it exactly.

## Owner decisions (2026-11-17)

Nothing is excluded. Each skill or Learn module that was a candidate for exclusion becomes a read-only lesson part: a walkthrough or tour the learner reads or watches, with a clear reason why it cannot be done hands-on on free or trial resources, plus "Learn more" links.

Read-only (instead of exclusion):

- DP-600:1.1.2 (Fabric admin portal settings): read-only tour in M13. It needs tenant admin rights a trial learner does not have.
- DP-600:1.1.3 (pick a data gateway type): decision table in M04, "which gateway for which source". A gateway needs an always-on machine and admin setup that are not free.
- DP-700:1.1.4 (Airflow workflow settings): read-only tour in M07. It is niche and hard to run on a trial capacity.
- DP-600:1.2.3 and DP-700:1.3.5 (sensitivity labels): read-only walkthrough in M13. Labels need a licence a trial learner does not have.
- DP-800:1.1.2 (memory-optimized, ledger, graph tables) and DP-800:1.3.6 (graph MATCH): one small read-only walkthrough in M05, set in FreshMart. Memory-optimized tables need a paid tier; ledger and graph have no natural place in the FreshMart flow yet. The owner may add ledger and graph to the use case later and rebuild it as hands-on.
- DP-800:2.4.5 (deploy Data API builder): the last lesson of M12, a read-only walkthrough with a detailed animated Flow of the deployment steps. It is not done for real because of cost and cleanup risk.
- Learn modules understand-fabric-iq-fundamentals and create-ontology-with-fabric-iq: read-only alternative lessons in M10 for now. They have no FreshMart fit yet and may not run on the trial capacity.

Placement:

- Extra Data API builder lesson at the end of M12 covering DP-800:2.4.1 to 2.4.5: yes.
- Mirroring (DP-700:2.2.4): yes, an extra lesson right after M05. Mirror the FreshMart Azure SQL source into Fabric.
- M12 and M05: split into the smallest logical lessons possible.
- The 13 DP-800 T-SQL skills: moved out of M24 into the project modules, because the owner prefers integration.
  - M05 (FreshMart Azure SQL source): views, scalar functions, table-valued functions, stored procedures, triggers (for example log FreshMart price changes), correlated subqueries, TRY/CATCH.
  - M09: CTEs including recursive (FreshMart product-category tree) and window functions (store sales ranking, running totals). Say that the same T-SQL works in the Fabric warehouse.
  - M12: JSON, regular expressions and fuzzy matching, on FreshMart product reviews.
  - Graph MATCH goes to the M05 read-only walkthrough (above).
- M06 (ADLS Gen2 landing zone) stays with 0 skills for now. The owner will revisit ADLS Gen2 later.
  - Revisited 2026-11-25: M06 keeps 0 skills. Shortcuts (DP-600:2.1.2, DP-700:2.2.3) stay in M07. M06 must carry a highlighted note that its storage is what the M07 shortcut lessons (both exams) point at.
- DP-600:4.2.1 (query a lakehouse with SQL): moved to M09 next to 4.2.2, with a remark that the same SQL skill applies to the lakehouse SQL endpoint and the warehouse.
- DP-700:2.2.8 (group and aggregate): moved to M08 with DP-600:2.3.5. Teach once and point out both exams.
- DP-600:2.4.3 (Delta file size problems): stays in M15. The Delta table lesson gets a remark that DP-600 also tests Delta file sizes.

## Module notes

- M05 and M12: split into the smallest logical lessons possible.
- M06: 0 skills for now (see decisions).
- Modules with no exam skills: M00, M01, M06, M20. M00, M01 and M20 are setup and foundations; M06 is the landing zone that feeds M07.
- M05 now holds 16 skills, M12 holds 30 and M24 holds 1. 15 skills changed module compared with the proposal.

## Data caveats

Things to know about where the exam data came from:

- DP-600 and DP-700: the study guide page prints no "skills measured as of" date. Our `skillsAsOf` is the page's last-updated date instead.
- DP-800: the exam page returned a 404, and its "Get trained" link points to DP-750.
- About half of the DP-600 and DP-700 skills have no linked Learn module (29 of 57 and 28 of 49). The full list, with search links so you can look manually, is in `docs/exam-map/unlinked-skills.md`.
- We could not confirm where the Fabric IQ and semantic-layer modules sit in the DP-600 course. `docs/exam-map/unlinked-skills.md` lists the three module URLs and the DP-600 course page to check.
- DP-600 2.4.3 links a notebooks module where a Delta module might fit better.

## Summary: skills per course module

| Module | Name | DP-600 | DP-700 | DP-800 | Total skills | Learn modules |
|---|---|---:|---:|---:|---:|---:|
| M00 | How to use this site | 0 | 0 | 0 | 0 | 0 |
| M01 | Laptop and account setup | 0 | 0 | 0 | 0 | 0 |
| M02 | Git and GitHub | 0 | 0 | 2 | 2 | 0 |
| M03 | Requirements and diagrams | 1 | 0 | 0 | 1 | 0 |
| M04 | Azure foundations | 2 | 0 | 0 | 2 | 0 |
| M05 | Azure SQL source database | 0 | 0 | 16 | 16 | 1 |
| M06 | ADLS Gen2 landing zone | 0 | 0 | 0 | 0 | 0 |
| M07 | Fabric lakehouse and pipelines | 7 | 12 | 0 | 19 | 6 |
| M08 | Notebooks and Dataflow Gen2 | 11 | 5 | 0 | 16 | 3 |
| M09 | Warehouse and T-SQL serving | 5 | 1 | 2 | 8 | 5 |
| M10 | Semantic model, DAX, Power BI | 14 | 0 | 0 | 14 | 5 |
| M11 | Real-time: Eventstream and KQL | 0 | 6 | 1 | 7 | 4 |
| M12 | Gen AI in Azure SQL | 0 | 0 | 30 | 30 | 4 |
| M13 | Security and governance | 6 | 6 | 7 | 19 | 6 |
| M14 | CI/CD and deployment | 3 | 3 | 5 | 11 | 3 |
| M15 | Monitoring and optimisation | 5 | 14 | 5 | 24 | 3 |
| M16 | AI-assisted development | 0 | 0 | 5 | 5 | 2 |
| M20 | Python track | 0 | 0 | 0 | 0 | 0 |
| M21 | Spark track | 0 | 1 | 0 | 1 | 2 |
| M22 | KQL track | 0 | 0 | 0 | 0 | 1 |
| M23 | DAX track | 3 | 0 | 0 | 3 | 1 |
| M24 | T-SQL track | 0 | 1 | 0 | 1 | 2 |
| | **Total** | **57** | **49** | **73** | **179** | **48** |

Notes:

- The Learn modules column counts each Microsoft Learn module once. Shared modules are counted once, so 21 + 22 + 11 - 6 = 48.
- Modules with no exam skills (M00, M01, M06, M20) are setup, foundations and the landing zone. M20 (Python) supports the notebook skills in M08 but no exam skill is mapped to it alone.
- M12 is still the heaviest module. It must be split into the smallest logical lessons possible, as is M05.

## Confidence by exam

| Exam | High | Medium | Low |
|---|---:|---:|---:|
| DP-600 | 30 | 24 | 3 |
| DP-700 | 26 | 21 | 2 |
| DP-800 | 52 | 12 | 9 |

Every low-confidence skill is in the Gaps table (Gaps also lists a few higher-confidence items that need an extra lesson).

## Per exam

### DP-600: Implementing Analytics Solutions Using Microsoft Fabric

| Skill | What it is | Module | Delivery | Confidence | Why |
|---|---|---|---|---|---|
| 1.1.1 | Gather solution needs, performance targets, capacity SKUs | M03 | hands-on | medium | Gathering needs and sizing is the requirements step |
| 1.1.2 | Fabric admin portal settings | M13 | read-only | low | Read-only tour: changing these settings needs tenant admin rights |
| 1.1.3 | Pick the right data gateway type | M04 | read-only | low | Read-only decision table: a gateway needs an always-on machine and admin setup that are not free |
| 1.1.4 | Custom report theme | M10 | hands-on | high | Themes belong in the Power BI report lesson |
| 1.2.1 | Grant access at workspace and item level | M13 | hands-on | high | Core security lesson |
| 1.2.2 | Share workspaces, warehouses, lakehouses | M13 | hands-on | high | Sharing is the access lesson |
| 1.2.3 | Sensitivity labels | M13 | read-only | high | Walkthrough only: sensitivity labels need a licence a trial learner does not have |
| 1.2.4 | Fabric-enabled workspace options | M07 | hands-on | medium | Set when the workspace is created |
| 1.2.5 | Administer Fabric capacity | M04 | hands-on | medium | Capacity and cost go with Azure budgets and trial limits |
| 1.3.1 | Workspace under version control | M14 | hands-on | high | Git integration is in M14 |
| 1.3.2 | Power BI project files (.pbip) | M10 | hands-on | medium | Belongs with the Power BI report work |
| 1.3.3 | Plan how content moves between environments | M14 | hands-on | high | Deployment pipelines are in M14 |
| 1.3.4 | Find downstream dependencies of a change | M14 | hands-on | medium | Impact analysis supports safe changes between environments |
| 1.3.5 | Deploy semantic models via XMLA | M10 | hands-on | medium | A semantic model topic |
| 1.3.6 | Reusable template and shared model assets | M10 | hands-on | medium | Comes from the semantic model lesson |
| 2.1.1 | Load data with pipeline, dataflow, notebook | M07 | hands-on | high | Pipeline loading is the heart of M07 |
| 2.1.2 | Shortcuts | M07 | hands-on | high | Taught with the lakehouse |
| 2.1.3 | Partition lakehouse files | M08 | hands-on | medium | Partitioning is a Spark write option in notebooks |
| 2.1.4 | Views, functions, stored procedures | M09 | hands-on | high | They live in the warehouse |
| 2.1.5 | Enrich data with new columns or tables | M08 | hands-on | medium | A notebook or dataflow transform |
| 2.2.1 | Choose a copy method | M07 | hands-on | high | Part of the pipeline lesson |
| 2.2.2 | Copy using pipeline, dataflow, notebook | M07 | hands-on | high | Copying data is the pipeline lesson |
| 2.2.3 | Procedures, notebooks, dataflows as pipeline steps | M07 | hands-on | high | Orchestration is built in pipelines |
| 2.2.4 | Schedule pipelines | M07 | hands-on | high | Schedules are set in M07 |
| 2.2.5 | Schedule dataflows and notebooks | M08 | hands-on | medium | Sits with those tools |
| 2.3.1 | Cleanse raw data | M08 | hands-on | high | A notebook and dataflow task |
| 2.3.2 | Star schema with Type 1 and 2 SCDs | M09 | hands-on | medium | Built for the warehouse |
| 2.3.3 | Bridge tables | M09 | hands-on | medium | A warehouse modelling topic |
| 2.3.4 | Denormalize data | M08 | hands-on | high | A transform step |
| 2.3.5 | Aggregate or de-aggregate | M08 | hands-on | high | A transform step; taught once with DP-700 2.2.8, both exams pointed out |
| 2.3.6 | Merge or join datasets | M08 | hands-on | high | A transform step |
| 2.3.7 | Fix duplicates, missing and null values | M08 | hands-on | high | A cleansing step |
| 2.3.8 | Convert data types in SQL or PySpark | M08 | hands-on | medium | Done inside transforms |
| 2.3.9 | Filter data | M08 | hands-on | medium | A basic transform step in notebooks and dataflows |
| 2.4.1 | Find slow points | M15 | hands-on | high | Finding slow spots is monitoring |
| 2.4.2 | Improve performance | M15 | hands-on | high | The optimisation lesson |
| 2.4.3 | Delta file size problems | M15 | hands-on | high | Delta table lesson; remark that DP-600 also tests Delta file sizes |
| 3.1.1 | Choose a storage mode, Direct Lake | M10 | hands-on | high | A semantic model choice |
| 3.1.2 | When to use DAX Studio, Tabular Editor 2 | M10 | hands-on | medium | A short side note in the model lesson |
| 3.1.3 | Star schema for a semantic model | M10 | hands-on | high | Core model work |
| 3.1.4 | Relationships, bridge, many-to-many | M10 | hands-on | high | Core model work |
| 3.1.5 | DAX variables, iterators, filters, windows | M23 | hands-on | high | DAX is taught in its own track |
| 3.1.6 | Calculation groups, field parameters | M23 | hands-on | high | Advanced DAX goes in the DAX track |
| 3.1.7 | Model a very large dataset | M10 | hands-on | medium | A model lesson topic |
| 3.1.8 | Composite models and aggregations | M10 | hands-on | medium | Extends the model lesson |
| 3.1.9 | Dynamic RLS and OLS | M13 | hands-on | high | A security topic |
| 3.1.10 | Test RLS and OLS | M13 | hands-on | high | Testing goes with building it |
| 3.2.1 | Improve query and visual performance | M15 | hands-on | high | Optimisation |
| 3.2.2 | Tune DAX with DAX Studio | M23 | hands-on | medium | Builds on DAX knowledge |
| 3.2.3 | Optimize a model with Tabular Editor 2 | M15 | hands-on | low | Third-party tool; no natural FreshMart step |
| 3.2.4 | Incremental refresh | M10 | hands-on | medium | Set on the semantic model |
| 4.1.1 | Descriptive and diagnostic analysis | M10 | hands-on | medium | Done in the report |
| 4.1.2 | Forecasting or what-if insights | M10 | hands-on | medium | A report visual feature |
| 4.1.3 | Profile data | M08 | hands-on | medium | Dataflow and notebook profiling tools |
| 4.2.1 | Query a lakehouse with SQL | M09 | hands-on | medium | Moved from M24 to sit with 4.2.2: one SQL skill, several layers |
| 4.2.2 | Query a warehouse with SQL | M09 | hands-on | high | Warehouse querying is M09 |
| 4.2.3 | Query semantic datasets via XMLA | M10 | hands-on | medium | A semantic model topic |

### DP-700: Implementing Data Engineering Solutions Using Microsoft Fabric

| Skill | What it is | Module | Delivery | Confidence | Why |
|---|---|---|---|---|---|
| 1.1.1 | Spark options for a workspace | M07 | hands-on | medium | Set when the workspace is created |
| 1.1.2 | Workspace domain settings | M07 | hands-on | low | Needs tenant admin; no natural FreshMart step |
| 1.1.3 | How a workspace uses OneLake storage | M07 | hands-on | medium | Set with the workspace |
| 1.1.4 | Data workflow settings in a workspace | M07 | read-only | low | Read-only tour: niche and hard to run on a trial capacity |
| 1.2.1 | Git for Fabric items | M14 | hands-on | high | Git integration is in M14 |
| 1.2.2 | Database code as projects | M14 | hands-on | medium | Database projects deploy together through CI/CD |
| 1.2.3 | Deployment pipelines | M14 | hands-on | high | In M14 |
| 1.3.1 | Workspace roles | M13 | hands-on | high | Core security |
| 1.3.2 | Item-level access | M13 | hands-on | high | Core security |
| 1.3.3 | Row, column, object, file security | M13 | hands-on | high | Core security |
| 1.3.4 | Dynamic data masking | M13 | hands-on | high | Core security |
| 1.3.5 | Sensitivity labels | M13 | read-only | high | Walkthrough only: sensitivity labels need a licence a trial learner does not have |
| 1.3.6 | Endorsement (promoted, certified) | M13 | hands-on | medium | Fits the governance lesson |
| 1.4.1 | Pick pipeline, notebook or dataflow | M07 | hands-on | medium | Compared in the pipeline lesson |
| 1.4.2 | Schedules and event triggers | M07 | hands-on | high | Pipeline scheduling |
| 1.4.3 | Pipeline parameters and dynamic values | M07 | hands-on | high | Pipeline lesson |
| 2.1.1 | Full and incremental loads | M07 | hands-on | high | Built in pipelines |
| 2.1.2 | Shape data for a dimensional model | M09 | hands-on | medium | Goes with the warehouse |
| 2.1.3 | Design streaming ingestion and storage | M11 | hands-on | medium | Real-time design |
| 2.2.1 | Select the right storage item | M07 | hands-on | medium | A design step |
| 2.2.2 | Choose the transformation tool | M08 | hands-on | medium | Compared in the transform lesson |
| 2.2.3 | Shortcuts | M07 | hands-on | high | Taught with the lakehouse |
| 2.2.4 | Mirroring an external database | M07 | hands-on | medium | Extra mirroring lesson right after M05: mirror the FreshMart Azure SQL source (owner approved) |
| 2.2.5 | Copy activity | M07 | hands-on | high | Pipeline lesson |
| 2.2.6 | Transform with PySpark, SQL, KQL | M08 | hands-on | medium | PySpark and SQL in M08; KQL in M11-L06; M22 appends |
| 2.2.7 | Flatten tables into wide ones | M08 | hands-on | medium | A transform step |
| 2.2.8 | Group and aggregate | M08 | hands-on | medium | Moved from M24: taught once with DP-600 2.3.5, both exams pointed out |
| 2.2.9 | Duplicates, missing, late data | M08 | hands-on | medium | Transform concerns |
| 2.3.1 | Pick a streaming engine | M11 | hands-on | high | In M11 |
| 2.3.2 | Eventstreams | M11 | hands-on | high | In M11 |
| 2.3.3 | Spark structured streaming | M11 | hands-on | medium | M11 is the streaming module |
| 2.3.4 | Streaming with KQL | M11 | hands-on | high | In M11; the KQL track (M22) appends |
| 2.3.5 | Time windows | M11 | hands-on | high | In M11; the KQL track (M22) appends |
| 3.1.1 | Monitor data loads | M15 | hands-on | high | Monitoring |
| 3.1.2 | Monitor transformations | M15 | hands-on | high | Monitoring |
| 3.1.3 | Monitor semantic model refresh | M15 | hands-on | medium | Monitoring |
| 3.1.4 | Alerts on failures | M15 | hands-on | high | Part of monitoring |
| 3.2.1 | Fix pipeline failures | M15 | hands-on | high | Monitoring |
| 3.2.2 | Fix dataflow failures | M15 | hands-on | high | Monitoring |
| 3.2.3 | Fix notebook failures | M15 | hands-on | high | Monitoring |
| 3.2.4 | Fix eventhouse problems | M15 | hands-on | medium | Monitoring |
| 3.2.5 | Fix eventstream problems | M15 | hands-on | medium | Monitoring |
| 3.2.6 | Fix T-SQL errors | M24 | hands-on | medium | Met while writing T-SQL |
| 3.3.1 | Tune Delta tables | M15 | hands-on | high | Optimisation |
| 3.3.2 | Tune pipelines | M15 | hands-on | high | Optimisation |
| 3.3.3 | Tune warehouse | M15 | hands-on | high | Optimisation |
| 3.3.4 | Tune real-time components | M15 | hands-on | medium | Optimisation |
| 3.3.5 | Tune Spark | M21 | hands-on | medium | A Spark topic |
| 3.3.6 | Find slow queries | M15 | hands-on | high | Optimisation |

### DP-800: Developing AI-Enabled Database Solutions

| Skill | What it is | Module | Delivery | Confidence | Why |
|---|---|---|---|---|---|
| 1.1.1 | Table design, indexes, columnstore | M05 | hands-on | high | The source database |
| 1.1.2 | Memory-optimized, ledger, graph tables | M05 | read-only | low | One small read-only FreshMart walkthrough (memory-optimized, ledger, graph tables) |
| 1.1.3 | JSON in columns | M05 | hands-on | medium | Fits order data |
| 1.1.4 | Keys, checks, defaults | M05 | hands-on | high | Constraints on source tables |
| 1.1.5 | Sequences | M05 | hands-on | high | IDs in the source |
| 1.1.6 | Partitioning | M05 | hands-on | medium | Large tables |
| 1.2.1 | Views | M05 | hands-on | high | Moved from M24 into the FreshMart source database |
| 1.2.2 | Scalar functions | M05 | hands-on | high | Moved from M24 into the FreshMart source database |
| 1.2.3 | Table-valued functions | M05 | hands-on | high | Moved from M24 into the FreshMart source database |
| 1.2.4 | Stored procedures | M05 | hands-on | high | Moved from M24 into the FreshMart source database |
| 1.2.5 | Triggers | M05 | hands-on | high | Moved from M24; a trigger that logs FreshMart price changes |
| 1.3.1 | CTEs, recursive | M09 | hands-on | high | Moved from M24; recursive CTE on the FreshMart product-category tree |
| 1.3.2 | Window functions | M09 | hands-on | high | Moved from M24; store sales ranking and running totals |
| 1.3.3 | JSON functions | M12 | hands-on | high | Moved from M24; JSON in FreshMart product reviews |
| 1.3.4 | Regular expressions | M12 | hands-on | medium | Moved from M24; regular expressions on FreshMart product reviews |
| 1.3.5 | Fuzzy matching | M12 | hands-on | medium | Moved from M24; fuzzy matching on FreshMart product reviews |
| 1.3.6 | Graph MATCH | M05 | read-only | low | Same read-only walkthrough as 1.1.2 (graph MATCH) |
| 1.3.7 | Correlated subqueries | M05 | hands-on | high | Moved from M24 into the FreshMart source database |
| 1.3.8 | TRY and CATCH | M05 | hands-on | high | Moved from M24 into the FreshMart source database |
| 1.4.1 | Security risks of AI assistants | M16 | hands-on | high | AI-assisted development |
| 1.4.2 | Enable Copilot | M16 | hands-on | high | AI-assisted development |
| 1.4.3 | Model and MCP tool settings | M16 | hands-on | high | AI-assisted development |
| 1.4.4 | Copilot instruction files | M16 | hands-on | high | AI-assisted development |
| 1.4.5 | MCP servers | M16 | hands-on | high | AI-assisted development |
| 2.1.1 | Always Encrypted, column encryption | M13 | hands-on | medium | Security lesson |
| 2.1.2 | Dynamic data masking | M13 | hands-on | high | Security lesson |
| 2.1.3 | Row-level security | M13 | hands-on | high | Security lesson |
| 2.1.4 | Object permissions | M13 | hands-on | high | Security lesson |
| 2.1.5 | Entra authentication | M13 | hands-on | high | Security lesson |
| 2.1.6 | Auditing | M13 | hands-on | medium | Security lesson |
| 2.1.7 | Managed identities for AI endpoints | M12 | hands-on | medium | First used in the AI lesson |
| 2.1.8 | Secure GraphQL, REST, MCP endpoints | M13 | hands-on | low | Depends on the API gap; see Gaps |
| 2.2.1 | Database configuration for the workload | M15 | hands-on | medium | Optimisation |
| 2.2.2 | Isolation and concurrency | M15 | hands-on | medium | Optimisation |
| 2.2.3 | Plans, DMVs, Query Store | M15 | hands-on | high | Optimisation |
| 2.2.4 | Blocking and deadlocks | M15 | hands-on | high | Optimisation |
| 2.3.1 | Plan database tests | M14 | hands-on | medium | Tests run in the pipeline |
| 2.3.2 | Reference data in source control | M05 | hands-on | medium | Lives in the project |
| 2.3.3 | Build and check the SQL project | M05 | hands-on | high | The source database project |
| 2.3.4 | Database projects under source control | M02 | hands-on | high | Git basics |
| 2.3.5 | Branches, PRs, conflicts | M02 | hands-on | high | Git basics |
| 2.3.6 | Secrets for deployments | M14 | hands-on | high | CI/CD |
| 2.3.7 | Project vs live database differences | M14 | hands-on | high | Drift detection |
| 2.3.8 | Change and deploy a project | M14 | hands-on | high | CI/CD |
| 2.3.9 | Approvals and code owners | M14 | hands-on | high | CI/CD |
| 2.4.1 | Data API builder config | M12 | hands-on | low | Extra Data API builder lesson at the end of M12 (owner approved) |
| 2.4.2 | API caching, paging, search | M12 | hands-on | low | Data API builder lesson at the end of M12 |
| 2.4.3 | REST and GraphQL endpoints | M12 | hands-on | low | Data API builder lesson at the end of M12 |
| 2.4.4 | Publish views, procedures, relationships | M12 | hands-on | low | Data API builder lesson at the end of M12 |
| 2.4.5 | Deploy Data API builder | M12 | read-only | low | Last M12 lesson, read-only with an animated Flow; not done for real (cost and cleanup risk) |
| 2.4.6 | Azure Monitor settings | M15 | hands-on | medium | Monitoring |
| 2.4.7 | Change streams, CDC, triggers | M11 | hands-on | low | Feeds real-time; see Gaps |
| 3.1.1 | Compare external models | M12 | hands-on | high | Embeddings |
| 3.1.2 | Register model endpoints | M12 | hands-on | high | Embeddings |
| 3.1.3 | Keep embeddings in sync | M12 | hands-on | high | Embeddings |
| 3.1.4 | Columns to embed | M12 | hands-on | high | Embeddings |
| 3.1.5 | Chunking | M12 | hands-on | high | Embeddings |
| 3.1.6 | Generate embeddings | M12 | hands-on | high | Embeddings |
| 3.2.1 | Keyword, vector or hybrid | M12 | hands-on | high | Search |
| 3.2.2 | Full-text search | M12 | hands-on | high | Search |
| 3.2.3 | Vector columns and indexes | M12 | hands-on | high | Search |
| 3.2.4 | Vector functions | M12 | hands-on | high | Search |
| 3.2.5 | Approximate vs exact | M12 | hands-on | high | Search |
| 3.2.6 | Index types and metrics | M12 | hands-on | high | Search |
| 3.2.7 | Similarity queries | M12 | hands-on | high | Search |
| 3.2.8 | Hybrid queries | M12 | hands-on | high | Search |
| 3.2.9 | Reciprocal rank fusion | M12 | hands-on | high | Search |
| 3.2.10 | Measure speed and accuracy | M12 | hands-on | high | Search |
| 3.3.1 | When RAG fits | M12 | hands-on | high | RAG |
| 3.3.2 | Build a prompt | M12 | hands-on | high | RAG |
| 3.3.3 | JSON for the model | M12 | hands-on | high | RAG |
| 3.3.4 | Call the model | M12 | hands-on | high | RAG |
| 3.3.5 | Handle the response | M12 | hands-on | high | RAG |

## Learn modules

Each Microsoft Learn module is planned under one course module. The lesson will link to it as extra reading or labs. Delivery says whether the part is hands-on or a read-only walkthrough.

| Learn module | Exams | Course module | Delivery |
|---|---|---|---|
| introduction-end-analytics-use-microsoft-fabric | DP-600, DP-700 | M07 | hands-on |
| discover-data-onelake | DP-600 | M07 | hands-on |
| get-started-lakehouses | DP-600, DP-700 | M07 | hands-on |
| get-started-data-warehouse | DP-600, DP-700 | M09 | hands-on |
| get-started-kusto-fabric | DP-600, DP-700 | M11 | hands-on |
| choose-data-store-fabric | DP-600 | M07 | hands-on |
| design-dimensional-models-fabric | DP-600 | M09 | hands-on |
| fabric-transform-data-dataflows | DP-600 | M08 | hands-on |
| fabric-transform-data-notebooks | DP-600 | M08 | hands-on |
| fabric-transform-data-tsql | DP-600 | M09 | hands-on |
| dax-power-bi-create-calculations | DP-600 | M23 | hands-on |
| design-semantic-models-scale | DP-600 | M10 | hands-on |
| optimize-semantic-model-performance | DP-600 | M10 | hands-on |
| enforce-semantic-model-security | DP-600 | M13 | hands-on |
| manage-semantic-model-lifecycle | DP-600 | M14 | hands-on |
| fabric-prepare-semantic-layer | DP-600 | M10 | hands-on |
| understand-fabric-iq-fundamentals | DP-600 | M10 | read-only |
| create-ontology-with-fabric-iq | DP-600 | M10 | read-only |
| secure-data-access-in-fabric | DP-600, DP-700 | M13 | hands-on |
| secure-data-warehouse-in-microsoft-fabric | DP-600, DP-700 | M13 | hands-on |
| fabric-govern-analytics-data | DP-600 | M13 | hands-on |
| implement-cicd-in-fabric | DP-700 | M14 | hands-on |
| monitor-fabric-items | DP-700 | M15 | hands-on |
| administer-fabric | DP-700 | M13 | hands-on |
| use-dataflow-gen-2-fabric | DP-700 | M08 | hands-on |
| use-data-factory-pipelines-fabric | DP-700 | M07 | hands-on |
| use-apache-spark-work-files-lakehouse | DP-700 | M21 | hands-on |
| explore-event-streams-microsoft-fabric | DP-700 | M11 | hands-on |
| query-data-kql-database-microsoft-fabric | DP-700 | M22 | hands-on |
| work-delta-lake-tables-fabric | DP-700 | M21 | hands-on |
| describe-medallion-architecture | DP-700 | M07 | hands-on |
| create-real-time-dashboards-microsoft-fabric | DP-700 | M11 | hands-on |
| use-fabric-activator | DP-700 | M11 | hands-on |
| load-data-into-microsoft-fabric-data-warehouse | DP-700 | M09 | hands-on |
| query-data-warehouse-microsoft-fabric | DP-700 | M09 | hands-on |
| get-started-copilot-fabric-data-warehouse | DP-700 | M16 | hands-on |
| monitor-fabric-data-warehouse | DP-700 | M15 | hands-on |
| design-implement-database-objects | DP-800 | M05 | hands-on |
| implement-programmability-objects | DP-800 | M24 | hands-on |
| write-advanced-sql-code | DP-800 | M24 | hands-on |
| design-implement-sql-solutions-ai-assisted-tools | DP-800 | M16 | hands-on |
| implement-data-security-compliance | DP-800 | M13 | hands-on |
| optimize-database-performance | DP-800 | M15 | hands-on |
| implement-cicd-sql-database-projects | DP-800 | M14 | hands-on |
| integrate-sql-solutions-azure-services | DP-800 | M12 | hands-on |
| design-implement-models-embeddings-with-sql | DP-800 | M12 | hands-on |
| design-implement-intelligent-search-with-sql | DP-800 | M12 | hands-on |
| design-implement-rag-with-sql | DP-800 | M12 | hands-on |

The shared modules (listed by both DP-600 and DP-700) are: introduction-end-analytics-use-microsoft-fabric, get-started-lakehouses, get-started-data-warehouse, get-started-kusto-fabric, secure-data-access-in-fabric, secure-data-warehouse-in-microsoft-fabric.

## Overlaps

Skills about the same topic that more than one exam tests. The lesson for that topic should tag all of them so you see the link.

| Topic | Skills (exam:id) | Planned module(s) |
|---|---|---|
| Workspace and item access | DP-600:1.2.1, 1.2.2; DP-700:1.3.1, 1.3.2 | M13 |
| Sensitivity labels | DP-600:1.2.3; DP-700:1.3.5 | M13 |
| Row and object security | DP-600:3.1.9, 3.1.10; DP-700:1.3.3; DP-800:2.1.3 | M13 |
| Data masking | DP-700:1.3.4; DP-800:2.1.2 | M13 |
| Git source control | DP-600:1.3.1; DP-700:1.2.1; DP-800:2.3.4 | M02, M14 |
| Moving content between environments | DP-600:1.3.3; DP-700:1.2.3; DP-800:2.3.8, 2.3.9 | M14 |
| Database projects | DP-700:1.2.2; DP-800:2.3.3 | M05, M14 |
| Shortcuts | DP-600:2.1.2; DP-700:2.2.3 | M07 |
| Loading data with pipelines | DP-600:2.1.1, 2.2.2; DP-700:2.2.5 | M07 |
| Schedules and triggers | DP-600:2.2.4, 2.2.5; DP-700:1.4.2 | M07, M08 |
| Choosing the right tool | DP-600:2.2.1; DP-700:1.4.1, 2.2.2 | M07, M08 |
| Star schema and dimensional models | DP-600:2.3.2; DP-700:2.1.2 | M09 |
| Duplicates, nulls, late data | DP-600:2.3.7; DP-700:2.2.9 | M08 |
| Grouping and aggregating | DP-600:2.3.5; DP-700:2.2.8 | M08 |
| Joins and flattening | DP-600:2.3.4, 2.3.6; DP-700:2.2.7 | M08 |
| Delta table tuning | DP-600:2.4.3; DP-700:3.3.1 | M15 |
| Performance tuning | DP-600:2.4.1, 2.4.2; DP-700:3.3.3, 3.3.5, 3.3.6; DP-800:2.2.3 | M15, M21 |
| Views, functions, procedures | DP-600:2.1.4; DP-800:1.2.1, 1.2.4 | M05, M09 |
| Workspace settings and admin | DP-600:1.2.4, 1.2.5; DP-700:1.1.1, 1.1.3 | M04, M07 |
| Monitoring and alerts | DP-700:3.1.4; DP-800:2.4.6 | M15 |

Where an overlap spans modules, the lesson that teaches it first is the home. Later lessons link back.

## Read-only lessons

Nothing is excluded. These are the 6 skills and 2 Learn modules taught as read-only walkthroughs. They stay "planned" in coverage.yml with `delivery: read-only` and a `note` for the lesson author. The Exam Map page shows a "Read-only walkthrough" badge next to them.

| Skill or Learn module | Why it is read-only | Module |
|---|---|---|
| DP-600:1.1.2 | Changing admin portal settings needs Fabric tenant admin rights that a trial learner does not have. A read-only tour with Learn-more links. | M13 |
| DP-600:1.1.3 | A gateway needs an always-on machine and admin setup that are not free. A decision table (which gateway for which source) with Learn-more links. | M04 |
| DP-700:1.1.4 | Niche, and hard to run on a trial capacity. A read-only tour with Learn-more links. | M07 |
| DP-800:1.1.2 | Memory-optimized tables need a paid tier; ledger and graph have no natural place in the FreshMart flow yet. One small read-only FreshMart walkthrough covers all of them. | M05 |
| DP-800:1.3.6 | Graph MATCH needs a graph-shaped story that FreshMart does not have yet. Covered by the same read-only walkthrough as 1.1.2. | M05 |
| DP-800:2.4.5 | Deploying Data API builder for real adds cost and cleanup risk. Last lesson of M12: a read-only walkthrough with a detailed animated Flow of the deployment steps. | M12 |
| Learn module understand-fabric-iq-fundamentals | No FreshMart fit yet, and it may not run on the trial capacity. A read-only alternative lesson for now. | M10 |
| Learn module create-ontology-with-fabric-iq | No FreshMart fit yet, and it may not run on the trial capacity. A read-only alternative lesson for now. | M10 |

## Gaps

Skills with low confidence: no module covers them naturally yet. Each has an approved way to handle it inside FreshMart or SwiftShip (never a standalone example).

| Skill | Topic | Approved handling | Module | Delivery |
|---|---|---|---|---|
| DP-600:1.1.2 | Fabric admin portal settings | Read-only tour of what the admin can switch on (see Read-only lessons). | M13 | read-only |
| DP-600:1.1.3 | Pick the right data gateway type | Read-only decision table: what if the source is not in Azure. No real gateway. | M04 | read-only |
| DP-600:3.2.3 | Optimize a model with Tabular Editor 2 | In M15 optimisation: the FreshMart sales model is slow; use Tabular Editor to find unused columns. | M15 | hands-on |
| DP-700:1.1.2 | Workspace domain settings | In M07: group FreshMart workspaces under a "Retail" domain; SwiftShip under "Logistics" in the your-turn step. | M07 | hands-on |
| DP-700:1.1.4 | Data workflow settings in a workspace | Read-only tour of an Airflow-style job running the FreshMart nightly load. | M07 | read-only |
| DP-800:1.1.2 | Memory-optimized, ledger, graph tables | One small read-only FreshMart walkthrough. The owner may add ledger and graph to the use case later and rebuild it as hands-on. | M05 | read-only |
| DP-800:1.3.6 | Graph MATCH | Same read-only walkthrough (graph MATCH). Possible later SwiftShip story: parcels moving between depots as a graph. | M05 | read-only |
| DP-800:2.1.8 | Secure GraphQL, REST, MCP endpoints | After the Data API builder lesson: lock the FreshMart store-lookup API behind Entra sign-in. | M13 | hands-on |
| DP-800:2.4.1 | Data API builder config | Extra Data API builder lesson at the end of M12: product tables over REST and GraphQL. | M12 | hands-on |
| DP-800:2.4.2 | API caching, paging, search | Same lesson: paging, caching and search. | M12 | hands-on |
| DP-800:2.4.3 | REST and GraphQL endpoints | Same lesson: REST and GraphQL endpoints. | M12 | hands-on |
| DP-800:2.4.4 | Publish views, procedures, relationships | Same lesson: publish a "low stock" view; SwiftShip learner does the parcel-status view. | M12 | hands-on |
| DP-800:2.4.5 | Deploy Data API builder | Read-only last lesson of M12 with an animated Flow; not deployed for real. | M12 | read-only |
| DP-800:2.4.7 | Change streams, CDC, triggers | FreshMart: change event streaming (preview) sends each change of an order in the source database to an M11 eventstream (Plan 12 ruling RT6: the CDC connector needs Basic sign-in, the server is Entra-only). | M11 | hands-on |

The biggest block is Data API builder (five DP-800 skills): one extra lesson at the end of M12 rather than a new module. DP-700 2.2.4 (mirroring) is no longer a gap: after M05, mirror the FreshMart Azure SQL source into Fabric and compare it with a pipeline copy.

## How these numbers were made

The tables above were generated by a small script from `site/src/data/exams/coverage.yml` and the exam files (`dp-600.yml`, `dp-700.yml`, `dp-800.yml`), so the counts match them exactly. The confidence column comes from the original proposal.
