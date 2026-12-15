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
  re-pointed by a deployment, so the test report was not tested yet (fixed in M14-L25, below).
- A deployment copies definitions, not data.

## Test model (M14-L25)

- sm_parcels now builds its OneLake address from two text parameters, WorkspaceId and WarehouseId. Their
  values in Git are the ws-ss-dev ids. The change went through a pull request and Update all.
- On the Test stage of dp_parcels I added two parameter rules for sm_parcels with the ws-ss-test workspace id
  and warehouse id, then deployed sm_parcels again and refreshed it.
- The lineage view of ws-ss-test shows sm_parcels reading the warehouse in ws-ss-test.
- rep_parcels opens with blank visuals: test holds definitions, not data.
