-- v_daily_depot_bookings: one row per starting depot per booking day, with how many shipments were booked.
-- A shipment belongs to the depot its route starts from (from_depot_id).
-- The parcels table is not joined on purpose: a shipment with no parcels must still be counted.
CREATE VIEW dbo.v_daily_depot_bookings
AS
SELECT
    d.depot_id,
    d.depot_name,
    -- CAST(... AS date) cuts the time off, so every booking made on the same day lands in one group.
    CAST(s.booked_ts AS date) AS booking_date,
    COUNT(*)                  AS shipment_count
FROM dbo.shipments AS s
JOIN dbo.routes AS r ON r.route_id = s.route_id
JOIN dbo.depots AS d ON d.depot_id = r.from_depot_id
GROUP BY d.depot_id, d.depot_name, CAST(s.booked_ts AS date);
