# Design — Data Engineering Learning Platform (v0, local)

Status: **draft, awaiting owner approval**
Date: 2026-11-16
Requirements: `docs/requirements/user-requirements.md` (IDs R0–R8)

## 1. Intent and why

Freshers who know basic SQL get dropped into Azure/Fabric projects and have
to learn a dozen tools, the delivery process and the exam material from
scattered sources. This site gives them one place that walks them through one
realistic project by copying, has them repeat it on a second project alone,
explains it in depth afterwards, checks their work, and shows how each step
maps to DP-600, DP-700 and DP-800.

v0 is for the owner, running locally, so the platform can be proven and the
content shaped before anyone else uses it. The end goal is a **public** site
any fresher can learn from, and a public repo others can reuse as a template.

## 1a. Release roadmap (decided by the owner)

| Version | Where it runs | What it is |
|---|---|---|
| **v0** (this design) | Owner's laptop | Static site with semi-dynamic features that run in the browser: progress ticks, My Names, Q&A reveal, search, focus mode. Nothing is sent to a server. |
| **v1** | Free public hosting, deployed from GitHub by GitHub Actions | The same site, public. Public GitHub repo usable as a template. Learners run evaluation with their own AI tool. |
| **v2** | Same host plus a backend | Learner logins, progress and profiles saved in a database (own names, own Azure/Fabric access route), hosted evaluation. |

**What this means for v0 so it doesn't block v1/v2:**
- Everything must work as plain static files: no server code, no secrets in
  the site, all browser state behind one small storage module so v2 can swap
  `localStorage` for an API without touching lessons.
- Content is written for strangers from day one: original text only,
  Microsoft Learn linked not copied, exam skills stored as ID + our own short
  wording + link, and a "fictional companies" note on the use-case pages.
- The repo needs a licence for code and for lesson content before v1 (the
  owner chooses; see §10).
- **Free host (decided before v1):** Claude's recommendation is **Azure Static
  Web Apps, Free plan**: no charge, deploys from GitHub Actions, free HTTPS on a
  custom domain, and it has built-in login and an API layer that v2 needs.
  It also teaches the Azure + GitHub CI/CD the course is about. The
  alternative, GitHub Pages, is simpler but has no path to logins, so v2
  would mean moving hosts.

## 2. Goals, non-goals, anti-goals

**Goals (v0)**
- A working local website with the full lesson framework: 4-stage lessons,
  progress tracking, name substitution, Q&A, concept bridges, exam tags,
  exam map page.
- Two parallel use cases (FreshMart taught, SwiftShip self-done) with their
  requirement packs and diagrams.
- First vertical slice of content (see §7) written to the authoring rules.
- Exam skill data for DP-600/700/800 extracted into the repo and a
  lesson↔skill map page generated from lesson frontmatter.
- A free evaluation flow: a check script that grades a learner's Git repo
  against a per-lesson rubric, plus a self-assessment checklist (AI evaluation
  comes in v2).
- Claude Code context artifacts and custom agents with model routing.
- The owner learns Git/GitHub while the project moves from local folder →
  local Git repo → GitHub.

**Non-goals (v0)**
- Logins, user accounts, server-side storage, public hosting.
- The full curriculum (it is added module by module after v0).
- macOS/Linux setup instructions (Windows 11 only for now).
- Running learners' Azure resources for them.

**Anti-goals (would be failure even if it "works")**
- Lessons that read like documentation dumps or long theory.
- Any example outside FreshMart/SwiftShip.
- Steps that only work with our exact resource names.
- Teaching or allowing a path where code reaches production without review.
- Content that silently goes stale: every lesson carries a "last verified" date.

## 3. Constraints

- Learner knows only basic SQL; Windows 11 laptop; personal email.
- Azure and Fabric cost money after free tiers/trials. Every lesson that creates
  a billable resource must show cost, a budget alert, and a cleanup step.
- **Fabric trial needs a work or school (Microsoft Entra) account**; a personal
  Gmail/Outlook cannot start it directly. The setup module must show the
  learner how to get one (e.g. the Entra tenant created with an Azure free
  account). *To verify during M01 research.*
- **The Fabric trial (60 days, free) includes Real-Time Intelligence,
  pipelines, notebooks and Power BI, but not Copilot in Fabric or AI functions.**
  Exam skills that need those (e.g. DP-800 "enable Copilot in Fabric") are
  taught hands-on with GitHub Copilot (free plan) and Claude Code where
  possible; Copilot-in-Fabric-only steps are shown as a clearly labelled
  "watch and understand" walkthrough with screenshots and an exam note.
- Microsoft practice assessments sit behind sign-in, so they are linked, not
  copied.
- Microsoft Learn content is copyrighted: we map to it and link it, we do not
  copy it. Our lessons are original, project-based writing.
- Exam skill lists change (DP-800 was updated 12 March 2026); exam data files
  store the "skills measured as of" date and are refreshable by agent.

## 4. Approaches considered

| | Approach | Trade-offs |
|---|---|---|
| **A (picked)** | **Astro + Starlight** docs site, MDX content, small interactive components, static build | Markdown-first, so lessons are plain files that are easy to update and review in Git (R0.4). Built-in sidebar, search, dark mode, accessibility. Content collections validate frontmatter (lesson ID, stage, exam skills), so broken metadata fails the build. Can switch to server rendering later for login (R0.6) without a rewrite. Fewer ready-made plugins than Docusaurus. |
| B | Docusaurus (React) | Mature, versioned docs, large plugin ecosystem. Heavier, and static-only: login later means a separate backend. |
| C | MkDocs Material (Python) | Nicest out-of-the-box docs look, simple. Interactive pieces (progress, name substitution) become fragile custom JS; no path to login. |
| D | Custom Next.js app | Most flexible for login and dashboards, but far more code to own now for a v0 that is mostly content. |

**Why A:** the owner described outcomes, not tools, so this was Claude's call.
A keeps content as Markdown in Git (cheap to update, doubles as Git practice),
gives enough interactivity for v0, and leaves a clear path to logins.

## 5. Learning design

### 5.1 The two use cases

Both are fictional companies with the same project shape, so every FreshMart
step has a SwiftShip twin.

| Piece | FreshMart (teach-along) | SwiftShip (your turn) |
|---|---|---|
| Business | Grocery chain, 40 stores | Parcel delivery, 12 depots |
| Source system (Azure SQL) | Orders, order lines, products, stores, customers | Shipments, parcels, depots, routes, customers |
| Files landing in ADLS Gen2 | Supplier price lists (CSV), promotions (JSON) | Carrier rate cards (CSV), fuel surcharges (JSON) |
| Real-time stream (Eventstream/KQL) | Till (POS) transactions | Van GPS pings |
| Gen AI (Azure SQL vectors/RAG) | Product reviews → "find similar complaints", Q&A over product catalogue | Delivery feedback → "find similar complaints", Q&A over service policies |
| Reports (Power BI) | Sales, margin, stock-outs by store | On-time delivery, cost per parcel by depot |

Each use case ships a **requirement pack**: business brief, stakeholder list,
requirements, project requirement (context) diagram, conceptual, logical and
ER diagrams, architecture and data-flow diagrams (Mermaid), a data dictionary,
and synthetic seed data with generation scripts.

**The FreshMart pack is fully visible.** The SwiftShip pack is split: the
learner sees only the brief, stakeholders, requirements, data dictionary and
seed data. SwiftShip diagrams and other "answers" live in
`evaluation/reference/swiftship/`, which the site never publishes and only the
evaluator reads. That way Stage 3 is never spoiled.

**Learners draw diagrams in Mermaid** inside Markdown files in their repo
(VS Code with a Mermaid preview extension, installed in M01), so diagrams are
text the rubric can check automatically (entities, relationships, keys).
draw.io is shown as an optional extra.

### 5.2 Lesson anatomy (every lesson)

```
TL;DR · time estimate · what it costs · exam tags · last verified date
Why this matters (one line, in the FreshMart story)
Stage 1  Follow along (FreshMart)   numbered steps, one action each, tick boxes,
                                    "you should now see…", "something went wrong?"
Stage 2  Check yourself             5–8 Q&A, answers hidden until clicked
Stage 3  Your turn (SwiftShip)      cleanup first (if any) → brief → hints on demand
                                    → "submit for evaluation" instructions
Stage 4  Deep dive                  every step explained: what, why, alternatives,
                                    what the exam asks about it
Concept bridges                     short in-place explainers (Python/Spark/KQL/DAX)
```

Full writing rules: `docs/context/content-authoring-guide.md`.

### 5.3 Life cycles

Each lesson is tagged with its phase in four life cycles. The course runs
through them in order and ends at reporting.

- **Project:** initiate → requirements → design → build → test → deploy → handover
- **Software development:** plan → analyse → design → implement → test → release → maintain
- **Data engineering:** source → ingest → store → transform → serve
- **Reporting:** model → visualise → secure → publish → monitor

The sidebar groups by phase; a "you are here" strip shows all four.

### 5.4 Curriculum outline (full course; v0 builds the first slice)

| # | Module | Main exams |
|---|---|---|
| M00 | How to use this site, the two companies, how evaluation works | — |
| M01 | Laptop setup from zero (winget, VS Code + extensions, Git, Python, Azure CLI, Power BI Desktop) and accounts (GitHub, Azure free, Entra work account, Fabric trial, Azure DevOps) | — |
| M02 | Git and GitHub using your own project repo (commit, branch, PR, merge, conflicts) | DP-800 |
| M03 | Understanding requirements and drawing the diagrams | DP-600 (plan) |
| M04 | Azure foundations: subscriptions, resource groups, naming, budgets, cleanup | — |
| M05 | Azure SQL Database source system as a SQL Database Project | DP-800 |
| M06 | ADLS Gen2 landing zone | DP-700 |
| M07 | Fabric workspace, lakehouse, medallion layers, pipelines | DP-700, DP-600 |
| M08 | Transform with notebooks (PySpark) and Dataflow Gen2 | DP-700, DP-600 |
| M09 | Warehouse and T-SQL serving layer | DP-700, DP-600 |
| M10 | Semantic model, DAX and Power BI report | DP-600 |
| M11 | Real-time: Eventstream, Eventhouse, KQL | DP-700, DP-600 |
| M12 | Gen AI in Azure SQL: embeddings, vector and hybrid search, RAG | DP-800 |
| M13 | Security and governance: RLS, masking, workspace roles, sensitivity labels | all |
| M14 | CI/CD: GitHub Actions and Azure DevOps for SQL projects; Fabric Git integration and deployment pipelines; dev/test/prod with approvals | all |
| M15 | Monitoring and optimisation | DP-700, DP-800 |
| M16 | AI-assisted development: Claude Code and GitHub Copilot in VS Code, instruction files, MCP, validating AI changes, guardrails | DP-800 |
| Tracks | Python, Spark, KQL (required); DAX and advanced T-SQL (Claude's addition, since DP-600/DP-800 test them heavily) | |

### 5.5 Name flexibility (R7)

- A **My Names** page where the learner enters a few base values once:
  `LEARNER` (initials, for globally unique names), `PROJECT` (`fm` or `ss`),
  `ENV` (`dev`/`test`/`prod`), `REGION`.
- Derived names follow Microsoft's Cloud Adoption Framework abbreviations, e.g.
  `rg-{{PROJECT}}-{{ENV}}`, `sql-{{PROJECT}}-{{LEARNER}}-{{ENV}}`,
  `st{{PROJECT}}{{LEARNER}}{{ENV}}`. Learners may also override any derived
  name directly.
- Every code block and instruction uses tokens; the site renders the learner's
  values (from `localStorage`) and highlights substituted text so they can see
  what changed. With nothing set, defaults show with a "these are example
  names" note.
- The learner's repo holds the same values in `learner.config.yml`; the
  evaluator reads it, so grading never depends on our names.
- Each step that creates a named thing says "if you used a different name,
  use yours here" next to the token.

### 5.6 Evaluation (R3.6)

- The learner makes **two repos from the same `learner-template/`**:
  `fm-data-platform` for the FreshMart follow-along (not evaluated) and
  `ss-data-platform` for the SwiftShip your-turn work (the only one `check.py`
  checks). This matches the `{{REPO}}` token. Module folders sit at the repo
  root (`m03-requirements/`), next to `learner.config.yml` and the evidence
  conventions: SQL scripts, SQL Database Project, exported notebooks, Fabric
  Git-integration item folders, Power BI `.pbip` project, query-result CSVs,
  screenshots.
- **v0 and v1 use free checks only (owner decision): no AI, no account, no cost
  for anyone.** Each lesson has two layers:
  1. **Check script.** `learner-template/check.py` (Python, installed in M01).
     The learner runs `python check.py M03` in their repo. It reads
     `learner.config.yml` and the lesson's rubric and prints pass/fail per check,
     each fail with the lesson section to re-read. It works offline.
     Optional `--online` mode (owner decision 2026-11-25): read-only Azure CLI
     checks, run only when the learner asks. Plain `python check.py Mxx` stays
     offline and skips them.
  2. **Self-assessment checklist.** The judgement parts become tick-box
     questions at the end of Stage 3 ("Does every SwiftShip table in your ER
     diagram have a primary key?"), each with a FreshMart example of what good
     looks like. Ticks are saved in the browser like progress.
- Each lesson has `evaluation/rubrics/<lesson-id>.yml` with `checks`
  (machine-checkable only: files exist, names match config, Mermaid diagram has
  the required entities/relationships, SQL objects defined, Git history has the
  required branches/merges) and `selfCheck` (the checklist questions).
- **AI evaluation (R3.6) moves to v2**, run on the host so learners need no AI
  account. The `learner-evaluator` agent definition stays in the repo, parked
  until then. M14 can still teach running the check script as a GitHub Action
  on the learner's own pull requests.
- The check script is tested against sample learner repos in
  `evaluation/samples/` (one correct, one with planted mistakes) as part of
  `npm test`.
- `evaluation/reference/` holds the SwiftShip answers. Once the repo is public
  in v1 anyone can open them; the site never links them, and the page says
  plainly that peeking spoils the learning. The check script only checks things
  the brief already states (required entities, keys, names), so it doesn't
  give the answers away.
- M02 (Git) evidence comes from the repo history itself: commits, branches,
  merge commits and a resolved conflict, all visible in a clone. Pull request
  checks through the GitHub API wait for the GitHub Action version.
- In v0, `learner-template/` lives inside this repo; learners copy it. It
  becomes a separate GitHub template repo when the site goes public.

### 5.7 Exam map (R6)

- `exam-researcher` agents (Haiku) read the six Microsoft Learn pages and their
  linked learning paths, modules and labs, and write
  `site/src/data/exams/dp-600.yml` etc.: domain → skill → Learn module/lab links
  → "skills measured as of" date.
- Lessons list the skill IDs they cover in frontmatter.
- The site generates an **Exam Map** page: a matrix of exam skill × module,
  built from two sources: **covered** (from written lessons' frontmatter) and
  **planned** (from the approved module-level mapping in
  `site/src/data/exams/coverage.yml`). Each cell shows covered, planned,
  or gap. Real gaps (neither) become new project-based lessons (R6.3).
- An `exam-mapper` agent (Sonnet) proposes the lesson↔skill links; the owner
  approves them.

### 5.8 Exam coverage gate — nothing from DP-600/700/800 gets missed

Coverage is enforced by the build, not by memory.

- `site/src/data/exams/coverage.yml` gives **every** skill bullet of all three
  exams, and every Microsoft Learn module and lab from the three courses, one
  status: `covered` (lesson IDs), `planned` (module ID), or `excluded`
  (written reason, owner-approved).
- `npm run check:coverage` (a script, no AI) **fails the build** if any skill
  or Learn module has no status, or if a `covered` entry points to a lesson
  that doesn't exist. It prints a summary: covered / planned / excluded per
  exam and per domain, with domain weights so big gaps stand out.
- **Per module, every time a module is built:**
  1. Before writing: `exam-mapper` (Sonnet) lists the skills and Learn modules
     this module must cover.
  2. After writing: `lesson-reviewer` checks each tagged skill is actually
     *taught* (steps, Q&A or deep dive), not just tagged.
  3. `coverage.yml` is updated from `planned` to `covered` in the same change.
- **Exam lens in every Deep dive:** a short "How the exam asks about this"
  part with 2–3 original practice questions set in FreshMart/SwiftShip (never
  copied exam content), linked to the skill IDs.
- **Staying current:** `exam-researcher` (Haiku) re-reads the study guides
  when the owner asks or before each release; if a "skills measured as of"
  date changed, new or changed skills show up as unaccounted and the coverage
  check fails until they're mapped.
- v0 delivers the full `coverage.yml` with every skill `planned` or
  `covered`, so the whole course is mapped up front even though only M00–M03
  are written.

### 5.9 Streaming at zero cost (module M11)

**Concepts first:** an animated explainer (see §5.10) of batch vs streaming,
events, event time vs arrival time, and windows (tumbling, hopping, session),
using FreshMart till sales.

**Zero-cost setup**
- Stream source: a small Python **till simulator** in the learner repo
  (`streaming/till_simulator.py`) that sends realistic FreshMart till events
  (same stores, products and prices as the seed data) to a Fabric
  **Eventstream custom endpoint**, using its Event Hubs-compatible connection
  string. It runs on the learner's laptop for free. No Azure Event Hubs
  resource is needed, so nothing is billed.
- Fabric side (Eventstream, Eventhouse/KQL database, Real-Time dashboard,
  Activator alert) runs on the free 60-day Fabric trial.
- Safety: the simulator has a default event cap and rate (`--max-events 5000
  --per-second 5`), stops on Ctrl+C, and prints how to stop it. The
  connection string goes in a local `.env` file that is git-ignored, which
  also teaches secrets hygiene.
- Fallback if Eventstream isn't available: `--to-files` writes the same
  events as JSON files that the learner uploads to the lakehouse, and a Spark
  Structured Streaming notebook reads the folder as a stream. That covers the
  DP-700 Spark streaming skills either way.

**What gets built (FreshMart)**
1. Till simulator → Eventstream → Eventhouse (KQL database) and → Lakehouse.
2. KQL queries, then update policies and a materialized view for sales per
   store per 5 minutes.
3. Real-Time dashboard plus an Activator alert when a product's sales spike
   (a stock-out risk).
4. Second pattern: **change data capture** from the Azure SQL source
   (M05) into Eventstream, so new orders appear live (DP-700 and DP-800
   "change event streaming").
5. Spark Structured Streaming notebook on the same events.

**Your turn (SwiftShip):** a `gps_simulator.py` sends van GPS pings; the
learner builds the same flow and a late-delivery alert.

**Cleanup first:** stop the simulator, delete or pause the eventstream, check
the trial days left, and know what happens when the trial ends.

KQL concept bridges appear inside M11; the separate KQL track uses the same
till and GPS data.

### 5.10 Animated and interactive explainers

Complex topics get visuals that the learner steps through at their own pace.

**Components**
- **`Flow`** — an animated step-through diagram. Nodes and arrows are drawn
  in SVG; a "data token" (e.g. one FreshMart order) moves along the arrows as
  the learner presses **Next**. Each step has 1–2 lines of narration. Back /
  Next / Replay controls.
- **`Compare`** — side-by-side cards for options the learner has to choose
  between, with a short "which one should I use?" picker: answer 2–3
  questions about the FreshMart situation, and it highlights the fitting option
  and says why.
- **`WhereAmI`** — a mini architecture map at the top of each lesson that
  highlights the part of the FreshMart platform this lesson builds.
- **Mermaid** stays for static diagrams (ER, conceptual, logical).

**Rules (ADHD-friendly and accessible)**
- Nothing autoplays; the learner controls the pace.
- At most 6–8 steps per flow; split bigger ones.
- Every step's narration is real text, so screen readers and search work.
- With the system's "reduce motion" setting on, flows show as still frames.
- Flows and comparisons are **data files** (YAML next to the lesson), not
  code, so `lesson-author` can write and update them without touching components.

**When a topic gets one** (added to the authoring guide)
- `Flow` when a topic has 3+ moving parts or happens in a time order.
- `Compare` when the learner must choose between 2+ options.

**Planned explainers across the course**

| Type | Topic | Module |
|---|---|---|
| Flow | The whole FreshMart journey: source → ADLS → bronze → silver → gold → report | M00 |
| Flow | Git: commit, branch, merge, conflict, pull request | M02 |
| Flow | Requirement → conceptual → logical → ER diagram | M03 |
| Compare | Conceptual vs logical vs physical (ER) models | M03 |
| Flow | Medallion layers with one order changing at each layer | M07 |
| Compare | Lakehouse vs warehouse vs eventhouse | M07 |
| Compare | Pipeline vs Dataflow Gen2 vs notebook vs copy job | M07–M08 |
| Flow | Spark: partitions, transformations, actions, shuffle | M08 |
| Compare | Slowly changing dimensions type 1 vs type 2 | M09 |
| Compare | Import vs DirectQuery vs Direct Lake | M10 |
| Flow | Star schema and how a DAX measure filters through relationships | M10 |
| Flow | Streaming windows: tumbling, hopping, session | M11 |
| Flow | Embeddings → vector search → RAG answer | M12 |
| Compare | Full-text vs vector vs hybrid search | M12 |
| Flow | Row-level security: same report, different users, different rows | M13 |
| Flow | CI/CD: branch → PR → build → test → dev → approval → test → prod | M14 |
| Compare | GitHub Actions vs Azure DevOps Pipelines; Fabric Git integration vs deployment pipelines | M14 |
| Flow | AI-assisted change: prompt → AI edit → review → tests → PR → approval | M16 |

v0 builds `Flow`, `Compare` and `WhereAmI` and uses them in M00–M03.

## 6. Website structure (v0)

```
Home / Dashboard   progress per module, "continue where you left off", four life-cycle strip
Start here         M00
Setup              M01
Modules            M02… grouped by life-cycle phase
Use cases          FreshMart and SwiftShip requirement packs and diagrams
Tracks             Python · Spark · KQL · DAX · T-SQL
Exam map           matrix + per-exam pages
My names           name settings
Glossary           every term, linked from first use in lessons
```

Components: `Step` (tick box, saved), `Name` / token-aware code blocks, `QA`,
`ConceptBridge`, `ExamTags`, `Cleanup`, `CostNote`, `Troubleshoot`, `Flow`,
`Compare`, `WhereAmI` (§5.10), and a **Focus mode** switch that shows one step
at a time.

Quality gates on every build: content schema validation (including flow and
comparison data files), internal link check, exam coverage check (§5.8), unit
tests for name substitution, progress and `check.py`, Playwright smoke tests
(including stepping through a flow, with and without reduced motion).

## 7. v0 scope (first vertical slice)

1. Platform and all components in §6.
2. FreshMart and SwiftShip requirement packs (text + Mermaid diagrams + data dictionary).
3. Lessons: M00, M01, M02 and M03, each with all four stages.
4. Exam data for DP-600/700/800, the full `coverage.yml` (every skill and
   Learn module mapped), the coverage check, and the Exam Map page.
5. `learner-template/` with `check.py`, rubrics for M02 and M03, self-check
   checklists, and sample learner repos.
6. Owner's Git journey: local folder → `git init` → commits → GitHub repo →
   push → branch + pull request → GitHub Actions running the build and tests.

M04 onwards (which need Azure spend) come after v0 as separate plans.

**Lessons without a natural SwiftShip twin.** M00 and M01 still keep all four
stages. In M01, Stage 3 is a **health check**: the learner runs a provided
check script that confirms every tool and account, fixes whatever is missing,
and creates the empty SwiftShip project folder that later modules use. M01
covers free-account creation (Azure free account, Entra work account, Fabric
trial, Azure DevOps, GitHub). None of these cost money, so they stay in v0.

**The GitHub phase (item 6) is gated by the owner.** It runs only after the
site passes locally. The owner does every sign-in and approval step; Claude
explains and runs the Git commands. The GitHub repo is **private** during v0
and becomes public at the v1 launch.

**How setup steps are verified.** In v0, every setup step is checked against
current Microsoft docs and run on the owner's laptop; steps that can't be run
there (because the tool is already installed) are marked "checked against
docs only". Before the v1 launch, the owner runs M01 once on a clean Windows 11
evaluation VM in VirtualBox, restored from a snapshot, and updates
`lastVerified`.

**v0 is done when:**
- `npm run build`, unit tests, browser smoke tests and the link check all pass.
- M00–M03 each get a PASS from `lesson-reviewer`.
- `check.py` passes the correct sample repos and flags every planted mistake
  in the broken ones, for M02 and M03.
- The owner has worked through at least one lesson in the browser and signed it off.

## 8. Build process and roles

See `docs/context/model-routing.md` for the full task → agent → model table.
Order of work after this design is approved:
1. Implementation plan (superpowers:writing-plans).
2. Scaffold the site, components, tests; verify locally.
3. Exam research and mapping in parallel with requirement packs.
4. Write lessons M00–M03; review each against the rules.
5. Evaluation flow and template.
6. Move to Git, then GitHub, with the owner, explained step by step.

## 9. Decided by the owner

- Personal local use first; logins later with per-learner Azure/Fabric setup.
- One teach-along use case and one self-done parallel use case.
- Validation through the learner's Git repo.
- Names must be flexible.
- Build locally, then move to Git/GitHub, with Git explained along the way.
- Cheapest suitable model per task.
- Roadmap: v0 local, v1 free public hosting deployed from GitHub, v2 logins and database (§1a).
- Public site and template repo as the end goal.
- Evaluation for v0/v1 is free checks only (check script + self-assessment); AI evaluation waits for v2 (§5.6).
- Streaming must be teachable at zero cost (§5.9).
- No DP-600/700/800 skill or Learn module may be missed; enforced by the coverage check (§5.8).
- Complex topics get animated, interactive explainers (§5.10).

## Decided before v1

- **Free host: Azure Static Web Apps, Free plan** (owner, 2026-11-24).
  Checked the same day: Microsoft Fabric Apps (Rayfin SDK) is still listed under
  "Features currently in preview" on Microsoft Learn, needs a Fabric capacity,
  and deployed apps allow only Entra (Fabric SSO) sign-in, so it cannot host the
  free public site. It may become an optional later lesson.
- At v1 (repo public): add a GitHub ruleset on `main` requiring a pull request
  and the `verify` check (GitHub Free does not enforce rules on private repos).
- Still open: licences for code and lesson content.

## 10. Claude's calls (owner can override)

- Astro + Starlight (§4).
- FreshMart / SwiftShip as the two companies.
- Windows 11 only for setup instructions in v0.
- DAX and advanced T-SQL added as extra tracks.
- v0 content slice = M00–M03 (no Azure spend needed).
- Progress stored in the browser for v0.
- SwiftShip answers hidden in `evaluation/reference/` (§5.1).
- Mermaid as the learner's diagram format (§5.1).
- Exam Map shows covered / planned / gap (§5.7).
- M01 Stage 3 is a health check (§7).
- `learner-template/` inside this repo for v0; GitHub repo private until v1 (§5.6, §7).
- v0 done criteria and sample learner repos (§7).
- Check script written in Python, since M01 installs it anyway (§5.6).
- Setup verification: docs + owner's laptop in v0, clean VM before v1 (§7).

## 11. Left to the builder

- Component internals and styling within Starlight's theme.
- Synthetic data generator details (row counts, distributions).
- Exact rubric file schema, as long as it supports automatic checks and
  judgement criteria.
- Test file layout.
