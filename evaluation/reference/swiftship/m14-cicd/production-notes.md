# SwiftShip production notes (M14-L27)

## Production rules

On the Production stage of dp_parcels I added two parameter rules for sm_parcels, WorkspaceId and
WarehouseId, with the ws-ss-prod workspace id and warehouse id. Then I deployed sm_parcels again and
refreshed it.

## Lineage

The lineage view of ws-ss-prod shows sm_parcels reading the warehouse in ws-ss-prod.

## Lookup result

The active value set of vl_sources in ws-ss-prod is prod. pl_source_check ran and database_name was
sqldb-ss-prod.

## Paused check

After the run, sqldb-ss-prod showed Paused.
