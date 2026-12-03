# xmla-deploy (SwiftShip)

## XMLA setting
1. XMLA Endpoint is already Read Write on the capacity (set in M10-L02). I did not change it. It goes back
   to Read Only at the end of M10-L20.

## Opened
2. Tabular Editor 2 opened sm_parcels from the workspace address. I read Shipment count and changed nothing.

## Deployed
3. Deployed a copy named sm_parcels_xmla (summary: Create new database) and saw it in the workspace.

## Deleted
4. Deleted sm_parcels_xmla in the workspace. sm_parcels is still there.

## How I would prove the copy matches
5. Before deleting, ask the copy for shipments on route 4 on 2026-09-01. I expect 1, as sm_parcels gave.

I never saved a change into sm_parcels itself: its source of truth is the project in Git.
