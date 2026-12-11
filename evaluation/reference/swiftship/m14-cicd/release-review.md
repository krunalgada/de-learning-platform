# SwiftShip release review (M14-L22)

## R15, line by line

| The test says | Where I proved it |
|---|---|
| A pull request that breaks the build can't be merged green | sql-ci went red on the typo I made on purpose |
| A merged change reaches the test database within minutes and its tests pass | the sql-cd run after the depot targets merge |
| The production database does not change until the release is approved | the release run waited at the Prod stage |
| The production workspace does not change until the release is approved | nothing moved until I filled in the release checklist and deployed |
| The approval names who approved it | the approval record on the release run shows my name |

## What runs on its own

sql-cd, and only after a merge to main that touches the database project, its tests or the workflow.
Nothing is scheduled. The release pipeline starts only by hand.

## What expires

The GitHub token Fabric uses, after 30 days. Git operations in the workspace fail until I make a new one.

## What it costs

Nothing. The databases are on the free offer and pause by themselves, and Azure DevOps shows no paid
parallel job. I checked that test and prod show Paused.
