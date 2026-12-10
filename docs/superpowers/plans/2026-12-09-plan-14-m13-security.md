# Plan 14 — M13 Security and Governance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship module M13 in 25 lessons. FreshMart (then SwiftShip) meets a new requirement, R12 (SwiftShip R13): "each person sees only the data their job needs, and we can prove who looked". The learner:
- makes a **test user** (a store manager) and two **security groups**, and signs in as that user to see every rule from the other side
- grants access in Fabric with **workspace roles** and **item sharing**, then narrows it inside the data with **object, column and row security** and **dynamic data masking** in the warehouse, and **OneLake security** roles on lakehouse tables and files
- adds **dynamic row-level** and **object-level security** to the `sm_sales` semantic model and tests them three ways
- tours the **admin portal**, **endorses** items (promoted and certified), and walks through **sensitivity labels** (read-only, licence)
- secures the Azure SQL source database: **Entra users and roles**, **object permissions**, **row-level security**, **dynamic data masking**, **Always Encrypted**, **column-level encryption with keys in the database**, and **auditing**
- locks the M12 **Data API builder** REST, GraphQL and MCP endpoints behind roles and Entra sign-in.

The module covers the 19 skills planned for M13 (DP-600 1.1.2, 1.2.1–1.2.3, 3.1.9, 3.1.10; DP-700 1.3.1–1.3.6; DP-800 2.1.1–2.1.6, 2.1.8) and 6 Learn modules. The total becomes **134 of 179**.

**Architecture:**
- **Task 1 (data and numbers):** a new generator writes customer contact details (the data that masking and encryption protect) for both companies. `m13_expected.py` computes every number a lesson quotes, mostly from existing expected files. The requirement packs gain R12/R13.
- **Task 2 (tested code):** "lesson code is tested code" extends to the M13 Azure SQL scripts (new lint `security-sql.test.ts`), the new warehouse scripts (existing `warehouse-sql.test.ts`, widened), the role filters in DAX, five PowerShell scripts and the Data API builder config. `check.py` gains six `sql_defines` kinds, a `mask` kind and TMDL role checks. Three new name tokens.
- **Task 3:** rubrics, SwiftShip answers, samples.
- **Lessons:** the Plan 13 content pipeline (lesson-author → lesson-reviewer → commit), two at a time.
- **Finish:** navigation, the Opus branch review and the PR.

Nothing runs against Azure or Fabric in CI. Every number a lesson quotes comes from the data. A rule's effect is shown as an **invariant** where the data can drift (for example "rows outside North: 0"), and as a quoted number only where Task 1 can compute it exactly (Review Focus 3).

**Tech Stack:**
- Microsoft Entra ID (users, security groups, app registrations), Azure CLI.
- Fabric: workspace roles, item permissions, Warehouse T-SQL (`GRANT`/`DENY`, column grants, `CREATE SECURITY POLICY`, `MASKED WITH`), OneLake security roles, Power BI semantic model roles (DAX filters, TMDL `tablePermission`/`columnPermission`), admin portal, endorsement.
- Azure SQL Database (free offer, M05): contained Entra users, roles, RLS (filter predicates), DDM with granular `UNMASK`, Always Encrypted (SqlServer PowerShell module, key in the Windows certificate store), certificate + symmetric key encryption, auditing to the M06 storage account with the server's managed identity.
- Data API builder 2.1.7 (from M12): roles, `Simulator` and `EntraId` providers, MCP `allowed-hosts` and `dml-tools`.
- Python 3 stdlib (generator), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md`:
- §3 (cost constraints), §5.2 (lesson anatomy), §5.4 (M13 row: "Security and governance: RLS, masking, workspace roles, sensitivity labels", all exams)
- §5.10 explainer row "Flow: Row-level security: same report, different users, different rows | M13"

Also:
- `site/src/data/exams/coverage.yml`: every `module: M13` row. DP-600 1.1.2 is `delivery: read-only` (admin portal tour). DP-800 2.1.8 note: "lock the FreshMart store-lookup API behind Entra sign-in".
- `docs/exam-map/proposed-mapping.md` (owner-approved): M13 = 19 skills, 6 Learn modules; DP-600 1.2.3 and DP-700 1.3.5 were mapped hands-on (see SG3).
- `docs/handoff/2026-12-09-after-plan-13.md`; `docs/handoff/2026-11-25-after-plan-7.md` (storage firewall: "M13 comes back to this"); `docs/handoff/2026-11-25-after-plan-8.md` ("Allow Azure services" on the SQL server: "M13 replaces it with private networking"); `CLAUDE.md`; `docs/context/content-authoring-guide.md` (S24 time rule, §9a).
- Learn pages read for this plan (2026-12-09):
  - "Enable sensitivity labels in Fabric and Power BI", "Apply sensitivity labels to Fabric items": labels need an **Azure Information Protection P1/P2 licence** (or a Microsoft 365 suite that includes it) and **Power BI Pro or PPU**, and labels must first be **defined and published in Microsoft Purview**. A tenant made from an Azure free account has none of these.
  - "Try Microsoft Fabric for free": the trial does **not** support Trusted Workspace Access, and **Private Link is disabled**. A trial capacity acts like F64 for viewing, so a user with only a **Free** licence and a Viewer role (or a shared item) can view Power BI content. A Free licence is assigned automatically at first Fabric sign-in.
  - "Data security in OneLake", "Create and manage OneLake security roles", "Table, column, and row-level security in OneLake": roles are created from **Manage OneLake security** on a lakehouse; **Read** roles may carry RLS and CLS; they affect **Viewers and users with Read** on the item only (Admin/Member/Contributor already see everything); the **DefaultReader** role gives anyone with **ReadAll** full access; folder permissions inherit downward and allow traversal; access to an external shortcut can be granted on sub-paths.
  - "Row-level security in Fabric Data Warehouse": filter predicates only (no block predicates); **policies apply to everyone, including dbo**, so admins must be allowed by the predicate; a predicate function can't be altered while a schema-bound policy uses it (drop the policy, alter, recreate); Direct Lake **on SQL** falls back to DirectQuery under RLS.
  - "Integrate Direct Lake security": **Direct Lake on OneLake does not apply SQL endpoint RLS/CLS**; it applies OneLake security roles and the model's own roles. Model roles are **not enforced for users with Write** (workspace Admin/Member/Contributor). With SSO, viewers need OneLake read access; Learn recommends a **fixed-identity cloud connection** when model RLS is the guard. Workspace Viewers have no OneLake read permission.
  - "Row-level security with Power BI": **Test as role**, "Now viewing as" a specific person.
  - "Microsoft Entra authentication for Azure SQL" (limitations): `SUSER_SNAME(<SID>)` and friends return NULL for Entra principals; **no implicit user is created for a member who signs in through a group**.
  - "Row-level security" (SQL): RLS applies to dbo and `db_owner` too; filter and block predicates; `EXECUTE AS USER` tests.
  - "Create and store column master keys for Always Encrypted": SSMS, **the MSSQL extension for VS Code** and the **SqlServer PowerShell module** support column master keys in the Windows Certificate Store and Azure Key Vault.
  - "Auditing for Azure SQL Database", "Auditing using managed identity", "sys.fn_get_audit_file": audit to a storage account with **Managed Identity** (recommended over keys); logs land in container `sqldbauditlogs`; read with `sys.fn_get_audit_file('https://<account>.blob.core.windows.net/sqldbauditlogs/<server>/<database>/', DEFAULT, DEFAULT)`; default retention 0 means unlimited.
  - Data API builder "Secure your Data API builder solution", "Runtime: authentication provider", "Configure Simulator authentication", "Authorization overview", "What's new in version 2.1", "Configure authentication for SQL MCP Server": providers `Unauthenticated` (default), `AppService`, `EntraId` (old name `AzureAD`), `Custom`, `Simulator` (development mode only); `X-MS-API-ROLE` picks a role; a valid token with no header gives `Authenticated`; DAB 2.0 role inheritance `named → authenticated → anonymous`; MCP tools respect entity permissions; DAB 2.1 `runtime.mcp.allowed-hosts` (empty list = loopback only) and `dml-tools`.

## Global Constraints

- **Learning rules.** Every lesson obeys the CLAUDE.md learning rules and authoring guide §9a:
  - a TL;DR, and one action per step
  - "You should now see:" in every `<Step>`
  - Stage 3 inside `<SwiftShip>`, with cleanup first
  - Stage 4 with the "Checked against docs only. Not run on a real laptop." label and "How the exam asks about this"
- **Time (S24).** Stage 1 + Stage 2 must fit 25 minutes or less, and the SwiftShip turn is stated on its own line.
  - Aim for 9–11 one-action steps. Fabric form screens follow guide §9a's form-screen and navigation-sentence rules.
  - Waits are stated separately: a tenant setting taking effect (up to 15 minutes), role or group membership reaching Fabric or SQL (minutes), audit logs appearing.
  - A writer who can't fit stops and proposes a split. The run session rules on it as a provisional ruling.
- **Two sign-ins, never mixed up.** The learner works as the **work user** in the normal window and signs in as the **test user** only in a **private window** (M01-L05 pattern). Every step says which window. A step that changes a setting is never done as the test user.
- **New ideas, taught in place**, with this lesson's data, the first time they appear: least privilege (L01), security groups (L02), workspace roles (L04), item permissions (L05), `GRANT`/`DENY`/`REVOKE` (L06), predicate functions (L08), DAX `USERPRINCIPALNAME()` (L10), TMDL permissions (L11), certificates and keys (L20–L21), bearer tokens and JSON Web Tokens (L24). No new language track is needed.
- **Name tokens.** Use `{{WORKSPACE}}`, `{{LAKEHOUSE}}`, `{{WAREHOUSE}}`, `{{RG}}`, `{{SQL_SERVER}}`, `{{SQL_DB}}`, `{{STORAGE}}`, `{{REPO}}` and the new tokens of SG5. Everything else is a fixed course name (SG5 table).
- **Money (N1).** M13 creates nothing that bills by the hour. Auditing writes a few kilobytes to the M06 storage account and is turned off in the same lesson (SG11). Entra users, groups and app registrations are free. Every lesson that wakes the free database ends with the M05 Paused check.
- **Security (N2).** No password, key or secret in any committed file or script:
  - no SQL logins, no `WITH PASSWORD`, no `ENCRYPTION BY PASSWORD`, no storage access keys
  - the test user's generated password lives only in the password manager (M01-L04 pattern)
  - the app registration has **no client secret**
  - lessons never weaken a security default to make a step work
- **Script rules.**
  - Azure SQL objects are plain numbered `.sql` scripts in `m13-security/sql/`, run in VS Code (mssql), and not added to the M05 SQL project (the M12 G4 reason).
  - Warehouse scripts continue the warehouse folder: `m09-warehouse/13-…` onward, run in number order (W2), so the existing warehouse lint guards them (SG6).
  - Every script is safe to run twice. Never `TRUNCATE`.
- **Exams.**
  - Each lesson's frontmatter tags only the skills it really teaches.
  - Coverage moves `planned → covered` in the same commit as the lesson (Plan 10 ruling P5). A Learn module moves when the lesson named in SG1 is committed.
- **Rubrics.** ASCII only; hints never list answers; `section` starts with the lesson id. SwiftShip answers live only in `evaluation/reference/swiftship/`.
- **Branch.** Use `feat/m13-security` (the plan commit is its first commit). Push after every lesson batch. Ship through a pull request with a green `verify`; the owner merges.
- **Session rules.** This plan runs in a **new Sonnet 5.5 / medium run session**. Judgement calls are recorded as *provisional rulings* (P1, P2, …) in the execution record. The `branch-reviewer` (Opus) confirms them. Start a fresh run session at a batch boundary once context passes ~200k tokens.

## Rulings made while writing this plan (owner can override)

- **SG1 Twenty-five lessons**, smallest logical lessons (the owner's M12 instruction, applied again). Fabric first (L02–L15), then Azure SQL (L16–L22), then the API (L23–L24). A learner whose Fabric trial has ended can do L16–L24.

  | Lesson | Topic | Exam skills | Learn module moved to covered | Where am I |
  |---|---|---|---|---|
  | L01 | Security for FreshMart: R12, the layers, the access matrix | — | — | `requirements` |
  | L02 | A test user and two groups | — | — | `azure-foundations` |
  | L03 | Sign in as the test user | — | — | `power-bi` |
  | L04 | Workspace roles | DP-700 1.3.1, DP-600 1.2.1 | — | `power-bi` |
  | L05 | Share single items | DP-700 1.3.2, DP-600 1.2.1, 1.2.2 | — | `warehouse` |
  | L06 | Object permissions in the warehouse | DP-700 1.3.3 | — | `warehouse` |
  | L07 | Hide a column, mask a value | DP-700 1.3.3, 1.3.4 | — | `warehouse` |
  | L08 | Row-level security in the warehouse | DP-700 1.3.3 | secure-data-warehouse-in-microsoft-fabric | `warehouse` |
  | L09 | OneLake security for tables and files | DP-700 1.3.3 | secure-data-access-in-fabric | `lakehouse-silver` |
  | L10 | Dynamic row-level security in the model | DP-600 3.1.9 | — | `semantic-model` |
  | L11 | Object-level security; test the role | DP-600 3.1.9, 3.1.10 | — | `semantic-model` |
  | L12 | The report through the test user's eyes | DP-600 3.1.10 | enforce-semantic-model-security | `power-bi` |
  | L13 | The admin portal (tour) | DP-600 1.1.2 (read-only) | administer-fabric | `power-bi` |
  | L14 | Endorse items: promoted and certified | DP-700 1.3.6 | — | `power-bi` |
  | L15 | Sensitivity labels (walkthrough) | DP-600 1.2.3, DP-700 1.3.5 (read-only, SG3) | fabric-govern-analytics-data | `power-bi` |
  | L16 | Entra users and roles in Azure SQL | DP-800 2.1.5 | — | `azure-sql` |
  | L17 | Object permissions in Azure SQL | DP-800 2.1.4 | — | `azure-sql` |
  | L18 | Row-level security in Azure SQL | DP-800 2.1.3 | — | `azure-sql` |
  | L19 | Dynamic data masking | DP-800 2.1.2 | — | `azure-sql` |
  | L20 | Always Encrypted | DP-800 2.1.1 | — | `azure-sql` |
  | L21 | Column encryption with keys in the database | DP-800 2.1.1 | — | `azure-sql` |
  | L22 | Auditing | DP-800 2.1.6 | — | `azure-sql` |
  | L23 | API roles and the MCP endpoint | DP-800 2.1.8 | — | `laptop` |
  | L24 | Entra sign-in for the API | DP-800 2.1.8 | implement-data-security-compliance | `laptop` |
  | L25 | Network security (walkthrough) and module review | — | — | `azure-foundations` |

  `lifecycle`: `dataEngineering` `secure` for every lesson; `reporting` `publish` for L10–L12, otherwise null. DP-800 2.1.7 (managed identity for model endpoints) stays covered by M12-L08; L16 Stage 4 links to it.
- **SG2 One test user, two groups, shared by both companies.** The learner owns the tenant (M01-L04) and is its administrator; the work user is Fabric Administrator and the SQL server's Entra admin (M05-L02).
  - **Test user** `{{TEST_USER}}` (a store manager). Created in the Entra admin center like the M01-L04 work user: a generated password saved in the password manager, no admin role. Its first sign-in (L03) is in a private window, with the authenticator set up (security defaults require it).
  - **Groups** (`02-create-groups.ps1`, `az ad group create` + `az ad group member add`, guarded by `az ad group show`):
    - `{{MANAGERS_GROUP}}` with the test user as its only member. Every grant in M13 goes to this group, never to the user (least privilege by role, L01).
    - `{{DATA_OWNERS_GROUP}}` with the work user as its only member. It is the certifier group in L13–L14.
  - The same user and groups serve the SwiftShip turn (SwiftShip "uses the same accounts", M01-L05), so Stage 3 never creates another user. In SwiftShip the test user plays a depot manager.
  - Rows that name a person use the placeholders `<your-work-user>` and `<your-test-user>` (full user names, edited once per script, like `<work-user>` in M05-L02 and `<your-openai-resource>` in M12).
- **SG3 Sensitivity labels are a walkthrough.** Learn requires an Azure Information Protection P1/P2 licence (or a suite that includes it), Power BI Pro or PPU, and labels published in Microsoft Purview; a tenant made from an Azure free account has none. L15 is read-only: the animated Flow `m13-l15-labels` (Purview: create label → publish policy → Fabric admin: allow labels → apply to `sm_sales` and the lakehouse → downstream inheritance → protected export), the admin-portal setting seen for real (greyed or with no labels to choose), and `labels-notes.md`.
  - `coverage.yml`: DP-600 1.2.3 and DP-700 1.3.5 get `delivery: read-only` with a note naming the licence.
  - **Owner decision (2026-12-09): SG3 accepted.** L15 stays a walkthrough in this plan. After the course is live, a separate hands-on path is built for learners who already hold paid tiers (Purview, Power BI Pro, Microsoft 365, a paid Fabric capacity): they answer a subscription questionnaire, and a map shows which lessons are hands-on or walkthrough for them. Not part of this plan; L15 Stage 4 may say "a hands-on version for licensed learners is planned".
- **SG4 Least privilege, one layer at a time (the access path for the test user).**
  - L04: `{{MANAGERS_GROUP}}` gets the **Viewer** workspace role, the test user looks, then the group is **removed** from the workspace. From L05 on the group reaches only shared items.
  - L05: share `{{WAREHOUSE}}` with the group with **no extra boxes ticked** (Read: connect only), and `{{LAKEHOUSE}}` the same way (no ReadAll, no Build). The test user can open both and query nothing yet. L06 grants SQL permissions; L09 grants OneLake security.
  - L12 shares the thin report `rep_sales` (M10) with the group (model Read, no Build).
  - End state after L25, listed in `access-matrix.md`: no workspace role; three shared items; SQL and OneLake rules decide what the test user sees.
- **SG5 Names.**
  - New tokens (add to `names.ts` with labels, to the authoring guide token table, and to `names.test.ts`). None contains `{{PROJECT}}`, so they stay the same inside `<SwiftShip>` (SG2):

  | Token | Default | Label |
  |---|---|---|
  | `TEST_USER` | `manager.{{LEARNER}}` | Test user (a store manager), the part before the @ |
  | `MANAGERS_GROUP` | `sg-managers-{{ENV}}` | Security group for managers |
  | `DATA_OWNERS_GROUP` | `sg-data-owners-{{ENV}}` | Security group for data owners |
  | `API_APP` | `api-{{PROJECT}}-{{ENV}}` | App registration for the data API |

  - Fixed course names:

  | Item | FreshMart | SwiftShip |
  |---|---|---|
  | Warehouse mapping table | `sec.region_managers (user_upn varchar(256), region varchar(20))` | `sec.area_managers (user_upn varchar(256), area varchar(50))` |
  | Warehouse predicate, policy | `sec.fn_region_filter`, `sec.region_policy` (on `dim.store`, `fact.sales`) | `sec.fn_area_filter`, `sec.area_policy` (on `dim.depot`, `fact.parcels`) |
  | Warehouse hidden column (L07) | `dim.product.unit_cost` | `dim.customer.first_name` |
  | Warehouse mask (L07) | `dim.customer.first_name` `partial(1,"xxxx",0)` | `dim.customer.city` `default()` |
  | Manager region / area | `North` | `m13-expected.json` `swiftship.test_area` |
  | OneLake role (L09) | `StoreManagers`: `silver.sales_lines` rows of the region, folder `Files/landing/promotions` (not `supplier_price_lists`) | `DepotManagers`: the SwiftShip silver line table rows of the area, one landing folder (Task 1 names both) |
  | Model table, role (L10–L11) | `Region manager`, `Store manager` | `Area manager`, `Depot manager` |
  | Model OLS (L11) | `Product[unit_cost]` (the Cost, Margin and Margin % measures follow) | `Customer[first_name]` |
  | Azure SQL role | `store_reader` | `depot_reader` |
  | Azure SQL RLS | `sec.store_managers (user_upn nvarchar(256), region nvarchar(20))`, `sec.fn_store_filter`, `sec.store_policy` on `dbo.orders` | `sec.depot_managers (user_upn nvarchar(256), area nvarchar(50))`, `sec.fn_depot_filter`, `sec.depot_policy` on `dbo.shipments` |
  | Contacts table (L19–L21) | `dbo.customer_contacts` | `dbo.customer_contacts` |
  | Always Encrypted keys (L20) | `CMK_contacts`, `CEK_contacts` | same |
  | Database keys (L21) | `cert_member_numbers`, `sk_member_numbers` | same |
  | DAB entities (L23–L24) | `Product` (anonymous read), `Review` and `SearchReviews` (authenticated) | `Depot`, `Feedback`, `SearchFeedback` |

- **SG6 Warehouse security** (L06–L08), scripts in `m09-warehouse/`:
  - `13-security-schema.sql`: `IF SCHEMA_ID('sec') IS NULL EXEC('CREATE SCHEMA sec');`
  - `14-grant-objects.sql` (L06): `GRANT SELECT ON SCHEMA::fact`, `GRANT SELECT ON SCHEMA::rpt`, `GRANT SELECT` on `dim.calendar`, `dim.store`, `dim.customer`; `DENY SELECT ON SCHEMA::stg`; `DENY EXECUTE ON SCHEMA::etl`; all `TO [{{MANAGERS_GROUP}}]`. Checks run by the test user: `rpt` works, `stg` fails with a permission error, `dim.product` fails (not granted yet).
  - `15-columns-and-masks.sql` (L07): column grant `GRANT SELECT ON dim.product (product_key, product_id, product_name, category, is_active, department) TO …` (every column except `unit_cost`; the Learn CLS pattern), then the mask on `dim.customer.first_name`. The test user's `SELECT *` on `dim.product` fails; listing the columns works; `first_name` shows `Axxxx`-style values. The work user (workspace Admin) sees real values.
  - `16-row-security.sql` (L08): `sec.region_managers` with two guarded inserts (`<your-work-user>`, region `*`; `<your-test-user>`, region `North`); predicate `sec.fn_region_filter(@store_key bigint)` (`WITH SCHEMABINDING`, joins `dim.store`, passes when the caller's row has region `*` or the store's region, using `USER_NAME()` as in Learn's Fabric example); then **drop the policy if it exists, `CREATE OR ALTER` the function, create the policy** (Learn: a schema-bound function can't be altered under a policy) with filter predicates on `dim.store (store_key)` and `fact.sales (store_key)`.
  - The script ends with a check the work user runs: "fact rows you can see = all fact rows". If not, the `<your-work-user>` value is wrong and the M09 pipeline would load nothing: Troubleshoot box, fix and rerun (Review Focus 1).
  - Stage 4 explains that Direct Lake **on OneLake** ignores these SQL rules, which is why L10 repeats the region rule in the model.
- **SG7 OneLake security** (L09): **Manage OneLake security** on `{{LAKEHOUSE}}` → new role `StoreManagers` (Read; selected data: `silver.sales_lines` with a row rule for the region's stores and the folder `Files/landing/promotions`) → member `{{MANAGERS_GROUP}}`. The lesson first checks the group is not in **DefaultReader** (it has no ReadAll after SG4, so it isn't). The test user previews the table (region rows only) and opens the promotions folder; the supplier price lists folder is not there. The writer checks on Learn whether the SQL analytics endpoint needs **user identity** mode to apply the role and says so. Evidence: `onelake-roles.md` (the role's data, rule and members).
- **SG8 Semantic model security** (L10–L12). After M10-L24 the XMLA endpoint is Read Only (P4), so L10 sets it to **Read Write** first and L11 sets it back to **Read Only** last. Open `sm_sales.pbip` first, **Save** and commit last (SM4).
  - **L10:** add the warehouse table `sec.region_managers` to the model as `Region manager` (hidden, no relationship). Role `Store manager` (Manage roles, DAX editor) with two filters, tested `dax` files:
    - `m10-semantic-model/security/store-manager-store.dax` on `Store`: the regions in `Region manager` for `USERPRINCIPALNAME()`; `*` means all
    - `m10-semantic-model/security/store-manager-region-manager.dax` on `Region manager`: `[user_upn] = USERPRINCIPALNAME()`, so managers can't read each other's rows
  - **View as** → `Store manager` + **Other user** = `<your-test-user>` → `Sales amount` = `freshmart.model.sales_region` (from `m10-expected.json` `sales_by_region.North`).
  - **L11:** OLS in **TMDL view** in Desktop: `tablePermission Product` with `columnPermission unit_cost = none` in the same role (Learn: OLS and RLS for one user belong in one role). **View as** shows the Cost and Margin visuals failing. Save; in the service, **Security** → add `{{MANAGERS_GROUP}}` to `Store manager`; **Test as role** → "Now viewing as" the test user. XMLA back to Read Only.
  - **L12:** the model's data connection switches to a **fixed-identity cloud connection** (OAuth as the work user, SSO off; Learn's advice when model roles are the guard, because Viewers have no OneLake read access). Share `rep_sales` with the group. Private window: the test user sees North only and no margin. Flow `m13-l12-same-report-different-rows` (spec §5.10): the same report, the work user and the test user, different rows. Stage 4: model roles don't bind workspace Admin/Member/Contributor (Write).
  - The reference TMDL `sm_sales.SemanticModel` gains `tables/Region manager.tmdl` and `roles/Store manager.tmdl` (hand-written, SM3 names). Role members are set in the service, so the TMDL role has no members.
- **SG9 Governance** (L13–L15).
  - **L13 tour** (DP-600 1.1.2 stays `read-only`): the work user is Fabric Administrator (M01-L05), so the tour is real, but only one setting changes. The tour reads: tenant settings (export and sharing, OneLake, service principals, information protection), capacity settings, domains, workspaces, the audit/usage link. The one change: **Certification** → enabled for `{{DATA_OWNERS_GROUP}}` (a stated wait, up to 15 minutes). Compare `m13-l13-admin-settings`: which setting a team would change first, and why.
  - **L14:** promote `{{WAREHOUSE}}` and `{{LAKEHOUSE}}`; certify `sm_sales` (Settings → Endorsement); find the badges in the OneLake catalog; the test user sees the certified badge. Compare `m13-l14-endorsement`: promoted vs certified vs master data.
  - **L15:** SG3.
- **SG10 Azure SQL security** (L16–L21), scripts in `m13-security/sql/`:
  - **Who is exempt:** the work user is the server's Entra admin, so it is `dbo`; the Fabric connection (M07-L06), Data API builder (M12) and the learner all sign in as it. Every predicate passes `IS_MEMBER('db_owner') = 1`, so no pipeline or API ever loses rows.
  - **Who the caller is:** a member who signs in through a group has no database user of their own (Learn limitation), so predicates compare the mapping table with `ORIGINAL_LOGIN()`. `ORIGINAL_LOGIN()` returning the user name for a group member is a **Part J watch item**; the L18 Troubleshoot fallback adds the test user as its own database user (`CREATE USER [<your-test-user>] FROM EXTERNAL PROVIDER`, role member) and keeps the same predicate.
  - `16-entra-users.sql` (L16): `CREATE USER [{{MANAGERS_GROUP}}] FROM EXTERNAL PROVIDER` (guarded), `CREATE ROLE store_reader` (guarded), role membership (guarded by a `sys.database_role_members` check). The test user connects from VS Code with a second connection profile (**Microsoft Entra ID – Universal with MFA**, test account) and can sign in but read nothing. Compare `m13-l16-sql-sign-in`: SQL logins, contained Entra users, Entra groups, managed identities.
  - `17-grant-objects.sql` (L17): `GRANT SELECT` on `dbo.stores`, `dbo.products`, `dbo.orders`, `dbo.order_lines` to `store_reader`; `DENY SELECT ON dbo.customers TO store_reader`. `checks/17-permissions.sql` lists the role's permissions from `sys.database_permissions`. Compare `m13-l17-grant-deny-revoke`.
  - `18-row-security.sql` (L18): schema `sec`, `sec.store_managers` (guarded insert of `<your-test-user>`, `North`), `sec.fn_store_filter(@store_id int)` (`WITH SCHEMABINDING`, joins `dbo.stores`, passes for `db_owner` or the caller's region), `sec.store_policy`: filter predicate on `dbo.orders (store_id)`, dropped-then-created as in SG6. The test user checks the **invariant**: orders whose store is outside North = 0, and North orders > 0. A block predicate is explained in Stage 4 with Learn's example and a Q&A, not run (time; the managers have no write permission).
  - `19-contacts-table.sql`, then the seed `customer_contacts.sql` (Task 1, download), then `19-masks.sql` (L19): masks `email` `email()`, `phone` `partial(0,"XXXXX XXX",3)`; `GRANT SELECT ON dbo.customer_contacts TO store_reader`; a role `customer_service` (no members) gets `GRANT UNMASK ON dbo.customer_contacts(email)` to show granular unmask. The test user sees the masked example from `m13-expected.json`. Stage 4 shows why masking is not encryption (a `WHERE phone = …` guess still filters).
  - **L20 Always Encrypted**, `m13-security/scripts/20-always-encrypted.ps1`: `Install-Module SqlServer -Scope CurrentUser` (a separate, explained step), a self-signed certificate in `Cert:\CurrentUser\My` as the column master key (Learn's Always Encrypted certificate settings), `New-SqlCertificateStoreColumnMasterKeySettings`, `New-SqlColumnMasterKey CMK_contacts`, `New-SqlColumnEncryptionKey CEK_contacts`, `Set-SqlColumnEncryption` on `date_of_birth` (**Randomized**). The connection uses `Authentication=Active Directory Interactive`. Then VS Code: the column shows bytes; a connection with **Always Encrypted** enabled shows dates; the test user (no key) sees bytes. Stage 4: Azure Key Vault in production, deterministic vs randomized, secure enclaves, and "lose the certificate and the data is gone" (fake data here).
  - `21-cell-encryption.sql` (L21): `CREATE MASTER KEY` only if none (M12 made one), `CREATE CERTIFICATE cert_member_numbers WITH SUBJECT = …` (guarded, protected by the master key, no password), `CREATE SYMMETRIC KEY sk_member_numbers WITH ALGORITHM = AES_256 ENCRYPTION BY CERTIFICATE cert_member_numbers` (guarded), add `member_number_enc varbinary(256)`, `OPEN SYMMETRIC KEY` → `UPDATE … SET member_number_enc = ENCRYPTBYKEY(KEY_GUID('sk_member_numbers'), member_number) WHERE member_number_enc IS NULL` → `CLOSE SYMMETRIC KEY`, then drop the plaintext `member_number` (guarded by `COL_LENGTH`). `checks/21-decrypt.sql` reads it back with `DECRYPTBYKEY`; the test user can't (no `CONTROL` on the key). Compare `m13-l21-encryption-types`: TDE (on by default), Always Encrypted, keys in the database, masking.
  - Masking (email, phone), Always Encrypted (`date_of_birth`) and database keys (`member_number`) each protect a different column, so no column carries two (Always Encrypted columns can't be masked).
- **SG11 Auditing** (L22): `22-turn-on-auditing.ps1` sets server auditing to the **M06 storage account** `{{STORAGE}}` with the server's **managed identity** (made in M07-L11; the M12 L08 repair command if missing) and **7 days** retention. The writer takes the exact `az sql server audit-policy update` flags from the Azure CLI reference and records how managed-identity auth is chosen (provisional ruling). The learner runs two queries, the test user runs one denied query, and `22-read-audit.sql` reads them with `sys.fn_get_audit_file` (a stated wait for the first log file). Then `22-turn-off-auditing.ps1` (the M08 "anything that keeps running is turned off in the same lesson" rule). Stage 4: production keeps auditing on, often to Log Analytics.
- **SG12 The API** (L23–L24), editing `m12-gen-ai/dab/dab-config.json` (DAB 2.1.7, M12). The reference becomes the M13 version; M12's final config moves to the stage snapshot `stages/M12-L20/m12-gen-ai/dab/dab-config.json` if no such snapshot exists, so M12 titled blocks still match.
  - **L23:** `dab configure --runtime.host.authentication.provider Simulator`; `Review` and `SearchReviews` lose `anonymous` and get `authenticated` (`Review` keeps the M12 P7 field exclusions); `Product` stays `anonymous:read`; MCP: `allowed-hosts` `[]` (loopback only) and `dml-tools` limited to the read tools (exact property names from Learn's runtime page; the writer records them). Tests: `Invoke-RestMethod` on `Review` with no header → 403; with `X-MS-API-ROLE: authenticated` → 200; `23-mcp-tools.ps1` lists the MCP tools (initialize, keep the `Mcp-Session-Id` header, `tools/list`).
  - **L24:** `24-register-api.ps1`: `az ad app create --display-name {{API_APP}} --sign-in-audience AzureADMyOrg`, then the identifier URI `api://<appId>`, a delegated scope `access_as_user`, and Azure CLI's public client id as a pre-authorized application (via `az rest` PATCH to Microsoft Graph). No client secret. `dab configure` → provider `EntraId`, `jwt.audience` `api://<appId>`, `jwt.issuer` `https://login.microsoftonline.com/<tenant-id>/v2.0`. `az account get-access-token --scope api://<appId>/access_as_user` as the work user; a call with the bearer token → 200, without → 403. The app registration stays (free, no secret), listed in `access-matrix.md`.
  - `<appId>` and `<tenant-id>` are placeholders the learner edits once, like `<your-openai-resource>`.
- **SG13 Networking is a walkthrough** (L25). The handoffs after Plans 7 and 8 promised M13 would revisit the storage firewall and the SQL server's "Allow Azure services". On a Fabric trial, Learn says Trusted Workspace Access is unsupported and Private Link is disabled, and private endpoints bill monthly. So L25 explains and does not change: Compare `m13-l25-network` (public endpoint + firewall + "Allow Azure services" (today) vs private endpoint vs Fabric managed private endpoints vs trusted workspace access), with what FreshMart would buy and in what order. `network-notes.md`.
  - **Owner decision (2026-12-09): SG13 accepted**, with the same later hands-on path as SG3 for learners on a paid Fabric capacity or with budget for private endpoints. The module review re-reads `access-matrix.md` against what the test user really saw.
- **SG14 Exam coverage.** All 19 skills and 6 Learn modules move to `covered` with the SG1 lessons. DP-600 1.2.3 and DP-700 1.3.5 gain `delivery: read-only` (SG3). Result: 134 of 179.
- **SG15 The real run** gets a **Part J**: M13-L01–L25, after Part I. Fabric lessons need a live trial.

## Review Focus

- **A rule that locks out the pipeline or the admin.** Warehouse RLS applies to dbo too (Learn), so a mistyped `<your-work-user>` makes the M09 load see no stores and the fact table empty; an Azure SQL predicate without the `db_owner` pass would empty every Fabric copy from the source.
  - Guards: `16-row-security.sql` ends with the "you see all fact rows" check; `warehouse-sql.test.ts` requires a `*` row and the `USER_NAME()` comparison in `sec.fn_region_filter`; `security-sql.test.ts` requires `IS_MEMBER('db_owner') = 1` in every predicate function.
- **A grant that leaks through a side door.** A `rpt` view that selects `unit_cost` would show the hidden column; a share with ReadAll would let the test user read OneLake files and bypass SQL rules; a grant to the user instead of the group breaks the access matrix.
  - Guards: a test that no `rpt` view or function in the reference names `unit_cost` (SwiftShip: `first_name`); L05's Step text and rubric self-check name "no boxes ticked"; both lints reject `GRANT`/`DENY` to anything but `[{{MANAGERS_GROUP}}]`, `store_reader`/`depot_reader` or `customer_service`, and reject `TO PUBLIC`.
- **A quoted number the data can't promise.** Azure SQL order counts drift with the learner's own M07–M12 work (increments, change event streaming tests).
  - Guards: Azure SQL lessons quote invariants ("outside North: 0"); Fabric lessons quote only `m13-expected.json` keys, which `m13-expected.test.ts` recomputes; the lesson-reviewer rejects any other number.
- **A secret or a password in a file.** The test user's password, a SQL login, a certificate password, a storage key or an app client secret.
  - Guards: `security-sql.test.ts` rejects `PASSWORD`, `CREATE LOGIN`, `IDENTIFIED BY`, `SECRET =`; the PowerShell test rejects `--password`, `client-secret`, `--create-password`/`credential reset` and `-AccountKey`; `no-reference-leak.test.ts` gains `BEGIN CERTIFICATE` and `.pfx`.
- **A step done as the wrong person.** Changing a setting in the private window as the test user, or testing as the work user (who sees everything and "passes" every test).
  - Guards: every Fabric and SQL test step names the window and the account; each lesson's Q&A asks which account the test used and why the work user's view proves nothing; the rubric self-check asks for the test user's result.

---

### Task 1: Contact data, expected numbers, requirement packs

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `site/public/datasets/generate_security_data.py` (stdlib, seed `1313`). `generate_data.py` and `generate_gen_ai_data.py` are not touched.
  - Output `site/public/datasets/freshmart/sql/m13/customer_contacts.sql` and `site/public/datasets/swiftship/sql/m13/customer_contacts.sql`: one row per seed customer, `(customer_id, email, phone, date_of_birth, member_number)`.
  - `email` = a lower-case first-name based address at `example.com`; `phone` = `07700 900nnn`; `date_of_birth` between 1950-01-01 and 2005-12-31; `member_number` = `FMM-` + 10 digits (SwiftShip `SSA-` + 10 digits).
  - Each script inserts only rows whose `customer_id` is not there (safe to run twice) and creates nothing.
- Create `site/public/datasets/m13_expected.py` (stdlib; reads the seed CSVs, the contacts scripts and `m10-expected.json`, never generator internals) → `site/public/datasets/m13-expected.json`. Add both new Python files to the determinism exclusions in `datasets.test.ts` (the P3 way) and add a determinism test for the new generator.
- Create `site/tests/unit/security-data.test.ts` and `site/tests/unit/m13-expected.test.ts`.
- Modify the requirement packs (`site/src/content/docs/use-cases/freshmart/requirements.mdx`, `…/swiftship/requirements.mdx`): add **R12** (FreshMart) and **R13** (SwiftShip), or the next two free numbers if those are taken (record a provisional ruling).
  - Requirement: "Each person sees only the data their job needs: a store manager sees only their region's stores and never product costs or full customer contact details; every access to the source database can be traced."
  - Test: "Signed in as a North manager: the sales report shows only North and no margin; the warehouse and source database return no other region's rows; customer emails and phones are masked; dates of birth and member numbers can't be read without the key; the audit log shows the query."
  - N2 gains: "Access goes to groups, not people; no passwords or keys in files."
- Modify `site/src/content/docs/use-cases/*/data-dictionary.mdx`: `customer_contacts` and the `sec.*` mapping tables.

**Interfaces — Produces:** the seed scripts and `m13-expected.json`. Lessons quote these keys and nothing else. Values shown as `0` and `""` are computed.

```json
{
  "freshmart": {
    "test_region": "North",
    "stores_in_region": 0,
    "warehouse": { "fact_rows_all": 0, "fact_rows_region": 0, "sales_region": "", "product_columns_visible": 6 },
    "mask_example": { "customer_id": 0, "first_name": "", "masked": "" },
    "onelake": { "table": "silver.sales_lines", "rows_region": 0, "folder_shown": "promotions", "folder_hidden": "supplier_price_lists", "files_shown": 0 },
    "model": { "sales_region": "" },
    "contacts": { "rows": 0, "example": { "customer_id": 0, "email": "", "masked_email": "", "phone": "", "masked_phone": "" } },
    "encryption": { "member_numbers": 0 }
  },
  "swiftship": { "test_area": "", "...": "the same keys, on depots, areas and parcels; onelake names the SwiftShip silver table and folders" }
}
```

Definitions:
- `stores_in_region` counts seed stores with that region. `fact_rows_region`/`sales_region` = fact lines and `line_amount` sum for those stores in the M09 star, which equal `m10-expected.json` `sales_by_region.North` and its row count; `model.sales_region` = `sales_by_region.North` (the test asserts they match).
- `product_columns_visible` = `dim.product` columns minus `unit_cost` (SwiftShip: `dim.customer` minus `first_name`).
- `mask_example` = the lowest `customer_id` whose first name has ≥ 2 letters; `masked` = first letter + `xxxx` (Fabric `partial(1,"xxxx",0)`). SwiftShip masks `city` with `default()`: `masked` = `xxxx`.
- `contacts.example.masked_email` follows Learn's `email()` format (first letter, `XXX@XXXX.com`); `masked_phone` = `XXXXX XXX` + last 3 digits.
- `swiftship.test_area` = the area of depot 1 after M09's `10-add-area.sql`.
- `onelake.rows_region` = `silver.sales_lines` rows of the region's stores (by the column the table carries: a region column if present, else the store ids); `files_shown` = files in the promotions landing folder.

- [ ] **Step 1: Failing tests.**
  - `security-data.test.ts`: one contact row per seed customer; emails only `@example.com`; phones only `07700 900\d{3}`; dates in range; member numbers match their pattern and are unique; scripts insert only `WHERE NOT EXISTS` and contain no `CREATE`/`DROP`/`TRUNCATE`; the generator run twice is byte-identical.
  - `m13-expected.test.ts`: exactly the keys above; `model.sales_region` equals `warehouse.sales_region` equals `m10-expected.json`; the region and area counts, masks and examples are recomputed in TypeScript and match; a second run of `m13_expected.py` is byte-identical.
- [ ] **Step 2: See them fail, write the scripts, see them pass.** `cd site && npx vitest run tests/unit/security-data.test.ts tests/unit/m13-expected.test.ts tests/unit/datasets.test.ts`. Delete any `__pycache__` before committing.
- [ ] **Step 3:** `npm run check:content`.
- [ ] **Step 4: Commit** `feat(m13): customer contacts, M13 expected numbers, R12/R13`.

### Task 2: Tested T-SQL, DAX, PowerShell and DAB config; the lints; `check.py`; tokens

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create the FreshMart reference files. Each script is safe to run twice; a `checks/` file only reads.

  | Path (under `evaluation/reference/freshmart/`) | Lesson | Contents |
  |---|---|---|
  | `m13-security/scripts/02-create-groups.ps1` | L02 | SG2 groups (guarded) |
  | `m09-warehouse/13-security-schema.sql`, `14-grant-objects.sql` | L06 | SG6 |
  | `m09-warehouse/15-columns-and-masks.sql` | L07 | SG6 |
  | `m09-warehouse/16-row-security.sql`, `queries/16-check-rows.sql` | L08 | SG6 |
  | `m10-semantic-model/security/store-manager-store.dax`, `store-manager-region-manager.dax` | L10 | SG8 |
  | `m10-semantic-model/sm_sales.SemanticModel/definition/tables/Region manager.tmdl`, `roles/Store manager.tmdl` | L10–L11 | SG8 (and the `ref table`/`ref role` lines `model.tmdl` needs) |
  | `m13-security/sql/16-entra-users.sql` | L16 | SG10 |
  | `m13-security/sql/17-grant-objects.sql`, `sql/checks/17-permissions.sql` | L17 | SG10 |
  | `m13-security/sql/18-row-security.sql`, `sql/checks/18-rows.sql` | L18 | SG10 |
  | `m13-security/sql/19-contacts-table.sql`, `sql/19-masks.sql` | L19 | SG10 |
  | `m13-security/scripts/20-always-encrypted.ps1` | L20 | SG10 |
  | `m13-security/sql/21-cell-encryption.sql`, `sql/checks/21-decrypt.sql` | L21 | SG10 |
  | `m13-security/scripts/22-turn-on-auditing.ps1`, `22-turn-off-auditing.ps1`, `m13-security/sql/checks/22-read-audit.sql` | L22 | SG11 |
  | `m12-gen-ai/dab/dab-config.json` (+ stage snapshots `stages/M13-L23/…`, and `stages/M12-L20/…` if missing) | L23–L24 | SG12 |
  | `m13-security/scripts/23-mcp-tools.ps1`, `24-register-api.ps1` | L23–L24 | SG12 |

- Create `site/tests/unit/security-sql.test.ts` for `m13-security/sql/` (FreshMart now; Task 3 adds SwiftShip):
  - only SG5 names plus the M05 tables
  - every `CREATE TABLE|ROLE|USER|CERTIFICATE|SYMMETRIC KEY|MASTER KEY` is guarded; functions use `CREATE OR ALTER`; a security policy is created only after `IF EXISTS … DROP SECURITY POLICY`
  - `CREATE USER` only `FROM EXTERNAL PROVIDER`; no `CREATE LOGIN`, `PASSWORD`, `IDENTIFIED BY`, `SECRET =`, `TRUNCATE`, `DROP TABLE`
  - every predicate function is `WITH SCHEMABINDING` and contains `IS_MEMBER('db_owner') = 1`
  - `GRANT`/`DENY`/`REVOKE` only to the SG5 roles (`store_reader`/`depot_reader`, `customer_service`) or `[{{MANAGERS_GROUP}}]`; never `TO PUBLIC`
  - `MASKED WITH (FUNCTION = …)` only `email()`, `partial(…)`, `default()`
  - the plaintext `member_number` is dropped only under a `COL_LENGTH` guard and after the encrypt `UPDATE`
  - `sql/checks/*` has no `INSERT|UPDATE|DELETE|MERGE|CREATE|ALTER|DROP|GRANT|DENY`
  - fixtures for each failure
- Modify `site/tests/unit/warehouse-sql.test.ts`: add the SG5 warehouse names to the W4/W5 list; allow `GRANT`/`DENY` (only to `[{{MANAGERS_GROUP}}]`), `DROP SECURITY POLICY` (only inside `IF EXISTS`), `CREATE SECURITY POLICY`, `ADD MASKED WITH`; require a `'*'` row and `USER_NAME()` in the predicate file; reject any `rpt.` object that names `unit_cost`. Fixtures.
- Modify `site/tests/unit/semantic-model.test.ts`: the role's `filterExpression`s equal the two `.dax` files; the role has `tablePermission Product` with `columnPermission unit_cost = none`; `Region manager` is hidden and has no relationship.
- Modify `site/tests/unit/powershell-scripts.test.ts`: the five M13 scripts parse; against the fake `az`, `02-create-groups.ps1` and `24-register-api.ps1` call exactly the expected subcommands, and a second run creates nothing; `22-turn-off-auditing.ps1` sets the state to disabled; `20-always-encrypted.ps1` and `23-mcp-tools.ps1` are checked statically (no `az` calls; `20` names `Cert:\CurrentUser\My`, `Randomized` and `date_of_birth`). No script contains `--password`, `client-secret`, `credential reset`, `-AccountKey` or `--storage-key`.
- Modify `site/tests/unit/lesson-code-sync.test.ts`: titled `sql`, `powershell`, `dax` and `json` blocks under `m13-security/`, `m09-warehouse/1[3-6]-…`, `m10-semantic-model/security/` and `m12-gen-ai/dab/` are checked against the reference and its stages.
- Modify `site/tests/unit/no-reference-leak.test.ts`: fail on `BEGIN CERTIFICATE`, `.pfx`, `client_secret`.
- Modify `learner-template/check.py`, mirrored in `site/src/lib/rubric-schema.ts`:
  - `SQL_KINDS` gains `security_policy`, `role` (`CREATE ROLE`), `certificate`, `symmetric_key`, `column_master_key`, `column_encryption_key`
  - kind `mask`: the named column gets `MASKED WITH` (in a column definition or `ALTER COLUMN … ADD MASKED WITH`)
  - `tmdl_defines` gains `roles` (names), `role_filters` (`{role: [tables with a filterExpression]}`) and `ols` (`{role: ["Table[column]" | "Table"]}` with permission `none`); names compare as SM6 does
- Create `site/tests/unit/check-py-security.test.ts` (the `check-py-gen-ai.test.ts` pattern): each new kind found and missing; `mask` in both forms; roles, filters and OLS found, missing and wrong.
- Modify `site/src/data/names.ts`, `docs/context/content-authoring-guide.md` (token table) and `names.test.ts` (SG5 tokens).
- Modify `site/src/data/exams/coverage.yml`: `delivery: read-only` and the licence note for DP-600 1.2.3 and DP-700 1.3.5 (SG3); statuses move with the lessons.
- Modify `CLAUDE.md` "Project conventions": a **Security lessons (Plan 14)** bullet: the two windows (SG2), groups not people, the `*` row and `db_owner` pass (Review Focus 1), invariants for Azure SQL counts, no passwords or secrets, warehouse scripts continue `m09-warehouse/` from 13, XMLA Read Write → Read Only around model edits.

- [ ] **Step 1: Write the tests and fixtures.** `cd site && npx vitest run tests/unit/security-sql.test.ts tests/unit/warehouse-sql.test.ts tests/unit/semantic-model.test.ts tests/unit/powershell-scripts.test.ts tests/unit/lesson-code-sync.test.ts tests/unit/no-reference-leak.test.ts tests/unit/check-py-security.test.ts` → they fail as expected.
- [ ] **Step 2: Write the reference files, check kinds and schema entries.** Run again → pass, plus `npx vitest run tests/unit/rubrics.test.ts tests/unit/names.test.ts tests/unit/check-coverage.test.ts tests/unit/check-py-tmdl.test.ts`.
- [ ] **Step 3:** `npm run check:content && npm run check:rubrics && npm run check:coverage`.
- [ ] **Step 4: Commit** `feat(test): M13 security T-SQL, role DAX, PowerShell and DAB config are tested code; security lint; check.py roles, masks and key kinds; tokens`.

### Task 3: Rubrics, SwiftShip answers and samples

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `evaluation/rubrics/M13-L01.yml` … `M13-L25.yml`, then `npm run build:rubrics`.
- Create the SwiftShip answers under `evaluation/reference/swiftship/` mirroring Task 2 with the SG5 SwiftShip names (`m13-security/`, `m09-warehouse/13–16`, `m10-semantic-model/security/` and the `sm_parcels` TMDL, `m12-gen-ai/dab/dab-config.json`). Every number comes from `m13-expected.json`. They must pass the lints once extended to them.
- Extend the sample generator and `site/tests/unit/samples.test.ts` with the 25 ids. The broken sample lacks `m13-security/sql/18-row-security.sql` and nothing else.

**Checks** (paths in the SwiftShip repo; `sql` means `m13-security/sql`):

| Lesson | Check |
|---|---|
| L01 | `file_exists` `m13-security/access-matrix.md` |
| L02 | `file_exists` `m13-security/scripts/02-create-groups.ps1` |
| L03 | `file_exists` `m13-security/test-user-notes.md` |
| L04 | `file_exists` `m13-security/workspace-roles.md` |
| L05 | `file_exists` `m13-security/shared-items.md` |
| L06 | `sql_defines` `m09-warehouse`: schema sec; `file_exists` `m09-warehouse/14-grant-objects.sql` |
| L07 | `sql_defines` `m09-warehouse`: mask city |
| L08 | `sql_defines` `m09-warehouse`: table sec.area_managers; function sec.fn_area_filter; security_policy sec.area_policy |
| L09 | `file_exists` `m13-security/onelake-roles.md` |
| L10 | `tmdl_defines` `m10-semantic-model/sm_parcels.SemanticModel`: table Area manager; roles Depot manager; role_filters Depot manager: Depot, Area manager |
| L11 | `tmdl_defines` …: ols Depot manager: Customer[first_name] |
| L12 | `file_exists` `m13-security/report-test.md` |
| L13 | `file_exists` `m13-security/admin-portal-notes.md` |
| L14 | `file_exists` `m13-security/endorsement.md` |
| L15 | `file_exists` `m13-security/labels-notes.md` |
| L16 | `sql_defines` `sql`: role depot_reader |
| L17 | `file_exists` `sql/17-grant-objects.sql`, `sql/checks/17-permissions.sql` |
| L18 | `sql_defines` `sql`: table sec.depot_managers; function sec.fn_depot_filter; security_policy sec.depot_policy |
| L19 | `sql_defines` `sql`: table dbo.customer_contacts; mask email; mask phone |
| L20 | `file_exists` `m13-security/scripts/20-always-encrypted.ps1`, `m13-security/always-encrypted.md` |
| L21 | `sql_defines` `sql`: certificate cert_member_numbers; symmetric_key sk_member_numbers |
| L22 | `file_exists` `m13-security/scripts/22-turn-off-auditing.ps1`, `sql/checks/22-read-audit.sql` |
| L23 | `json_has` `m12-gen-ai/dab/dab-config.json`: `/runtime/host/authentication/provider` equals "Simulator"; `/runtime/mcp/allowed-hosts`; `/entities/Feedback/permissions` |
| L24 | `json_has` …: `/runtime/host/authentication/provider` equals "EntraId"; `/runtime/host/authentication/jwt/audience`; `file_exists` `m13-security/scripts/24-register-api.ps1` |
| L25 | `file_exists` `m13-security/network-notes.md` |

Self-check examples stay FreshMart (Plan 8 ruling T20). Every rubric has at least one self-check on something the **test user** saw, for example: "nothing in Fabric yet" (L03), the Viewer's greyed-out actions, the item list in the OneLake catalog, `stg` denied, `SELECT *` on `dim.product` denied, the masked first name, `fact_rows_region`, the promotions folder only, `sales_region` in View as, the failed margin visual, North only in the report, the certified badge, the setting with no labels, "signed in, reads nothing", `customers` denied, "outside North: 0", the masked email, bytes without the key, `DECRYPTBYKEY` NULL, the denied query in the audit log, 403 then 200, the bearer-token call.

- [ ] **Step 1:** Write the rubrics and answers, then `npm run build:rubrics && npm run check:rubrics`.
- [ ] **Step 2:** `npx vitest run tests/unit/samples.test.ts tests/unit/rubrics.test.ts tests/unit/no-reference-leak.test.ts tests/unit/security-sql.test.ts tests/unit/warehouse-sql.test.ts tests/unit/check-py-security.test.ts` → pass. `check.py M13` passes the good sample and fails only L18 on the broken one.
- [ ] **Step 3: Commit** `feat(eval): M13 rubrics, SwiftShip answers and samples`.

## Lesson tasks (4–16)

Each lesson task follows the Plan 13 steps:
1. `lesson-author` writes the lesson (and its Flow/Compare data files) and runs its own fast checks.
2. The run session adds the glossary entries in A–Z place.
3. `lesson-reviewer` gives a PASS. Cap fix rounds at two.
4. Coverage moves `planned → covered` for the lesson's skills and its SG1 Learn module.
5. Commit one lesson per commit, and update the progress page.
6. After each batch of two: `site-tester` runs `E2E_PORT=4329 npm run verify`, then the run session pushes the branch.

**Writer brief.** The run session writes `.superpowers/sdd/2026-12-09-plan-14-m13-security/lesson-common-brief.md`, copied from the Plan 13 brief, with an M13 section that gives:
- the Global Constraints and rulings SG2–SG13
- the `m13-expected.json` keys, and **invariants, not counts, for Azure SQL** (Review Focus 3)
- the titled-block rule for `sql`, `powershell`, `dax` and `json`; TMDL in `text` blocks
- **the two windows**: every test step says "in the private window, as the test user"; every change is made as the work user
- the connect-and-pause routine from M05-L03 for every lesson that touches the database; the XMLA Read Write → Read Only routine for L10–L11
- Plan 11–13 lessons learned, up front:
  - plan fewer steps for form-heavy screens; stop and propose a split instead of cramming
  - one action per step, and no hidden action in "You should now see"
  - a recovery must not lose work; Stage 3 says where every file is created
  - never derive a count in prose; glossary anchors are heading slugs; a Compare for every choice; tag only what the lesson really teaches
  - Fabric UI labels verified on Learn and listed as unconfirmed in Stage 4

`<SwiftShip>` turns reuse the same test user and groups (SG2) and never create another account.

| Task | Batch | Lesson | Must teach (FreshMart, Stage 1) | SwiftShip Stage 3 |
|---|---|---|---|---|
| 4 | 1 | M13-L01 Security for FreshMart | R12 story; least privilege in plain words; Flow `m13-l01-security-layers` (tenant → workspace → item → objects → columns → rows, and the source database beside it). Write `access-matrix.md`: who (work user, managers group, data owners group) × what (workspace, items, warehouse objects, columns, rows, model, source tables, API). Check the Fabric trial still has days left (M01-L05). No cloud change. | R13; its matrix |
| 4 | 1 | M13-L02 A test user and two groups | Why a test user (you can't test a rule as an admin). Create `{{TEST_USER}}` in the Entra admin center (M01-L04 steps, no role), save the password in the manager. Run `02-create-groups.ps1`; `az ad group member list` shows each member. | none created; read the groups again and note the SwiftShip role the test user plays |
| 5 | 2 | M13-L03 Sign in as the test user | Private window; first sign-in, new password, authenticator (M01-L05 pattern); open Fabric: a Free licence, no workspaces, nothing shared. `test-user-notes.md`. Troubleshoot: wrong window, the work user signed in instead. | confirm the same account sees no SwiftShip workspace |
| 5 | 2 | M13-L04 Workspace roles | Compare `m13-l04-workspace-roles` (Admin, Member, Contributor, Viewer: what each can do). Add `{{MANAGERS_GROUP}}` as Viewer (a stated wait). Test user: sees items, can't edit or run a notebook, can open the report. Remove the group (SG4). `workspace-roles.md`. | SwiftShip workspace |
| 6 | 3 | M13-L05 Share single items | Item permissions in plain words (Read, ReadData, ReadAll, Build, Reshare). Share `{{WAREHOUSE}}` and `{{LAKEHOUSE}}` with the group, **no boxes ticked**; **Manage permissions** shows it. Test user: both items in the OneLake catalog; a warehouse query fails. `shared-items.md`. | SwiftShip items |
| 6 | 3 | M13-L06 Object permissions in the warehouse | `GRANT`, `DENY`, `REVOKE` in plain words. `13-security-schema.sql`, `14-grant-objects.sql`. Test user in the SQL query editor: `rpt` view works, `stg` denied, `dim.product` not granted. | `wh_` SwiftShip |
| 7 | 4 | M13-L07 Hide a column, mask a value | `15-columns-and-masks.sql`. Test user: `SELECT *` on `dim.product` fails, the column list (`product_columns_visible`) works; `first_name` shows `mask_example.masked`; the work user sees `mask_example.first_name`. Compare `m13-l07-hide-or-mask`. | `first_name` hidden, `city` masked |
| 7 | 4 | M13-L08 Row-level security in the warehouse | Predicate functions and policies; why the `*` row. Edit the two placeholders, run `16-row-security.sql`; the "all rows" check as the work user; test user: `fact_rows_region` rows and `sales_region`. Stage 4: Direct Lake on OneLake ignores SQL RLS. | `sec.area_managers`, `test_area` |
| 8 | 5 | M13-L09 OneLake security | Data plane vs control plane; DefaultReader. Create `StoreManagers` (SG7). Test user: `onelake.rows_region` rows; the promotions folder only (`files_shown`). `onelake-roles.md`. | `DepotManagers` |
| 8 | 5 | M13-L10 Dynamic RLS in the model | XMLA Read Write; open `sm_sales.pbip`; add `Region manager`; role `Store manager` with the two filters; View as → `model.sales_region`. Save, commit. | `Depot manager` on `sm_parcels` |
| 9 | 6 | M13-L11 OLS; test the role | TMDL view: `columnPermission unit_cost = none`; View as: Cost and Margin fail; Save, commit; service Security: add the group; Test as role → the test user. XMLA Read Only. | `Customer[first_name]` |
| 9 | 6 | M13-L12 The report through the test user's eyes | Fixed-identity cloud connection (SG8); share `rep_sales`; test user: North only, no margin. Flow `m13-l12-same-report-different-rows`. `report-test.md`. | `rep_parcels` |
| 10 | 7 | M13-L13 The admin portal (tour) | The SG9 tour; turn on Certification for `{{DATA_OWNERS_GROUP}}` (wait). Compare `m13-l13-admin-settings`. `admin-portal-notes.md`. | read the same settings for the SwiftShip workspace; change nothing |
| 10 | 7 | M13-L14 Endorse items | Promote two items, certify `sm_sales`; badges in the OneLake catalog; test user sees them. Compare `m13-l14-endorsement`. `endorsement.md`. | SwiftShip items |
| 11 | 8 | M13-L15 Sensitivity labels (walkthrough) | SG3: licence, Flow `m13-l15-labels`, the real admin setting, inheritance and export. `labels-notes.md`. | which SwiftShip items would get which label, and why |
| 11 | 8 | M13-L16 Entra users in Azure SQL | Contained users, groups, roles. `16-entra-users.sql`; test user's VS Code profile: signs in, reads nothing. Compare `m13-l16-sql-sign-in`. Paused check. | `depot_reader` |
| 12 | 9 | M13-L17 Object permissions in Azure SQL | `17-grant-objects.sql`; test user: orders work, customers denied; `checks/17-permissions.sql`. Compare `m13-l17-grant-deny-revoke`. Paused check. | SwiftShip tables |
| 12 | 9 | M13-L18 Row-level security in Azure SQL | `18-row-security.sql` (placeholder); `checks/18-rows.sql` as the test user: outside North 0, North > 0; as the work user: every region. Block predicates in Stage 4. Troubleshoot: SG10 fallback. Paused check. | `sec.depot_policy` on shipments |
| 13 | 10 | M13-L19 Dynamic data masking | `19-contacts-table.sql`, `customer_contacts.sql` (download), `19-masks.sql`; test user sees `contacts.example.masked_*`; granular `UNMASK`; why masking isn't encryption. Paused check. | SwiftShip contacts |
| 13 | 10 | M13-L20 Always Encrypted | Keys in plain words (column master key, column encryption key). Install the module; run `20-always-encrypted.ps1` (one step per section); bytes vs dates in VS Code; test user sees bytes. `always-encrypted.md`. Paused check. | the same on SwiftShip `date_of_birth` |
| 14 | 11 | M13-L21 Keys in the database | `21-cell-encryption.sql`; `checks/21-decrypt.sql` (`encryption.member_numbers` rows); test user gets NULL. Compare `m13-l21-encryption-types`. Paused check. | SwiftShip member numbers |
| 14 | 11 | M13-L22 Auditing | SG11: on, queries, a denied test-user query, wait, `22-read-audit.sql`, off. Paused check. | SwiftShip DB |
| 15 | 12 | M13-L23 API roles and the MCP endpoint | Roles, `X-MS-API-ROLE`, Simulator; the titled `dab-config.json`; 403 then 200; `23-mcp-tools.ps1`. Paused check. | `Depot`, `Feedback`, `SearchFeedback` |
| 15 | 12 | M13-L24 Entra sign-in for the API | Tokens and audiences in plain words; `24-register-api.ps1`; `EntraId` config; token call 200, no token 403. Paused check. | the same config on the SwiftShip API |
| 16 | 13 | M13-L25 Network security (walkthrough) and review | SG13 Compare and `network-notes.md`; reread `access-matrix.md` against what the test user saw; the last Paused check. | SwiftShip `network-notes.md` |

If a writer splits a lesson, renumber the later lessons, rubrics and samples in the same commit, and record a provisional ruling. L02–L03, L10–L12, L16 and L20 are the most likely to run long.

### Task 17: Navigation and finish

- [ ] Add the sidebar entry `M13 — Security and governance` in `site/astro.config.mjs`, and a start-here route step 14. In e2e `overview.spec.ts`: M13 count = 25 (or the final number), and the "not written yet" check moves to M14 (do this in batch 1 if `verify` needs it, as Plan 13 P9). Update the M13 row's status text in `docs/exam-map/proposed-mapping.md` if it shows coverage.
- [ ] Update `docs/status/progress-data.js` after every task. Add real-run **Part J** to the todo list.
- [ ] Dispatch `branch-reviewer` (Opus, high) on the whole branch with the provisional rulings. Then one fix wave (`implementer`) and its re-check (`task-reviewer`), and `E2E_PORT=4329 npm run verify` → exit 0.
- [ ] Write the execution record (below), then update the CLAUDE.md status, a new handoff note `docs/handoff/<date>-after-plan-14.md` with the **Part J watch list**:
  - the test user's first sign-in and authenticator prompt; Free licence assignment
  - Viewer and shared-item behaviour on a trial capacity; how long a group grant takes to reach Fabric
  - warehouse `USER_NAME()` for a user who reaches the warehouse through a group share; `DENY` on a schema; the column grant; the mask display
  - OneLake security: role creation, row rules on `silver.sales_lines`, sub-folder access through the landing shortcut, the SQL analytics endpoint mode
  - Desktop Manage roles and TMDL view on a Direct Lake on OneLake model; Test as role; the fixed-identity connection screens
  - the Certification setting and its wait; endorsement screens; the information protection settings without a licence
  - `ORIGINAL_LOGIN()` for a group member in Azure SQL (SG10); VS Code's second Entra profile
  - the SqlServer module with an Entra-only server and MFA; `Set-SqlColumnEncryption`; VS Code's Always Encrypted switch
  - `az sql server audit-policy update` with managed identity; time to the first audit file; `sys.fn_get_audit_file` over managed identity
  - DAB 2.1.7: Simulator 403/200, `dml-tools` names, the MCP session header; `EntraId` with an Azure CLI token and the pre-authorized client
  - every Stage 4 unconfirmed label
  
  and the Git journal and memory.
- [ ] Push the branch and open the PR. Print the NEXT SESSION block (owner merges; then the Plan 15 (M14) plan session on Opus). After the merge: `git -C "D:\claude_code\learning_module" pull` (never `git switch main`).

## Rulings made during execution (owner can override)

(The run session records provisional rulings P1, P2, … here; the branch review confirms or changes each. These override the text above.)

- **P1 (Task 1) Expected-number inputs.** `m13_expected.py` also reads the reference M09 `02-tables.sql`/ALTER scripts (dimension column counts) and the landing folders (`files_shown`). Needed for `product_columns_visible` (6), `customer_columns_visible` (7) and `files_shown`. Cost if wrong: none.
- **P2 (Task 1) November increments are counted**, as M10 does: `fact_rows_region` 1139 and `sales_region` 7585.25 (North, FreshMart). Lessons quote the `m13-expected.json` values, never base-seed counts.
- **P3 (Task 1) Contact emails** are `firstname.<id>@example.com` (unique). SwiftShip JSON keys are named for areas (`test_area`, `depots_in_area`, `fact_rows_area`, `parcels_area`, `customer_columns_visible`, `rows_area`); SwiftShip OneLake table `silver.parcel_shipments`, folders `fuel_surcharges` (shown) / `rate_cards` (hidden). R12/R13 were free and used.

- **P4 (Task 2) Auditing without a key.** `az sql server audit-policy update` needs `--storage-key` for a storage target, which N2 bans. `22-turn-on-auditing.ps1` uses `az rest PUT` on `auditingSettings/default` (2021-11-01, `isManagedIdentityInUse: true`, `storageEndpoint`, `retentionDays: 7`) after a guarded *Storage Blob Data Contributor* grant to the server identity; `22-turn-off-auditing.ps1` uses `audit-policy update --state Disabled`. L22 Troubleshoot: a new role assignment can take ~2 minutes (rerun); the work user needs *Storage Blob Data Reader* to run `22-read-audit.sql`; Stage 4/cleanup says the contributor assignment stays (or delete it by hand).
- **P5 (Task 2) Six M13 scripts, not five** (02, 20, 22 on, 22 off, 23, 24); all six are tested. Task 3 must also add SwiftShip versions of Area manager TMDL, depot SQL, DAB config, and fix SwiftShip `rpt.v_parcels` (selects `first_name`) then enable the SwiftShip hidden-column lint.
- **P6 (Task 2) `API_APP`** contains `{{PROJECT}}`, so SwiftShip registers a second app `api-ss-<env>`. Accepted; L24 Stage 3 says so.
- **P7 (Task 2) Lesson notes:** L08 Troubleshoot: Fabric may reject or schema-bind-block the `dim.store` self-referencing policy (SCD2 ALTERs: drop the policy first); republishing the M05 SQL project can fail while the SCHEMABINDING predicate on `dbo.stores` exists (drop the policy first, rerun `18-row-security.sql`). L18 says `order_lines` stays unfiltered for `store_reader` (policy covers `dbo.orders` only, as SG10). Part J watch: Desktop opens and saves the hand-written role TMDL.
- **P8 (Task 2) Security lint gaps accepted:** `ALTER ROLE … ADD MEMBER` targets and `ALTER FUNCTION` predicates are not linted. Cost if wrong: a stray member grant in a reference file goes unnoticed.
- **P9 (Task 3) L23 rubric** checks `provider` exists, `/runtime/mcp/allowed-hosts` exists and `/entities/Feedback/permissions/0/role` equals `authenticated`; L24 checks `provider` equals `EntraId` (the same file can't equal both).
- **P10 (Task 3) SwiftShip `sec.fn_depot_filter`** walks `dbo.network_areas` city, parent, grandparent (a schema-bound function can't use the recursive `dbo.v_area_paths`). Areas at region or country level work; an area manager for the root "UK network" would see nothing (L18 Stage 3 says to use a region or country). SwiftShip `rpt.v_parcels` no longer selects `first_name`; the M13-L07 SwiftShip turn says to drop it from the M09-L10 view if the learner copied it.
- **P11 (Task 3) Accepted gaps:** M13-L13 has no test-user self-check (the test user never sees the admin portal); the SwiftShip mask check on `city` is by column name only.
- **P12 (batch 1) Lifecycle values.** `secure` is a *reporting* phase; `dataEngineering: secure` in the plan is invalid. Every M13 lesson uses `dataEngineering: null`; `reporting: publish` for L10-L12, `reporting: secure` for all others.
- **P13 (batch 1) M13-L02 stays one lesson at 16 Stage 1 steps** (`estMinutes` 25), because the personal-account `az login` and work-user `az login` steps and the split of every double-action step added steps. A split into user / groups would renumber 23 rubrics, references and samples. If the real run (Part J) shows it runs over, split at step 6 (user) / 7 (groups). Cost if wrong: one long lesson.
- **P14 (batch 1) Test user and groups are created with the personal tenant-admin account** (the work user is only Fabric Administrator); the learner signs the Azure CLI back in as the work user at the end of L02. `swiftship-accounts.md` in Stage 3 is not checked. Glossary gained Access matrix, Row-level security, Security group, User principal name (UPN).
- **P15 (batch 2) M13-L03 stays one lesson at 12 Stage 1 steps** (first sign-in is five screens as in M01-L05; a split would renumber 22 lessons). Part J watch: time it. Glossary gained Fabric (Free) licence, Private window, Security defaults. Coverage: DP-600 1.2.1 and DP-700 1.3.1 moved to covered with L04 (L05 adds itself to DP-600 1.2.1 and 1.2.2 later).
- **P16 (batch 3) Coverage and glossary.** L05 covers DP-600 1.2.1/1.2.2 and DP-700 1.3.2; L06 moves DP-700 1.3.3 to covered, and L07-L09 must add themselves to its `lessons` list. Glossary gained Item permission, Read/ReadData/ReadAll/Reshare permission, Permission, GRANT, DENY, REVOKE. M13-L06's SwiftShip turn grants calendar, depot and route (customer is left for L07).
- **P17 (batch 4) L07-L08.** L07 covers DP-700 1.3.3 and 1.3.4 (`sys.masked_columns` not used: unconfirmed for Fabric). L08 covers DP-700 1.3.3 and has 11 Stage 1 steps (the upper limit): the separate mapping-table read-back lives in a Troubleshoot; no Flow for L08 (the plan names none). Glossary gained Column-level security, Dynamic data masking, Predicate function, Security policy. Time fit of L08 is a Part J watch.

- **P18 (batch 5) L09-L10.** L09 has 12 Stage 1 steps (the endpoint mode switch is two steps), no Compare (waived), and switches the lakehouse SQL endpoint to user's identity mode, which Learn requires for OneLake roles to apply to T-SQL; Stage 4 notes the side effect on pipelines. L10 tests with the web **Security > Test as role > Other user**, not Desktop **View as**, because Learn says Desktop cannot validate roles on a live-edit Direct Lake model (SG8 amended); whether Test as role applies the chosen user to `USERPRINCIPALNAME()` is unconfirmed (Part J). L10 leaves the XMLA endpoint at Read Write; L11 sets it back. L10 has 11 steps. Glossary gained OneLake security, OneLake security role, DefaultReader, User's identity access mode, Security role, Dynamic row-level security. DP-600 3.1.9 covered by L10; DP-700 1.3.3 gains L09. Time fit of L09 (12 steps) is a Part J watch.

- **P19 (batch 6) L11-L12.** L11 covers DP-600 3.1.9 and 3.1.10 and has **15 Stage 1 steps** (over the 12 guide, kept like P13/P15 because a split renumbers 22 lessons; the Cost/Margin table on `rep_sales` is built and published in L11 steps 6-10, and Test as role plus XMLA Read Only are steps 12-15). If Part J shows it runs over, split at step 11 / 12 (OLS script and report vs service test). L11 uses the web Test as role (P18); whether Test as role applies OLS is unconfirmed, so L12's private-window check is the real proof. L12 (10 steps) adds a fixed-identity cloud connection `conn_sm_sales` / `conn_sm_parcels`, shares `rep_sales` with the group, has a Compare `m13-l12-sso-vs-fixed-identity` and the Flow. Glossary gained Object-level security (OLS), Cloud connection, Fixed identity. The XMLA endpoint is Read Only again after L11 step 15.

- **P20 (batch 7) L13-L14.** L13 covers DP-600 1.1.2 (read-only; the coverage note now says the work user is Fabric Administrator and changes only Certification) and the `administer-fabric` Learn module; it has 12 Stage 1 steps (one over the aim, `estMinutes` 23). Its main route to the settings is **OneLake catalog > Govern**, with gear > **Admin portal** as the fallback. L14 covers DP-700 1.3.6 (10 steps, `estMinutes` 20). Whether the test user sees `sm_sales` in the OneLake catalog through the report share alone is not stated on Learn: a Troubleshoot box covers it (Part J watch). The L13 SwiftShip self-check now asks whether nothing was changed. Glossary gained Admin portal, Audit log, Certified badge, Endorsement, Master data badge, Promoted badge, Publish to web, Sensitivity label.

- **P21 (batch 8) L15-L16.** L15 is read-only (SG3) with 9 Stage 1 steps (`estMinutes` 20); its Flow `m13-l15-labels` is the preview above step 1, and it adds a Compare `m13-l15-which-label` the plan did not name. It does not claim the learner lacks Pro/PPU (the Fabric trial includes a Power BI trial): the missing parts are the Azure Information Protection licence and published labels. DP-600 1.2.3, DP-700 1.3.5 and `fabric-govern-analytics-data` are covered by L15. L16 covers DP-800 2.1.5, has 12 Stage 1 steps (`estMinutes` 24) and adds a Flow `m13-l16-two-doors`; closing the script tab and disconnecting the test user are separate steps so the database can pause. Part J watch: `ORIGINAL_LOGIN()` and `IS_MEMBER` for a group member, VS Code's second-profile labels, time fit of L16. Glossary gained Contained database user, Database role, Database user, Downstream inheritance, Label policy, Microsoft Purview, SQL login.

- **P22 (batch 9) L17-L18.** L17 covers DP-800 2.1.4 (12 Stage 1 steps, `estMinutes` 23), ends with **File > Exit** so every connection closes and the database can pause, and explains ownership chaining in Stage 4. L18 covers DP-800 2.1.3 (11 steps, `estMinutes` 23), adds a Compare `m13-l18-limit-rows` and a Flow `m13-l18-row-filter` the plan did not name; its publish recovery (P7) drops the policy and the function, then reruns the script and retests. The SwiftShip reference `checks/18-rows.sql` was rewritten: it joined `dbo.network_areas`, which `depot_reader` may not read, so it now tells areas apart by depot city (a hard-coded list of the three cities outside England). Glossary gained Block predicate, Filter predicate, Ownership chaining, Schema binding; Security policy now names both databases. Part J watch: `ORIGINAL_LOGIN()` for a group member and the own-user fallback, the M05 republish error, the database pausing after VS Code closes.

- **P23 (batch 10) L19-L20.** L19 covers DP-800 2.1.2 (12 Stage 1 steps, `estMinutes` 24) and adds a Compare `m13-l19-mask-or-deny` the plan did not name. L20 covers DP-800 2.1.1 and stays one lesson (11 steps, `estMinutes` 24; the module download is a stated wait); it adds a Compare `m13-l20-randomized-or-deterministic` and a Flow `m13-l20-read-a-date`. **SG10 amended:** Azure SQL does not give `public` the two `VIEW ANY COLUMN ... KEY DEFINITION` permissions and both are needed even to read ciphertext (Learn), so L20 grants them to `store_reader` (SwiftShip: `depot_reader`); they expose key metadata only. `20-always-encrypted.ps1` now stops on the first error and sets `Encrypt=True;TrustServerCertificate=False`. After L20, `customer_contacts.sql` can't be rerun (plain dates into an encrypted column). **L21 needs a Troubleshoot bullet** for the L20 fallback state (`store_reader` read revoked). Glossary gained Encryption, UNMASK permission, Always Encrypted, Azure Key Vault, Certificate, Certificate store, Column encryption key, Column master key, Deterministic encryption, PowerShell module, Randomized encryption, Secure enclave. Part J watch: `Set-SqlColumnEncryption` on a database holding the M12 vector, full-text and external model objects (highest risk; the lesson has a way out), masks and grants surviving the table rebuild, browser sign-in from Windows PowerShell 5.1, VS Code labels, time fit.

- **P24 (batch 11) L21-L22.** L21 joins L20 on DP-800 2.1.1 (10 Stage 1 steps, `estMinutes` 22), with the Compare `m13-l21-encryption-types` and a Flow `m13-l21-open-decrypt-close`; the test user is expected to get a key error and NULL. L22 covers DP-800 2.1.6 (11 steps, `estMinutes` 23), adds a Flow `m13-l22-audit-trail` and a Compare `m13-l22-where-audit-logs-go`. **P4 amended (how managed identity is chosen):** the CLI reference for `az sql server audit-policy update` has no managed-identity flag, although Learn's managed identity page says an empty `--storage-key` selects it. The script keeps `az rest PUT auditingSettings/default` with `isManagedIdentityInUse: true`, so no key parameter appears anywhere. Reference fixes (both companies): `22-read-audit.sql` read the database-audit folder, now reads everything under the server's folder and leaves out its own batch; `22-turn-on-auditing.ps1` now fails unless the state reads back as Enabled. The denied test-user query is `DELETE FROM dbo.customer_contacts WHERE customer_id = 0;`. *Storage Blob Data Reader* is only a Troubleshoot fallback (Learn does not say it is needed). Glossary gained Symmetric key, Transparent data encryption (TDE), Auditing, Log Analytics workspace. Part J watch: the server-folder read, `succeeded` = 0 for the refused delete, `server_principal_name` for a group member, the storage role, `az rest` turn-on and CLI turn-off, the test user's key error and NULL grid.

- **P25 (batch 12) L23-L24.** L23 covers DP-800 2.1.8 (11 Stage 1 steps, `estMinutes` 23), adds a Compare `m13-l23-auth-providers` and Flows `m13-l23-role-check` (Stage 1) and `m13-l23-mcp-hello` (Stage 4). L24 joins it on 2.1.8 and covers the `implement-data-security-compliance` Learn module (11 steps, `estMinutes` 24), with the Flow `m13-l24-token-flow`. **SG12 amended three times.** (1) Under the Simulator provider a request with **no** role header is `authenticated` and gets 200; the 403 needs `X-MS-API-ROLE: anonymous` (Learn, DAB 2.1.7 source, local run). (2) `jwt.audience` is the **bare app id**, not `api://<appId>`: a version 2 token's `aud` is the client id and DAB matches it exactly, so every real token would have got 401. (3) `24-register-api.ps1` also creates the app's service principal, without which no token is issued. Reference configs, both scripts and `powershell-scripts.test.ts` were fixed. The MCP property names are `runtime.mcp.allowed-hosts` and `runtime.mcp.dml-tools.*` (Learn runtime configuration page). Learners who skipped pay-as-you-go take the search entity out of `dab-config.json` before starting the API and put it back afterwards. Glossary gained API role, Authentication provider, HTTP header, Model Context Protocol (MCP), API scope, App registration, Audience (token), Bearer token, Claim (token), Issuer (token), JSON Web Token (JWT). Part J watch: 200 with a real token, whether the work user may create the service principal (the lesson has an admin fallback), whether `az login --scope` is needed first, DAB starting after the M12-L21 model deletion.

- **P26 (batch 13) L25.** A walkthrough with no exam skills (11 Stage 1 steps, `estMinutes` 23), the Compare `m13-l25-network` and a Flow `m13-l25-private-way` the plan did not name. The buy order (paid F capacity; SQL private endpoint with a VNet data gateway; trusted workspace access with the storage firewall; a managed private endpoint only if a notebook needs it) is the course's own recommendation, and Stage 4 says so. Two access-matrix rows are corrected in the review: order lines stay unfiltered (P7), and the Data API is open to any tenant sign-in, reads as the work user and was never tested as the test user. Learn says managed private endpoints work on a trial capacity while the trial page says Private Link is disabled; Stage 4 states both, and the SwiftShip answer was corrected. The glossary's Virtual network example no longer claims the course database is on one. Glossary gained Managed private endpoint, Private endpoint, Public endpoint, Trusted workspace access, Workspace identity. Part J watch: the Azure Networking page labels, Fabric **Manage access** and **Monitor**.

## Execution record

Done 2026-12-10, across several run sessions, on `feat/m13-security`.

- **Built:** Tasks 1–3 (contact data and expected numbers; tested code and lints; rubrics, SwiftShip answers, samples), 25 lessons, navigation. Each lesson passed `lesson-reviewer`. Coverage: 134 of 179 exam skills.
- **Whole-branch review (Opus):** nothing unsafe; five important and several minor findings, fixed in one wave: three Learn modules not marked covered; L04 promised report visuals a Viewer can't load; two rubrics still said "View as"; the server identity kept its storage write role after auditing was turned off; the state M13 leaves behind was not written down for later plans.
- **Rulings:** P1–P26 confirmed, except **P4 and P24, changed:** `22-turn-off-auditing.ps1` also removes the server identity's *Storage Blob Data Contributor* role on the storage account.
- **Outside the plan:** commit `e55bf1b` (a Stop hook that enforces the next-session card, with wording changes in `CLAUDE.md` and `docs/context/model-routing.md`) rides in this branch.
- **Deferred:** the security lint gaps of P8; the long lessons (L02, L11 especially) are split only if Part J shows they run over.
- **Not verified:** nothing was run on a real tenant. The Part J watch list is in `docs/handoff/2026-12-10-after-plan-14.md`.
