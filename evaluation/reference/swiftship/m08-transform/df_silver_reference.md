# df_silver_reference (SwiftShip)

## Queries
Source for all three: Get data, Lakehouse connector, the same lakehouse, schema bronze.
1. routes from bronze.routes
2. depots from bronze.depots
3. customers from bronze.customers

## Steps
- routes: change type of route_id, from_depot_id, to_depot_id and distance_km to Whole number.
- depots: change type of depot_id to Whole number, opened_on to Date.
- customers: change type of customer_id to Whole number, joined_on to Date.
- Column quality, Column distribution and Column profile (View tab) showed no empty or error values in these three tables.

## Data destination
- Each query: destination Lakehouse, Navigate using full hierarchy, the same lakehouse, schema silver, table with the same name (silver.routes, silver.depots, silver.customers).
- Automatic settings: Replace (the table is dropped and written again on every run).

## Row counts after Save and run (SQL analytics endpoint)
- silver.routes: 30
- silver.depots: 12
- silver.customers: 400
