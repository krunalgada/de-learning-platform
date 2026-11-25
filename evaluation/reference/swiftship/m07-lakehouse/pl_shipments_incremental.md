# pl_shipments_incremental (SwiftShip)

## Activities
Two branches start together.
1. Branch one, Lookup: the newest booked_ts in bronze.shipments (the watermark).
2. Branch one, Copy: rows from dbo.shipments where booked_ts is greater than the watermark, into bronze.shipments, table action Append.
3. Branch two, Lookup: the newest shipment_id in bronze.parcels (MAX(shipment_id)).
4. Branch two, Copy: rows from dbo.parcels where shipment_id is greater than that number, into bronze.parcels, table action Append.

## Watermark values
- Shipments (booked_ts) before the first run: 2026-10-31T17:21:56. After: 2026-11-07T16:46:01.
- Parcels (shipment_id) before the first run: 1500. After: 1650.

## Row counts from the run
- First run after adding the November week: 150 shipments and 255 parcels copied.
- Second run with nothing new: 0 shipments and 0 parcels copied.
- Bronze now holds 1650 shipments and 2746 parcels.
