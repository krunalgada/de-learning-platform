# pl_sql_full_to_bronze (SwiftShip)

## Activities
1. ForEach over the five tables: customers, depots, shipments, parcels, scans.
2. Inside it, a Copy from the Azure SQL table to bronze.<table>, table action Overwrite.

## Row counts from the run
- Each bronze table had the same row count as the source table, which I counted in the SQL database.
- I checked that the database paused again afterwards.
