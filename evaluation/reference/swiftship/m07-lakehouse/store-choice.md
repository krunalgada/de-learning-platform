# SwiftShip store choice

## Choice for the raw and cleaned data: lakehouse

- SwiftShip receives rate card and fuel surcharge files whose columns change from month to month. A lakehouse keeps files and tables together and does not need a fixed shape first.
- Bronze, silver and gold can all live in one lakehouse as three schemas.

## Why not the others (for now)

- Warehouse: good for the finished tables that analysts query with T-SQL. I will use it later for gold tables, not for the raw files.
- Eventhouse: made for a constant stream of events. SwiftShip's data arrives in daily batches in this project, so it does not fit yet.
- SQL database: this is the booking system itself, the source I copy from, not the place to analyse from.
