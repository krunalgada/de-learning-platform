-- Run this in your warehouse. {{LAKEHOUSE}}.gold.daily_route_shipments is a three-part name:
-- database (the lakehouse), schema, table. It reads the lakehouse without copying it.
SELECT TOP 5 route_id, booked_date, shipments, parcels
FROM {{LAKEHOUSE}}.gold.daily_route_shipments
WHERE booked_date = '2026-09-01'
ORDER BY shipments DESC;

-- All routes on that day, added up.
SELECT SUM(shipments) AS all_routes_shipments
FROM {{LAKEHOUSE}}.gold.daily_route_shipments
WHERE booked_date = '2026-09-01';
