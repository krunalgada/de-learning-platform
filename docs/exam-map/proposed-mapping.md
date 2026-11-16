# Proposed exam mapping

Status: PROPOSED. Nothing here is final until you approve it. Every skill is "planned". None is "covered" (no lessons exist yet) and none is "excluded" (only you decide that).

How to read this: each exam skill is something Microsoft may test. For each one we name the course module that will teach it, how sure we are (high, medium, low), and why. Low confidence means the skill has no natural place in the FreshMart/SwiftShip story yet. Those are listed under Gaps.

## Decisions for you

Tick each line with yes or no, or edit the Module column in the tables below. Nothing is final until you answer.

Exclusions (a skill is left out of the course; you must approve each one):

- [ ] Exclude DP-600:1.1.2 (Fabric admin portal settings)? It needs tenant admin rights. The alternative is a read-only tour in M13.
- [ ] Exclude DP-600:1.1.3 (pick a data gateway type)? A learner cannot build a gateway for free. The alternative is a decision table in M04.
- [ ] Exclude DP-700:1.1.4 (Airflow workflow settings)? It is niche and hard to try on a trial capacity.
- [ ] Exclude DP-800:1.1.2 (memory-optimized, ledger, graph tables)? Memory-optimized tables are not on the free Azure SQL tier. Ledger and graph could still be shown.
- [ ] Exclude DP-800:1.3.6 (graph MATCH)? It needs an invented graph story.
- [ ] Exclude DP-800:2.4.5 (deploy Data API builder)? It adds cost and cleanup risk. The alternative is a read-only walkthrough.
- [ ] Exclude Learn module understand-fabric-iq-fundamentals? Fabric IQ has no FreshMart fit yet.
- [ ] Exclude Learn module create-ontology-with-fabric-iq? It may not work on the trial capacity.

Placement questions:

- [ ] Add one extra Data API builder lesson at the end of M12 (covers DP-800 2.4.1 to 2.4.5)?
- [ ] Add a mirroring step after M05 (covers DP-700 2.2.4)? Mirroring copies the Azure SQL source into Fabric.
- [ ] Split M12 into several lessons? It holds 27 skills, the heaviest module.
- [ ] Keep the 13 DP-800 T-SQL skills in the M24 track, or move them into the project modules?
- [ ] M06 (ADLS Gen2 landing zone) has 0 skills, although the design doc section 5.4 lists DP-700 for it. Leave it empty, or move some DP-700 skills there?
- [ ] DP-600 4.2.1 (query a lakehouse with SQL) sits in M24, while 4.2.2 (query a warehouse) is in M09. Move 4.2.1 to M09 so they sit together?
- [ ] DP-700 2.2.8 (group and aggregate) sits in M24, while its overlap partner DP-600 2.3.5 is in M08. Align them?

## How to approve

Reply in chat with your answers, or edit this file yourself. Then:

- Each skill or module you exclude gets `status: excluded` in `site/src/data/exams/coverage.yml`, with your reason.
- `mappingApproved` in `site/src/content/docs/exam-map/index.mdx` becomes `true`, so the Exam Map page treats the mapping as approved.

## Data caveats

Things to know about where the exam data came from:

- DP-600 and DP-700: the study guide page prints no "skills measured as of" date. Our `skillsAsOf` is the page's last-updated date instead.
- DP-800: the exam page returned a 404, and its "Get trained" link points to DP-750.
- About half of the DP-600 and DP-700 skills have no linked Learn module (29 of 57 and 28 of 49).
- We could not confirm where the Fabric IQ and semantic-layer modules sit in the DP-600 course.
- DP-600 2.4.3 links a notebooks module where a Delta module might fit better.

## Summary: skills per course module

| Module | Name | DP-600 | DP-700 | DP-800 | Total skills | Learn modules |
|---|---|---:|---:|---:|---:|---:|
| M00 | How to use this site | 0 | 0 | 0 | 0 | 0 |
| M01 | Laptop and account setup | 0 | 0 | 0 | 0 | 0 |
| M02 | Git and GitHub | 0 | 0 | 2 | 2 | 0 |
| M03 | Requirements and diagrams | 1 | 0 | 0 | 1 | 0 |
| M04 | Azure foundations | 2 | 0 | 0 | 2 | 0 |
| M05 | Azure SQL source database | 0 | 0 | 8 | 8 | 1 |
| M06 | ADLS Gen2 landing zone | 0 | 0 | 0 | 0 | 0 |
| M07 | Fabric lakehouse and pipelines | 7 | 12 | 0 | 19 | 6 |
| M08 | Notebooks and Dataflow Gen2 | 11 | 4 | 0 | 15 | 3 |
| M09 | Warehouse and T-SQL serving | 4 | 1 | 0 | 5 | 5 |
| M10 | Semantic model, DAX, Power BI | 14 | 0 | 0 | 14 | 5 |
| M11 | Real-time: Eventstream and KQL | 0 | 4 | 1 | 5 | 4 |
| M12 | Gen AI in Azure SQL | 0 | 0 | 27 | 27 | 4 |
| M13 | Security and governance | 6 | 6 | 7 | 19 | 6 |
| M14 | CI/CD and deployment | 3 | 3 | 5 | 11 | 3 |
| M15 | Monitoring and optimisation | 5 | 14 | 5 | 24 | 3 |
| M16 | AI-assisted development | 0 | 0 | 5 | 5 | 2 |
| M20 | Python track | 0 | 0 | 0 | 0 | 0 |
| M21 | Spark track | 0 | 1 | 0 | 1 | 2 |
| M22 | KQL track | 0 | 2 | 0 | 2 | 1 |
| M23 | DAX track | 3 | 0 | 0 | 3 | 1 |
| M24 | T-SQL track | 1 | 2 | 13 | 16 | 2 |
| | **Total** | **57** | **49** | **73** | **179** | **48** |

Notes:

- The Learn modules column counts each Microsoft Learn module once. Six are listed by both DP-600 and DP-700, so 21 + 22 + 11 - 6 = 48.
- M00, M01, M06 and M20 hold no exam skills. They are setup, foundations and the landing zone that feeds M07. M20 (Python) supports the notebook skills in M08 but no exam skill is mapped to it alone.
- M12 holds 27 skills (all of the AI search and RAG block plus Data API builder). That is the heaviest module and may need splitting into several lessons when planned.

## Confidence by exam

| Exam | High | Medium | Low |
|---|---:|---:|---:|
| DP-600 | 30 | 24 | 3 |
| DP-700 | 26 | 21 | 2 |
| DP-800 | 52 | 12 | 9 |

Low-confidence skills are exactly the Gaps.

## Per exam

### DP-600: Implementing Analytics Solutions Using Microsoft Fabric

| Skill | What it is | Module | Confidence | Why |
|---|---|---|---|---|
| 1.1.1 | Gather solution needs, performance targets, capacity SKUs | M03 | medium | Gathering needs and sizing is the requirements step |
| 1.1.2 | Fabric admin portal settings | M13 | low | Needs tenant admin rights; no natural FreshMart step |
| 1.1.3 | Pick the right data gateway type | M04 | low | Gateways bridge on-premises data; the course has no on-premises source |
| 1.1.4 | Custom report theme | M10 | high | Themes belong in the Power BI report lesson |
| 1.2.1 | Grant access at workspace and item level | M13 | high | Core security lesson |
| 1.2.2 | Share workspaces, warehouses, lakehouses | M13 | high | Sharing is the access lesson |
| 1.2.3 | Sensitivity labels | M13 | high | Labels are named in M13 |
| 1.2.4 | Fabric-enabled workspace options | M07 | medium | Set when the workspace is created |
| 1.2.5 | Administer Fabric capacity | M04 | medium | Capacity and cost go with Azure budgets and trial limits |
| 1.3.1 | Workspace under version control | M14 | high | Git integration is in M14 |
| 1.3.2 | Power BI project files (.pbip) | M10 | medium | Belongs with the Power BI report work |
| 1.3.3 | Plan how content moves between environments | M14 | high | Deployment pipelines are in M14 |
| 1.3.4 | Find downstream dependencies of a change | M14 | medium | Impact analysis supports safe changes between environments |
| 1.3.5 | Deploy semantic models via XMLA | M10 | medium | A semantic model topic |
| 1.3.6 | Reusable template and shared model assets | M10 | medium | Comes from the semantic model lesson |
| 2.1.1 | Load data with pipeline, dataflow, notebook | M07 | high | Pipeline loading is the heart of M07 |
| 2.1.2 | Shortcuts | M07 | high | Taught with the lakehouse |
| 2.1.3 | Partition lakehouse files | M08 | medium | Partitioning is a Spark write option in notebooks |
| 2.1.4 | Views, functions, stored procedures | M09 | high | They live in the warehouse |
| 2.1.5 | Enrich data with new columns or tables | M08 | medium | A notebook or dataflow transform |
| 2.2.1 | Choose a copy method | M07 | high | Part of the pipeline lesson |
| 2.2.2 | Copy using pipeline, dataflow, notebook | M07 | high | Copying data is the pipeline lesson |
| 2.2.3 | Procedures, notebooks, dataflows as pipeline steps | M07 | high | Orchestration is built in pipelines |
| 2.2.4 | Schedule pipelines | M07 | high | Schedules are set in M07 |
| 2.2.5 | Schedule dataflows and notebooks | M08 | medium | Sits with those tools |
| 2.3.1 | Cleanse raw data | M08 | high | A notebook and dataflow task |
| 2.3.2 | Star schema with Type 1 and 2 SCDs | M09 | medium | Built for the warehouse |
| 2.3.3 | Bridge tables | M09 | medium | A warehouse modelling topic |
| 2.3.4 | Denormalize data | M08 | high | A transform step |
| 2.3.5 | Aggregate or de-aggregate | M08 | high | A transform step |
| 2.3.6 | Merge or join datasets | M08 | high | A transform step |
| 2.3.7 | Fix duplicates, missing and null values | M08 | high | A cleansing step |
| 2.3.8 | Convert data types in SQL or PySpark | M08 | medium | Done inside transforms |
| 2.3.9 | Filter data | M08 | medium | A basic transform step in notebooks and dataflows |
| 2.4.1 | Find slow points | M15 | high | Finding slow spots is monitoring |
| 2.4.2 | Improve performance | M15 | high | The optimisation lesson |
| 2.4.3 | Delta file size problems | M15 | high | An optimisation topic |
| 3.1.1 | Choose a storage mode, Direct Lake | M10 | high | A semantic model choice |
| 3.1.2 | When to use DAX Studio, Tabular Editor 2 | M10 | medium | A short side note in the model lesson |
| 3.1.3 | Star schema for a semantic model | M10 | high | Core model work |
| 3.1.4 | Relationships, bridge, many-to-many | M10 | high | Core model work |
| 3.1.5 | DAX variables, iterators, filters, windows | M23 | high | DAX is taught in its own track |
| 3.1.6 | Calculation groups, field parameters | M23 | high | Advanced DAX goes in the DAX track |
| 3.1.7 | Model a very large dataset | M10 | medium | A model lesson topic |
| 3.1.8 | Composite models and aggregations | M10 | medium | Extends the model lesson |
| 3.1.9 | Dynamic RLS and OLS | M13 | high | A security topic |
| 3.1.10 | Test RLS and OLS | M13 | high | Testing goes with building it |
| 3.2.1 | Improve query and visual performance | M15 | high | Optimisation |
| 3.2.2 | Tune DAX with DAX Studio | M23 | medium | Builds on DAX knowledge |
| 3.2.3 | Optimize a model with Tabular Editor 2 | M15 | low | Third-party tool; no natural FreshMart step |
| 3.2.4 | Incremental refresh | M10 | medium | Set on the semantic model |
| 4.1.1 | Descriptive and diagnostic analysis | M10 | medium | Done in the report |
| 4.1.2 | Forecasting or what-if insights | M10 | medium | A report visual feature |
| 4.1.3 | Profile data | M08 | medium | Dataflow and notebook profiling tools |
| 4.2.1 | Query a lakehouse with SQL | M24 | medium | Practised in the T-SQL track |
| 4.2.2 | Query a warehouse with SQL | M09 | high | Warehouse querying is M09 |
| 4.2.3 | Query semantic datasets via XMLA | M10 | medium | A semantic model topic |

### DP-700: Implementing Data Engineering Solutions Using Microsoft Fabric

| Skill | What it is | Module | Confidence | Why |
|---|---|---|---|---|
| 1.1.1 | Spark options for a workspace | M07 | medium | Set when the workspace is created |
| 1.1.2 | Workspace domain settings | M07 | low | Needs tenant admin; no natural FreshMart step |
| 1.1.3 | How a workspace uses OneLake storage | M07 | medium | Set with the workspace |
| 1.1.4 | Data workflow settings in a workspace | M07 | low | Niche (Airflow) with no natural FreshMart step |
| 1.2.1 | Git for Fabric items | M14 | high | Git integration is in M14 |
| 1.2.2 | Database code as projects | M14 | medium | Database projects deploy together through CI/CD |
| 1.2.3 | Deployment pipelines | M14 | high | In M14 |
| 1.3.1 | Workspace roles | M13 | high | Core security |
| 1.3.2 | Item-level access | M13 | high | Core security |
| 1.3.3 | Row, column, object, file security | M13 | high | Core security |
| 1.3.4 | Dynamic data masking | M13 | high | Core security |
| 1.3.5 | Sensitivity labels | M13 | high | Governance |
| 1.3.6 | Endorsement (promoted, certified) | M13 | medium | Fits the governance lesson |
| 1.4.1 | Pick pipeline, notebook or dataflow | M07 | medium | Compared in the pipeline lesson |
| 1.4.2 | Schedules and event triggers | M07 | high | Pipeline scheduling |
| 1.4.3 | Pipeline parameters and dynamic values | M07 | high | Pipeline lesson |
| 2.1.1 | Full and incremental loads | M07 | high | Built in pipelines |
| 2.1.2 | Shape data for a dimensional model | M09 | medium | Goes with the warehouse |
| 2.1.3 | Design streaming ingestion and storage | M11 | medium | Real-time design |
| 2.2.1 | Select the right storage item | M07 | medium | A design step |
| 2.2.2 | Choose the transformation tool | M08 | medium | Compared in the transform lesson |
| 2.2.3 | Shortcuts | M07 | high | Taught with the lakehouse |
| 2.2.4 | Mirroring an external database | M07 | medium | The FreshMart Azure SQL source can be mirrored; needs an extra step after M05 |
| 2.2.5 | Copy activity | M07 | high | Pipeline lesson |
| 2.2.6 | Transform with PySpark, SQL, KQL | M08 | medium | PySpark and SQL in M08; KQL in M22 |
| 2.2.7 | Flatten tables into wide ones | M08 | medium | A transform step |
| 2.2.8 | Group and aggregate | M24 | medium | SQL |
| 2.2.9 | Duplicates, missing, late data | M08 | medium | Transform concerns |
| 2.3.1 | Pick a streaming engine | M11 | high | In M11 |
| 2.3.2 | Eventstreams | M11 | high | In M11 |
| 2.3.3 | Spark structured streaming | M11 | medium | M11 is the streaming module |
| 2.3.4 | Streaming with KQL | M22 | high | KQL track |
| 2.3.5 | Time windows | M22 | high | Done in KQL |
| 3.1.1 | Monitor data loads | M15 | high | Monitoring |
| 3.1.2 | Monitor transformations | M15 | high | Monitoring |
| 3.1.3 | Monitor semantic model refresh | M15 | medium | Monitoring |
| 3.1.4 | Alerts on failures | M15 | high | Part of monitoring |
| 3.2.1 | Fix pipeline failures | M15 | high | Monitoring |
| 3.2.2 | Fix dataflow failures | M15 | high | Monitoring |
| 3.2.3 | Fix notebook failures | M15 | high | Monitoring |
| 3.2.4 | Fix eventhouse problems | M15 | medium | Monitoring |
| 3.2.5 | Fix eventstream problems | M15 | medium | Monitoring |
| 3.2.6 | Fix T-SQL errors | M24 | medium | Met while writing T-SQL |
| 3.3.1 | Tune Delta tables | M15 | high | Optimisation |
| 3.3.2 | Tune pipelines | M15 | high | Optimisation |
| 3.3.3 | Tune warehouse | M15 | high | Optimisation |
| 3.3.4 | Tune real-time components | M15 | medium | Optimisation |
| 3.3.5 | Tune Spark | M21 | medium | A Spark topic |
| 3.3.6 | Find slow queries | M15 | high | Optimisation |

### DP-800: Developing AI-Enabled Database Solutions

| Skill | What it is | Module | Confidence | Why |
|---|---|---|---|---|
| 1.1.1 | Table design, indexes, columnstore | M05 | high | The source database |
| 1.1.2 | Memory-optimized, ledger, graph tables | M05 | low | Niche; see Gaps |
| 1.1.3 | JSON in columns | M05 | medium | Fits order data |
| 1.1.4 | Keys, checks, defaults | M05 | high | Constraints on source tables |
| 1.1.5 | Sequences | M05 | high | IDs in the source |
| 1.1.6 | Partitioning | M05 | medium | Large tables |
| 1.2.1 | Views | M24 | high | T-SQL track |
| 1.2.2 | Scalar functions | M24 | high | T-SQL track |
| 1.2.3 | Table-valued functions | M24 | high | T-SQL track |
| 1.2.4 | Stored procedures | M24 | high | T-SQL track |
| 1.2.5 | Triggers | M24 | high | T-SQL track |
| 1.3.1 | CTEs, recursive | M24 | high | T-SQL track |
| 1.3.2 | Window functions | M24 | high | T-SQL track |
| 1.3.3 | JSON functions | M24 | high | T-SQL track |
| 1.3.4 | Regular expressions | M24 | medium | T-SQL track |
| 1.3.5 | Fuzzy matching | M24 | medium | T-SQL track |
| 1.3.6 | Graph MATCH | M24 | low | Needs a graph-shaped story; see Gaps |
| 1.3.7 | Correlated subqueries | M24 | high | T-SQL track |
| 1.3.8 | TRY and CATCH | M24 | high | T-SQL track |
| 1.4.1 | Security risks of AI assistants | M16 | high | AI-assisted development |
| 1.4.2 | Enable Copilot | M16 | high | AI-assisted development |
| 1.4.3 | Model and MCP tool settings | M16 | high | AI-assisted development |
| 1.4.4 | Copilot instruction files | M16 | high | AI-assisted development |
| 1.4.5 | MCP servers | M16 | high | AI-assisted development |
| 2.1.1 | Always Encrypted, column encryption | M13 | medium | Security lesson |
| 2.1.2 | Dynamic data masking | M13 | high | Security lesson |
| 2.1.3 | Row-level security | M13 | high | Security lesson |
| 2.1.4 | Object permissions | M13 | high | Security lesson |
| 2.1.5 | Entra authentication | M13 | high | Security lesson |
| 2.1.6 | Auditing | M13 | medium | Security lesson |
| 2.1.7 | Managed identities for AI endpoints | M12 | medium | First used in the AI lesson |
| 2.1.8 | Secure GraphQL, REST, MCP endpoints | M13 | low | Depends on the API gap; see Gaps |
| 2.2.1 | Database configuration for the workload | M15 | medium | Optimisation |
| 2.2.2 | Isolation and concurrency | M15 | medium | Optimisation |
| 2.2.3 | Plans, DMVs, Query Store | M15 | high | Optimisation |
| 2.2.4 | Blocking and deadlocks | M15 | high | Optimisation |
| 2.3.1 | Plan database tests | M14 | medium | Tests run in the pipeline |
| 2.3.2 | Reference data in source control | M05 | medium | Lives in the project |
| 2.3.3 | Build and check the SQL project | M05 | high | The source database project |
| 2.3.4 | Database projects under source control | M02 | high | Git basics |
| 2.3.5 | Branches, PRs, conflicts | M02 | high | Git basics |
| 2.3.6 | Secrets for deployments | M14 | high | CI/CD |
| 2.3.7 | Project vs live database differences | M14 | high | Drift detection |
| 2.3.8 | Change and deploy a project | M14 | high | CI/CD |
| 2.3.9 | Approvals and code owners | M14 | high | CI/CD |
| 2.4.1 | Data API builder config | M12 | low | No home yet; see Gaps |
| 2.4.2 | API caching, paging, search | M12 | low | See Gaps |
| 2.4.3 | REST and GraphQL endpoints | M12 | low | See Gaps |
| 2.4.4 | Publish views, procedures, relationships | M12 | low | See Gaps |
| 2.4.5 | Deploy Data API builder | M12 | low | See Gaps |
| 2.4.6 | Azure Monitor settings | M15 | medium | Monitoring |
| 2.4.7 | Change streams, CDC, triggers | M11 | low | Feeds real-time; see Gaps |
| 3.1.1 | Compare external models | M12 | high | Embeddings |
| 3.1.2 | Register model endpoints | M12 | high | Embeddings |
| 3.1.3 | Keep embeddings in sync | M12 | high | Embeddings |
| 3.1.4 | Columns to embed | M12 | high | Embeddings |
| 3.1.5 | Chunking | M12 | high | Embeddings |
| 3.1.6 | Generate embeddings | M12 | high | Embeddings |
| 3.2.1 | Keyword, vector or hybrid | M12 | high | Search |
| 3.2.2 | Full-text search | M12 | high | Search |
| 3.2.3 | Vector columns and indexes | M12 | high | Search |
| 3.2.4 | Vector functions | M12 | high | Search |
| 3.2.5 | Approximate vs exact | M12 | high | Search |
| 3.2.6 | Index types and metrics | M12 | high | Search |
| 3.2.7 | Similarity queries | M12 | high | Search |
| 3.2.8 | Hybrid queries | M12 | high | Search |
| 3.2.9 | Reciprocal rank fusion | M12 | high | Search |
| 3.2.10 | Measure speed and accuracy | M12 | high | Search |
| 3.3.1 | When RAG fits | M12 | high | RAG |
| 3.3.2 | Build a prompt | M12 | high | RAG |
| 3.3.3 | JSON for the model | M12 | high | RAG |
| 3.3.4 | Call the model | M12 | high | RAG |
| 3.3.5 | Handle the response | M12 | high | RAG |

## Learn modules

Each Microsoft Learn module is planned under one course module. The lesson will link to it as extra reading or labs.

| Learn module | Exams | Course module |
|---|---|---|
| introduction-end-analytics-use-microsoft-fabric | DP-600, DP-700 | M07 |
| discover-data-onelake | DP-600 | M07 |
| get-started-lakehouses | DP-600, DP-700 | M07 |
| get-started-data-warehouse | DP-600, DP-700 | M09 |
| get-started-kusto-fabric | DP-600, DP-700 | M11 |
| choose-data-store-fabric | DP-600 | M07 |
| design-dimensional-models-fabric | DP-600 | M09 |
| fabric-transform-data-dataflows | DP-600 | M08 |
| fabric-transform-data-notebooks | DP-600 | M08 |
| fabric-transform-data-tsql | DP-600 | M09 |
| dax-power-bi-create-calculations | DP-600 | M23 |
| design-semantic-models-scale | DP-600 | M10 |
| optimize-semantic-model-performance | DP-600 | M10 |
| enforce-semantic-model-security | DP-600 | M13 |
| manage-semantic-model-lifecycle | DP-600 | M14 |
| fabric-prepare-semantic-layer | DP-600 | M10 |
| understand-fabric-iq-fundamentals | DP-600 | M10 |
| create-ontology-with-fabric-iq | DP-600 | M10 |
| secure-data-access-in-fabric | DP-600, DP-700 | M13 |
| secure-data-warehouse-in-microsoft-fabric | DP-600, DP-700 | M13 |
| fabric-govern-analytics-data | DP-600 | M13 |
| implement-cicd-in-fabric | DP-700 | M14 |
| monitor-fabric-items | DP-700 | M15 |
| administer-fabric | DP-700 | M13 |
| use-dataflow-gen-2-fabric | DP-700 | M08 |
| use-data-factory-pipelines-fabric | DP-700 | M07 |
| use-apache-spark-work-files-lakehouse | DP-700 | M21 |
| explore-event-streams-microsoft-fabric | DP-700 | M11 |
| query-data-kql-database-microsoft-fabric | DP-700 | M22 |
| work-delta-lake-tables-fabric | DP-700 | M21 |
| describe-medallion-architecture | DP-700 | M07 |
| create-real-time-dashboards-microsoft-fabric | DP-700 | M11 |
| use-fabric-activator | DP-700 | M11 |
| load-data-into-microsoft-fabric-data-warehouse | DP-700 | M09 |
| query-data-warehouse-microsoft-fabric | DP-700 | M09 |
| get-started-copilot-fabric-data-warehouse | DP-700 | M16 |
| monitor-fabric-data-warehouse | DP-700 | M15 |
| design-implement-database-objects | DP-800 | M05 |
| implement-programmability-objects | DP-800 | M24 |
| write-advanced-sql-code | DP-800 | M24 |
| design-implement-sql-solutions-ai-assisted-tools | DP-800 | M16 |
| implement-data-security-compliance | DP-800 | M13 |
| optimize-database-performance | DP-800 | M15 |
| implement-cicd-sql-database-projects | DP-800 | M14 |
| integrate-sql-solutions-azure-services | DP-800 | M12 |
| design-implement-models-embeddings-with-sql | DP-800 | M12 |
| design-implement-intelligent-search-with-sql | DP-800 | M12 |
| design-implement-rag-with-sql | DP-800 | M12 |

The six shared modules (listed by both DP-600 and DP-700) are: introduction-end-analytics-use-microsoft-fabric, get-started-lakehouses, get-started-data-warehouse, get-started-kusto-fabric, secure-data-access-in-fabric, secure-data-warehouse-in-microsoft-fabric.

## Overlaps

Skills about the same topic that more than one exam tests. The lesson for that topic should tag all of them so you see the link.

| Topic | Skills (exam:id) | Planned module(s) |
|---|---|---|
| Workspace and item access | DP-600:1.2.1, 1.2.2; DP-700:1.3.1, 1.3.2 | M13 |
| Sensitivity labels | DP-600:1.2.3; DP-700:1.3.5 | M13 |
| Row and object security | DP-600:3.1.9, 3.1.10; DP-700:1.3.3; DP-800:2.1.3 | M13 |
| Data masking | DP-700:1.3.4; DP-800:2.1.2 | M13 |
| Git source control | DP-600:1.3.1; DP-700:1.2.1; DP-800:2.3.4 | M14, M02 |
| Moving content between environments | DP-600:1.3.3; DP-700:1.2.3; DP-800:2.3.8, 2.3.9 | M14 |
| Database projects | DP-700:1.2.2; DP-800:2.3.3 | M14, M05 |
| Shortcuts | DP-600:2.1.2; DP-700:2.2.3 | M07 |
| Loading data with pipelines | DP-600:2.1.1, 2.2.2; DP-700:2.2.5 | M07 |
| Schedules and triggers | DP-600:2.2.4, 2.2.5; DP-700:1.4.2 | M07, M08 |
| Choosing the right tool | DP-600:2.2.1; DP-700:1.4.1, 2.2.2 | M07, M08 |
| Star schema and dimensional models | DP-600:2.3.2; DP-700:2.1.2 | M09 |
| Duplicates, nulls, late data | DP-600:2.3.7; DP-700:2.2.9 | M08 |
| Grouping and aggregating | DP-600:2.3.5; DP-700:2.2.8 | M08, M24 |
| Joins and flattening | DP-600:2.3.4, 2.3.6; DP-700:2.2.7 | M08 |
| Delta table tuning | DP-600:2.4.3; DP-700:3.3.1 | M15 |
| Performance tuning | DP-600:2.4.1, 2.4.2; DP-700:3.3.3, 3.3.5, 3.3.6; DP-800:2.2.3 | M15, M21 |
| Views, functions, procedures | DP-600:2.1.4; DP-800:1.2.1, 1.2.4 | M09, M24 |
| Workspace settings and admin | DP-600:1.2.4, 1.2.5; DP-700:1.1.1, 1.1.3 | M04, M07 |
| Monitoring and alerts | DP-700:3.1.4; DP-800:2.4.6 | M15 |

Where an overlap spans modules, the lesson that teaches it first is the home. Later lessons link back.

## Candidate exclusions

Only you can exclude a skill. These stay "planned" in coverage.yml until you decide.

| Skill or module | Reason | Planned under meanwhile |
|---|---|---|
| DP-600:1.1.2 (admin portal settings) | Needs Fabric tenant admin rights. Could be a read-only tour. | M13 |
| DP-600:1.1.3 (data gateway type) | Needs an on-premises source and gateway install, which a bare laptop learner cannot reproduce at zero cost. Keep as a decision-table question only. | M04 |
| DP-700:1.1.4 (workflow settings) | Airflow workflow settings are niche and hard to try on a trial capacity. | M07 |
| DP-800:1.1.2 (memory-optimized, ledger, graph tables) | Memory-optimized tables are not on the free Azure SQL tier. Ledger and graph could be demonstrated. | M05 |
| DP-800:1.3.6 (graph MATCH) | Needs an invented graph story; keep if time allows. | M24 |
| DP-800:2.4.5 (deploy Data API builder) | Adds cost and cleanup risk. Could be a read-only walkthrough. | M12 |
| Learn module understand-fabric-iq-fundamentals | Fabric IQ has no FreshMart fit yet; a short concept page may be enough. | M10 |
| Learn module create-ontology-with-fabric-iq | Needs a feature that may not be on the trial capacity. | M10 |

## Gaps

Skills with low confidence: no module covers them well yet. Each has a story idea inside FreshMart or SwiftShip (never a standalone example).

| Skill | Topic | Story idea | Suggested module |
|---|---|---|---|
| DP-600:1.1.2 | Fabric admin portal | In M13, a short "what the admin can switch on" step: FreshMart IT enables a feature for the FreshMart workspace. | M13 |
| DP-600:1.1.3 | Data gateways | FreshMart store tills keep data in a small database in the shop back office. Add a "what if the source is not in Azure" decision table in M04; no real gateway install. | M04 |
| DP-600:3.2.3 | Tabular Editor 2 | In M15 optimisation: the FreshMart sales model is slow; use Tabular Editor to find unused columns. | M15 |
| DP-700:1.1.2 | Workspace domains | In M07: group FreshMart workspaces under a "Retail" domain; SwiftShip under "Logistics" in the your-turn step. | M07 |
| DP-700:1.1.4 | Workflow (Airflow) settings | In M07: a short note on an Airflow-style job running the FreshMart nightly load, as an alternative to a pipeline. | M07 |
| DP-800:1.1.2 | Memory-optimized, ledger, graph tables | In M05: a ledger table for FreshMart refund records (tamper-evident). Short callouts for the others. | M05 |
| DP-800:1.3.6 | Graph MATCH | SwiftShip: parcels move between depots; model depots and routes as a graph and ask which depots can reach city X. | M24 |
| DP-800:2.1.8 | Secure API endpoints | After the Data API builder step: lock the FreshMart store-lookup API behind Entra sign-in. | M13 |
| DP-800:2.4.1 to 2.4.5 | Data API builder (five skills) | FreshMart store app needs a product API. One new lesson at the end of M12: expose product tables over REST and GraphQL, add paging and caching, publish a "low stock" view; SwiftShip learner does the parcel-status view. Deploy last, with cleanup first. | M12 |
| DP-800:2.4.7 | Change streams, CDC, triggers | FreshMart: every till sale in the source database becomes an event; use CDC or change streams to feed the M11 eventstream. | M11 |

Note: DP-700 2.2.4 (mirroring) is no longer a gap. In M07 after M05, mirror the FreshMart Azure SQL source into Fabric and compare it with a pipeline copy.

The biggest uncovered block is Data API builder (five DP-800 skills). Suggest one extra lesson in M12 rather than a new module.

## How these numbers were made

The summary and confidence tables were counted by hand from the per-exam tables. The coverage.yml file is the source of truth for module placement.
