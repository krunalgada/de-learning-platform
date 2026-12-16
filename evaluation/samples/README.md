# Sample learner repos

`build-samples.mjs` builds four throw-away learner repos with real Git history, so we can test `check.py` without a real learner.

```
node evaluation/samples/build-samples.mjs <some-empty-folder>
```

It creates `good/` (every M02 to M05 check passes; its `m05-source-db/` is a copy of the reference SQL project without `bin/` and `obj/`, and the M04 files are short sample texts) and `broken/` (planted mistakes below). The good repo's M03 files are copied from the reference answer in `evaluation/reference/swiftship/m03-requirements/` (it never goes on the site), and it has an `origin` remote, `https://github.com/example-learner/ss-data-platform.git`, which is only an address: nothing is pushed or contacted. The broken variants are written inline in the script. Both play the learner's **SwiftShip repo** (`ss-data-platform`): they start as a copy of `learner-template/`, with module folders at the repo root (for example `m03-requirements/`). The FreshMart repo is never checked. Each gets its own Git settings, so your global Git config is never used. The tests (`site/tests/unit/samples.test.ts`) build them in your temp folder and delete them afterwards.

## Planted mistakes in `broken/`

| Planted mistake | Check id that catches it | Lesson |
|---|---|---|
| Only 3 commits | `min-commits` | M02-L01 |
| No feature branch was merged | `feature-branch-merged` | M02-L02 |
| No merge commit at all | `has-merge` | M02-L02 |
| No merge conflict was resolved | `conflict-resolved` | M02-L03 |
| No `origin` remote (not linked to GitHub) | `github-remote` | M02-L04 |
| `context-diagram.md` is missing | `context-diagram-exists` and `context-actors` | M03-L01 |
| `ROUTE` entity is missing from the ER diagram | `er-entities`, `er-relationships` (DEPOT-ROUTE, ROUTE-SHIPMENT), `er-keys` | M03-L02 |
| `PARCEL` has no `PK` attribute | `er-keys` | M03-L02 |
| `cleanup-log.md` and `gateway-choices.md` are missing | `cleanup-log-exists`, `gateway-choices-exists` | M04-L03, M04-L04 |
| No `ss_source.sqlproj` (so the build fails too), no `PostDeployment.sql`, no `special-tables.md` | `sqlproj-exists`, `project-builds`, `post-deploy-script-exists`, `special-tables-exists` | M05-L04, M05-L09, M05-L19 |
| `fn_route_shipments.sql` is missing from the project folder | `functions-defined` (the other M05 `sql_defines` checks pass) | M05-L13 |
| `m10-semantic-model/swiftship-theme.json` is missing (every other M10 file is there) | `theme-exists` (the only M10 failure) | M10-L12 |
| `m11-real-time/kql/05-late-shipments.kql` is missing (every other M11 file is there) | `view-and-function-defined` (the only M11 failure) | M11-L07 |

M00 has no checks, and the M01 checks (`git-installed`, `vscode-installed`, `azure-cli-installed`, `git-name-set`, `git-email-set`, `azure-signed-in`) depend on the tools installed on the machine, so the sample repos and the tests never run them.

## `broken-m14/`

A copy of `good/` without `.github/workflows/sql-cd.yml`, so `python check.py M14` fails only `cd-workflow-deploys-safely` (M14-L08). It is separate from `broken/` because the M14-L09 check needs a merged feature branch, and `broken/` must have no merge at all.

## `broken-m15/`

A copy of `good/` with one more commit that drops the `## L20` pipeline entry from `m15-monitoring/incident-log.md` (the L21 to L24 entries stay). `python check.py M15` then fails only `incident-names-pipeline` (M15-L20). The good repo has the two M15 branches merged (`perf/late-shipments` for the faster report, `perf/model-bpa` for the model fix), and its `m15-monitoring/` folder is a copy of `evaluation/reference/swiftship/m15-monitoring/`.

## What the Git checks look for (plain English)

- **Commits:** a commit is one saved snapshot of your work. `check.py` counts them with `git rev-list --count HEAD`.
- **Merge commit:** a commit with two parents. It is what Git makes when it joins a branch back into `main`. Use `git merge --no-ff` so Git always makes one.
- **Branch merged:** a merge commit whose message names a branch like `feature/*`, for example "Merge branch 'feature/add-depots'" or a GitHub "Merge pull request #1 from you/feature/add-depots". A fast-forward merge makes no merge commit, so use `git merge --no-ff`.
- **Conflict resolved:** a conflict happens when two branches change the same line. Git stops and asks you to choose. `check.py` counts a merge commit as a resolved conflict if redoing that merge would conflict again (works whether you kept one side or blended both), or if the merge result differs from both parents.
- **No Git folder:** if the folder is not a Git repo, the Git checks fail with a hint to go back to M02 Stage 1, and the file checks still run.
