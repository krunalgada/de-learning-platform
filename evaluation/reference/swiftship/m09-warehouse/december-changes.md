# December changes (SwiftShip)

## What I ran
- Woke the database, then ran `customers_2026-12-changes.sql` in the Azure SQL query editor: 6 account type changes (personal to business), 2 city moves, 1 name fix, 1 depot renamed.
- Ran `pl_sql_full_to_bronze`, then Refresh now on `df_silver_reference`.

## What I checked in the SQL analytics endpoint
- `silver.customers`, customer 216: account_type is now `business` and first_name is `Sophia` (it was `personal` and `Sofia`).
- `silver.depots`, depot 12: depot_name is now `SwiftShip Sheffield Hub`.
- Row counts did not change: 400 customers, 12 depots.

## Paused check
- Azure SQL database status after the work: Paused (I checked it in the portal).
