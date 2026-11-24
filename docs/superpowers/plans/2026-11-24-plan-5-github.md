# Plan 5 — GitHub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The repo lives in a **private** GitHub repository, and every change reaches `main` through a pull request whose GitHub Actions run of `npm run verify` is green. The owner does each sign-in and approval and learns each step.

**Architecture:** Follow the M02-L04 lesson's route exactly (create the repo on github.com, `git remote add`, `git push -u`, sign in through Git Credential Manager), so the owner also tests that lesson for real. One workflow file `.github/workflows/verify.yml` runs the existing `npm run verify` on Ubuntu. It arrives through the first pull request, so the owner sees Actions check a PR before merging it.

**Tech Stack:** Git 2.50 + Git Credential Manager (ships with Git for Windows), GitHub (Free plan, private repo), GitHub Actions (`ubuntu-latest`, Node 24, Python 3.11, Playwright Chromium), GitHub CLI `gh` (installed in Task 3 so Claude can read check results), Vitest + `yaml` for the workflow test.

**Spec:** `docs/superpowers/specs/2026-11-16-learning-platform-design.md` §7 item 6 ("local folder → git init → commits → GitHub repo → push → branch + pull request → GitHub Actions running the build and tests"; "The owner does every sign-in and approval step; Claude explains and runs the Git commands. The GitHub repo is **private** during v0"). Also `CLAUDE.md` and `site/src/content/docs/modules/m02-git/l04-github-and-pull-requests.mdx`.

## Global Constraints

- The repo stays **private**. Making it public, changing repo settings, or inviting anyone happens only when the owner says so.
- The owner types every password, two-factor code and sign-in. Claude never handles a token or password, and never asks for one in chat.
- Before every Git or GitHub command, explain in 1–2 plain sentences what it does and why. Log each new command in `docs/git-journal.md`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Name files in `git add`; never `git add .`.
- No secrets in the repo. `.env` and `*.env` stay ignored.
- Never force-push (`--force`), never rewrite pushed history.

## Rulings made while writing this plan (owner can override)

- **G1 Lesson route, not the CLI, for repo creation.** Same steps as M02-L04, so the owner checks the lesson against real screens. `gh` is installed later only so Claude can read check results.
- **G2 Ubuntu runner.** Cheapest and fastest. Private repos get 2,000 free Actions minutes a month on GitHub Free, and Windows minutes count double. Linux also proves `check.py` works off Windows (spec §5.6).
- **G3 No branch protection in v0.** GitHub Free does not enforce branch protection or rulesets on **private** repos. We keep the PR-only habit by process. At v1 (public repo) we add a ruleset: PR required, `verify` check required. This is a to-do in the progress page.
- **G4 Commit email.** Existing commits carry the email set in `git config`. On a private repo that is harmless. Before the first push the owner checks GitHub → Settings → Emails. If "Block command line pushes that expose my email" is on, the push is refused: the owner either turns that option off for now or tells Claude to stop. From Task 2 on, this repo's commits use the owner's GitHub no-reply address (`git config user.email` in this repo only). Whether to rewrite old history before v1 goes public is a v1 decision.
- **G5 After this plan, every plan branch is pushed and merged through a PR** with a green `verify`, instead of a local `git merge --no-ff`. The PR merge button "Create a merge commit" makes the same kind of merge commit. CLAUDE.md is updated to say so.
- **G6 Host decided:** Azure Static Web Apps Free (owner, 2026-11-24). Fabric Apps (Rayfin SDK) was checked the same day: Microsoft Learn still lists it under "Features currently in preview", it needs a Fabric capacity, and deployed apps allow Entra (Fabric SSO) sign-in only. So it cannot host the free public site. It may become an optional later lesson. Recorded in spec "Decided before v1".

## Review Focus

- **Linux-only failures in CI** (case-sensitive paths, `python` vs `python3`, line endings): the workflow test pins the setup; Task 3 fixes whatever the first run finds, on the PR branch.
- **Push refused for exposing the email** (GitHub email privacy setting): G4 check happens before the first push (Task 2 Step 1).
- **Signing in to the wrong GitHub account** in the browser pop-up: Task 2 Step 5 checks `origin` and the account name shown on the repo page.
- **A secret already in history:** Task 1 Step 1 scans every commit before anything leaves the laptop.
- **Playwright browsers missing on the runner:** the workflow test asserts the `npx playwright install --with-deps chromium` step.

---

### Task 1: Pre-push checks, root README, CI workflow (local only)

Model: Sonnet 5.5 implementer. Nothing leaves the laptop.

**Files:**
- Create: `.github/workflows/verify.yml`, `README.md` (repo root), `site/tests/unit/ci-workflow.test.ts`
- Modify: `CLAUDE.md` (repo layout: add `.github/workflows/`)

**Interfaces:**
- Produces: workflow named `verify` with one job `verify`. That job name is the check the owner sees on PRs, and the v1 ruleset will require it (G3).

- [ ] **Step 1: Secret and size scan of the whole history.** Run from the repo root:
  `git grep -nIE "(AccountKey=|SharedAccessSignature|ghp_[A-Za-z0-9]{20}|github_pat_|sk-[A-Za-z0-9]{20}|-----BEGIN [A-Z ]*PRIVATE KEY|password\s*[:=]\s*\S{6,})" $(git rev-list --all) -- . ":!*.lock" ":!package-lock.json"`
  and `git rev-list --objects --all | git cat-file --batch-check="%(objecttype) %(objectsize) %(rest)" | sort -k2 -n -r | head -10`.
  Expected: no secret matches (lesson text that *warns* about passwords is fine; list each hit with file and verdict). No file over 5 MB. Report the results to the controller. If a real secret is found, STOP and report: that needs the owner.
- [ ] **Step 2: Switch to a new branch** `git switch -c feat/ci` (cut from `main`).
- [ ] **Step 3: Write the failing test** `site/tests/unit/ci-workflow.test.ts`. It reads `../.github/workflows/verify.yml` with `yaml` and asserts:
  - `name === 'verify'`; `on` has `pull_request.branches` containing `main`, `push.branches` containing `main`, and `workflow_dispatch`.
  - `jobs.verify['runs-on'] === 'ubuntu-latest'` and `jobs.verify.defaults.run['working-directory'] === 'site'`.
  - a step `uses` starting `actions/checkout@` with `with['fetch-depth'] === 0`; `actions/setup-node@` with `node-version` `'24'`, `cache: 'npm'` and `cache-dependency-path: 'site/package-lock.json'`; `actions/setup-python@` with `python-version` `'3.11'`.
  - `run` steps in this order: `npm ci`, `npx playwright install --with-deps chromium`, `npm run verify`.
  - `permissions` is `{ contents: 'read' }` (least access).
  - The file contains no `secrets.` reference.
- [ ] **Step 4: Run it to see it fail.** `cd site && npx vitest run tests/unit/ci-workflow.test.ts` → FAIL (file not found).
- [ ] **Step 5: Write `.github/workflows/verify.yml`** to satisfy the test, using the current major tags of the three actions (check with `npm view` or the actions' release pages; record the versions in the commit message). Add `concurrency: { group: verify-${{ github.ref }}, cancel-in-progress: true }` and `timeout-minutes: 30`. Add a top comment: "Runs the same checks as `npm run verify` on every pull request to main."
- [ ] **Step 6: Run the test to see it pass**, then `cd site && E2E_PORT=4329 npm run verify` → exit 0.
- [ ] **Step 7: Write `README.md`** at the repo root, at most 25 lines: what the project is (one paragraph), "Run it locally" (`cd site`, `npm install`, `npm run dev`), where things live (CLAUDE.md, docs/, site/, evaluation/, learner-template/), "Status: private v0, not yet public". No licence line yet (v1 decision).
- [ ] **Step 8: Commit** on `feat/ci`: `git add .github/workflows/verify.yml site/tests/unit/ci-workflow.test.ts README.md CLAUDE.md` then `git commit -m "ci: run npm run verify on pull requests; repo README"`. Do **not** merge into `main` (it arrives through the PR in Task 3).

### Task 2: Create the private repo and push `main`

Model: main session (Opus 5.5) explains and runs Git; the owner does every click and sign-in.

- [ ] **Step 1 (owner): Email setting (G4).** On github.com → Settings → Emails: note whether "Keep my email addresses private" and "Block command line pushes that expose my email" are on, and copy the no-reply address shown there. Tell Claude which options are on.
- [ ] **Step 2 (owner): Create the repository** exactly as M02-L04 steps 1–3: **Private**, no README, no .gitignore, no licence. Suggested name: `de-learning-platform` (owner may pick another). Paste the HTTPS address into chat (an address, not a secret).
- [ ] **Step 3: Use the no-reply email in this repo from now on:** `git config user.email "<no-reply address>"` (repo-local, not `--global`). Explain: "only this repo, only new commits".
- [ ] **Step 4: Link and check:** `git remote add origin <address>` then `git remote -v` → two `origin` lines with the address.
- [ ] **Step 5: First push:** `git push -u origin main`. The owner signs in through the Git Credential Manager browser window. Expected: "branch 'main' set up to track 'origin/main'". The owner refreshes the repo page and confirms the account name and that `CLAUDE.md` and `site/` are there.
- [ ] **Step 6: Record real outputs.** Save the exact terminal text of Steps 4–5 to `.superpowers/sdd/plan-5/real-outputs.md` (git-ignored) for Task 4.

### Task 3: First pull request with Actions

Model: main session explains and runs Git; owner clicks on GitHub; a Sonnet 5.5 implementer fixes CI failures if any (one per distinct failure); Haiku `site-tester` re-runs `verify` locally after each fix.

- [ ] **Step 1: Install the GitHub CLI** (G1): `winget install --id GitHub.cli -e`. The owner then runs `gh auth login` in their own terminal (GitHub.com → HTTPS → browser sign-in). Check: `gh auth status` shows the owner's account. If the owner declines, the owner reads check results from the PR page instead.
- [ ] **Step 2: Push the branch:** `git push -u origin feat/ci`.
- [ ] **Step 3 (owner): Open the PR** with **Compare & pull request** (M02-L04 steps 14–15). Title: "CI: run verify on pull requests". Body: why (the "why" lines). Expected: a "verify" check appears and starts running.
- [ ] **Step 4: Read the result:** `gh pr checks <number> --watch` (or the owner reads the PR page). Expected: `verify` pass. If it fails: read the log (`gh run view --log-failed`), apply superpowers:systematic-debugging, fix on `feat/ci`, commit, `git push`, and repeat until green. Each fix commit says what Linux showed that Windows did not.
- [ ] **Step 5 (owner): Merge on GitHub** with **Create a merge commit**, then **Delete branch** (M02-L04 steps 17–19).
- [ ] **Step 6: Bring it home:** `git switch main`, `git pull`, `git branch -d feat/ci`. Then `git log --oneline --graph -5` shows "Merge pull request #1 from …/feat/ci".

### Task 4: Lesson truth check, docs and the new way of working

Model: main session for docs and journal; `lesson-author` (Sonnet 5.5) for any M02-L04 wording fix, then `lesson-reviewer` (Sonnet 5.5) PASS.

- [ ] **Step 1: Compare real outputs with M02-L04.** For every quoted terminal line and button label in M02-L04 Stage 1 that Tasks 2–3 met, mark it "matches" or "differs" in the execution record. For each "differs", lesson-author updates the lesson and sets `lastVerified: <today>`; lesson-reviewer PASS.
- [ ] **Step 2: Docs.** On a branch `docs/after-plan-5`:
  - `docs/git-journal.md`: entries for `git remote add`, `git remote -v`, `git push -u`, Git Credential Manager sign-in, the PR and its check, `git pull`, repo-local `git config user.email`, `gh pr checks`.
  - Spec "Decided before v1": host = Azure Static Web Apps Free (owner, 2026-11-24); add the G6 Fabric Apps finding.
  - `CLAUDE.md`: "Working with the owner": the repo is on GitHub (private); plan branches are pushed and merged through a PR with a green `verify` (G5); still never make it public, change settings or force-push without the owner. "Current status" updated.
  - `docs/status/progress-data.js`: Plan 5 done, v0 criterion "Git journey" done, the v1 ruleset to-do (G3).
  - Append the Execution record to this plan.
- [ ] **Step 3: Ship the docs through a PR** (the new way, G5): push `docs/after-plan-5`, owner opens and merges the PR after `verify` is green, then `git switch main && git pull && git branch -d docs/after-plan-5`.
- [ ] **Step 4: Clean up** `.superpowers/sdd/` scratch of finished plans (it is git-ignored; delete only folders of merged plans).

---

## Execution record (2026-11-24)

Executed with subagent-driven development: Task 1 by a Sonnet implementer, a Sonnet task review, one fix round (Haiku re-review); Tasks 2–3 by the main session with the owner; Task 4's lesson fix by `lesson-author` and `lesson-reviewer` (Sonnet).

- Repo: `krunalgada/de-learning-platform`, **private**. `main` pushed; PR #1 (`feat/ci`) merged by the owner as merge commit `cb589b1`.
- First Actions run of `verify` passed on the first try in 1 m 26 s on `ubuntu-latest`: 253 unit tests (18 files), build, 75 browser tests. No Linux-only failures.
- GitHub CLI 2.105.0 installed with winget; the owner signed in (`gh auth login --web`).

### Rulings made on the owner's behalf

| # | Ruling | Cost if wrong |
|---|---|---|
| E1 | The controller created `feat/ci` and committed the plan there first, so the plan arrived through PR #1 | none |
| E2 | Action versions set to the newest majors found with `git ls-remote` (checkout, setup-node, setup-python v7); `cancel-in-progress` only for pull requests so runs on `main` never cancel each other | a version bump later |
| E3 | Task 2 Step 3 (repo-local no-reply email) skipped: all 109 commits and the global config already use the owner's no-reply address, verified as an exact match | none |
| E4 | M02-L04 truth check: the `.git` ending is optional; no sign-in window when already signed in (skip step 9); step 9 quotes the real lines. Steps 7–9 and 14–23 marked as run on a real laptop | one paragraph |

### Deferred minors

- The `ci-workflow` test does not assert `timeout-minutes` or `concurrency` (not in the brief).
- `gh auth status` prints a "keyring" warning in Git Bash although `gh pr list` and `gh pr checks` work; recheck if a gh command fails.
- The CI log shows the same harmless warnings as local runs (Git default-branch hint from sample-repo tests, Vite chunk size, empty `i18n` collection).
