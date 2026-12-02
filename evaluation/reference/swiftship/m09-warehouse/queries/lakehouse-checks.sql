-- Run this in the SQL analytics endpoint of your lakehouse (it can read tables, not change them).
-- Check 1 (R2): route 4 on 2026-09-01, read from the gold table.
SELECT route_id, booked_date, shipments, parcels
FROM gold.daily_route_shipments
WHERE route_id = 4
  AND booked_date = '2026-09-01';

-- Check 2: the same number, added up again from the silver parcels.
SELECT route_id, booked_date, COUNT(DISTINCT shipment_id) AS shipments, COUNT(*) AS parcels
FROM silver.parcel_shipments
WHERE route_id = 4
  AND booked_date = '2026-09-01'
GROUP BY route_id, booked_date;
