-- 06-same-answer.sql: prove the rewrite returns the same rows as the procedure.
-- Both results go into table variables (they vanish when the query ends), then EXCEPT shows rows that are in one and not the other.
-- You want 0 rows from each of the two last SELECTs.
DECLARE @depot_id int = 9;

DECLARE @old TABLE (route_id int, to_depot_id int, late_shipments int);
DECLARE @new TABLE (route_id int, to_depot_id int, late_shipments int);

-- The procedure as it stands today
INSERT INTO @old
EXEC dbo.usp_late_shipments_by_depot @depot_id = @depot_id;

-- The rewrite, as a plain query
INSERT INTO @new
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

SELECT COUNT(*) AS rows_in_old FROM @old;
SELECT COUNT(*) AS rows_in_new FROM @new;

-- Rows only the procedure returns (want 0)
SELECT route_id, to_depot_id, late_shipments FROM @old
EXCEPT
SELECT route_id, to_depot_id, late_shipments FROM @new;

-- Rows only the rewrite returns (want 0)
SELECT route_id, to_depot_id, late_shipments FROM @new
EXCEPT
SELECT route_id, to_depot_id, late_shipments FROM @old;
