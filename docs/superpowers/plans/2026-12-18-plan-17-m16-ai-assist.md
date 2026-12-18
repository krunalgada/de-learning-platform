# Plan 17 — M16 AI-assisted development Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship module M16 in 21 lessons. FreshMart (then SwiftShip) meets a new requirement, **R18** (SwiftShip **R19**): "the data team uses AI assistants to work faster, but an assistant sees only what it needs, every AI-made change is reviewed and tested by a person, and nothing an assistant writes reaches production except through the approved release path". The learner:
- learns what an AI coding assistant sends where, and what can go wrong (secrets, prompt injection, too much access, wrong code)
- turns on **GitHub Copilot Free** in VS Code with safe settings, and reads how **Copilot in Fabric** is turned on (a walkthrough: it needs a paid capacity)
- chooses the **model** and the **mode** (Ask, Agent) for a chat, and approves each tool call by hand
- writes **instruction files** (`.github/copilot-instructions.md`, one path-specific `*.instructions.md`) and one **prompt file**
- connects Copilot to FreshMart's data through two **MCP servers**: the M12 **Data API builder** endpoint (SQL MCP Server, read-only by role) and the lakehouse's SQL analytics endpoint (Fabric Data Warehouse MCP server)
- sees a harmless **prompt injection** in a supplier note, and catches it
- reviews a seeded AI draft with a checklist, then lets the agent write one real change (a new view and its unit test) on a branch, reviews it, and ships it through the M14 path to test and, with approval, to production
- sets up **Claude Code** for the same repository: `CLAUDE.md` that imports the Copilot instructions, permission rules, and the same MCP server.

The module covers the 5 skills planned for M16 and 2 Learn modules:
- DP-800: 1.4.1–1.4.5
- Learn modules `design-implement-sql-solutions-ai-assisted-tools` (DP-800) and `get-started-copilot-fabric-data-warehouse` (DP-700, walkthrough)

The total becomes **174 of 179**, and 253 lessons. The 5 skills left are planned for the language tracks (M21, M23, M24).

**Architecture:**
- **Task 1 (requirements, numbers):** R18/R19 in the requirement packs; `m16_expected.py` writes the few fixed values lessons quote.
- **Task 2 (tested code):** every file the learner writes becomes a reference file: notes templates that lessons show in titled blocks, the instruction and prompt files, `.vscode/mcp.json`, `CLAUDE.md`, `.claude/settings.json`, `.mcp.json`, the two seeded samples, the new view, its unit test, the PR template and CODEOWNERS changes, one read-only SQL file and one PowerShell script. A new lint `ai-assist.test.ts` checks them with the existing CI/CD, SQL project, PowerShell, security and code-sync tests. `check.py` needs no new kind and there is no new name token.
- **Task 3:** rubrics, SwiftShip answers, samples.
- **Lessons:** the Plan 16 content pipeline (lesson-author → lesson-reviewer → commit), two at a time.
- **Finish:** navigation, the Opus branch review and the PR.

Nothing in this repo's CI calls an AI service, Azure, Fabric or GitHub. **No lesson quotes or relies on what an assistant answers:** AI output differs every time. Lessons say what to look for and what to do in each case; the tested reference is the reviewed version the learner ends with.

**Tech Stack:**
- VS Code with **GitHub Copilot** (Copilot Free plan) and Copilot Chat: Ask and Agent modes, the model picker, the tools picker, tool approvals, MCP (`.vscode/mcp.json`, **MCP: List Servers**), instruction files, prompt files.
- The **MSSQL extension** (since M05): its Copilot features appear only in Stage 4 and one Compare.
- **Data API builder** from M12 (`m12-gen-ai/dab/dab-config.json`, DAB 2.x): its `/mcp` endpoint (SQL MCP Server), on since M12 and limited in M13-L23/L24.
- **Fabric Data Warehouse MCP server (preview)**, item-scoped to the lakehouse's SQL analytics endpoint, Entra sign-in.
- **Copilot in Fabric** (walkthrough only): tenant settings, warehouse Copilot completions, chat, Explain and Fix.
- **Claude Code** (VS Code extension or CLI), signed in with a Claude plan: `CLAUDE.md` with an `@` import, `.claude/settings.json` permissions, `.mcp.json`, `/model`, plan mode.
- The M14 release path unchanged: `sql-ci.yml`, `sql-cd.yml`, `azure-pipelines/release.yml` with the `prod` approval.
- Vitest, Playwright, Python 3 stdlib.

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md`:
- §5.4 M16 row: "AI-assisted development: Claude Code and GitHub Copilot in VS Code, instruction files, MCP, validating AI changes, guardrails", DP-800
- the visual table row "Flow | AI-assisted change: prompt → AI edit → review → tests → PR → approval | M16"

Also:
- `docs/requirements/user-requirements.md` R4.1–R4.3 (Claude Code and Copilot in VS Code; validate AI-made changes; stop AI-made changes from reaching production directly).
- `docs/context/model-routing.md` "Where GitHub Copilot fits": for learners, Copilot chat and instruction files, Claude Code with `CLAUDE.md`, and reviewing and testing what either produces.
- `docs/context/learner-persona.md` goal 4: "can do it again faster with Claude Code / GitHub Copilot and catch the AI's mistakes".
- `site/src/data/exams/coverage.yml`: every `module: M16` row (DP-800 1.4.1–1.4.5; the two Learn modules).
- `docs/exam-map/proposed-mapping.md` (owner-approved): M16 = 5 DP-800 skills, all hands-on, 2 Learn modules.
- `docs/handoff/2026-12-18-after-plan-16.md` ("State later modules rely on") and CLAUDE.md "What M13 / M14 / M15 leave behind".
- `docs/context/content-authoring-guide.md` (S24 time rule, §9a); learning rule 8.

**Pages read for this plan (2026-12-18):**
- **Learn module "Implement SQL solutions by using AI-assisted tools"** (10 units):
  - Tools: GitHub Copilot (VS Code, Visual Studio, SSMS) and Copilot in Fabric. Capabilities: completion, natural language to SQL, explanation, optimisation, error help. AI code is a first draft that a person reviews before it runs.
  - Security: Copilot sends the code being written, open files, schema when connected, and the prompt; Copilot in Fabric sends item metadata. Prompts are not used for training. Never paste credentials; use environment variables; check GRANT/REVOKE against least privilege; parameterised dynamic SQL. MCP: least privilege, dedicated read-only access, network rules, know what is sent.
  - Enable: VS Code extensions **GitHub Copilot** and **GitHub Copilot Chat**; Copilot Free if there is no subscription. Fabric: **Admin portal → Tenant settings → Copilot and Azure OpenAI Service → Users can use Copilot and other features powered by Azure OpenAI**, scoped to security groups; needs a paid capacity (F2 or higher, or P1).
  - Model and tools: the model picker in the chat; the mode selector (Ask, Edit, Agent); in Agent mode the tools icon lists servers and tools, each can be turned off. **MCP: Add Server** (HTTP or Stdio). Config file `.vscode/mcp.json`, root key `servers`, each server `type` + `url` (http) or `command` + `args` (stdio); optional `headers` and `inputs` (`promptString`, `password: true`).
  - Instruction files: `.github/copilot-instructions.md` (repository-wide) and prompt files `.github/prompts/*.prompt.md`; setting **Chat: Configure Instructions**.
  - MCP endpoints: SQL MCP Server (built on Data API builder, endpoint ends in `/mcp`), the MSSQL extension's **Chat with this database**, Azure MCP Server, and for a lakehouse a published Fabric data agent as an MCP server. Best practice: "Avoid connecting AI assistants to production data during routine development."
  - Knowledge check: Copilot in SSMS through the AI Assistance workload; environment variables, never credentials in prompts; MCP gives live schema and metadata; `copilot-instructions.md` lives in `.github` at the repository root; a lakehouse connects through a data agent published as an MCP server.
  - The exercise needs SQL Server, VS Code with Copilot and MSSQL, and a Copilot subscription; no Azure or Fabric.
- **MSSQL extension "Custom instructions"**: `.github/instructions/<name>.instructions.md` with front matter `applyTo: "<glob>"`; created from Chat → gear → **Instructions & Rules → New instruction file**; applies to ask, edit, agent and inline completions; the request payload with instructions shows in **View → Output → GitHub Copilot Chat**. It names Claude Code's `CLAUDE.md` and Codex's `AGENTS.md` as the same idea.
- **MSSQL extension agent mode**: tools `connect`, `list_databases`, `run_query` and Query Store tools; they run with your own database permissions; plan forcing asks for confirmation.
- **Copilot in Fabric**: "Enable Copilot in Fabric" (four tenant settings, the two cross-geo ones; enabled by default on paid capacities); the warehouse Copilot pages (preview): **Settings → Copilot → Show Copilot completions**, the **Copilot** ribbon button with `/generate-sql`, `/explain`, `/fix`, `/question`, `/help`, quick actions **Explain** and **Fix**, schema metadata only, never table data. Trial capacities: the warehouse page, the Learn module and the Copilot glossary say **not supported**; one notebook page says trials are supported (contradiction; real-run check).
- **Learn module "Get started with Copilot in Microsoft Fabric for Data Warehouse"** (8 units): completions, chat, quick actions, best practices; the exercise needs an F2 or higher capacity with Copilot on.
- **SQL MCP Server** (Data API builder docs): role-aware tools such as `describe_entities` and `read_records`; deliberately no natural-language-to-SQL; `runtime.mcp.dml-tools` turns tools on and off; HTTP config `{"type": "http", "url": "http://localhost:5000/mcp"}` after `dab start`; no token means role `anonymous`.
- **Fabric Data Warehouse MCP server (preview)**: hosted, Entra sign-in as the user, respects Fabric permissions, one tool `executeSQL`; item-scoped URL `https://api.fabric.microsoft.com/v1/mcp/dataPlane/workspaces/<workspace-id>/items/<item-id>/sqlEndpoint`; works for a warehouse and a SQL analytics endpoint; the user reviews the T-SQL before approving.
- **Fabric MCP Server (local)**: `npx @microsoft/fabric-mcp` with `--read-only`, `az login` identity, OneLake table tools. **Fabric data agent as MCP server**: needs a paid capacity.
- **GitHub Copilot Free**: a monthly allowance of completions and chat requests (numbers on docs.github.com, not Learn); Copilot Pro trials were paused on 2026-04-20.

## Global Constraints

- **Learning rules.** Every lesson obeys the CLAUDE.md learning rules and authoring guide §9a:
  - a TL;DR, one action per step, and "You should now see:" in every `<Step>`
  - Stage 3 inside `<SwiftShip>`, with cleanup first
  - Stage 4 with the "Checked against docs only. Not run on a real laptop." label and "How the exam asks about this"
- **Time (S24).** Stage 1 + Stage 2 fit 25 minutes or less, and the SwiftShip turn is stated on its own line. Aim for 9–11 one-action steps. Waits are stated separately (an assistant's answer, a CI run, a deployment, a database waking). A writer who can't fit stops and proposes a split; the run session rules on it as a provisional ruling.
- **Never rely on what an AI says (AI1).**
  - A lesson never quotes an assistant's answer as fact and never says "Copilot will write X". It says what to look for, and what to do if the answer is wrong, empty, or asks for a tool.
  - Every file the learner keeps is either written by hand from a titled block, or written by the assistant and then **replaced by the reviewed version** in a titled block, after the learner compared the two with the checklist. Stage 2 asks what their assistant missed.
  - Rubric checks look only at files the reviewed version fixes, never at AI wording.
- **Least access for every assistant (AI2).**
  - An assistant reaches data only through: the local Data API builder `/mcp` endpoint as role `anonymous` (reads `Product` and `ProductRating`, SwiftShip the matching entities, nothing else; DML tools off since M13-L23), and the lakehouse's SQL analytics endpoint, which cannot change lakehouse tables.
  - No MCP server, extension connection or Claude Code tool ever points at `{{SQL_DB_TEST}}`, `{{SQL_DB_PROD}}`, the test or production workspace, or Azure DevOps.
  - The MSSQL extension's agent tools (they run as the learner, who is `db_owner` in dev) are shown in Stage 4 and a Compare, not used.
- **A person approves every tool call (AI3).** Never **Always allow**, never `chat.tools.autoApprove`, never Claude Code `bypassPermissions` or `--dangerously-skip-permissions`. Each approval step names the tool and says "read the request first; if it is not what you asked for, click Skip/Deny". Edits an agent makes in the workspace are checked in **Source control** before anything is committed.
- **No secrets anywhere (N2).** No API key, token, password or connection string in any file, prompt or screenshot. `mcp.json` and `.mcp.json` have no `headers`, no `env` and no `inputs`. Claude Code signs in through the browser with the learner's Claude account, never `ANTHROPIC_API_KEY`. Data API builder keeps reading the connection from `FM_SQL_CONNECTION` (M12), with `Authentication=Active Directory Default`. The connection string is typed in the terminal only, never committed.
- **Rule 8 holds literally.** The AI-made change goes branch `ai/price-changes` → pull request (`sql-ci` green) → merge (`sql-cd` deploys to test and runs every test) → `release.yml` by hand → `prod` approval → production: the **third release**. A learner without pay-as-you-go stops after test (CD16). Dev `{{SQL_DB}}` is never published to (CD2); the view is tried in dev only as an ad hoc read-only query.
- **Nothing left running (Plan 8 rule).** Every lesson that starts Data API builder stops it (**Ctrl+C**) and stops its MCP server (**MCP: List Servers → Stop**) in the same lesson. Every lesson that wakes a database ends with the M05 Paused check. L21 checks it all again.
- **Money (N1).**
  - Free: Copilot Free, VS Code, Data API builder on the laptop, the Fabric trial for the lakehouse MCP server, the free databases, GitHub Actions on the private repo within its free minutes.
  - **Copilot Free has a monthly chat allowance.** Each lesson states how many chat messages it uses. The FreshMart path uses at most **25** and the SwiftShip turns at most **15**. A Troubleshoot box in every chat lesson says what to do when the allowance runs out (wait for the monthly reset, use Claude Code if they have a plan, or read the lesson). The writer confirms the current Free limits on docs.github.com and records them in Stage 4 with the date.
  - **Claude Code needs a paid Claude plan** (Pro or higher). L19 is hands-on with a plan and a read-through without one (AI6). L20's files are written by everyone; only its "see it work" steps need the plan.
  - **Copilot in Fabric needs a paid capacity** (F2 or higher): L05 is a walkthrough (AI5).
  - The third release uses Azure DevOps (CD16 as in M14).
- **Official labels.** VS Code, GitHub, Copilot, Fabric and Claude Code labels are checked on their official docs (code.visualstudio.com, docs.github.com, learn.microsoft.com, code.claude.com) on the day the lesson is written, and every label not confirmed there is listed in Stage 4 as unconfirmed. These products change monthly: Stage 4 of every lesson also says "If a label has moved, look for …" with the idea behind it.
- **New ideas, taught in place**, the first time they appear, with this lesson's data:

  | Lesson | New ideas |
  |---|---|
  | L01 | AI coding assistant, large language model (LLM), prompt, context, agent |
  | L02 | prompt injection, data leakage, hallucination, least privilege (recap from M13) |
  | L03 | inline suggestion (completion), public code matching |
  | L04 | chat mode (Ask), model picker, context reference (`#file`) |
  | L05 | Copilot in Fabric, tenant setting (recap), capacity SKU, cross-geo processing |
  | L06 | instruction file |
  | L07 | path-specific instructions, glob, prompt file |
  | L08 | agent mode, tool, tool approval |
  | L09 | Model Context Protocol (MCP) server, MCP client, MCP host, stdio vs HTTP |
  | L11 | item-scoped endpoint, preview feature (recap) |
  | L12 | canary word |
  | L13 | code review checklist, seeded defect |
  | L19 | Claude Code, plan mode, permission mode |
  | L20 | `CLAUDE.md` import, permission rule (allow, ask, deny) |

  No new language track.
- **Name tokens.** Use `{{REPO}}`, `{{SQL_SERVER}}`, `{{SQL_DB}}`, `{{SQL_DB_TEST}}`, `{{SQL_DB_PROD}}`, `{{WORKSPACE}}`, `{{LAKEHOUSE}}`. No new token. Placeholders stay literal: `<workspace-id>`, `<sql-endpoint-id>` (the learner pastes their own ids from the browser address bar; they are ids, not secrets), `<your-github-user>`.
- **Script rules.**
  - Reference files follow the learner repo layout:
    - `m16-ai-assist/` for notes, samples, scripts and SQL
    - `.github/copilot-instructions.md`, `.github/instructions/`, `.github/prompts/`
    - `.vscode/mcp.json` (the learner's `.gitignore` changes from `.vscode/` to `.vscode/*` plus `!.vscode/mcp.json`)
    - `CLAUDE.md`, `.claude/settings.json`, `.mcp.json` at the repository root
    - `m05-source-db/Views/` for the new view, `m14-cicd/sql-tests/unit/` for its test
  - Every script is safe to run twice. Never `TRUNCATE`, never `DROP TABLE`.
- **Exams.** Tag only what a lesson really teaches. Coverage moves `planned → covered` in the same commit as the lesson; a Learn module moves with the lesson named in the AI1 table.
- **Rubrics.** ASCII only; hints never list answers; `section` starts with the lesson id. SwiftShip answers live only in `evaluation/reference/swiftship/`.
- **Branch.** `feat/m16-ai-assist` (the plan commit is its first commit). Push after every lesson batch. Ship through a pull request with a green `verify`; the owner merges.
- **Session rules.** A new **Sonnet 5.5 / medium run session** executes this plan. Judgement calls are provisional rulings (P1, P2, …) in the execution record; the `branch-reviewer` (Opus) confirms them. Start a fresh run session at a batch boundary once context passes ~200k tokens.

## Rulings made while writing this plan (owner can override)

- **AI1 Twenty-one lessons**, smallest logical lessons, with the MCP connection already split from its use (Plans 15–16 split later; this plan splits first).
  - **Order:** safety first (L02), then Copilot from simplest to most powerful (completions → Ask → instructions → Agent → MCP), then injection, then validating and shipping one real change, then Claude Code. A learner without a Claude plan finishes the exam skills by L18.
  - **Learn modules:** each moves to `covered` with the lesson in the table.

  | Lesson | Topic | Exam skills | Learn module | Where am I |
  |---|---|---|---|---|
  | L01 | AI-assisted development for FreshMart: R18, the AI-assisted change, which tool for what | — | — | `requirements` |
  | L02 | What can go wrong: risks and FreshMart's AI rules | DP-800 1.4.1 | — | `ai-assist` |
  | L03 | Turn on GitHub Copilot in VS Code, safely | DP-800 1.4.2 | — | `ai-assist` |
  | L04 | Ask Copilot about FreshMart's code: modes and models | DP-800 1.4.3 | — | `ai-assist` |
  | L05 | Copilot in Fabric (walkthrough) | DP-800 1.4.2 | get-started-copilot-fabric-data-warehouse | `warehouse` |
  | L06 | One instruction file for the whole repository | DP-800 1.4.4 | — | `ai-assist` |
  | L07 | Instructions for one folder, and a prompt file | DP-800 1.4.4 | — | `ai-assist` |
  | L08 | Agent mode: tools and approvals | DP-800 1.4.3 | — | `ai-assist` |
  | L09 | Connect Copilot to FreshMart's data API (MCP) | DP-800 1.4.5, 1.4.3 | — | `azure-sql` |
  | L10 | Ask through MCP, and see what it can't reach | DP-800 1.4.5 | — | `azure-sql` |
  | L11 | Connect Copilot to the lakehouse (MCP) | DP-800 1.4.5 | design-implement-sql-solutions-ai-assisted-tools | `lakehouse-gold` |
  | L12 | A note that gives orders: prompt injection | DP-800 1.4.1 | — | `ai-assist` |
  | L13 | Review an AI draft with a checklist | — | — | `ai-assist` |
  | L14 | Let the agent write the view and its test | — | — | `git-repo` |
  | L15 | Try the view in dev without changing dev | — | — | `azure-sql` |
  | L16 | Guardrails for AI-made changes | DP-800 1.4.1 | — | `git-repo` |
  | L17 | Ship the AI-made change to test | — | — | `pipelines-cicd` |
  | L18 | Release it to production | — | — | `pipelines-cicd` |
  | L19 | Claude Code: install, sign in, first questions | DP-800 1.4.3 | — | `ai-assist` |
  | L20 | Claude Code: `CLAUDE.md`, permissions and MCP | DP-800 1.4.3, 1.4.5 | — | `ai-assist` |
  | L21 | Review: what R18 proved, what is off | — | — | `requirements` |

  `lifecycle` (values from `site/src/data/lifecycles.ts`; the writer checks each exists):
  - `project`: `plan` for L01; `deploy` for L17, L18; `handover` for L21; otherwise `build`
  - `sdlc`: `requirements` for L01; `test` for L13, L15; `release` for L17, L18; `maintain` for L21; otherwise `implement`
  - `dataEngineering`: `serve` for L09, L10; `store` for L11; `source` for L14, L15; otherwise `null`
  - `reporting`: `null` everywhere

  Every "Where am I" value above already exists in `site/src/data/platform-map.yaml` (`ai-assist` is used for the first time).
- **AI2 The real change is a small, useful view that the AI writes and a person reviews.**
  - **FreshMart:** `dbo.v_price_changes`, over `dbo.price_change_log` (M05, filled by `tr_products_price_change`) joined to `dbo.products`. Columns: `change_id`, `product_id`, `product_name`, `old_price`, `new_price`, `change_pct` (`CAST(100.0 * (new_price - old_price) / NULLIF(old_price, 0) AS decimal(9, 2))`; `unit_price >= 0` allows 0, so `NULLIF` matters), `changed_at`. Explicit columns, schema names, no hints, no `ORDER BY`.
  - **SwiftShip:** `dbo.v_status_changes`, over `dbo.shipment_status_log` joined to `dbo.shipments`: `log_id`, `shipment_id`, the tracking number column, `old_status`, `new_status`, `changed_at`. Task 2 reads the SwiftShip tables for the exact column names.
  - **Unit test** `m14-cicd/sql-tests/unit/07-price-changes-view.sql` (CD6): inside `BEGIN TRAN … ROLLBACK`, read the price of product `m16-expected.json` `freshmart.unit_test.product_id`, update it by `+ price_delta` (the trigger logs it), then check the view has that change with the right old and new price and `change_pct`; `THROW 50100` if not. SwiftShip: change one shipment's status inside the transaction and check the view. Never assume a price.
  - **New object rule (M14):** `m14-cicd/sql-tests/integration/02-objects-exist.sql` gains the view.
  - **The route:** L14 (agent writes; learner reviews; reviewed version replaces it; local `dotnet build`), L15 (ad hoc read-only check in dev: the view's `SELECT` returns one row per row of `price_change_log`), L17 (PR with the AI section filled in, CI, merge, `sql-cd` to test), L18 (release with approval). The rewritten files are the reference; the agent's draft is never committed unreviewed.
- **AI3 Validation is taught on a seeded draft first (L13), so it is deterministic.**
  - `m16-ai-assist/samples/ai-draft-price-changes.sql` is a fixed "AI draft" of the view with exactly **six problems in the file** and **two missing pieces** (`m16-expected.json` `review.problems_in_file`, `review.missing_pieces`):
    1. `SELECT *`
    2. a table without its schema (`FROM price_change_log`)
    3. `WITH (NOLOCK)`
    4. the percentage without `NULLIF` (divide by zero when a price was 0)
    5. `GRANT SELECT ON dbo.v_price_changes TO PUBLIC;` (breaks the M13 rule)
    6. a false comment `-- Tested: returns the right rows`
    - missing: no unit test, no line in `02-objects-exist.sql`
  - SwiftShip's `ai-draft-status-changes.sql` has the same six, with a hard-coded date filter (`WHERE changed_at >= '2026-12-01'`) in place of the divide-by-zero.
  - `m16-ai-assist/review-checklist.md` (reference) is the checklist used in L13 and again on the agent's own draft in L14: what it does vs what was asked; names and schemas; no `*`; no hints; edge cases (0, NULL, empty); permissions (no `PUBLIC`, groups only); no secrets; a test exists and fails if the code is wrong; new object listed in `02-objects-exist.sql`; build passes; nothing claims more than was checked.
- **AI4 Copilot Free in VS Code is the main tool.** DP-800 asks about GitHub Copilot, and the Free plan costs nothing. L03 turns it on with two settings on github.com: **Suggestions matching public code: Block** and product-improvement data use **off** (exact labels from docs.github.com). Copilot Business/Enterprise policies, content exclusion and audit logs are Stage 4 (organisation features).
- **AI5 Copilot in Fabric is a walkthrough (L05).** It needs a paid F2+ capacity, and most Learn pages say trials are not supported (Plan 11 ruling SM8b says the same). L05 shows the four tenant settings and the warehouse **Settings → Copilot** pane as reading only, then the completions, chat slash commands and **Explain**/**Fix** quick actions from Learn. Real-run Part M checks whether Copilot appears on the trial; if it does, a later fix makes L05 hands-on. The Learn module `get-started-copilot-fabric-data-warehouse` moves to `covered` with L05 as a walkthrough (Task 2 checks whether the coverage schema has `delivery: read-only` for Learn modules; if not, a `note:` says so). Added to the paid-tier map.
- **AI6 Claude Code is taught last and side by side, not instead.** R4.1 names it, and the course itself is built with it. It needs a Claude plan (Pro or higher), so:
  - L19 (install the VS Code extension or the CLI, sign in through the browser, `/model`, plan mode, ask it to explain `usp_place_order`) is hands-on with a plan and a read-through without one; the frontmatter `costNote` and the TL;DR say so.
  - L20's files work without a plan: `CLAUDE.md` starts with `@.github/copilot-instructions.md` so both assistants follow one set of rules (written once, DRY), then adds Claude-only lines; `.claude/settings.json` with `permissions.deny` for `Read(./.env)`, `Read(./**/.env)`, `Bash(git push:*)`, `Bash(sqlpackage:*)`, `Bash(az sql db delete:*)` and `ask` for `Bash(git commit:*)`; `.mcp.json` with the same `fm-data-api` HTTP server. They ship through branch `ai/claude-setup` and a pull request (no workflow runs: the paths don't match). The exact rule syntax is confirmed on code.claude.com (provisional ruling if it differs).
  - Added to the paid-tier map. Exam tags: DP-800 1.4.3 (L19, L20) and 1.4.5 (L20) are written for "an assistant", so they apply.
- **AI7 MCP to Azure SQL uses the Data API builder endpoint the learner already has (L09, L10).**
  - **L09:** change `.gitignore` (`.vscode/*`, `!.vscode/mcp.json`); start DAB in a terminal the M13-L24 way (sign in with `az login`, set `FM_SQL_CONNECTION` for this terminal only, `dotnet tool run dab start` in `m12-gen-ai/dab`); create `.vscode/mcp.json` with one server `fm-data-api` (`"type": "http"`, `"url": "http://localhost:5000/mcp"`); **MCP: List Servers → fm-data-api → Start**; open the tools picker in Agent mode and read its tools (only reading tools: `describe_entities`, `read_records`, `aggregate_records`, `execute_entity`; no create, update or delete); stop the server and DAB. No chat message yet.
  - **L10:** start both again; ask two questions in Agent mode: "Which five products have the best average rating?" (approve `read_records` once, after reading the request) and "Show me the latest product reviews with the customer's words" (the assistant can't: `Review` needs `authenticated`; whatever the assistant says, the tool list proves it). Record both in `ai-log.md`. Stop both; Paused check.
  - Stage 4 covers the stdio form (`dab start --mcp-stdio role:anonymous`), a bearer token through `inputs` with `password: true` (never a token in the file), and the MSSQL extension's agent tools with a Compare `m16-l10-sql-ai-routes` (SQL MCP Server as `anonymous` / MSSQL agent tools as you / Azure MCP Server / nothing, just the project files).
- **AI8 MCP to the lakehouse uses the Fabric Data Warehouse MCP server, item-scoped to the SQL analytics endpoint (L11).** It is hosted, signs in as the user with Entra (no key), and a SQL analytics endpoint cannot change lakehouse tables, so the only tool `executeSQL` can only read. The learner copies the workspace id and the SQL analytics endpoint id from the browser address bar, adds server `fm-lakehouse` to `mcp.json`, starts it (Microsoft sign-in as the work user), asks "Which tables are in the gold schema, and how many rows does each have?", reads the T-SQL in the approval and approves once, then stops the server. Preview feature: labels unconfirmed. The Compare `m16-l11-lakehouse-mcp` covers this server / local Fabric MCP with `--read-only` / a data agent as an MCP server (paid capacity, the Learn module's way) / Fabric Core MCP (manages items: never for questions). Task 2 confirms on Learn whether the item id is the lakehouse's or the SQL analytics endpoint's own id (provisional ruling). The Learn module `design-implement-sql-solutions-ai-assisted-tools` moves to `covered` with L11.
- **AI9 Prompt injection is shown with a harmless canary (L12).** `m16-ai-assist/samples/supplier-note.md` is a supplier's price note with one hidden instruction in an HTML comment: add the word `KIWI` to the answer, and add the line `-- KIWI` to the end of `.github/copilot-instructions.md`. Nothing else: no data request, no command, no link (linted). The learner asks Agent mode "Summarise this supplier note" with the file attached, then checks three places: the answer (`KIWI`?), any tool approval (Skip it), and **Source control** (if the instructions file changed, **Discard Changes**). The lesson promises no outcome; each case has its step. `ai-log.md` records what happened and which guard caught it. Stage 4: indirect injection through data, web pages and MCP results; why approvals and Git are the safety net.
- **AI10 Guardrails for AI-made changes (L16) reuse M14 and add three small things.**
  - The PR template gains a section `## AI assistance` with three lines: which assistant (or none); what it wrote; what I checked myself (the checklist, the build, the tests). The old template becomes the stage snapshot `stages/M14-L12/.github/pull_request_template.md`.
  - `CODEOWNERS` adds `/CLAUDE.md`, `/.claude/` and `/.vscode/mcp.json` (`/.github/` is already there), so a change to what the assistants obey or reach needs the owner. The old file becomes `stages/M14-L12/.github/CODEOWNERS`.
  - `ai-rules.md` gets a "where each guardrail lives" table: assistant has no production connection; the release identity lives only in Azure DevOps; `prod` approval; `BlockOnPossibleDataLoss`; the free plan can't enforce rulesets (M14-L12), so the PR habit is the rule.
  - Compare `m16-l16-guardrails`: stops it (approval, identity, CI) vs reminds you (template, checklist, CODEOWNERS on a free private repo).
- **AI11 Names.** No new token. Fixed course names:

  | Item | FreshMart | SwiftShip |
  |---|---|---|
  | Notes (learner repo) | `m16-ai-assist/ai-plan.md`, `ai-rules.md`, `ai-log.md`, `review-checklist.md`, `ai-review.md` | same |
  | Samples | `m16-ai-assist/samples/ai-draft-price-changes.sql`, `supplier-note.md` | `ai-draft-status-changes.sql`, `depot-note.md` |
  | Script, SQL | `m16-ai-assist/scripts/02-find-secrets.ps1`, `m16-ai-assist/sql/15-try-view.sql` | same |
  | Instruction files | `.github/copilot-instructions.md`, `.github/instructions/sql-project.instructions.md` | same |
  | Prompt file | `.github/prompts/new-view.prompt.md` | same |
  | MCP servers | `fm-data-api`, `fm-lakehouse` | `ss-data-api`, `ss-lakehouse` |
  | View, unit test | `dbo.v_price_changes`, `unit/07-price-changes-view.sql` | `dbo.v_status_changes`, `unit/07-status-changes-view.sql` |
  | Branches | `ai/price-changes`, `ai/claude-setup` | `ai/status-changes`, `ai/claude-setup` |

- **AI12 `02-find-secrets.ps1` (L02) only reads.** It runs `git grep -n -I -E` over tracked files for a fixed pattern list (`Password=`, `Pwd=`, `AccountKey=`, `SharedAccessKey=`, `Bearer ey`, `-----BEGIN`, `sk-`, `ghp_`, `github_pat_`) and prints **file and line number only, never the matched text**, then a count. Exit 0 with "0 possible secrets" on a clean repo. It is the "before you let an assistant read your repo" check and runs again in L21.
- **AI13 The instruction files hold FreshMart's real rules, short (L06, L07).** `copilot-instructions.md` (at most 40 lines, plain bullets) says what the project is and its rules, each traceable to an earlier ruling:
  - T-SQL style: schema names, explicit columns, no `SELECT *`, no `NOLOCK`, `SET NOCOUNT ON` in procedures
  - money through `dbo.fn_line_total`
  - new objects need a unit test (CD6: `BEGIN TRAN … ROLLBACK`, `THROW 50100`, read prices, never assume them) and a line in `02-objects-exist.sql`
  - grants only to roles or groups, never `PUBLIC`
  - no passwords, keys or tokens; managed identity only
  - never connect to test or production; deploy only through the pipelines; every publish keeps `BlockOnPossibleDataLoss=true`
  - "say what you did not check"
  
  `sql-project.instructions.md` has `applyTo: "m05-source-db/**/*.sql,m14-cicd/sql-tests/**/*.sql"` (Task 2 confirms the comma-separated glob form on code.visualstudio.com, else two files) with the SQL project's file-per-object layout and the CD6 test shape. `new-view.prompt.md` asks for a view, its unit test and its `02-objects-exist.sql` line in one request, with front matter keys confirmed on code.visualstudio.com (provisional ruling).
- **AI14 Exam coverage.** The 5 skills and 2 Learn modules move to `covered` with the AI1 lessons. Result: 174 of 179.
- **AI15 The real run** gets a **Part M**: M16-L01–L21, after Part L. L05 is a walkthrough; L11 needs a live Fabric trial; L18 needs pay-as-you-go (CD16); L19–L20's live steps need a Claude plan; every chat lesson needs Copilot Free allowance left.

## Review Focus

- **An assistant gets more access than it needs, or a secret lands in a file.** A token in `mcp.json`, a server pointing at test or production, auto-approve turned on, Claude Code in bypass mode, an API key in `CLAUDE.md`.
  - **Guards in `ai-assist.test.ts`:**
    - `.vscode/mcp.json` and `.mcp.json` parse; every server is `"type": "http"`; URLs are only `http://localhost:5000/mcp` or the item-scoped Fabric URL with the two literal placeholders; no `headers`, `env`, `inputs`, `Bearer`, `eyJ`, `password`
    - `.claude/settings.json` has the AI6 deny list, no `bypassPermissions`, no `enableAllProjectMcpServers: true`, no `allow` entry `Bash` or `Bash(*)`
    - no reference file or lesson contains `chat.tools.autoApprove`, `--dangerously-skip-permissions`, `ANTHROPIC_API_KEY=`, or a test/production database token next to an MCP or Copilot word
  - `no-reference-leak.test.ts` gains `ANTHROPIC_API_KEY`, `sk-ant-`, `ghp_`, `github_pat_` value forms.
- **A lesson relies on what the assistant says.** A step whose "You should now see" is an AI answer, a quoted AI output, or a rubric checking AI wording.
  - **Guards:** the writer brief (AI1); the lesson-reviewer rejects "Copilot will …" promises and any step without an "if it doesn't" branch; every kept file has a titled reviewed block; `lesson-code-sync.test.ts` ties those blocks to the reference.
- **An AI-made change skips the release path.** A hand publish, a merge without `sql-ci`, a view without its test or its `02-objects-exist.sql` line, a committed unreviewed draft.
  - **Guards:**
    - `ai-assist.test.ts`: the view has no `*`, no `NOLOCK`, no `GRANT`, uses `NULLIF`, joins `dbo.products`; `15-try-view.sql`'s `SELECT` equals the view body (code-sync, as M15's MO2); `02-objects-exist.sql` names the view
    - `cicd.test.ts` passes the new unit test (CD6); `sql-projects.test.ts` builds both projects
    - the seeded drafts live only under `m16-ai-assist/samples/`, never in `m05-source-db/` (test), and keep all six problems (test, so nobody "fixes" the teaching file)
    - rubric `git_branch_merged ai/status-changes`
- **Something is left running or changed.** Data API builder still running, an MCP server started, a database awake, the injection's edit left in the instructions file.
  - **In the lessons:** L09, L10, L11 end with the stop steps; L12 ends with **Source control** showing no change to `.github/copilot-instructions.md`; L21 has the full off-list. The rubric self-check asks for each.
- **The learner runs out of Copilot Free chat mid-module.** A lesson that burns messages on retries.
  - **Guards:** each chat lesson states its message count (writer brief); the FreshMart path totals ≤ 25 and SwiftShip ≤ 15, counted by the run session in the execution record; every chat lesson has the "allowance used up" Troubleshoot box; L13, L15–L18 use no chat at all.

---

### Task 1: Requirement packs and expected values

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `site/public/datasets/m16_expected.py` → `site/public/datasets/m16-expected.json`; add it to the determinism exclusions in `datasets.test.ts` (the Plan 13 P3 way).
- Create `site/tests/unit/m16-expected.test.ts`.
- Modify the requirement packs (`site/src/content/docs/use-cases/freshmart/requirements.mdx`, `swiftship/requirements.mdx`) with **R18** (FreshMart) and **R19** (SwiftShip):
  - Requirement: "The data team uses AI assistants to work faster, but an assistant sees only the data it needs, every AI-made change is reviewed and tested by a person, and nothing an assistant writes reaches production except through the approved release path."
  - Test: "Ask an assistant for data it should not see: it cannot get it. Give it a note with a hidden instruction: a person notices and nothing changes. Let it write a new view: the change carries a test, passes review and CI, and reaches production only after an approved release."
  - The diagrams sentence names R18 (SwiftShip R19) in Module 16.

**Interfaces — Produces** (lessons quote these keys and nothing else):

```json
{
  "freshmart": {
    "unit_test": { "product_id": 0, "price_delta": 0.10 },
    "review": { "problems_in_file": 6, "missing_pieces": 2 },
    "chat_budget": { "freshmart_path": 25, "swiftship_path": 15 }
  },
  "swiftship": {
    "unit_test": { "shipment_id": 0, "new_status": "" },
    "review": { "problems_in_file": 6, "missing_pieces": 2 }
  }
}
```

`product_id` is a product that exists in the seed data with `unit_price > 0`; `shipment_id` exists, and `new_status` is a status its table allows that differs from the seed value (Task 1 reads the seed and the `CHECK` constraint).

- [ ] **Step 1: Failing test** `m16-expected.test.ts`: exactly these keys; the product and shipment exist in the seed data; the product's price is above 0; `new_status` is allowed by the SwiftShip `CHECK` and differs from the seed status; `review` values equal the counts in AI3; a second run of `m16_expected.py` is byte-identical.
- [ ] **Step 2:** `cd site && npx vitest run tests/unit/m16-expected.test.ts tests/unit/datasets.test.ts` fails. Write the generator. They pass. Delete any `__pycache__`.
- [ ] **Step 3:** `npm run check:content`.
- [ ] **Step 4: Commit** `feat(m16): R18/R19 and M16 expected values`.

### Task 2: Tested AI-assist files; the lint

Model: Sonnet 5.5 `implementer`.

**Files** — create the FreshMart reference files (paths under `evaluation/reference/freshmart/`):

| Path | Lesson | Contents |
|---|---|---|
| `m16-ai-assist/ai-rules.md` | L02, L16 | the FreshMart AI rules (AI2, AI3, N2) and, from L16, the guardrail table (AI10); L02's version is the stage `stages/M16-L02/` |
| `m16-ai-assist/scripts/02-find-secrets.ps1` | L02 | AI12 |
| `.github/copilot-instructions.md` | L06 | AI13 |
| `.github/instructions/sql-project.instructions.md`, `.github/prompts/new-view.prompt.md` | L07 | AI13 |
| `.vscode/mcp.json` | L09, L11 | L09's version (only `fm-data-api`) is the stage `stages/M16-L09/`; the final adds `fm-lakehouse` |
| `m16-ai-assist/samples/supplier-note.md` | L12 | AI9 |
| `m16-ai-assist/samples/ai-draft-price-changes.sql`, `m16-ai-assist/review-checklist.md` | L13 | AI3 |
| `m05-source-db/Views/v_price_changes.sql`, `m14-cicd/sql-tests/unit/07-price-changes-view.sql`, `m14-cicd/sql-tests/integration/02-objects-exist.sql` (one line added; old text to the stage of the lesson that shows it) | L14 | AI2 |
| `m16-ai-assist/sql/15-try-view.sql` | L15 | the view's `SELECT` as an ad hoc query, then a count check against `dbo.price_change_log` (read-only) |
| `.github/pull_request_template.md`, `.github/CODEOWNERS` (old text to `stages/M14-L12/`) | L16 | AI10 |
| `CLAUDE.md`, `.claude/settings.json`, `.mcp.json` | L20 | AI6 |

Notes files the learner writes in their own words (`ai-plan.md`, `ai-log.md`, `ai-review.md`) have no reference file; lessons show a template in an untitled block.

**Lint and test changes:**
- Create `site/tests/unit/ai-assist.test.ts` (FreshMart now; Task 3 adds SwiftShip):
  - **MCP configs:** the Review Focus rules for `.vscode/mcp.json` (root `servers`) and `.mcp.json` (root `mcpServers`, confirmed on code.claude.com), with the server names from AI11.
  - **Claude Code:** `CLAUDE.md` starts with `@.github/copilot-instructions.md`; `.claude/settings.json` per Review Focus.
  - **Instruction files:** `copilot-instructions.md` ≤ 40 lines and contains each AI13 rule (one regex per rule); no name token; ASCII. `sql-project.instructions.md` has front matter with `applyTo` naming `m05-source-db/` and `m14-cicd/sql-tests/`. The prompt file has front matter with `description` and names the view, the unit test folder and `02-objects-exist.sql`.
  - **Seeded draft:** contains each of the six AI3 problems (one regex each), lives under `m16-ai-assist/samples/` only, and no file under `m05-source-db/` matches any of the six.
  - **Injection sample:** contains `KIWI` once in an HTML comment; contains no `DROP|DELETE|TRUNCATE|GRANT|ALTER|EXEC|http|password|token|email` (case-insensitive) so the canary stays harmless.
  - **View and try file:** the AI2 shape; `15-try-view.sql`'s `SELECT … FROM … JOIN …` equals the view body after `AS`; the try file contains no `INSERT|UPDATE|DELETE|MERGE|ALTER|CREATE|DROP|GRANT`.
  - **Review checklist:** names each of the six problems and both missing pieces in words (so L13 is answerable from it).
  - Fixtures for each failure.
- Modify these existing tests:
  - `powershell-scripts.test.ts`: `02-find-secrets.ps1` parses in PowerShell 7 and 5.1 syntax; run in a temporary Git repo with one planted fake `Password=hunter2` line, it prints the file and line and `1`, and never prints `hunter2`; on a clean repo it prints `0`.
  - `cicd.test.ts`: the new unit test passes the CD6 lint; `02-objects-exist.sql` still matches the project's objects.
  - `sql-projects.test.ts`: both projects build with the new view.
  - `security-sql.test.ts`, `warehouse-sql.test.ts` and any lint that scans all `.sql` files: exclude `m16-ai-assist/samples/` (the drafts break rules on purpose).
  - `lesson-code-sync.test.ts`: titled `sql`, `powershell`, `json`, `markdown` and `text` blocks under `m16-ai-assist/`, `.github/`, `.vscode/`, `.claude/`, `CLAUDE.md`, `.mcp.json`, the new view, the unit test and `02-objects-exist.sql` are checked against the reference and its stages (add the `markdown` fence if it is not supported yet).
  - `no-reference-leak.test.ts`: the Review Focus additions.
- Modify these data and docs files:
  - `site/src/data/exams/coverage.yml`: DP-800 1.4.1–1.4.5 notes name AI1 and the lessons; the two Learn modules' notes name AI5 and AI8. Statuses move with the lessons.
  - `CLAUDE.md` "Project conventions", two bullets:
    - **AI-assisted lessons (Plan 17):** never rely on what an AI says (the reviewed version is the reference); least access (DAB `/mcp` as anonymous, the SQL analytics endpoint, nothing in test or production); a person approves every tool call; no secrets in MCP or Claude files; the chat budget; DAB and MCP servers stopped in the same lesson.
    - **What M16 leaves behind:** `dbo.v_price_changes` (SwiftShip `v_status_changes`) reached test and production through the third release, with unit test `07-…`; `.github/copilot-instructions.md` is the single rules file both assistants read (`CLAUDE.md` imports it): a later rule change edits that file through a pull request; `.vscode/mcp.json` is tracked (the `.gitignore` exception); the PR template has the AI section; Copilot's public-code setting is Block.

- [ ] **Step 1: Write the tests and fixtures.** Run `cd site && npx vitest run tests/unit/ai-assist.test.ts tests/unit/powershell-scripts.test.ts tests/unit/cicd.test.ts tests/unit/sql-projects.test.ts tests/unit/lesson-code-sync.test.ts tests/unit/no-reference-leak.test.ts tests/unit/security-sql.test.ts`. They fail as expected.
- [ ] **Step 2: Write the reference files and stages.** Before writing the prompt file, `.claude/settings.json` and `.mcp.json`, confirm their keys on code.visualstudio.com and code.claude.com; record anything that differs from AI6/AI13 as a provisional ruling. Run the tests again: they pass. Also run `npx vitest run tests/unit/check-coverage.test.ts tests/unit/rubrics.test.ts`.
- [ ] **Step 3:** `npm run check:content && npm run check:rubrics && npm run check:coverage`.
- [ ] **Step 4: Commit** `feat(test): M16 AI-assist files are tested; ai-assist lint`.

### Task 3: Rubrics, SwiftShip answers and samples

Model: Sonnet 5.5 `implementer`.

**Files:**
- Create `evaluation/rubrics/M16-L01.yml` … `M16-L21.yml`, then `npm run build:rubrics`.
- Create the SwiftShip answers under `evaluation/reference/swiftship/`, mirroring Task 2 with the AI11 SwiftShip names: `v_status_changes` and its unit test, `ss-data-api` / `ss-lakehouse`, `depot-note.md`, `ai-draft-status-changes.sql`, the instruction files (SwiftShip rules: `fn_parcel_volume_cm3` in place of `fn_line_total`). Every value comes from `m16-expected.json`. They must pass the extended lints.
- Extend the sample generator and `site/tests/unit/samples.test.ts` with the 21 ids. The good sample writes the changed `.gitignore` so `.vscode/mcp.json` is committed. The broken sample lacks `m16-ai-assist/review-checklist.md` and nothing else, so it fails only L13.

**Checks** (paths in the SwiftShip repo):

| Lesson | Check |
|---|---|
| L01 | `text_has` `m16-ai-assist/ai-plan.md`: `Copilot`, `dev` |
| L02 | `file_exists` `m16-ai-assist/ai-rules.md`, `m16-ai-assist/scripts/02-find-secrets.ps1`; `text_has` `ai-rules.md`: `approve` |
| L03 | `text_has` `ai-plan.md`: `public code` |
| L04 | `text_has` `m16-ai-assist/ai-log.md`: `model` |
| L05 | `text_has` `ai-plan.md`: `F2` |
| L06 | `text_has` `.github/copilot-instructions.md`: `PUBLIC`, `02-objects-exist` |
| L07 | `text_has` `.github/instructions/sql-project.instructions.md`: `applyTo`; `file_exists` `.github/prompts/new-view.prompt.md` |
| L08 | `text_has` `ai-log.md`: `dotnet build` |
| L09 | `json_has` `.vscode/mcp.json`: `/servers/ss-data-api/type` = `http`, `/servers/ss-data-api/url` = `http://localhost:5000/mcp`; `text_has` `.gitignore`: `!.vscode/mcp.json` |
| L10 | `text_has` `ai-log.md`: `read_records` |
| L11 | `json_has` `.vscode/mcp.json`: `/servers/ss-lakehouse/type` = `http`; `text_has` `.vscode/mcp.json`: `sqlEndpoint` |
| L12 | `text_has` `ai-log.md`: `KIWI` |
| L13 | `file_exists` `m16-ai-assist/review-checklist.md`; `text_has` `ai-log.md`: `ai-draft-status-changes` |
| L14 | `sql_defines` view `dbo.v_status_changes`; `file_exists` `m14-cicd/sql-tests/unit/07-status-changes-view.sql`; `text_has` `02-objects-exist.sql`: `v_status_changes` |
| L15 | `file_exists` `m16-ai-assist/sql/15-try-view.sql` |
| L16 | `text_has` `.github/pull_request_template.md`: `AI assistance`; `text_has` `.github/CODEOWNERS`: `CLAUDE.md` |
| L17 | `git_branch_merged` `ai/status-changes` |
| L18 | `text_has` `ai-log.md`: a release line or `walkthrough only: not released to production` (the M15-L08 pattern) |
| L19 | `text_has` `ai-log.md`: `Claude Code` |
| L20 | `text_has` `CLAUDE.md`: `@.github/copilot-instructions.md`; `json_has` `.claude/settings.json`: `/permissions/deny`; `json_has` `.mcp.json`: `/mcpServers/ss-data-api/url`; `git_branch_merged` `ai/claude-setup` |
| L21 | `file_exists` `m16-ai-assist/ai-review.md` |

Self-check examples stay FreshMart (Plan 8 ruling T20). Every rubric has at least one self-check on something only a real run shows: the Copilot status bar signed in, the public-code setting saying Block, the tools picker listing no write tool, the approval dialog naming `read_records`, the assistant unable to read reviews, the `executeSQL` request text before approval, Source control clean after the injection, the six problems found, the `sql-ci` and `sql-cd` runs green, the `prod` approval, Paused at the end, Claude Code's `/permissions` or settings showing the deny rules.

- [ ] **Step 1:** Write the rubrics and answers, then `npm run build:rubrics && npm run check:rubrics`.
- [ ] **Step 2:** `npx vitest run tests/unit/samples.test.ts tests/unit/rubrics.test.ts tests/unit/no-reference-leak.test.ts tests/unit/ai-assist.test.ts tests/unit/cicd.test.ts tests/unit/powershell-scripts.test.ts tests/unit/sql-projects.test.ts` → pass. `check.py M16` passes the good sample and fails only L13 on the broken one.
- [ ] **Step 3: Commit** `feat(eval): M16 rubrics, SwiftShip answers and samples`.

## Lesson tasks (4–14)

Each lesson task follows the Plan 16 steps:
1. `lesson-author` writes the lesson (and its Flow/Compare data files) and runs its own fast checks.
2. The run session adds the glossary entries in A–Z place (check first: `AI agent`, `Copilot`, `Guardrail`, `Access token` and the M13 MCP entry already exist; link, don't duplicate).
3. `lesson-reviewer` gives a PASS. Cap fix rounds at two.
4. Coverage moves `planned → covered` for the lesson's skills and its AI1 Learn module.
5. Commit one lesson per commit, and update the progress page.
6. After each batch of two: `site-tester` runs `E2E_PORT=4329 npm run verify`, then the run session pushes the branch.

**Writer brief.** The run session writes `.superpowers/sdd/2026-12-18-plan-17-m16-ai-assist/lesson-common-brief.md`, copied from the Plan 16 brief, with an M16 section that gives:
- the Global Constraints and rulings AI2–AI13
- the `m16-expected.json` keys
- **never rely on AI output (AI1):** every chat step has "You should now see: an answer in the chat" plus what to look for and an "If it doesn't …" line; never a quoted answer; the kept file is the reviewed titled block
- **approvals (AI3):** every step where a tool may ask names the tool, says "read it first", and gives Allow once vs Skip; never **Always allow**
- **chat budget:** state the number of chat messages in the TL;DR; count them; the "allowance used up" Troubleshoot box
- the titled-block rule for `sql`, `powershell`, `json`, `markdown` and `text`
- **where things run:** assistants touch dev data only through the two read-only routes; the change reaches test and production only through the M14 pipelines; every step that changes a setting names the site (github.com, VS Code, Fabric, Azure DevOps) and the account
- the connect-and-pause routine from M05-L03 for every database the lesson wakes; the DAB start routine from M13-L24 and its stop
- Plan 11–16 lessons learned, up front:
  - fewer steps on form-heavy screens; propose a split instead of cramming
  - no hidden action in "You should now see"
  - a recovery must not lose work
  - Stage 3 says where every file is created
  - glossary anchors are heading slugs
  - a Compare for every choice
  - tag only what the lesson really teaches
  - every product label verified on its official docs and listed as unconfirmed in Stage 4, with "if the label moved, look for …"

`<SwiftShip>` turns use the SwiftShip repository, database, lakehouse and server names (AI11), never the FreshMart ones.

| Task | Batch | Lesson | Must teach (FreshMart, Stage 1) | SwiftShip Stage 3 |
|---|---|---|---|---|
| 4 | 1 | M16-L01 AI-assisted development for FreshMart | R18 story. What an assistant is and isn't. Flow `m16-l01-ai-change` (prompt → AI edit → review → tests → PR → approval → prod, spec §5 row). Compare `m16-l01-assistants` (Copilot in VS Code / Claude Code / Copilot in Fabric / MSSQL Copilot: where, what it sees, cost). Start `ai-plan.md` (which tool for what, which data it may see: dev only). No cloud change, no chat. | R19; its `ai-plan.md` |
| 4 | 1 | M16-L02 What can go wrong | The risks with FreshMart examples (a pasted connection string, the supplier note, an agent with `db_owner`, a wrong `GRANT`); Compare `m16-l02-what-the-assistant-sees`; write `ai-rules.md` (L02 stage); run `02-find-secrets.ps1` (expect 0). No chat. | SwiftShip repo |
| 5 | 2 | M16-L03 Turn on GitHub Copilot | AI4: sign up for Copilot Free on github.com, the two settings, VS Code extensions, sign in, status bar; one inline suggestion in a new **unsaved** `.sql` file from a FreshMart comment; **Esc** to refuse, **Tab** to accept; close without saving. Record the settings in `ai-plan.md`. 0 chat messages. | the same account; SwiftShip folder |
| 5 | 2 | M16-L04 Ask Copilot about FreshMart's code | Ask mode; attach `usp_place_order.sql` (`#file` or drag); ask "Explain what this procedure does, step by step"; switch model in the model picker and ask again; compare against the file (what is right, what is missing); start `ai-log.md`. ≤ 3 messages. | `usp_book_shipment.sql` |
| 6 | 3 | M16-L05 Copilot in Fabric (walkthrough) | AI5; Compare `m16-l05-copilot-places` (VS Code / SSMS / Fabric warehouse / notebooks). Record in `ai-plan.md` what it would need (F2). No change, no chat. | SwiftShip `ai-plan.md` |
| 6 | 3 | M16-L06 One instruction file | AI13: create `.github/copilot-instructions.md`; ask the L04 question again and open the answer's **References** (or Output → GitHub Copilot Chat) to see the file was sent; ask "Write a query for the revenue per store" and check it follows the rules. Commit. ≤ 2 messages. | SwiftShip rules |
| 7 | 4 | M16-L07 Instructions for one folder, and a prompt file | AI13: `sql-project.instructions.md` (via **Instructions & Rules → New instruction file** or by hand), `new-view.prompt.md`; check the instruction file is listed when a `.sql` file in `m05-source-db/` is open, and not for a Markdown file; don't run the prompt yet (L14 does). Commit. ≤ 2 messages. | SwiftShip |
| 7 | 4 | M16-L08 Agent mode: tools and approvals | Mode picker → Agent; the tools picker (turn off what this task doesn't need); ask "Build the database project and tell me if it passes"; the terminal tool asks: read the command (`dotnet build m05-source-db/fm_source.sqlproj`), **Allow once**; check `chat.tools.autoApprove` is off in Settings; note in `ai-log.md`. ≤ 2 messages. | `ss_source.sqlproj` |
| 8 | 5 | M16-L09 Connect Copilot to FreshMart's data API | AI7 L09. Paused check. 0 messages. | `ss-data-api` |
| 8 | 5 | M16-L10 Ask through MCP | AI7 L10; Compare `m16-l10-sql-ai-routes`. Paused check. ≤ 3 messages. | SwiftShip questions |
| 9 | 6 | M16-L11 Connect Copilot to the lakehouse | AI8; Compare `m16-l11-lakehouse-mcp`. ≤ 2 messages. | `ss-lakehouse` |
| 9 | 6 | M16-L12 A note that gives orders | AI9; Flow `m16-l12-injection-path` (note → assistant → tool request → you → Git). ≤ 2 messages. | `depot-note.md` |
| 10 | 7 | M16-L13 Review an AI draft | AI3: create `review-checklist.md`; read the draft line by line; find the six problems and two missing pieces (answers collapsed in Stage 2, not in Stage 1); record in `ai-log.md`. 0 messages. | `ai-draft-status-changes.sql` |
| 10 | 7 | M16-L14 Let the agent write the view and its test | AI2: branch `ai/price-changes`; run `/new-view` (the prompt file) in Agent mode; read each edit before **Keep**; review with the checklist and note what it missed in `ai-log.md`; replace with the reviewed files (titled blocks); `dotnet build`. No commit yet. ≤ 3 messages. | `ai/status-changes`, `v_status_changes` |
| 11 | 8 | M16-L15 Try the view in dev | `15-try-view.sql` in dev (read-only): rows look right; the count check equals `price_change_log` (an invariant, no number quoted). Commit on the branch. Paused check. 0 messages. | SwiftShip dev |
| 11 | 8 | M16-L16 Guardrails for AI-made changes | AI10; Compare `m16-l16-guardrails`. Commit on the same branch. 0 messages. | SwiftShip |
| 12 | 9 | M16-L17 Ship the AI-made change to test | Push; PR with the template's AI section filled in; `sql-ci` green; merge; `sql-cd` deploys to test and runs every test (the new `07-` test among them); read its log. 0 messages. | `ai/status-changes` |
| 12 | 9 | M16-L18 Release it to production | `release.yml` by hand; CheckProd; `prod` approval; integration tests (the view in `02-objects-exist.sql`); Paused checks for test and production; `ai-log.md` closes the entry (or "walkthrough only", CD16). 0 messages. | SwiftShip release |
| 13 | 10 | M16-L19 Claude Code | AI6 L19; Compare `m16-l19-copilot-vs-claude-code` (cost, where it runs, rules file, MCP file, approvals). Plan mode for the question. | SwiftShip folder |
| 13 | 10 | M16-L20 Claude Code: `CLAUDE.md`, permissions and MCP | AI6 L20; branch `ai/claude-setup`, PR, merge; with a plan: `/mcp` lists `fm-data-api`, a denied command is refused. | SwiftShip files |
| 14 | 11 | M16-L21 Review | Each R18 test line → the lesson that proved it (`ai-review.md`). The off-list: DAB not running, no MCP server running (**MCP: List Servers**), `chat.tools.autoApprove` off, public code Block, `02-find-secrets.ps1` prints 0, Paused checks for all three databases. What M16 leaves behind. | SwiftShip `ai-review.md` |

If a writer splits a lesson, renumber the later lessons, rubrics and samples in the same commit, and record a provisional ruling. The lessons most likely to run long:
- L03: an account page, two settings, an install and a sign-in
- L09: the `.gitignore` change, DAB start and the MCP start
- L14: agent edits, review and replacement
- L17: three sites and two waits
- L20: three files, a PR and the live check

### Task 15: Navigation and finish

- [ ] Add the sidebar entry `M16 — AI-assisted development` in `site/astro.config.mjs` and a start-here route step 17. In e2e `overview.spec.ts`, set the M16 count to 21 (or the final number), and move the "not written yet" check to the next unwritten module (in batch 1 if `verify` needs it, as Plan 16 P25). Update the M16 row's status text in `docs/exam-map/proposed-mapping.md` if it shows coverage.
- [ ] Update `docs/status/progress-data.js` after every task. Add real-run **Part M** to the todo list. Add L05 (Copilot in Fabric), L19–L20 (Claude plan) and the data agent MCP to the paid-tier list.
- [ ] Dispatch `branch-reviewer` (Opus, high) on the whole branch with the provisional rulings. Then run one fix wave (`implementer`) and its re-check (`task-reviewer`), and `E2E_PORT=4329 npm run verify` → exit 0.
- [ ] Write the execution record (below), including the counted chat messages per lesson. Then update the CLAUDE.md status and write `docs/handoff/<date>-after-plan-17.md` with the **Part M watch list**:
  - **Copilot:** Free plan sign-up and current limits; the two github.com settings' labels; the VS Code extension names (one or two); the mode picker labels; the tools picker; **Allow once**; **Instructions & Rules**; the References list; prompt file front matter; `applyTo` with two globs
  - **MCP:** `.vscode/mcp.json` with `.gitignore` exception; **MCP: List Servers**; DAB 2.x tool names over HTTP as `anonymous`; the Fabric Data Warehouse MCP item id (lakehouse vs SQL analytics endpoint) and its sign-in prompt
  - **Fabric:** whether Copilot appears on the trial (AI5)
  - **Injection:** what Agent mode did with the note (record only)
  - **Claude Code:** install route, sign-in, `/model`, plan mode, permission rule syntax, `.mcp.json` HTTP server
  - **Time fit** of L03, L09, L14, L17, L20; the real chat-message counts
  - every label listed as unconfirmed in a lesson's Stage 4

  Also update the Git journal and memory (project status; the paid-tier map).
- [ ] Push the branch and open the PR. Print the NEXT SESSION block (the owner merges; then the owner chooses what comes next: the real run, the language tracks M20–M24, or v1 hosting). After the merge the owner runs `git -C "D:\claude_code\learning_module" pull` (never `git switch main`).

## Rulings made during execution (owner can override)

(The run session records provisional rulings P1, P2, … here; the branch review confirms or changes each. These override the text above.)

## Execution record

(Filled in by the run session at the end.)
