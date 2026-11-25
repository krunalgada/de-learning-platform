# pl_land_to_bronze (SwiftShip)

## Activities
1. Copy rate_cards: source is the Azure Data Lake Storage Gen2 connection stssabdev-landing, path landing/rate_cards/2026/11 with the wildcard *.csv, destination table bronze.rate_cards, table action Overwrite.
2. Copy fuel_surcharges: source is the same connection, path landing/fuel_surcharges/2026/11 with the wildcard *.json, destination table bronze.fuel_surcharges, table action Overwrite.

## Row counts from the run
- bronze.rate_cards: 42 rows, the same as the three rate card files together (14 + 14 + 14).
- bronze.fuel_surcharges: 9 rows, the same as the surcharge file.
