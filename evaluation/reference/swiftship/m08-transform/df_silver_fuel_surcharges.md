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
- Turned the scheduled refresh on with an end date of today, saw the next run time, then turned it off again.
