-- usp_late_shipments_by_depot: for each depot, how many shipments starting there were delivered late.
-- The bracketed SELECT is a correlated subquery: it runs once per depot.
CREATE PROCEDURE dbo.usp_late_shipments_by_depot
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        d.depot_id,
        d.depot_name,
        (
            SELECT COUNT(*)
            FROM dbo.shipments AS s
            JOIN dbo.routes AS r ON r.route_id = s.route_id
            WHERE r.from_depot_id = d.depot_id
              AND s.status = N'delivered'
              AND CAST(s.delivered_ts AS date) > s.promised_date
        ) AS late_shipments
    FROM dbo.depots AS d
    ORDER BY late_shipments DESC, d.depot_id;
END;
