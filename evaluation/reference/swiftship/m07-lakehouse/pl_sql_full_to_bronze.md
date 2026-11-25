# pl_sql_full_to_bronze (SwiftShip)

## Activities
1. ForEach over the five tables: depots, routes, customers, shipments, parcels.
2. Inside it, a Copy from dbo.<table> in the Azure SQL database to bronze.<table>, table action Overwrite.

## Row counts from the run
- depots 12, routes 30, customers 400, shipments 1500, parcels 2491.
- Each bronze table had the same row count as the source table, which I counted in the SQL database.
- I checked that the database paused again afterwards.
