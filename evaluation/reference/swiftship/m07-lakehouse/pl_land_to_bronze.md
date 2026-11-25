# pl_land_to_bronze (SwiftShip)

## Activities
1. Copy rate_cards: source Files/landing/rate_cards (CSV), sink table bronze.rate_cards, table action Overwrite.
2. Copy fuel_surcharges: source Files/landing/fuel_surcharges (JSON), sink table bronze.fuel_surcharges, table action Overwrite.

## Row counts from the run
- bronze.rate_cards: same number of rows as the three rate card files together.
- bronze.fuel_surcharges: same number of rows as the surcharge file.
