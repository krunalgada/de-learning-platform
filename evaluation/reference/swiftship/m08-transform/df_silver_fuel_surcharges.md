# df_silver_fuel_surcharges (SwiftShip)

## Query
fuel_surcharges: Get data, Lakehouse connector, the same lakehouse, table bronze.fuel_surcharges.

## Steps
1. Change type: week_starting to Date, surcharge_pct to Decimal number.
2. Remove duplicates on week_starting (R7: one value per week). No merge with another query is needed.

## Data destination
- Lakehouse, Navigate using full hierarchy, the same lakehouse, schema silver, table silver.fuel_surcharges.
- Automatic settings: Replace.

## Row count after the run
- silver.fuel_surcharges: 9 (one row per week; the count stays 9, the step is a guard for later files).

## Schedule
- Schedule set: repeat every 5 minutes, start 14:10, end today 14:30, time zone: my own (India Standard Time).
- Next run time read: today 14:10.
- Scheduled run seen: started 14:10, Type Scheduled, status Succeeded.
- Row count after the scheduled run: silver.fuel_surcharges 9 (the same as before).
- Turned it off: switched the schedule Off and applied it at 14:12; no next run time shows. Off; no run after 14:12 in Recent runs, checked at 14:20.
