-- Objects for the report. A view is a saved query; this function is a view that takes parameters.
-- Run each DROP line on its own first, then run the CREATE block under it.
DROP VIEW IF EXISTS rpt.v_parcels;

CREATE VIEW rpt.v_parcels
AS
SELECT
    f.shipment_id,
    f.parcel_id,
    cal.calendar_date,
    cal.year,
    cal.month_number,
    cal.month_name,
    cal.day_name,
    cal.is_weekend,
    dp.depot_id,
    dp.depot_name,
    rt.route_id,
    rt.to_depot_id,
    rt.distance_km,
    cu.customer_id,
    cu.first_name,
    cu.account_type,
    f.weight_kg,
    f.is_delivered
FROM fact.parcels AS f
INNER JOIN dim.calendar AS cal ON cal.date_key = f.date_key
INNER JOIN dim.depot AS dp ON dp.depot_key = f.depot_key
INNER JOIN dim.route AS rt ON rt.route_key = f.route_key
INNER JOIN dim.customer AS cu ON cu.customer_key = f.customer_key;

-- Run this DROP line on its own first, then the CREATE block.
DROP FUNCTION IF EXISTS rpt.fn_route_day_shipments;

-- Inline function: one RETURN with a single SELECT. It gives one route's shipments on one day.
CREATE FUNCTION rpt.fn_route_day_shipments (@route_id int, @day date)
RETURNS TABLE
AS
RETURN
(
    SELECT
        rt.route_id,
        cal.calendar_date,
        COUNT(DISTINCT f.shipment_id) AS shipments,
        COUNT(*) AS parcels
    FROM fact.parcels AS f
    INNER JOIN dim.route AS rt ON rt.route_key = f.route_key
    INNER JOIN dim.calendar AS cal ON cal.date_key = f.date_key
    WHERE rt.route_id = @route_id
      AND cal.calendar_date = @day
    GROUP BY rt.route_id, cal.calendar_date
);

-- Try it: route 4 on 2026-09-01.
SELECT route_id, calendar_date, shipments, parcels
FROM rpt.fn_route_day_shipments(4, '2026-09-01');
