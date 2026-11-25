-- usp_late_shipments_by_depot: for one depot, each route that starts there and has late shipments.
-- Late = delivered, and delivered on a later day than promised_date.
CREATE PROCEDURE dbo.usp_late_shipments_by_depot
    @depot_id int
AS
BEGIN
    SET NOCOUNT ON;

    -- The inner SELECT list holds a correlated subquery: it uses the outer row's route_id,
    -- so it runs once per route. The outer SELECT then keeps only routes with at least one late shipment.
    SELECT
        x.route_id,
        x.to_depot_id,
        x.late_shipments
    FROM
    (
        SELECT
            r.route_id,
            r.to_depot_id,
            (
                SELECT COUNT(*)
                FROM dbo.shipments AS s
                WHERE s.route_id = r.route_id
                  AND s.status = N'delivered'
                  AND CAST(s.delivered_ts AS date) > s.promised_date
            ) AS late_shipments
        FROM dbo.routes AS r
        WHERE r.from_depot_id = @depot_id
    ) AS x
    WHERE x.late_shipments > 0
    ORDER BY x.late_shipments DESC, x.route_id;
END;
