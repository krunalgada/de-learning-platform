-- usp_late_shipments_by_depot: for one depot, each route that starts there and has late shipments.
-- Late = delivered, and delivered on a later day than promised_date.
-- Example:  EXEC dbo.usp_late_shipments_by_depot @depot_id = 9;
-- One JOIN and one GROUP BY: the database reads the shipments once and counts every route in a single pass.
-- (M15 rewrote the version that ran a subquery per route.) A route with no late shipment has no row to count, so it is not listed.
CREATE PROCEDURE dbo.usp_late_shipments_by_depot
    @depot_id int
AS
BEGIN
    SET NOCOUNT ON;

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
END;
