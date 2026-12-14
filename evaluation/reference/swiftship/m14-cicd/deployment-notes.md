# SwiftShip deployment notes (M14-L24)

Deployment pipeline: dp_parcels. Stages: Development (ws-ss-dev), Test (ws-ss-test), Production (ws-ss-prod).

## What I deployed from dev to test

I ticked rep_parcels, pl_source_check, the lakehouse and the warehouse, then Select related. The model
and vl_sources came with them.

I did not deploy the real-time items, the mirrored database or sm_parcels_large: they keep running, or need
their own refresh rules.

## After the deployment

- In ws-ss-test I set the active value set of vl_sources to test.
- pl_source_check ran and database_name was sqldb-ss-test.
- The lineage view shows the test model still reading the warehouse in ws-ss-dev. A Direct Lake model is not
  re-pointed by a deployment, so the test report is not tested yet. M14-L25 fixes this.
- A deployment copies definitions, not data.
