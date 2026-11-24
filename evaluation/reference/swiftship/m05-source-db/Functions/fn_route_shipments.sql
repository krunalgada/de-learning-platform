-- fn_route_shipments: table-valued function. Every shipment on one route with its parcel count and total weight.
CREATE FUNCTION dbo.fn_route_shipments (@route_id int)
RETURNS TABLE
AS
RETURN
(
    SELECT
        s.shipment_id,
        s.booked_ts,
        s.status,
        COUNT(p.parcel_id) AS parcel_count,
        SUM(p.weight_kg)   AS total_weight_kg
    FROM dbo.shipments AS s
    JOIN dbo.parcels AS p ON p.shipment_id = s.shipment_id
    WHERE s.route_id = @route_id
    GROUP BY s.shipment_id, s.booked_ts, s.status
);
