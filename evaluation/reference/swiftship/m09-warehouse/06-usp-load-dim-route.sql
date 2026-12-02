-- Type 1 dimension: a changed value overwrites the old one. Safe to run twice: the second run changes 0 rows.
-- Run the next line on its own first, then run the CREATE PROCEDURE block.
DROP PROCEDURE IF EXISTS etl.usp_load_dim_route;

CREATE PROCEDURE etl.usp_load_dim_route
AS
BEGIN
    DECLARE @rows_changed int;

    MERGE dim.route AS t
    USING
    (
        SELECT
            CAST(route_id AS int)      AS route_id,
            CAST(from_depot_id AS int) AS from_depot_id,
            CAST(to_depot_id AS int)   AS to_depot_id,
            CAST(distance_km AS int)   AS distance_km
        FROM {{LAKEHOUSE}}.silver.routes
    ) AS s
        ON t.route_id = s.route_id
    WHEN MATCHED AND EXISTS (SELECT s.from_depot_id, s.to_depot_id, s.distance_km EXCEPT SELECT t.from_depot_id, t.to_depot_id, t.distance_km) THEN
        UPDATE SET
            t.from_depot_id = s.from_depot_id,
            t.to_depot_id = s.to_depot_id,
            t.distance_km = s.distance_km
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (route_id, from_depot_id, to_depot_id, distance_km)
        VALUES (s.route_id, s.from_depot_id, s.to_depot_id, s.distance_km);

    SET @rows_changed = @@ROWCOUNT;

    SELECT @rows_changed AS rows_changed, COUNT(*) AS dim_route_rows FROM dim.route;
END;
