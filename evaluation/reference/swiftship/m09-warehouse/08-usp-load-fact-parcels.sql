-- The fact table is rebuilt every run: empty it, then fill it from silver.parcel_shipments. Same result each time.
-- (Only fact tables are emptied. A dimension is never truncated: its surrogate keys must stay the same.)
-- Each parcel gets the customer version that was true on the booking date. No customer found: key -1.
-- Run the next line on its own first, then run the CREATE PROCEDURE block.
DROP PROCEDURE IF EXISTS etl.usp_load_fact_parcels;

CREATE PROCEDURE etl.usp_load_fact_parcels
AS
BEGIN
    DECLARE @rows_loaded int;

    TRUNCATE TABLE fact.parcels;

    INSERT INTO fact.parcels (date_key, depot_key, route_key, customer_key, shipment_id, parcel_id, weight_kg, is_delivered)
    SELECT
        cal.date_key,
        dp.depot_key,
        rt.route_key,
        ISNULL(cu.customer_key, -1),
        CAST(l.shipment_id AS int),
        CAST(l.parcel_id AS int),
        CAST(l.weight_kg AS decimal(6, 1)),
        CAST(l.is_delivered AS bit)
    FROM {{LAKEHOUSE}}.silver.parcel_shipments AS l
    INNER JOIN dim.calendar AS cal
        ON cal.calendar_date = l.booked_date
    INNER JOIN dim.depot AS dp
        ON dp.depot_id = l.from_depot_id
    INNER JOIN dim.route AS rt
        ON rt.route_id = l.route_id
    LEFT JOIN dim.customer AS cu
        ON cu.customer_id = l.customer_id
       AND l.booked_date BETWEEN cu.valid_from AND cu.valid_to;

    SET @rows_loaded = @@ROWCOUNT;

    SELECT
        @rows_loaded AS rows_loaded,
        COUNT(*) AS fact_parcels_rows,
        SUM(CASE WHEN customer_key = -1 THEN 1 ELSE 0 END) AS unknown_customer_rows,
        SUM(weight_kg) AS total_weight_kg
    FROM fact.parcels;
END;
