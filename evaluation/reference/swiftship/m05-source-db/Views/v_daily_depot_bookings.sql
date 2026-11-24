-- v_daily_depot_bookings: one row per starting depot per day: bookings and parcels.
CREATE VIEW dbo.v_daily_depot_bookings
AS
SELECT
    d.depot_id,
    d.depot_name,
    CAST(s.booked_ts AS date)   AS booking_date,
    COUNT(DISTINCT s.shipment_id) AS shipment_count,
    COUNT(p.parcel_id)          AS parcel_count
FROM dbo.shipments AS s
JOIN dbo.routes AS r ON r.route_id = s.route_id
JOIN dbo.depots AS d ON d.depot_id = r.from_depot_id
JOIN dbo.parcels AS p ON p.shipment_id = s.shipment_id
GROUP BY d.depot_id, d.depot_name, CAST(s.booked_ts AS date);
