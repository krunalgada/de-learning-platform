-- September 2026 shipments per route, then three kinds of rank inside each starting depot.
-- RANK leaves a gap after a tie, DENSE_RANK does not, ROW_NUMBER never ties.
WITH route_month AS
(
    SELECT
        dp.depot_id,
        rt.route_id,
        COUNT(DISTINCT f.shipment_id) AS shipments
    FROM fact.parcels AS f
    INNER JOIN dim.depot AS dp ON dp.depot_key = f.depot_key
    INNER JOIN dim.route AS rt ON rt.route_key = f.route_key
    INNER JOIN dim.calendar AS cal ON cal.date_key = f.date_key
    WHERE cal.year = 2026
      AND cal.month_number = 9
    GROUP BY dp.depot_id, rt.route_id
)
SELECT
    depot_id,
    route_id,
    shipments,
    RANK() OVER (PARTITION BY depot_id ORDER BY shipments DESC) AS shipment_rank,
    DENSE_RANK() OVER (PARTITION BY depot_id ORDER BY shipments DESC) AS shipment_dense_rank,
    ROW_NUMBER() OVER (PARTITION BY depot_id ORDER BY shipments DESC) AS shipment_row_number
FROM route_month
ORDER BY depot_id, shipment_rank, route_id;

-- The top route from each depot: rank first, then keep rank 1.
WITH route_month AS
(
    SELECT
        dp.depot_id,
        rt.route_id,
        COUNT(DISTINCT f.shipment_id) AS shipments
    FROM fact.parcels AS f
    INNER JOIN dim.depot AS dp ON dp.depot_key = f.depot_key
    INNER JOIN dim.route AS rt ON rt.route_key = f.route_key
    INNER JOIN dim.calendar AS cal ON cal.date_key = f.date_key
    WHERE cal.year = 2026
      AND cal.month_number = 9
    GROUP BY dp.depot_id, rt.route_id
),
ranked AS
(
    SELECT
        depot_id,
        route_id,
        shipments,
        RANK() OVER (PARTITION BY depot_id ORDER BY shipments DESC) AS shipment_rank
    FROM route_month
)
SELECT depot_id, route_id, shipments
FROM ranked
WHERE shipment_rank = 1
ORDER BY depot_id, route_id;

-- Route 4: shipments per day from 2026-09-01 to 2026-09-15, with a running total.
WITH route_day AS
(
    SELECT
        cal.calendar_date,
        COUNT(DISTINCT f.shipment_id) AS shipments
    FROM fact.parcels AS f
    INNER JOIN dim.route AS rt ON rt.route_key = f.route_key
    INNER JOIN dim.calendar AS cal ON cal.date_key = f.date_key
    WHERE rt.route_id = 4
      AND cal.calendar_date BETWEEN '2026-09-01' AND '2026-09-15'
    GROUP BY cal.calendar_date
)
SELECT
    calendar_date,
    shipments,
    SUM(shipments) OVER (ORDER BY calendar_date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total
FROM route_day
ORDER BY calendar_date;
