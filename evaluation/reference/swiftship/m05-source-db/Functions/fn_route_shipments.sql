-- fn_route_shipments: table-valued function. Every shipment on one route with the total volume of its parcels (cm3).
CREATE FUNCTION dbo.fn_route_shipments (@route_id int)
RETURNS TABLE
AS
RETURN
(
    SELECT
        s.shipment_id,
        s.booked_ts,
        s.status,
        -- LEFT JOIN keeps a shipment that has no parcels; ISNULL turns its empty total into 0.
        ISNULL(SUM(dbo.fn_parcel_volume_cm3(p.length_cm, p.width_cm, p.height_cm)), 0) AS total_volume_cm3
    FROM dbo.shipments AS s
    LEFT JOIN dbo.parcels AS p ON p.shipment_id = s.shipment_id
    WHERE s.route_id = @route_id
    GROUP BY s.shipment_id, s.booked_ts, s.status
);
