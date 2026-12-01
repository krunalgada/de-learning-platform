# pl_bronze_to_gold (SwiftShip)

## Activities
1. Dataflow: df_silver_reference
2. Dataflow: df_silver_fuel_surcharges
3. Notebook: nb_silver_rate_cards
4. Notebook: nb_silver_shipments, base parameter lookback_days (Int) = 7
5. Notebook: nb_silver_parcel_shipments
6. Notebook: nb_gold_daily_routes
7. Notebook: nb_gold_parcel_surcharges

## Run
- Run status: Succeeded. Every activity Succeeded, each one after the one before it.
- Durations: df_silver_reference 1 min 10 s, df_silver_fuel_surcharges 1 min 5 s, nb_silver_rate_cards 40 s, nb_silver_shipments 55 s, nb_silver_parcel_shipments 45 s, nb_gold_daily_routes 35 s, nb_gold_parcel_surcharges 40 s.
- Input: lookback_days 7 (the Input of the nb_silver_shipments row).
- nb_silver_shipments: the MERGE inserted 0 and updated 0 rows (silver was already up to date).

## Row counts after the run
- silver.routes 30, silver.depots 12, silver.customers 400, silver.fuel_surcharges 9
- silver.rate_cards 36
- silver.shipments 1650, silver.parcels 2746
- silver.parcel_shipments 2746
- gold.daily_route_shipments 1161 (3 month folders)
- silver.surcharge_days 63, gold.parcel_surcharges 2746 (250 without a surcharge)

## Notebook schedule
- Opened from the item's three-dots menu (not Run, Schedule) on nb_gold_daily_routes.
- Schedule: switched on, repeat every 5 minutes, start 14:10, end today 14:30, time zone: my own (India Standard Time).
- Next run time read: today 14:10.
- Turned it off: switched Off and applied it at 14:12; the schedule now reads Off.
- Checked it stayed off: after 14:15 Monitor showed no run in Monitor after 14:12 for nb_gold_daily_routes.
