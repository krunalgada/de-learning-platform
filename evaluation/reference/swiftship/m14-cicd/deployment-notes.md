# SwiftShip deployment notes (M14-L19)

Deployment pipeline: dp_parcels. Stages: Development (ws-ss-dev), Test (ws-ss-test), Production (ws-ss-prod).

## What I deployed from dev to test

I ticked rep_parcels and pl_source_check, then Select related. The model, the warehouse, the lakehouse and
vl_sources came with them.

I did not deploy the real-time items, the mirrored database or sm_parcels_large: they keep running, or need
their own refresh rules.

## After the deployment

- In ws-ss-test I set the active value set of vl_sources to test.
- pl_source_check ran and database_name was sqldb-ss-test.
- The lineage view shows the test report on the test model, and the test model on the test warehouse.
- rep_parcels opens with empty visuals. A deployment copies definitions, not data.
