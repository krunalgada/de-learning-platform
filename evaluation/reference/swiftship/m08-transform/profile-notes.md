# Profile of the SwiftShip bronze tables (nb_explore_bronze)

Bronze row counts: bronze.shipments 1650, bronze.parcels 2746, bronze.rate_cards 42.

## Problems found

| Table | Column | Problem | Count | Requirement it breaks | What silver does |
|---|---|---|---|---|---|
| bronze.rate_cards | every column | Exact duplicate rows (all rows minus distinct rows) | 6 | R6: each carrier and weight band appears once | Drop the duplicates (bronze keeps them, R8) |
| bronze.rate_cards | valid_from | Dates written as DD/MM/YYYY instead of year-month-day | 9 | R6: every date reads year-month-day | Read both formats into one date column |
| bronze.shipments | delivered_ts | Empty (NULL): the shipment is not delivered yet | 605 | R3 and R4 need to know which shipments are delivered | Keep it empty and add is_delivered (true / false) |

## How I found them
- Null counts per column with a list comprehension over df.columns: only delivered_ts has empty values.
- Duplicates: count() minus dropDuplicates().count() on bronze.rate_cards.
- DD/MM dates: valid_from values that contain a "/".
- Not delivered: a %%sql cell counting shipments where delivered_ts IS NULL.
