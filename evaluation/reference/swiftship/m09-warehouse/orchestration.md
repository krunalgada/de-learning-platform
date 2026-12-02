# orchestration (SwiftShip)

## pl_bronze_to_gold after this lesson
The seven M08 activities, then five Stored procedure activities, each using the warehouse connection and chained On success:
1. etl.usp_load_dim_depot
2. etl.usp_load_dim_route
3. etl.usp_load_dim_customer
4. etl.usp_load_route_groups
5. etl.usp_load_fact_parcels

## Run
- Saved, validated and ran once: Succeeded. Every activity Succeeded.
- Read in Monitor: the five new activities ran in the order above.

## Counts after the run (unchanged)
- fact.parcels 2746
- dim.customer 409 (401 current, 8 expired)
- dim.depot 13 (12 depots and the unknown member)
- dim.route 31 (30 routes and the unknown member)

## Why the reference copy stays a separate pipeline
- pl_reference_to_warehouse wakes the Azure SQL database. The daily pipeline must not.
