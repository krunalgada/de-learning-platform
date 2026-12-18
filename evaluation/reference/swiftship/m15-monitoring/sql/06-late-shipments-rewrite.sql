-- 06-late-shipments-rewrite.sql: the same report as dbo.usp_late_shipments_by_depot, written with one JOIN and one GROUP BY.
-- It runs as a plain query, so nothing in the database changes. The DECLARE line stands in for the procedure's parameter.
DECLARE @depot_id int = 9;

SELECT
    r.route_id,
    r.to_depot_id,
    COUNT(*) AS late_shipments
FROM dbo.routes AS r
JOIN dbo.shipments AS s ON s.route_id = r.route_id
WHERE r.from_depot_id = @depot_id
  AND s.status = N'delivered'
  AND CAST(s.delivered_ts AS date) > s.promised_date
GROUP BY r.route_id, r.to_depot_id
ORDER BY late_shipments DESC, r.route_id;
