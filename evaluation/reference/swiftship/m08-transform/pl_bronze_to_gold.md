# pl_bronze_to_gold (SwiftShip)

## Activities (each one runs when the one before it succeeds)
1. Dataflow: df_silver_reference
2. Dataflow: df_silver_fuel_surcharges
3. Notebook: nb_silver_rate_cards
4. Notebook: nb_silver_shipments, base parameter lookback_days (Int) = 7
5. Notebook: nb_silver_parcel_shipments
6. Notebook: nb_gold_daily_routes
7. Notebook: nb_gold_parcel_surcharges

## Run (read in Monitor)
- Every activity Succeeded.
- nb_silver_shipments: the MERGE inserted 0 and updated 0 rows (silver was already up to date).

## Row counts after the run
- silver.routes 30, silver.depots 12, silver.customers 400, silver.fuel_surcharges 9
- silver.rate_cards 36
- silver.shipments 1650, silver.parcels 2746
- silver.parcel_shipments 2746
- gold.daily_route_shipments 1161 (3 month folders)
- silver.surcharge_days 63, gold.parcel_surcharges 2746 (250 without a surcharge)

## Notebook schedule
- nb_gold_daily_routes: Run, Schedule, on, with an end date of today. Saw the next run time, then turned the schedule off.
