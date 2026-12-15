# SwiftShip database configuration notes (M15-L02)

What I read from sqldb-ss-dev: the edition and service objective, the resource limits, the scoped settings such as MAXDOP, and the last hour of CPU, data IO and log use.

| Environment | Tier today | Recommendation |
|---|---|---|
| Dev | Free serverless General Purpose | Keep it: changing tier would lose the free offer |
| Test | Free serverless General Purpose | Keep it: tests are short |
| Production | Free serverless General Purpose | A real SwiftShip production database would be General Purpose provisioned, so it never pauses and its cores are reserved |

I changed nothing. Serverless pauses when idle, which is why the first query after a pause is slow.
