# pl_shipments_incremental (SwiftShip)

## Activities
1. Lookup: the latest booked_ts in bronze.shipments (the watermark).
2. Copy: rows from dbo.shipments where booked_ts is greater than the watermark, into bronze.shipments, table action Append.

## Row counts from the run
- First run after adding new shipments: only the new shipments were copied.
- Second run with nothing new: 0 rows copied.
