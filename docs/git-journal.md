# Git Journal

A plain-English log of every Git and GitHub step taken while building this
project. Each entry: what we ran, what it did, why, and what to watch out for.
This log will later feed module M02 (Git and GitHub).

## 2026-11-16 — Starting point

- The project folder `D:\claude_code\learning_module` is **not a Git repo yet**.
  That is on purpose: we build and check things locally first, then turn the
  folder into a Git repo, then connect it to GitHub.
- Git 2.50.1 is already installed. The GitHub CLI (`gh`) is not; we will use
  the GitHub website for the first repo, then decide whether to install `gh`.

## 2026-11-16 — First commit

The site was built and checked in the browser first (`npm run build`,
`npm run dev`). Only then did we start using Git.

| Command / file | What it does | Watch out for |
|---|---|---|
| `.gitignore` | Lists what Git must never save: `node_modules/` (re-created by `npm install`), build output, test reports, `.env` secrets. | Add it **before** the first `git add`, or big/secret files sneak into history. |
| `git init -b main` | Creates the hidden `.git` folder that holds all history. `-b main` names the first branch `main`. | Run it once, in the project's top folder. |
| `git status` | Shows what Git sees: untracked (new), modified, staged. | Run it before every commit — it's free and stops surprises. |
| `git add .` | *Stages* files: chooses what goes into the next snapshot. `.` = everything in this folder (minus ignored files). | Check `git status` after; staged ≠ saved yet. |
| `.gitattributes` with `* text=auto eol=lf` | Stores every text file with Linux line endings in the repo. Windows uses CRLF, Linux/macOS LF; mixing them makes every line look "changed". | Git warned "LF will be replaced by CRLF" — this file is the fix. `git add --renormalize .` re-applies it to staged files. |
| `git commit -m "…"` | Saves the staged files as a snapshot with a message, your name/email and a timestamp. | Write *why*, not just *what*. Messages here use `type: summary` (e.g. `feat:`, `fix:`, `docs:`, `chore:`). |
| `git log --oneline` | Lists commits, newest first, one line each. `6e8cc94` is the first commit's short ID. | The ID is a fingerprint of the exact snapshot — any change makes a new ID. |

## 2026-11-16 — A branch for the platform work

| Command | What it does | Watch out for |
|---|---|---|
| `git switch -c feat/platform` | Creates a new branch called `feat/platform` and moves onto it. New commits land here; `main` stays as it was. | `-c` means *create*. Without it, `git switch name` just moves to an existing branch. |
| `git branch` | Lists branches; `*` marks the one you are on. | Check it before committing. |

Why a branch: all of Plan 1's work happens on `feat/platform`. When every check
passes, it gets **merged** into `main` — the same flow learners use in M02, and
later on GitHub as a *pull request*.

## 2026-11-16 — Task 3 (storage module)

| Command | What it does | Watch out for |
|---|---|---|
| `git branch --show-current` | Prints the name of the branch you are on (here `feat/platform`). | Handy sanity check before committing so work lands on the right branch. |
| `git diff --stat` | Summarises which files changed and by how many lines, without showing the changes. | Only shows unstaged changes; use `--staged` after `git add`. |

## 2026-11-16 — Task 12 (dashboard and navigation)

| Command | What it does | Watch out for |
|---|---|---|
| `git rm -r <folder>` | Deletes a folder from your working copy and tells Git to record the deletion in the next commit (here: the Starlight template's example pages). | The files are still recoverable from earlier commits; plain `rm` would delete them but Git would still need `git add` to notice. |

## 2026-11-16 — Task 13 (verify command)

| Command | What it does | Watch out for |
|---|---|---|
| `git reset -q <file>` | Takes a file out of the staging area (un-stages it). Without `--hard` it never touches your edits: the file keeps its changes, it just isn't in the next commit. `-q` means quiet. | `git reset --hard` is the dangerous form: it throws away uncommitted work. Never use it unless you mean to. |
| `git rev-list --count main..HEAD` | Counts how many commits this branch has that `main` doesn't. | Read `main..HEAD` as "in HEAD but not in main". |

## 2026-11-16 — Final fix wave

| Command | What it does | Watch out for |
|---|---|---|
| `git stash push -q -- <folder>` then `git stash pop` | Puts your uncommitted edits in a folder on a temporary shelf (the folder goes back to its last commit), then brings them back. Used to prove a test fails without the fix. | Always `pop` afterwards; edits left on the shelf are easy to forget. |
| `git checkout <file>` | Throws away uncommitted edits to one file and restores its last committed version. | The edits are gone for good; copy the file somewhere first if you might want it. |
| `git add <file> <file>` then `git commit -m "..."` | Picks exactly the files you name for the next snapshot, then saves that snapshot with a message. Used here instead of `git add .` because another person was writing plan files in the same folder at the same time. | Never `git add .` when someone else's unfinished files sit in the repo. |

## 2026-11-16 — Merging Plan 1 into main

| Command | What it does | Watch out for |
|---|---|---|
| `git switch main` | Moves you onto the existing `main` branch. Your files change to how `main` looks. | Commit (or stash) your edits first, or Git refuses to switch. |
| `git merge --no-ff feat/platform` | Brings every commit from `feat/platform` into `main`. `--no-ff` ("no fast-forward") always makes a separate **merge commit**, so history shows "this whole feature arrived here". | If both branches changed the same lines you get a *conflict* to resolve by hand (M02 teaches this). |
| `git branch -d feat/platform` | Deletes the branch *name* after merging. The commits stay in `main`'s history. | `-d` refuses if the branch isn't merged yet; `-D` forces it, so avoid `-D`. |

## 2026-11-16 — Plan 2 (exam data)

- We made a branch `feat/exam-data` from `main` with `git switch -c feat/exam-data` (the same command as in "A branch for the platform work").
- Research agents wrote the exam files, and the controller committed each file separately, so every commit holds one change. If one file turns out wrong, only that commit needs fixing or undoing.

## 2026-11-17 — Plan 3 (evaluation)

- We made a branch `feat/evaluation` from `main` with `git switch -c feat/evaluation` (`-c` means "create it, then move onto it"). Nothing was pushed.
- The checker `check.py` has to read Git history, so these commands were added to it and to the sample repos. Plain-English meaning:

| Command | What it does | Watch out for |
|---|---|---|
| `git rev-list --merges HEAD` | Lists every merge commit (a commit that joined two branches) in the history, newest first. `check.py` counts them. | It prints commit ids, not messages; use `git log` to read them. |
| `git rev-list --count HEAD` | Counts how many commits lead to where you are now. | It counts the current branch only. |
| `git merge-tree --write-tree <a> <b>` | Re-does a merge of two commits **in memory**, so Git can tell if it would conflict, without touching your files or branches. `check.py` uses it to see that a merge once had a conflict. | Needs Git 2.38 or newer; `check.py` falls back to another test on older Git. |
| `git merge --no-ff <branch>` | Always makes a merge commit, even when Git could just slide `main` forward ("fast-forward"). History then shows "this branch arrived here". | If you forget `--no-ff` and Git fast-forwards, there is no merge commit and the checks fail. |
| `git config --global --add safe.directory <folder>` | Tells Git you trust a folder owned by another user. `check.py` prints this when Git refuses with "dubious ownership". | Only trust folders you recognise. |

## 2026-11-17 — Applying the approved exam mapping

- We made a branch `feat/mapping-approval` from the Plan 3 work with `git switch -c feat/mapping-approval`. Nothing was pushed.
- Each topic got its own commit with `git add <file paths>` (we name the files, never `git add .`) and `git commit -m "..."`: the data model, the coverage map, the site badge, the "approved" flag, then the docs. If one turns out wrong, only that commit needs undoing.

## 2026-11-17 — Plan 4 (content M00–M03)

- We made a branch `feat/content` from `main` with `git switch -c feat/content`. Nothing was pushed.
- Lessons were committed one module at a time with `git add <paths>` and `git commit -m "..."`, so each module's lessons, rubrics and diagrams arrive together.
- New Git ideas the learners now meet in M02 (and the owner can read there): `git init -b main`, `git switch -c`, `git merge --no-ff`, resolving a merge conflict, `git merge --abort`, `git remote add origin`, `git push -u origin main`, pull requests and `git pull`.
- At the end: `git switch main`, `git merge --no-ff feat/content` (one merge commit for the whole plan), then `git branch -d feat/content`.

## 2026-11-24 — Plan 5 (moving to GitHub)

- The owner created a **private** repository on github.com (no README, .gitignore or licence, so the first push is clean).
- Every commit already used the owner's GitHub **no-reply** email (from `git config --global user.email`), so GitHub's "Block command line pushes that expose my email" setting let the push through.

| Command | What it does | Watch out for |
|---|---|---|
| `git remote add origin <address>` | Saves the GitHub address under the short name `origin`. | The address can end in `.git` or not; both work. |
| `git remote -v` | Lists the remotes: `origin` twice, "(fetch)" and "(push)". | A wrong address is fixed with `git remote set-url origin <address>`. |
| `git push -u origin main` | Uploads `main`'s commits. `-u` remembers that local `main` goes with `origin/main`, so later plain `git push` and `git pull` work. | The first time on a laptop, Git Credential Manager opens a browser sign-in. Afterwards it stays signed in and no window opens. |
| `git push -u origin feat/ci` | Uploads a branch. GitHub then offers **Compare & pull request**. | Nothing reaches `main` until the pull request is merged. |
| Pull request + **verify** check | GitHub Actions runs `npm run verify` on a Linux machine for every pull request to `main`. Merge only when it is green. | On a private repo with GitHub Free nothing *forces* this; it is our habit until v1. |
| **Merge pull request → Create a merge commit** | GitHub makes the same kind of merge commit as `git merge --no-ff`: "Merge pull request #1 from …". | Squash or rebase would hide the branch shape the M02 checks look for. |
| `git pull` | Downloads new commits from `origin` into your current branch (here: the merge made on GitHub). | Commit or stash your own edits first if they touch the same files. |
| `git fetch --prune` | Updates what your laptop knows about GitHub, and forgets branches deleted there. | It never changes your own files. |
| `gh auth login` / `gh pr checks 1` | The GitHub CLI: sign in once in the browser, then read a pull request's check results from the terminal. | Sign-in uses a one-time code: only the owner types it. |

## 2026-11-24 to 2026-11-25 — Plan 6 (M04 and M05)

- Plan 6 runs in a **worktree**: a second folder, `learning_module-plan6`, that shows the branch `feat/m04-m05` while the main folder keeps showing `main`. It was made with `git worktree add ../learning_module-plan6 -b feat/m04-m05`. Both folders share one repository, so a commit in either is seen by both.
- Work was saved in small commits, each with `git add <paths>` (naming the files) and `git commit`: first the test machinery (rubrics, stage snapshots, tests), then the M04 time lines, then the 19 M05 lessons, then the docs. If one turns out wrong, only that commit needs undoing.
- Git printed "CRLF will be replaced by LF" for files written on Windows. That is normal: Windows ends lines with two characters, and Git stores the one-character Linux form. Nothing to fix.
- `git push -u origin feat/m04-m05` uploaded the branch, and `gh pr create` opened pull request #3. The owner clicked **Merge pull request → Create a merge commit** once **verify** was green (merge commit `831adb8`).
- Back in the main folder: `git pull` brought the merge into local `main`; `git worktree remove ../learning_module-plan6` deleted the second folder (its ignored working notes were copied out first); `git branch -d feat/m04-m05` deleted the local branch name (`-d` refuses if anything is unmerged, so it cannot lose work). The GitHub copy of the branch can go with the **Delete branch** button on the pull request.
- The after-merge docs went on their own branch, `git switch -c docs/after-plan-6`, and through their own pull request, the same as after Plan 5.
- The owner merged the docs pull request #4 (`dd0ed76`) and the status-audit pull request #5 (`f57224c`). Each time: `git switch main`, `git pull` (download the merge made on GitHub), then `git branch -d <branch>` to delete the local branch name. These journal and progress-page lines wait on `main` as uncommitted edits and go into the next branch, because `main` only changes through a pull request.
- The owner's answers to the audit went on a new branch, `git switch -c docs/owner-decisions`. The uncommitted log lines on `main` came along with it, because a new branch starts from wherever you are, including unsaved edits.
- The owner merged pull request #6 (`9a36499`) and deleted the merged branches on GitHub. `git fetch --prune` then made the laptop forget those deleted branches, so `git branch -a` shows only `main`. These log lines wait uncommitted on `main` for the next branch.

## 2026-11-25 — Plan 7 (M06 landing zone)

- **No worktree this time.** Nothing else was using the main folder, so `git switch -c feat/m06-landing-zone` made the branch right there. The two uncommitted log lines on `main` came along and went into the first commit.
- **Many small commits.** Each agent committed only its own files with `git add <paths>`:
  - the online check
  - the tested PowerShell
  - the rubrics
  - one commit per lesson
  - the glossary
  - the navigation
  - the review fixes

  A wrong commit can be undone alone.
- **Line endings.** "CRLF will be replaced by LF" appeared again; it is harmless (see Plan 6).
- **Pushing and merging.** The branch goes to GitHub with `git push -u origin feat/m06-landing-zone`, and `gh pr create` opens the pull request. You merge it with **Create a merge commit** once **verify** is green.
- The owner merged pull request #7 (`2c38055`). Then `git switch main`, `git pull`, `git branch -d feat/m06-landing-zone`, and `git fetch --prune` (the GitHub branch was already deleted). These log lines wait uncommitted on `main` for the next branch.

## 2026-11-25 — Plan 8 (M07 Fabric)

- **Branch:** `git switch -c feat/m07-fabric-lakehouse` in the main folder. The uncommitted Plan 7 log lines went into the first commit.
- **One commit per lesson,** plus separate commits for the data, the rubrics, the glossary, coverage and navigation. When the lesson numbers changed twice (time splits), `git mv` renamed the rubric files, so Git keeps their history.
- **Pushing and merging:** the branch goes to GitHub with `git push -u origin feat/m07-fabric-lakehouse`, and `gh pr create` opens the pull request. You merge it with **Create a merge commit** once **verify** is green.
- The owner merged pull request #8 (`613cbf4`). Then `git switch main`, `git pull`, `git branch -d feat/m07-fabric-lakehouse`, and `git fetch --prune`. These log lines wait uncommitted on `main` for the next branch.
- 2026-11-30: the PR #8 merge log lines and a status check were saved with `git switch -c docs/after-plan-8-merge` and one commit. Not pushed; the next plan branch starts from here.

## 2026-11-30 — Changes from the usage review

- **Same branch, one more commit.** The usage-review changes are:
  - the CLAUDE.md rules
  - the lesson agent checklists
  - the hook

  They went onto `docs/after-plan-8-merge` with `git add <paths>` and `git commit`. The branch then went to GitHub with `git push -u origin docs/after-plan-8-merge`; `-u` links the local branch to the GitHub copy, so later `git push` and `git pull` need no names.
- **What the new hook does.** `.claude/settings.json` now has a *Stop hook*: a small command Claude Code runs every time it finishes a reply. It runs `git log <GitHub copy>..HEAD`, which lists commits you have locally but GitHub does not. If any exist, it prints a warning. It only reads; it never pushes. A branch never pushed is compared with `origin/main`.
- `gh pr create` opened the pull request. You merge it with **Create a merge commit** once **verify** is green.
- The owner merged pull request #9 (`0f1310c`) on 2026-12-01. Then:
  - `git switch main` and `git pull` downloaded the merge.
  - `git branch -d docs/after-plan-8-merge` deleted the local branch.
  - `git fetch --prune` removed the copy of the branch that was deleted on GitHub.

  These log lines wait uncommitted on `main` for the next branch.

## 2026-12-01 — Model, effort and session rules

- **New branch:** `git switch -c docs/usage-routing` made a branch from `main` and moved onto it. The uncommitted PR #9 log lines above came along, so they land in this branch's commit.
- **What changed:** `docs/context/model-routing.md` (measured usage, session rules, an effort column), `CLAUDE.md` (work process, session rules, routing table), an `effort:` line in every `.claude/agents/*.md`, two new agents (`implementer`, `task-reviewer`), and shorter report rules for `lesson-author` and `lesson-reviewer`.
- **Saving it:** `git add <paths>` picks exactly these files for the next snapshot, and `git commit` saves that snapshot on the branch. `git push -u origin docs/usage-routing` copies the branch to GitHub, and `gh pr create` opens the pull request. You merge it with **Create a merge commit** once **verify** is green.
- **Second commit on the same branch (phase handoff).** It adds the NEXT SESSION reminder rule in `CLAUDE.md`, the phase table and "why not one automated chain" in `model-routing.md`, the `branch-reviewer` agent, and a second Stop hook, `.claude/hooks/context-size.mjs`. The hook reads only the session transcript and shows a warning when the context passes 200k tokens. Pushing again with `git push` adds the commit to the open pull request #10; no new PR is needed.
- The owner merged pull request #10 (`dbcccd8`) on 2026-12-01. `git switch main` and `git pull` downloaded it, and `git branch -d docs/usage-routing` deleted the local branch (`-d` refuses to delete work that is not merged, so it is safe).

## 2026-12-01 — Plan 9 written (M08 notebooks and Dataflow Gen2)

- **New branch:** `git switch -c feat/m08-transform` made the Plan 9 branch from `main` and moved onto it. This is the first plan written in an Opus *plan session*; a new Sonnet *run session* builds it on the same branch.
- **Saving it:** `git add` picked the plan file, this journal and the progress page, and `git commit` saved them as the branch's first commit. `git push -u origin feat/m08-transform` copied the branch to GitHub so the run session (and you) can see it; `-u` links the two copies. No pull request yet: that comes when the plan is built.

## 2026-12-01 — Plan 9 run session (Sonnet): Tasks 1–3

- **Each task is one commit.** The `implementer` helper saves its own work with `git add <its files>` (choose exactly those files for the snapshot) and `git commit` (save the snapshot on `feat/m08-transform`): `581a9bd` expected numbers, `31f601a` tested notebook cells, `2a254ae` rubrics and SwiftShip answers.
- **Progress page:** `git add docs/status/progress-data.js` and `git commit` saved the page's update as its own small commit (`6f6a6e4`), so the page's history travels with the work.
- Nothing is pushed yet. The branch goes to GitHub (`git push`) after the first lesson batch passes `verify`.

## 2026-12-01 — Plan 9 lesson batch 1 (M08-L01–L03)

- **One lesson per commit.** `git add <exact paths>` picks only that lesson's files (plus the glossary or coverage line it needs), and `git commit` saves them: `27e3caf` L01, `7a9c692` L02, `997dbba` L03. Naming exact paths keeps half-finished work by other helpers out of the snapshot.
- **The split (ruling P7).** L02 was too long for 25 minutes, so it became two lessons and every later lesson moved up one number. `git add -A <paths>` was used for that commit (`26d4eda`): `-A` also records files that were renamed or deleted inside those paths, so Git sees the stage folder move from `M08-L04` to `M08-L05`.
- **Push.** After `verify` passed, `git push` copied the new commits on `feat/m08-transform` to GitHub. It never touches `main`; that changes only when you merge the pull request.

## 2026-12-01 — Plan 9 lesson batch 2 (M08-L04–L05)

- `git add <exact paths>` and `git commit` saved one lesson per commit, each with the exam-coverage lines it moves to `covered`: `78abd44` L04, `7facf9f` L05. `verify` passed (exit 0), then `git push` sent them to GitHub on `feat/m08-transform`.

## 2026-12-01 — Plan 9 lesson batch 3 (M08-L06–L07)

- **A second split (ruling P9).** The first Dataflow Gen2 lesson did not fit 25 minutes, so it became two lessons (L07 and L08) and the later ones moved up again: `009b31b`, saved with `git add -A <paths>` so the renamed rubric files are recorded as moves.
- `git add <exact paths>` and `git commit` saved `5a2137b` L06 and `60fc918` L07, each with its exam-coverage lines. A small e2e test change, the progress page and this journal went into one more commit, then `git push` sent the batch to GitHub after `verify` passed.

## 2026-12-02 — Plan 9 lesson batch 4 (M08-L08)

- **A third split (ruling P11).** The promotions dataflow lesson did not fit 25 minutes, so it became two lessons (L09 merge and filter, L10 schedule then off) and the later lessons moved up by one: `826dc47`. `git add <paths>` included the renamed rubric files, which Git records as moves.
- `git add <exact paths>` and `git commit` saved `2587eb9` L08 together with its glossary entries, its exam-coverage lines and the progress page, so one commit holds everything the lesson needs.
- `verify` passed, then this journal was committed and `git push` sent the batch to the `feat/m08-transform` branch on GitHub (never `main`).

## 2026-12-02 — Plan 9 lesson batch 5 (M08-L09–L10)

- `git add <exact paths>` and `git commit` saved `1c30d5c` L09 (with two new expected numbers and their generator change) and `4134ce6` L10. Each commit carries its own exam-coverage lines, so the history shows which lesson covered which skill.
- `verify` passed, then this journal was committed and `git push` sent the batch to `feat/m08-transform` on GitHub.

## 2026-12-02 — Plan 9 lesson batch 6 (M08-L11–L12)

- `git add <exact paths>` and `git commit` saved `0c9e7da` L11 and `0e4c579` L12, each with its own exam-coverage lines. L11 also carries the new expected-number keys and the glossary entries for both lessons, because they sit in the same files.
- Git warned that two new files had Windows line endings (CRLF); it converts them to LF on commit, so nothing needed fixing.
- `verify` passed, then `git push` sent the batch to `feat/m08-transform`.

## 2026-12-02 — Plan 9 finish (M08-L13–L15, review, PR)

- Same pattern: `git add <exact paths>` + `git commit` for each lesson (`f1bc873` L13, `9e2c134` L14, `3618610` L15), the navigation change (`d191ace`) and the plan rulings (`286828e`). Lessons L14/L15 came from a fourth split (ruling P13), recorded in `fca4aa2`.
- The Opus branch review found no critical problems; its fix wave, the handoff note, the CLAUDE.md status and the execution record went into the final commits.
- `git push` sends the branch; a pull request (`gh pr create`) asks GitHub to merge it into `main` after `verify` passes. You click Merge; `main` is never pushed to directly.

## 2026-12-02 — Plan 9 merged; Plan 10 plan written (M09)

- You merged PR #11 on GitHub (`9bd9073`), so `main` now has M08. This session started on an up-to-date, clean `main`.
- `git switch -c feat/m09-warehouse` made a new branch for Plan 10 and moved onto it. A branch is a separate line of work, so `main` stays untouched until a pull request is merged.
- `git add <exact paths>` staged the plan file, the progress page, `CLAUDE.md` and this journal; `git commit` saved them as the branch's first commit.
- `git push -u origin feat/m09-warehouse` sent the branch to GitHub. `-u` remembers the link, so later pushes from this branch need only `git push`.

## 2026-12-02 — Plan 10 run session (M09 warehouse), batches 1–4
- `git commit` saved each finished lesson (or task) as its own commit on `feat/m09-warehouse`, so any one lesson can be reviewed or undone alone.
- `git push` sent the branch to the private GitHub repo after each batch so nothing finished stays only on this laptop. Nothing was pushed to `main`; the owner merges the pull request.

## 2026-12-02 — Plan 10 finished (M09 warehouse), pull request
- Same pattern as before: `git add <exact paths>` and `git commit` for each lesson, the navigation change, and the review fix wave (`580e209`). The Opus review found a Critical bug in the schema script, so the fix wave got its own commit and a fresh `verify`.
- `git push` sent the branch to the private repo after each batch. `gh pr create` opens the pull request that asks GitHub to merge `feat/m09-warehouse` into `main` once `verify` passes. You click Merge; `main` is never pushed to directly.
- After the merge: `git switch main && git pull` to update your copy, then `git branch -d feat/m09-warehouse` to delete the finished branch locally.

## 2026-12-02 — Plan 10 merged; Plan 11 plan written (M10)

- You merged PR #12 on GitHub (`344fa46`), so `main` now has M09. This session started on an up-to-date, clean `main`.
- `git switch -c feat/m10-semantic-model` made a new branch for Plan 11 and moved onto it, so `main` stays untouched until the pull request is merged.
- `git add <exact paths>` staged the plan file, the progress page, `CLAUDE.md` and this journal; `git commit` saved them as the branch's first commit.
- `git push -u origin feat/m10-semantic-model` sent the branch to GitHub. `-u` remembers the link, so later pushes from this branch need only `git push`.

## 2026-12-03 — Plan 11 run session 1 (Tasks 1–3, M10-L01 and L02)

- `git add <exact paths>` and `git commit` saved each finished task and each reviewed lesson as its own snapshot on `feat/m10-semantic-model`.
- `git push origin feat/m10-semantic-model` copied those commits to the private GitHub repo: once after Tasks 1–3 and once after the first lesson batch. `main` is untouched until you merge the pull request.

## 2026-12-03 — Plan 11 run session 2 (from M10-L03)

- `git add <exact paths>` and `git commit` saved M10-L03 and M10-L04 as one snapshot each, only those files, on `feat/m10-semantic-model`.
- `git push origin feat/m10-semantic-model` after each batch copies the commits to the private GitHub repo. `main` is untouched until you merge the pull request.
- Lessons M10-L05 to L07 were each committed on their own after review; the renumbering from the L06 split went into the L05 commit.

## 2026-12-03 — Plan 11 run session 3 (M10-L08, L09)

- Plan 11's branch was already checked out in the main folder, so `git switch -c m10-run-3 origin/feat/m10-semantic-model` made a local branch in a worktree (a second working folder of the same repo) starting at the same commit.
- `git add <exact paths>` and `git commit` saved each reviewed lesson as its own snapshot.
- `git push origin m10-run-3:feat/m10-semantic-model` sends the local branch into the branch of that name on GitHub. The main folder needs `git pull` to catch up.

## 2026-12-04 — Plan 11 run session 4 (M10-L10, L11)

- `git fetch` downloaded the latest branches from GitHub, and `git switch -c claude/m10-run4 origin/feat/m10-semantic-model` made a local branch in this worktree starting at the Plan 11 branch.
- `git add` and `git commit` saved the renumbering for ruling P8, then each reviewed lesson, as separate snapshots.
- `git push origin claude/m10-run4:feat/m10-semantic-model` sends the local branch into the Plan 11 branch on GitHub.

## 2026-12-04 — Plan 11 run session 5 (M10-L12, L13)

- `git fetch` downloaded the latest branches from GitHub, and `git switch -c m10-run-5 origin/feat/m10-semantic-model` made a local branch in this worktree starting at the Plan 11 branch.
- `git add` and `git commit` saved each reviewed lesson as its own snapshot.
- `git push origin m10-run-5:feat/m10-semantic-model` sends the local branch into the Plan 11 branch on GitHub. `main` is untouched until you merge the pull request.

## 2026-12-04 — Plan 11, run session 6 (M10-L14, L15)

- `git fetch` downloaded the latest branches from GitHub, and `git switch -c claude/plan11-run6 origin/feat/m10-semantic-model` made a local branch in a new worktree starting at the Plan 11 branch.
- `git add` and `git commit` saved each reviewed lesson as its own snapshot.
- `git push origin claude/plan11-run6:feat/m10-semantic-model` sends the local branch into the Plan 11 branch on GitHub. `main` is untouched until you merge the pull request.

## 2026-12-04 — Plan 11, run session 7 (M10-L16 to L18)

- `git fetch` downloaded the latest branches from GitHub, and `git switch -c claude/plan11-run7 origin/feat/m10-semantic-model` made a local branch in a new worktree starting at the Plan 11 branch.
- `git add` and `git commit` saved each reviewed lesson, and the lesson renumbering, as its own snapshot.
- `git push origin claude/plan11-run7:feat/m10-semantic-model` sends the local branch into the Plan 11 branch on GitHub. `main` is untouched until you merge the pull request.

## 2026-12-04 — Plan 11, run session 8 (M10-L19 to L21)

- `git fetch` downloaded the latest branches from GitHub, and `git switch -c plan11-run8 origin/feat/m10-semantic-model` made a local branch in a new worktree starting at the Plan 11 branch.
- `git add` and `git commit` saved each reviewed lesson, and each lesson renumbering, as its own snapshot.
- `git push origin plan11-run8:feat/m10-semantic-model` sends the local branch into the Plan 11 branch on GitHub. `main` is untouched until you merge the pull request.

## 2026-12-04 — Plan 11, run session 9 (M10-L22 to L24)

- `git fetch` downloaded the latest branches from GitHub, and `git switch -c run9/m10-semantic-model origin/feat/m10-semantic-model` made a local branch in a new worktree starting at the Plan 11 branch.
- `git add` and `git commit` saved each reviewed lesson, and the lesson renumbering, as its own snapshot.
- `git push origin run9/m10-semantic-model:feat/m10-semantic-model` sends the local branch into the Plan 11 branch on GitHub. `main` is untouched until you merge the pull request.

## 2026-12-04 — Plan 11, run session 10 (M10-L25, finish, pull request)

- `git fetch` downloaded the latest branches from GitHub, and `git switch -c plan11-run10 origin/feat/m10-semantic-model` made a local branch in a new worktree starting at the Plan 11 branch.
- `git add` and `git commit` saved L25, the navigation change, the review fixes and the closing documents as separate snapshots.
- `git push origin plan11-run10:feat/m10-semantic-model` sends the local branch into the Plan 11 branch on GitHub.
- `gh pr create` opens a pull request: a request to merge the branch into `main`. GitHub Actions runs `verify` on it. `main` changes only when you click Merge.

## 2026-12-07 — Plan 12 plan session (M11 real-time)

- PR #13 is merged (`fda0910`): M10 is on `main`.
- `git switch -c feat/m11-real-time` made a new branch for Plan 12, starting from the merged `main`. All Plan 12 work goes on this branch, so `main` changes only when you merge its pull request.
- `git add` and `git commit` saved the plan file, the CLAUDE.md status, the progress page and this journal entry as one snapshot.
- `git push -u origin feat/m11-real-time` sends the branch to GitHub and remembers the link (`-u`), so the run session can fetch it. `main` is untouched.

## 2026-12-07 — Plan 12, run session 1 (Tasks 1–3)

- `git fetch` downloaded the latest branches from GitHub, and `git merge --ff-only origin/feat/m11-real-time` moved this worktree's branch up to the plan commit without creating a merge commit.
- `git add` and `git commit` saved each task and each review fix as its own snapshot.
- `git push origin claude/practical-sutherland-99c508:feat/m11-real-time` sends the local branch into the Plan 12 branch on GitHub. `main` is untouched until you merge the pull request.
- Lesson batches 1 and 2 (M11-L01–L04): one `git commit` per reviewed lesson, then `git push` after each batch, so finished lessons are never only on the laptop.

## 2026-12-08 — Plan 12, run session 2

- `git switch -c plan12-run2 --track origin/feat/m11-real-time` made a local branch in this worktree that starts where the Plan 12 branch on GitHub is, and remembers that link.
- One `git commit` per reviewed lesson (M11-L05, M11-L06).
- `git push origin plan12-run2:feat/m11-real-time` sends them to the Plan 12 branch on GitHub. `main` is untouched.

## 2026-12-08 — Plan 12, run session 3

- `git switch -c plan12-run3 origin/feat/m11-real-time` made a local branch in this worktree starting where the Plan 12 branch on GitHub is.
- One `git commit` per lesson (M11-L11–L14), then the navigation change, the review fix wave and the closing documents.
- `git push origin plan12-run3:feat/m11-real-time` sends them into the Plan 12 branch on GitHub.
- `gh pr create` opens a pull request: a request to merge the branch into `main`. GitHub Actions runs `verify` on it. `main` changes only when you click Merge.

## 2026-12-08 — Plan 13 plan session (M12 Gen AI in Azure SQL)

- PR #14 is merged (`6c18ac0`): M11 is on `main`.
- `git switch -c feat/m12-gen-ai` made a new branch for Plan 13, starting from the merged `main`. All Plan 13 work goes on this branch, so `main` changes only when you merge its pull request.
- `git add` and `git commit` saved the plan file, the CLAUDE.md status, the progress page and this journal entry as one snapshot.
- `git push -u origin feat/m12-gen-ai` sends the branch to GitHub and remembers the link (`-u`), so the run session can fetch it. `main` is untouched.
- After your G2 decision, a second `git commit` saved the updated plan, progress page and CLAUDE.md, and `git push` sent it to the same branch.

## 2026-12-08 — Plan 13, run session 1

- `git fetch origin` downloads what GitHub has, without changing any of your files.
- `git switch -c m12-run1 origin/feat/m12-gen-ai` made a local branch that starts where the Plan 13 branch on GitHub is. The name differs because `feat/m12-gen-ai` is already open in the plan session's folder, and Git allows a branch in one folder at a time.
- One `git commit` per finished task or reviewed lesson.
- `git push origin m12-run1:feat/m12-gen-ai` sends them into the Plan 13 branch on GitHub. `main` is untouched.

## 2026-12-08 — Plan 13, run session 2

- `git switch -c plan13-run origin/feat/m12-gen-ai` (after `git fetch origin`) made a local branch from the Plan 13 branch on GitHub.
- One `git commit` per reviewed lesson.
- After each batch of two, `git push origin plan13-run:feat/m12-gen-ai` sends the commits to the Plan 13 branch. `main` is untouched.

## 2026-12-09 — Plan 13, lesson batches 5–7 (M12-L09 to L14)

- `git switch -c run/plan13-b origin/feat/m12-gen-ai`: made a local branch from the plan branch on GitHub, so this session could carry on where the last one stopped.
- `git add` + `git commit`, once per lesson after its review passed: each commit is one saved, reviewed lesson.
- `git push origin run/plan13-b:feat/m12-gen-ai`, after each batch: sent the local branch to the plan branch on GitHub. `main` was not touched.

## 2026-12-09 — Plan 13, lesson batch 8 onwards (M12-L15 on)

- `git switch -c m12-run3 origin/feat/m12-gen-ai`: a local branch that starts from the plan branch on GitHub.
- One `git commit` per reviewed lesson, then `git push origin m12-run3:feat/m12-gen-ai` after each batch. `main` is not touched.

## 2026-12-09 — Plan 13, finishing (M12-L21, review, pull request)

- `git switch -c m12-finish origin/feat/m12-gen-ai`: a local branch that starts from the plan branch on GitHub.
- `git commit`: one for lesson L21 and the menu, one for the review fixes, one for the records.
- `git push origin m12-finish:feat/m12-gen-ai`: sends them to the plan branch. `main` is not touched.
- `gh pr create` asks GitHub to review and merge the plan branch into `main`. You click Merge once the `verify` check is green.

## 2026-12-09 — Why `git switch main` kept failing

- Git lets a branch be open in only one folder (worktree) at a time. `main` is open in `D:\claude_code\learning_module`.
- `git -C "D:\claude_code\learning_module" pull` updates it from any folder. `-C` means "run in that folder".
- `git switch -c docs/after-merge-steps origin/main`: a new branch for this docs fix, merged through its own pull request.

## 2026-12-09 — Plan 14 (M13) plan

- `git commit` saves the plan, the progress page, the CLAUDE.md status and this journal entry in one commit on this session's branch.
- `git push -u origin HEAD:feat/m13-security` sends that commit to a new branch `feat/m13-security` on GitHub, which the run session builds on. `-u` remembers the link, so a later plain `git push` goes to the same place. `main` is not touched.

- `git commit -am` saved the owner's SG3/SG13 decision; `git push` sent it to `feat/m13-security`.

## 2026-12-09 — Plan 14 run session (Tasks 1–3, lessons L01–L08)

- `git merge --ff-only origin/feat/m13-security` moved this session's branch up to the plan branch without making a merge commit (a fast-forward: nothing was lost or rewritten).
- `git commit` saved each reviewed task and each reviewed lesson on its own, so any one can be undone alone.
- `git push origin HEAD:feat/m13-security` sent the commits to the plan branch on GitHub after each batch. `HEAD:feat/m13-security` means "my current commit goes to that branch". `main` is not touched; the owner merges through the pull request later.
- Batch 4: `git add` chose the L07 and L08 lessons, glossary, coverage and progress files for the next snapshot; `git commit` saved L07 and L08 as separate commits; `git push origin HEAD:feat/m13-security` sent them to the plan branch.

- Batch 5: `git add` chose the L09 and L10 lessons, glossary, coverage and progress files; `git commit` saved L09 and L10 as separate commits; `git push origin HEAD:feat/m13-security` sent them to the plan branch. `main` is not touched.

- Batch 6: `git add` chose the L11 and L12 lessons, compare, flow, glossary, coverage and progress files; `git commit` saved L11 and L12 as separate commits; `git push origin HEAD:feat/m13-security` sent them to the plan branch on GitHub. `main` is not touched.
- Next-session card fix: `git fetch` checked nobody else had pushed; `git add` chose the new hook, its test and the rule wording; `git commit` saved them with the reason written in the message; `git push origin HEAD:feat/m13-security` sent it to the plan branch, so it reaches `main` with the M13 pull request.
- Batch 7: `git merge --ff-only origin/feat/m13-security` brought this session's branch up to the plan branch. `git add` chose the L13 and L14 files, glossary, coverage and notes; `git commit` saved L13 and L14 as separate commits; `git push origin HEAD:feat/m13-security` sent them to the plan branch. `main` is not touched.
- Batch 8: `git checkout -B <session branch> origin/feat/m13-security` started this session's empty branch at the plan branch. `git add` chose the L15 and L16 files, glossary, coverage and notes; `git commit` saved L15 and L16 as separate commits; `git push origin HEAD:feat/m13-security` sent them to the plan branch. `main` is not touched.
- Batch 9: `git merge --ff-only origin/feat/m13-security` brought this session's branch up to the plan branch. `git add` chose the L17 and L18 files, glossary, coverage and notes; `git commit` saved L17 and L18 as separate commits; `git push origin HEAD:feat/m13-security` sent them to the plan branch. `main` is not touched.
- Batch 10: `git reset --hard origin/feat/m13-security` started this session's empty branch at the plan branch (safe here because the branch had no work of its own). `git add` chose the L19 and L20 files, glossary, coverage and notes; `git commit` saved L19 and L20 as separate commits; `git push origin HEAD:feat/m13-security` sent them to the plan branch. `main` is not touched.
- Batch 11: `git merge --ff-only origin/feat/m13-security` brought this session's branch up to the plan branch. `git add` chose the L21 and L22 files, glossary, coverage and notes; `git commit` saved L21 and L22 as separate commits; `git push origin HEAD:feat/m13-security` sent them to the plan branch. `main` is not touched.
- Batch 12: `git fetch` downloaded the latest work and `git merge --ff-only origin/feat/m13-security` brought this session's branch up to the plan branch. `git add` chose the L23 and L24 files, glossary, coverage and notes; `git commit` saved L23 and L24 as separate commits; `git push origin HEAD:feat/m13-security` sends them to the plan branch. `main` is not touched.

## 2026-12-10 — Plan 14, finishing (M13-L25, review, pull request)

- `git merge --ff-only origin/feat/m13-security` brought this session's branch up to the plan branch.
- `git add` + `git commit`: one for lesson L25, one for the start page and its test, one for the review fixes, one for the records.
- `git push origin HEAD:feat/m13-security` sends them to the plan branch on GitHub. `main` is not touched.
- `gh pr create` asks GitHub to review and merge the plan branch into `main`. You click Merge once the `verify` check is green.

## 2026-12-10 — Plan 15 plan session (M14 CI/CD)

- `git add` chose the new plan, the progress page, the CLAUDE.md status and this journal entry for the next snapshot.
- `git commit` saved them as one commit on this session's branch.
- `git push -u origin HEAD:feat/m14-cicd` sends that commit to a new branch `feat/m14-cicd` on GitHub, which the run session builds on. `-u` remembers the link, so a later plain `git push` goes to the same place. `main` is not touched.

## 2026-12-10 — Plan 15 run session (M14 CI/CD)

- `git fetch` downloaded the latest work from GitHub without changing any file here.
- `git merge --ff-only origin/feat/m14-cicd` moved this session's branch forward to the plan branch, so it has the Plan 15 document. "ff-only" means: only slide forward, never invent a merge.
- After each task: `git add` chooses the files, `git commit` saves them as a snapshot, and `git push origin HEAD:feat/m14-cicd` sends the snapshots to the plan branch on GitHub. `main` is not touched.
- Tasks 1–3 done: each time `git add` + `git commit` saved the work and `git push origin HEAD:feat/m14-cicd` sent it to the plan branch. `main` is not touched. The next session starts from that branch.

## 2026-12-10 — Plan 15 run session 2 (M14 lessons)

- `git fetch origin` downloaded the latest work from GitHub without changing any file here.
- `git merge --ff-only origin/feat/m14-cicd` slid this session's new branch forward to the plan branch (tip `1579fed`), so it has Tasks 1–3. "ff-only" means: only move forward, never invent a merge.
- For each lesson: `git add` chooses its files and `git commit` saves them as one snapshot. After each batch of two, `git push origin HEAD:feat/m14-cicd` sends them to the plan branch on GitHub. `main` is not touched.
- Batch 2: `git commit` saved the renumbering after the L04 split, then L03, L04 and L05 one commit each; `git push origin HEAD:feat/m14-cicd` sends them to the plan branch. `main` is not touched.

## 2026-12-11 — Plan 15 run session 3 (M14 lessons from L06)

- `git fetch origin` downloaded the latest work from GitHub without changing any file here.
- `git merge --ff-only origin/feat/m14-cicd` slid this session's new branch forward to the plan branch (tip `28af98c`). "ff-only" means: only move forward, never invent a merge.
- For each lesson: `git add` chooses its files and `git commit` saves them as one snapshot. After each batch of two, `git push origin HEAD:feat/m14-cicd` sends them to the plan branch on GitHub. `main` is not touched.
- Batch 3: `git commit` saved the renumbering after the L06 split, then L06, L08 and L07 one commit each, then the progress page and this journal. `git push origin HEAD:feat/m14-cicd` sends them to the plan branch on GitHub. `main` is not touched.

## 2026-12-11 — Plan 15 run session 4 (M14 lessons from L09)

- `git fetch` downloaded the latest work from GitHub without changing any file here.
- `git merge --ff-only origin/feat/m14-cicd` slid this session's new branch forward to the plan branch (tip `8bfb7da`). "ff-only" means: only move forward, never invent a merge.
- For each lesson: `git add` chooses its files and `git commit` saves them as one snapshot. After each batch of two, `git push origin HEAD:feat/m14-cicd` sends them to the plan branch on GitHub. `main` is not touched.
- A system restart blanked this branch's pointer and the staged-file list. The saved snapshots were intact, so the pointer was set back to the last commit (`938420d`) and `git read-tree HEAD` rebuilt the list without touching any file.

## 2026-12-14 — Plan 15 run session 5 (M14 lessons from L12)

- `git fetch origin` downloaded the latest work from GitHub without changing any file here.
- `git merge --ff-only origin/feat/m14-cicd` slid this session's new branch forward to the plan branch (tip `f3eb09e`). "ff-only" means: only move forward, never invent a merge.
- For each lesson: `git add` chooses its files and `git commit` saves them as one snapshot. After each batch of two, `git push origin HEAD:feat/m14-cicd` sends them to the plan branch on GitHub. `main` is not touched.
- Batch 5: `git commit` saved L12 and L13 one commit each, then the progress page and this journal. `git push origin HEAD:feat/m14-cicd` sends them to the plan branch on GitHub. `main` is not touched.
- Batch 6: `git commit` saved the L13 fix, L14, the renumbering with L16, and L15, then `git push origin HEAD:feat/m14-cicd` sends them to the plan branch on GitHub. `main` is not touched.

## 2026-12-14 — Plan 15 run session 6 (M14 lessons from L17)

- `git fetch origin` downloaded the latest work from GitHub without changing any file here.
- `git merge --ff-only origin/feat/m14-cicd` slid this session's new branch forward to the plan branch (tip `d46789b`). "ff-only" means: only move forward, never invent a merge.
- For each lesson: `git add` chooses its files and `git commit` saves them as one snapshot. After each batch of two, `git push origin HEAD:feat/m14-cicd` sends them to the plan branch on GitHub. `main` is not touched.
- Batch 7: `git commit` saved L17 (with the renumbering), L19 and L18, then this journal note. `git push origin HEAD:feat/m14-cicd` sends them to the plan branch on GitHub. `main` is not touched.

## 2026-12-14 — Plan 15 run session 7 (M14 lessons from L20)

- `git fetch origin` downloaded the latest work from GitHub without changing any file here.
- `git merge --ff-only origin/feat/m14-cicd` slid this session's new branch forward to the plan branch (tip `cfcf09a`). "ff-only" means: only move forward, never invent a merge.
- Batch 8: `git add` + `git commit` saved L20, then the renumbering after the L21 split, then L21, L22 and this note. `git push origin HEAD:feat/m14-cicd` sends those snapshots to the plan branch on GitHub. `main` is not touched.

## 2026-12-14 (run session: Plan 15 batch 9)
- `git fetch origin` downloads the newest commits from GitHub without changing any file.
- `git merge --ff-only origin/feat/m14-cicd` moves this worktree branch forward to the tip of the plan branch; `--ff-only` refuses if it would need a real merge.
- Batch 9: `git add <files>` picks exactly the files of one lesson; `git commit -m "..."` saves them as one snapshot, so each lesson can be undone on its own.
- Batch 9: the full check (`npm run verify`) passed, so `git push origin HEAD:feat/m14-cicd` sent the new commits to the plan branch on GitHub. `main` is not touched.

## 2026-12-15 (run session 9: Plan 15 batch 10)
- `git fetch origin` downloaded the newest commits from GitHub without changing any file.
- `git merge --ff-only origin/feat/m14-cicd` moved this new worktree branch forward to the plan branch (tip `deae6f2`); `--ff-only` refuses if it would need a real merge.
- Batch 10: `git add` + `git commit` saved L25, the renumbering to 28 lessons, and L26, each as its own snapshot.
- Batch 10: the full check (`npm run verify`) passed, so `git push origin HEAD:feat/m14-cicd` sends the new commits to the plan branch on GitHub. `main` is not touched.

## 2026-12-15 (run session 10: Plan 15 batch 11)
- `git fetch` downloaded the newest commits from GitHub without changing any file.
- `git merge --ff-only origin/feat/m14-cicd` moved this new worktree branch forward to the plan branch (tip `687dfdd`); `--ff-only` refuses if it would need a real merge.
- `git add` + `git commit` saves each lesson (L27, L28) as its own snapshot, so one can be undone on its own.
- Batch 11: the full check (`npm run verify`) passed, so `git push origin HEAD:feat/m14-cicd` sends the new commits to the plan branch on GitHub. `main` is not touched.
- Finish: the branch review fixes and the handoff note were committed; `git push` sends them to `feat/m14-cicd`, then `gh pr create` opens the pull request that the owner merges.

## 2026-12-15 — Plan 16 plan session (M15)
- PR #18 (Plan 15) was merged by the owner (merge commit `10317d6`).
- `git fetch origin` downloaded GitHub's latest state without changing any file; it confirmed this worktree starts at the merged `main` (`10317d6`).
- `git switch -c feat/m15-monitoring` made the Plan 16 branch from that point, so the plan commit is the branch's first commit.
- `git add` + `git commit` saved the plan file, the CLAUDE.md status (Plan 15 merged, Plan 16 written), the progress page and this note as one snapshot.
- `git push -u origin feat/m15-monitoring` sent the branch to GitHub; `-u` remembers the link so later pushes need no extra words. `main` is not touched; it changes only through a pull request the owner merges.

## 2026-12-15 — Plan 16 run session (Tasks 1–3)
- `git fetch origin` downloaded GitHub's latest state without changing any file; `git merge --ff-only origin/feat/m15-monitoring` then moved this worktree forward to the plan commit (`bf18f5d`) without creating a merge commit (it refuses if that is not possible).
- Each task was saved with `git add` + `git commit` (one snapshot per task: simulator scenario, tested code, rubrics).
- `git push origin HEAD:feat/m15-monitoring` sent this worktree's commits to the plan branch on GitHub. `main` is not touched; it changes only through a pull request you merge.
- Batches 1 and 2 (lessons M15-L01 to L04) were each saved with `git add` + `git commit` and sent with `git push origin HEAD:feat/m15-monitoring`; the plan branch on GitHub is now at the batch 2 commit. `main` is untouched.

## 2026-12-16 — Plan 16 run session (batch 3 onwards)
- `git fetch origin` downloaded GitHub's latest state without changing any file.
- `git merge --ff-only origin/feat/m15-monitoring` moved this new worktree branch forward to the plan branch tip (`8bb3dfa`); `--ff-only` refuses if it would need a real merge.
- Batches 3 and 4 (lessons M15-L05 to L10): `git add` picks the files of one lesson and `git commit` saves them as one snapshot, so each lesson can be undone on its own. The renumbering after two lessons were split has its own commit.
- After the full check passed, `git push origin HEAD:feat/m15-monitoring` sends the commits to the plan branch on GitHub. `main` is not touched.

## 2026-12-16 — Plan 16 run session (batch 5 onwards)
- `git fetch origin` downloaded GitHub's latest state without changing any file.
- `git merge --ff-only origin/feat/m15-monitoring` moved this new worktree branch forward to the plan branch tip (`4fd43b6`); `--ff-only` refuses if it would need a real merge.
- Each lesson gets its own `git add` + `git commit`; after the full check passes, `git push origin HEAD:feat/m15-monitoring` sends the commits to the plan branch. `main` is not touched.

## 2026-12-16 — Plan 16 run session (batch 7 onwards)
- `git fetch origin` downloaded GitHub's latest state without changing any file.
- `git merge --ff-only origin/feat/m15-monitoring` moved this new worktree branch forward to the plan branch tip (`3d715ba`); `--ff-only` refuses if it would need a real merge.
- Each lesson gets its own `git add` + `git commit`; after the full check passes, `git push origin HEAD:feat/m15-monitoring` sends the commits to the plan branch. `main` is not touched.

## 2026-12-16 — Plan 16 run session (batch 9 onwards, worktree eloquent-chatelet)
- `git fetch origin` downloaded GitHub's latest state without changing any file.
- `git merge --ff-only origin/feat/m15-monitoring` moved this new worktree branch forward to the plan branch tip (`4b7a016`); `--ff-only` refuses if it would need a real merge.
- Lessons again get one `git add` + `git commit` each, then `git push origin HEAD:feat/m15-monitoring` after the full check passes. `main` is not touched.

## 2026-12-16 — Plan 16 run session (batch 11 onwards, worktree admiring-brahmagupta)
- `git fetch origin` downloaded GitHub's latest state without changing any file.
- `git merge --ff-only origin/feat/m15-monitoring` moved this new worktree branch forward to the plan branch tip (`13adab6`); `--ff-only` refuses if it would need a real merge.
- Lessons get one `git add` + `git commit` each, then `git push origin HEAD:feat/m15-monitoring` after the full check passes. `main` is not touched.
- `git push origin HEAD:feat/m15-monitoring` uploaded batch 11 (L24, L25) to the plan branch on GitHub.
- `git push origin HEAD:feat/m15-monitoring` uploaded batch 12 (L26, L27).

## 2026-12-17 - Plan 16 batch 13 (run session)

- `git fetch origin` then `git merge --ff-only origin/feat/m15-monitoring`: downloaded what was on GitHub and moved this worktree's branch forward to it (a fast-forward cannot lose work). Head was b1288d3.
- `git add` + `git commit` for M15-L28 (faster pipeline runs): saves that lesson, its flow, compare, rubric, glossary terms and exam coverage as one commit on this local branch.
- `git add` + `git commit` for M15-L29 (watch the warehouse): one more local commit; nothing is pushed until the batch verify passes.
- `git add` + `git commit` for M15-L30 (tune warehouse tables and queries).
- `git add` + `git commit` for M15-L31 (tune the real-time path), which also adds one reference file (28-restore-policy.kql) and its test updates.
- `git add` + `git commit`: ruling P39 renumbering (rubrics L33/L34/L35, references, samples test), then M15-L32 (slow visuals) as its own commit.
- `git add` + `git commit` for M15-L33 and L34 (the split BPA lessons), one commit each.

## 2026-12-18 - Plan 16 batch 16 (run session)

- `git fetch origin` then `git merge --ff-only origin/feat/m15-monitoring`: downloaded the plan branch and moved this worktree to head 568e317 (a fast-forward cannot lose work).
- `git add` + `git commit` for M15-L35 (review: what runs, what is off): the lesson, its compare, glossary terms and the two Fabric monitoring Learn modules marked covered.
- `git add` + `git commit` for Task 20 navigation: M15 sidebar entry, start-here step 16 and the M15 lesson count in the overview test.
- `git add` + `git commit` for the Plan 16 fix wave, execution record, handoff note and CLAUDE.md status; then `git push origin HEAD:feat/m15-monitoring` and a pull request.

## 2026-12-18 - Plan 17 plan session (M16 AI-assisted development)

- `git fetch origin` downloaded GitHub's latest state without changing any file; `origin/main` is the Plan 16 merge (`e256a7b`, PR #19).
- `git switch -c feat/m16-ai-assist` made the Plan 17 branch from that merge and moved onto it.
- `git add` + `git commit` saved the plan file, the CLAUDE.md status and the progress page as the branch's first commit.
- `git push -u origin feat/m16-ai-assist` uploaded the branch to GitHub and linked the local branch to it, so the run session can start from it. `main` is not touched.
