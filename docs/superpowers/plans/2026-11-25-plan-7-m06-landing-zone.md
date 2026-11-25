# Plan 7 — M06 ADLS Gen2 Landing Zone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship module M06. The learner creates an ADLS Gen2 storage account for FreshMart and lands the partner files in it: supplier price lists (CSV) and promotions (JSON). Signing in uses Microsoft Entra only, the raw files are kept exactly as received, and the SwiftShip twin is built on their own. M06 has **4 lessons** and teaches **0 exam skills** (owner decision). It also delivers the owner's **optional online check**: `python check.py M06 --online`, which signs in through the Azure CLI.

**Architecture:** Three code tasks come first:
1. `check.py` gets an optional, read-only `azure_cli` check type.
2. PowerShell lesson code becomes tested code, like SQL.
3. The online checks are added to the Azure lessons that already exist.

After that, the content pipeline is the same as Plan 6 (lesson-author → lesson-reviewer → verify → commit). One difference: lesson-author now runs its own fast checks (owner decision, 2026-11-25).

**Tech Stack:**
- Azure CLI: `az storage account`, `az storage fs`, `az role assignment`
- ADLS Gen2: a StorageV2 account with a hierarchical namespace
- Azure RBAC data roles
- Windows PowerShell 5.1 scripts
- Python stdlib (`check.py`)
- Vitest and Playwright

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md`:
- §5.1: the landing files of both companies
- §5.2: lesson anatomy
- §5.4: M06
- §5.6: evaluation, amended by Task 1

Also read:
- `CLAUDE.md`
- `docs/context/content-authoring-guide.md` (the S24 time rule)
- the requirement packs: FreshMart R5–R7 and N5; SwiftShip R6–R8 and N5
- the `coverage.yml` notes on DP-600:2.1.2 and DP-700:2.2.3
- `docs/handoff/2026-11-25-after-plan-6.md` → "Your answers"

## Global Constraints

- **Learning rules.** Every lesson obeys the CLAUDE.md learning rules and authoring guide §9a:
  - a TL;DR, and one action per step
  - "You should now see:" in every `<Step>`
  - Stage 3 inside `<SwiftShip>`, with cleanup first
  - Stage 4 ends with the "Checked against docs only. Not run on a real laptop." label
- **Time (S24).** Stage 1 + Stage 2 must fit 25 minutes or less. The SwiftShip turn is stated on its own line: "Your SwiftShip turn: about N more minutes."
- **Name tokens only.** Use `{{STORAGE}}`, `{{RG}}`, `{{REGION}}`, `{{ENV}}`, `{{REPO}}`. Never write a literal storage-account name.
- **No secrets.** Data commands always use `--auth-mode login`. Never use account keys, SAS tokens or connection strings, in lessons, scripts or rubrics.
- **Money.** A storage account is **not free**. For these few KB the cost is far below ₹1 a month. `costNote` says this plainly and says the account stays for M07. Budgets alert; they don't stop spending.
- **Exams.** M06 lessons have no exam tags. **M06-L01 and M06-L04 show a highlighted aside:** M06's storage is what the M07 shortcut skills point at (DP-600 2.1.2 and DP-700 2.2.3; owner decision).
- **Rubrics.** Rubric text is ASCII. Hints never list answer items. `section` starts with the lesson id. SwiftShip answers live only in `evaluation/reference/swiftship/`.
- **Branch.** Use `feat/m06-landing-zone` in the main checkout (no worktree). Ship it through a pull request with a green `verify`; the owner clicks Merge.

## Rulings made while writing this plan (owner can override)

- **T1 Four lessons:**
  - L01: what a landing zone is, and creating the storage account
  - L02: Entra access with a data role, plus the `landing` file system and soft delete
  - L03: landing the files with a script that never overwrites
  - L04: protecting and checking the raw files: restore after a delete, least-privilege reader, cost, and why there is no firewall
- **T2 Layout.**
  - One file system (container) per company, called `landing`.
  - Paths follow `<source folder>/<yyyy>/<mm>/<file name as received>`, for example `supplier_price_lists/2026/11/price_list_SUP-A_2026-11.csv`. The source folder names come from `site/public/datasets/<company>/landing/`.
- **T3 Account settings.**
  - StorageV2, `Standard_LRS`, Hot tier.
  - `--enable-hierarchical-namespace true` (shown as `--hns true` only if the docs say it is an alias).
  - `--min-tls-version TLS1_2`, `--allow-blob-public-access false`, `--allow-shared-key-access false`.
  - **Public network access stays on, with no storage firewall.** Fabric's trusted workspace access needs a paid F SKU, not the trial, so a firewall would break the M07 shortcut. Stage 4 explains this, and M13 comes back to it.
- **T4 Access.** Being Owner does not give access to data. The learner assigns themselves **Storage Blob Data Contributor** at the storage-account scope. L02 explains the control plane and data plane, and that a new role can take a few minutes to work. L04 shows **Storage Blob Data Reader** as the least-privilege role for anyone who only reads.
- **T5 Raw files stay as received (FreshMart R7, SwiftShip R8).**
  - Blob versioning is not supported on accounts with a hierarchical namespace.
  - So the raw files are protected by uploads without `--overwrite`, which fail if the file exists. L03 shows that failure on purpose.
  - Blob and container soft delete for 7 days protect against deletes. On these accounts soft delete does not cover overwrites, which is why the no-overwrite rule matters.
- **T6 The SQL → ADLS copy** in the architecture diagram (step 2) belongs to M07's pipeline plan. M06 lands only the partner files.
- **T7 Tested PowerShell.** A fenced `powershell` block with `title="m06-landing-zone/<file>"` must equal `evaluation/reference/freshmart/m06-landing-zone/<file>`, the same rule as S9 for SQL. Each reference `.ps1` must parse without errors.
- **T8 The online check (owner decision 4).**
  - `check.py` runs `azure_cli` checks **only** with `--online`. Otherwise they show as SKIPPED with a one-line reason.
  - The checks are read-only by an allow-list. The learner signs in with `az login` themselves.
  - Plain `python check.py Mxx` stays offline and is the default.
- **T9 Real run.** The owner's real run gets a **Part C**: M06-L01–L04, after Part A. Until then the lessons keep the docs-only label.

## Review Focus

- **An online check that changes Azure.** The schema and `check.py` both reject any `azure_cli` check whose verb is not `show`, `list`, `exists` or `get`, and any check that passes `--account-key`, `--sas-token`, `--connection-string` or `--auth-mode key`. Tests are in Task 1.
- **Online checks run without `az login`, or without the Azure CLI.** The result is a FAIL with a plain reason ("Azure CLI not found" / "not signed in: run az login"), not a crash. A rubric whose only checks are online, run without `--online`, prints "online checks skipped" and not the "get the latest check.py" message. Tests are in Task 1.
- **Re-running the landing script after a partial upload.** A file that already exists makes `az storage fs file upload` fail. The script must report that file and carry on with the rest, not stop the whole run. The lesson's "Something went wrong?" covers it. The reference script and its parse test are in Task 2. The lesson text and the troubleshooting entry are in Task 7.
- **A role assignment that hasn't taken effect yet.** The first upload gives "AuthorizationPermissionMismatch". L02's troubleshooting says to wait a few minutes and retry, and the online check's hint says the same (Tasks 6 and 4).
- **A learner with different names or region.** Lessons use tokens only. The hard-coded-name content rule from Plan 6 is extended to storage names (`st` + project patterns) in M06 files (Task 2).

---

### Task 1: The optional online check in check.py

Model: Sonnet 5.5 implementer.

**Files:**
- Modify `learner-template/check.py`, `site/src/lib/rubric-schema.ts`, `learner-template/README.md`, and `docs/superpowers/specs/2026-11-16-learning-platform-design.md` §5.6 (add: "Optional `--online` mode (owner decision 2026-11-25): read-only Azure CLI checks, run only when the learner asks").
- Tests: `site/tests/unit/check-py.test.ts`, `site/tests/unit/rubrics.test.ts`.

**Interfaces — Produces:**
- Rubric check `{ type: 'azure_cli', args: string[], query: string, expect: string | number | boolean, timeoutSeconds?: number }`, plus the common fields (`id`, `label`, `hint`, `section`).
  - `args` is the part after `az`. It may contain name tokens, which are filled like `path`.
  - `timeoutSeconds` is 5–300, default 60.
- check.py flag: `--online`.

- [ ] **Step 1: Failing tests.** Use a fake `az` script placed first on `PATH`, in the same style as the existing fake-command tests. On Windows the fake is `az.cmd`, because `shutil.which` looks for that; on Linux it is an executable `az`.
  - With `--online`, an `azure_cli` check prints PASS when the fake prints JSON `true` and `expect: true`.
  - It prints FAIL with "expected true, got false" when the fake prints `false`.
  - check.py calls `az <args> --query <query> -o json`; the fake records its argv, and the test asserts it.
  - Without `--online`, the check prints `[SKIPPED]` with "online check: run python check.py <lesson> --online after az login". If the rubric has only online checks, the summary line says "online checks skipped" and does not say "get the latest check.py".
  - `az` missing from `PATH` gives FAIL "Azure CLI not found (install it in M01)".
  - A fake that exits 1 with "Please run 'az login'" on stderr gives FAIL "not signed in: run az login".
  - Any other non-zero exit gives FAIL with the first line of stderr.
  - In `rubrics.test.ts`, the schema rejects `args: ['storage','account','delete',…]`, `['storage','fs','file','upload',…]`, any args containing `--account-key`, `--sas-token`, `--connection-string`, or the pair `--auth-mode` `key`, and `timeoutSeconds: 1000`. It accepts `['storage','account','show','--name','{{STORAGE}}','--resource-group','{{RG}}']`.
- [ ] **Step 2: Run and see them fail.** `cd site && npx vitest run tests/unit/check-py.test.ts tests/unit/rubrics.test.ts`.
- [ ] **Step 3: Implement.**
  - The verb is the last argument before the first `--flag`. It must be in `{show, list, exists, get}`, and the forbidden flags above are rejected. Enforce both in the zod schema and again in `check.py` (`AZURE_READ_VERBS`), because `rubrics.json` could be edited by hand.
  - Find `az` with `shutil.which("az")` (on Windows this finds `az.cmd`) and reuse `run_limited`.
  - Compare the parsed JSON with `expect` using `==` after `json.loads`.
  - Count SKIPPED online checks separately from the existing skipped count.
- [ ] **Step 4: Pass, then run** `npm run build:rubrics && npm run check:rubrics` and the two test files. Commit `feat(check): optional read-only --online Azure CLI checks`.

### Task 2: Tested PowerShell, reference scripts, map node, name rule

Model: Sonnet 5.5 implementer.

**Files:**
- Create:
  - `evaluation/reference/freshmart/m06-landing-zone/land-files.ps1`
  - `evaluation/reference/swiftship/m06-landing-zone/land-files.ps1`
  - `site/tests/unit/powershell-scripts.test.ts`
- Modify:
  - `site/tests/unit/lesson-code-sync.test.ts`, so it also covers `powershell` blocks in `modules/m06-*`
  - `site/tests/unit/no-reference-leak.test.ts`, so it also guards SwiftShip `.ps1` lines
  - `site/scripts/check-content.mjs` and its test (storage-name rule)
  - `site/src/data/platform-map.yaml` (link M06 to the existing `adls` node, the same way M04/M05 link to theirs)

**Interfaces — Produces:**
- `land-files.ps1` takes the parameters `-StorageAccount <string>` and `-SourceFolder <string>`. The source folder is the downloaded `landing` folder.
- For each file under `<SourceFolder>/<source>/`, it runs `az storage fs file upload --file-system landing --path "<source>/<yyyy>/<mm>/<name>" --source <file> --account-name $StorageAccount --auth-mode login`. It never passes `--overwrite`.
- `yyyy` and `mm` come from the file name's `YYYY-MM` part (every landing file has one).
- When an upload fails, the script prints `SKIPPED <path>: already landed` if the error says the path exists, or `FAILED <path>: <first error line>` otherwise, and moves on. At the end it prints `Landed N, skipped M, failed K` and exits 1 if K > 0.
- The SwiftShip script is the same logic. It is in the reference so the good sample can contain it.

- [ ] **Step 1: Failing tests.**
  - The sync test fails when a titled `powershell` block in an M06 lesson differs from its reference file, and passes when it matches. Test this with a fixture, the same as the SQL tests.
  - `powershell-scripts.test.ts` parses every `evaluation/reference/**/*.ps1` with `pwsh -NoProfile -Command "[System.Management.Automation.Language.Parser]::ParseFile(...)"`, falling back to `powershell.exe` on Windows, and expects zero errors. It is skipped with a clear message when neither exists. The GitHub `ubuntu-latest` runner has `pwsh`.
  - In a second test, the script is run against a fake `az` on `PATH` that fails for one path with "The specified path already exists". The output contains `SKIPPED` for that path, `Landed 3, skipped 1, failed 0`, and the exit code is 0.
  - The content check flags a literal `stfm` + letters, or `stss` + letters, in an M06 lesson file.
- [ ] **Step 2: See them fail, implement, see them pass.**
- [ ] **Step 3:** Run `cd site && npx vitest run` → all pass. Commit `feat(test): tested PowerShell lesson code; M06 reference scripts; storage name rule`.

### Task 3: Online checks for the Azure lessons that already exist

Model: Sonnet 5.5 implementer. Before adding each check, confirm every property name with `az <command> --help` or Learn. Drop a check you cannot confirm and say so in the report.

**Files:**
- Modify `evaluation/rubrics/M04-L03.yml`, `M05-L02.yml` and `M05-L03.yml`.
- Modify the Stage 3 "check your work" step of the matching three lessons: add one optional line, `python check.py <lesson> --online` after `az login`, and what it checks.
- Also modify the M00 lesson that explains evaluation, if it says check.py is offline-only: one sentence.

**Checks to add** (the lessons' tokens resolve to SwiftShip names in the learner's `ss` repo):
- M04-L03: the resource group has at least one budget. The query checks that `az consumption budget list --resource-group {{RG}}` returns `length(@) > \`0\``, and the check expects `true`.
- M05-L02:
  - `az sql db show` gives `useFreeLimit` = `true`
  - `freeLimitExhaustionBehavior` = `"AutoPause"`
  - `az sql server ad-only-auth get` gives `azureAdOnlyAuthentication` = `true`
- M05-L03: no firewall rule ends at `255.255.255.255` (`az sql server firewall-rule list`, `length([?endIpAddress=='255.255.255.255'])` = `0`).

- [ ] **Step 1:** Add the checks. Each hint says what to fix in the portal, without giving answers away. Run `npm run build:rubrics && npm run check:rubrics && npm run check:content`, then `npx vitest run tests/unit/samples.test.ts tests/unit/rubrics.test.ts`. The good sample still passes offline, and online checks are SKIPPED.
- [ ] **Step 2:** Run `lesson-reviewer` on the three changed lessons (diff only). Commit `feat(eval): optional online checks for M04-L03, M05-L02, M05-L03`.

### Task 4: M06 rubrics and samples

Model: Sonnet 5.5 implementer. As in Task 3, confirm every command flag and property name with `az <command> --help` or Learn, and drop a check you cannot confirm.

**Files:**
- Create `evaluation/rubrics/M06-L01.yml` … `M06-L04.yml`.
- Modify the good/broken sample generator and `site/tests/unit/samples.test.ts` (add the 4 ids).
- Add `evaluation/reference/swiftship/m06-landing-zone/landing-plan.md`.

**Checks:**

| Lesson | Offline checks | Online checks |
|---|---|---|
| L01 | `m06-landing-zone/landing-plan.md` exists | `az storage account show --name {{STORAGE}} --resource-group {{RG}}`: `isHnsEnabled` = `true`, `allowSharedKeyAccess` = `false`, `allowBlobPublicAccess` = `false`, `minimumTlsVersion` = `"TLS1_2"` |
| L02 | none (`checks` may hold online checks only) | `az storage fs exists --name landing --account-name {{STORAGE}} --auth-mode login`: `exists` = `true`. `az storage account blob-service-properties show`: `deleteRetentionPolicy.enabled` = `true`, `containerDeleteRetentionPolicy.enabled` = `true` |
| L03 | `m06-landing-zone/land-files.ps1` exists | `az storage fs file list --file-system landing --path rate_cards --recursive true --account-name {{STORAGE}} --auth-mode login`: `length([?!isDirectory])` = `3`. The same for `fuel_surcharges` = `1` |
| L04 | none | none: everything is SelfCheck (a restored file, who has the Reader role, the cost line) |

The hint for an online data check that fails with a permission error says: "Give your new role a few minutes, then run it again."

- [ ] **Step 1:** Write the rubrics, then run `npm run build:rubrics`.
- [ ] **Step 2:** Extend the generator so the good sample contains the SwiftShip `landing-plan.md` and `land-files.ps1`, and the broken sample lacks `land-files.ps1`.
- [ ] **Step 3:** Run `npx vitest run tests/unit/samples.test.ts tests/unit/rubrics.test.ts` → pass. The good sample passes `check.py M06` offline and the broken one fails L03. Commit `feat(eval): rubrics for M06 with online checks; samples`.

## Lesson tasks (5–8)

Each lesson task follows the same steps:
1. lesson-author writes the lesson. It adds glossary terms, fills rubric `section`s and sets `exams: []`.
2. lesson-author runs its own fast checks.
3. The controller runs `npm run build:rubrics && npm run check:content && npm run check:coverage`.
4. lesson-reviewer gives a PASS (fix rounds until it does).
5. `E2E_PORT=4329 npm run verify` → exit 0.
6. Commit `docs(lesson): <lessonId> <title>`.

Frontmatter: `lastVerified: 2026-11-25`. Stage 4 carries the docs-only label. Every lesson ends Stage 1 with what is now in Azure and what it costs. The shared writer brief is `.superpowers/sdd/2026-11-24-plan-6-m04-m05/lesson-common-brief.md`, including its "Lessons learned" (Flow labels ≤ 16 characters, no `"` inside component attributes). Copy it to `.superpowers/sdd/2026-11-25-plan-7-m06/` with an M06 section. Model: `lesson-author` and `lesson-reviewer` (Sonnet 5.5).

| Task | Lesson | Must teach (FreshMart, Stage 1) | SwiftShip Stage 3 (own `{{STORAGE}}` in own `{{RG}}`) |
|---|---|---|---|
| 5 | M06-L01 A landing zone and your storage account | What a landing zone is, tied to R7 (the raw copy keeps its mistakes). Blob storage vs ADLS Gen2, the hierarchical namespace, and the DFS endpoint (Flow: file → landing → M07 shortcut). `az storage account create` with T3's settings, then `az storage account show --query` to see them. Write `m06-landing-zone/landing-plan.md` (account, file system, folder rule from T2, who may write and who may read). **Exam aside.** | Own account, the same settings, own `landing-plan.md` |
| 6 | M06-L02 Access with your Entra account | Control plane vs data plane (Compare: Owner vs Storage Blob Data Contributor). `az role assignment create` for yourself at the storage-account scope (signed-in user id via `az ad signed-in-user show`). Wait for it, then `az storage fs create --name landing --auth-mode login`. Blob and container soft delete for 7 days. Troubleshoot `AuthorizationPermissionMismatch`. | Own role, file system and soft delete |
| 7 | M06-L03 Landing the files without overwriting | Download the landing files from the site. The folder rule. `land-files.ps1` (titled block = reference). Run it, list with `az storage fs file list`, run it again and see `skipped 4`: that is the raw copy being protected (T5). Commit the script to `{{REPO}}`. | Land 3 rate cards + 1 fuel-surcharge file with own script |
| 8 | M06-L04 Protecting and checking the raw files | Delete one file on purpose, list deleted paths, restore it (soft-delete CLI commands from Learn). Least privilege: who gets Reader (M07's Fabric sign-in). Why there is no firewall yet (T3, read-only). Cost check in Cost Management for `{{RG}}`. **Exam aside**, ending the module: what M07 builds on this. | Restore one deleted rate card; self-check answers |

Task 8 also adds `site/tests/unit/m06-exam-note.test.ts`. It checks that M06-L01 and M06-L04 each contain a Starlight aside (`:::note` or `:::tip`) mentioning `DP-600` `2.1.2`, `DP-700` `2.2.3` and `M07`. Write the test first and watch it fail on L04 before writing L04's aside.

### Task 9: Overview pages and finish

- [ ] Sidebar entry 'M06 — ADLS Gen2 landing zone' in `site/astro.config.mjs`, a route step in `start-here/index.mdx`, the module index, and the e2e `overview.spec.ts` count for M06 = 4.
- [ ] `docs/status/progress-data.js` updated after every task (CLAUDE.md rule). Add **Task 16 Part C** (M06-L01–L04) to the owner-run todo.
- [ ] Opus whole-branch review, one fix wave, then `E2E_PORT=4329 npm run verify` → exit 0.
- [ ] Append the execution record here. Also update:
  - CLAUDE.md "Current status" and conventions (`--online`, tested PowerShell)
  - the handoff note
  - the Git journal
  - memory
- [ ] Push `feat/m06-landing-zone` and open the pull request. The owner merges it once `verify` is green. Then `git switch main && git pull` and `git branch -d feat/m06-landing-zone`.

## Rulings made during execution (owner can override)

- **T10 Online exit code.** A run where online checks are only SKIPPED and nothing fails exits 0. Skipping an optional check is not a failure.
- **T11 Guard hardening.**
  - `azure_cli` accepts only an exact allow-list of 8 read commands: storage account show, storage account blob-service-properties show, storage fs exists, storage fs file list, sql db show, sql server ad-only-auth get, sql server firewall-rule list, consumption budget list.
  - A secret-word deny-list is a second layer.
  - These flags are refused: key, SAS and connection-string flags, `--auth-mode key`, `--query`, `-o`/`--output`, `--debug`, `--verbose`.
  - The characters `& | ^ % < > "` are refused in args and queries.
  - Filled names must match `^[A-Za-z0-9._-]+$`.
  - On Windows every argument is double-quoted, because the real `az.cmd` runs inside an `IF (...)` block and an unquoted `)` breaks it.
- **T12 Rubric queries** avoid those characters, so "more than zero" is written `length(@) != \`0\``.
- **T13 `--overwrite false` is explicit** in `land-files.ps1`. The CLI reference states no default. The script treats the real message "existing non-empty file" (and "already exists") as SKIPPED.
- **T14 Online checks use SwiftShip names.** check.py fills `azure_cli` args with SwiftShip-scope names (the same as the site's `<SwiftShip>`). `path` tokens keep FreshMart scope. A taken SwiftShip name is set with `SS_STORAGE`, `SS_SQL_SERVER` and similar keys in `learner.config.yml`. A site-side SwiftShip override is deferred.
- **T15 M06-L03 commit step.** The commit of the landing script happens in Stage 3 (SwiftShip) only, to keep Stage 1 + 2 at 25 minutes. The execution policy (RemoteSigned for CurrentUser) is a numbered step before the first run.
- **T16 One verify for all four lessons.** The four lessons were written two at a time, and `verify` ran once after all of them passed review, then once again after the fix wave.

## Execution record (2026-11-25)

- **Built:**
  - `check.py --online` (read-only, opt-in), with online checks in M04-L03, M05-L02, M05-L03 and M06-L01–L03.
  - Tested PowerShell lesson code: a sync test, a parse test, and a run test against a fake `az`.
  - Four M06 lessons, each with a lesson-reviewer PASS.
  - 14 glossary terms and an exam-aside test.
  - The M06 sidebar entry and start-here step.
- **Reviews:**
  - Each task had a spec-and-quality review, with fix rounds.
  - The Opus whole-branch review found 3 Critical issues (SwiftShip names, the real CLI message, Windows quoting) and 6 Important ones. All were fixed in one wave.
  - `verify` was green: 409 unit tests, the build, 75 browser tests.
- **To confirm in the owner's real run (Part C, M06-L01–L04):**
  - the `az storage fs create` / `file delete` / `undelete-path` output shapes
  - the `deletionId` key
  - the `isDirectory` and `exists` output keys
  - `blob-service-properties update` on an account with a hierarchical namespace
  - the "existing non-empty file" message
  - `az consumption budget list --resource-group` (preview), for M04-L03
- **Deferred minor fixes** (`check.py` uses `re.match` with `$`, so use `fullmatch`; the plan text at T8 still describes the old verb rule, now replaced by the T11 allow-list):
  - "1 online checks skipped" grammar
  - case-insensitive az-login match
  - abbreviated-flag prefixes
  - the yyyy-mm regex anchor
  - pwsh/ps1 fence aliases, and an orphan check for `.ps1` files
  - the M05-L03 firewall hint wording
  - rubric tests that assert ids and expect values
  - the M05 step-B output header
  - `stssdev` in `build-samples.mjs`
  - a site-side SwiftShip name override
