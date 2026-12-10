# SwiftShip environments (M14-L01, Fabric rows added in M14-L14)

Requirement R15: no change reaches the people who use the data until it has been built, tested and approved.

| Environment | Azure SQL database | Who deploys the database | Identity | Fabric workspace | Who changes the workspace |
|---|---|---|---|---|---|
| dev | sqldb-ss-dev | me, by hand while building | my own sign-in | ws-ss-dev | me; it is the only workspace connected to Git |
| test | sqldb-ss-test | GitHub Actions (sql-cd), after every merge to main | id-ss-deploy-test | ws-ss-test | the deployment pipeline only |
| prod | sqldb-ss-prod | Azure Pipelines (release), after the prod approval | id-ss-release-prod | ws-ss-prod | the deployment pipeline only, after the release checklist |

## How Fabric content moves

Git holds the dev workspace (branch main, folder fabric/). A deployment pipeline, dp_parcels, copies items
from ws-ss-dev to ws-ss-test and then to ws-ss-prod. I chose this over Git branches per stage because
SwiftShip is one person and wants to compare two stages before deploying.

Nobody edits an item in ws-ss-prod by hand.
