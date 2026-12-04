# incremental-refresh (SwiftShip)

Model: sm_parcels_large, table Parcels agg (3 years kept, last 10 days refreshed).

## Before the refresh
Desktop showed November only: parcel_rows summed to 255.

## After one Refresh now
Parcels agg has 1161 rows and parcel_rows sums to 2746.

## The 10-day window
It brought no new rows, because the data ends before it.
