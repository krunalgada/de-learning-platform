# Sample learner repos

`build-samples.mjs` builds two throw-away learner repos with real Git history, so we can test `check.py` without a real learner.

```
node evaluation/samples/build-samples.mjs <some-empty-folder>
```

It creates `good/` (every check passes) and `broken/` (planted mistakes below). Both play the learner's **SwiftShip repo** (`ss-data-platform`): they start as a copy of `learner-template/`, with module folders at the repo root (for example `m03-requirements/`). The FreshMart repo is never checked. Each gets its own Git settings, so your global Git config is never used. The tests (`site/tests/unit/samples.test.ts`) build them in your temp folder and delete them afterwards.

## Planted mistakes in `broken/`

| Planted mistake | Check id that catches it | Lesson |
|---|---|---|
| Only 3 commits | `min-commits` | M02-L01 |
| No feature branch was merged | `feature-branch-merged` | M02-L01 |
| No merge commit at all | `has-merge` | M02-L01 |
| No merge conflict was resolved | `conflict-resolved` | M02-L01 |
| `context-diagram.md` is missing | `context-diagram-exists` and `context-actors` | M03-L01 |
| `ROUTE` entity is missing from the ER diagram | `er-entities`, `er-relationships` (DEPOT-ROUTE, ROUTE-SHIPMENT), `er-keys` | M03-L01 |
| `PARCEL` has no `PK` attribute | `er-keys` | M03-L01 |

## What the Git checks look for (plain English)

- **Commits:** a commit is one saved snapshot of your work. `check.py` counts them with `git rev-list --count HEAD`.
- **Merge commit:** a commit with two parents. It is what Git makes when it joins a branch back into `main`. Use `git merge --no-ff` so Git always makes one.
- **Branch merged:** a merge commit whose message names a branch like `feature/*`, for example "Merge branch 'feature/add-depots'" or a GitHub "Merge pull request #1 from you/feature/add-depots". A fast-forward merge makes no merge commit, so use `git merge --no-ff`.
- **Conflict resolved:** a conflict happens when two branches change the same line. Git stops and asks you to choose. `check.py` counts a merge commit as a resolved conflict if redoing that merge would conflict again (works whether you kept one side or blended both), or if the merge result differs from both parents.
- **No Git folder:** if the folder is not a Git repo, the Git checks fail with a hint to go back to M02 Stage 1, and the file checks still run.
