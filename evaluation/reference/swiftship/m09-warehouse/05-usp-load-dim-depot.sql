-- Type 1 dimension, with the area from the network tree (needs 10-add-area.sql and stg.area_paths).
-- A changed value overwrites the old one. Safe to run twice: the second run changes 0 rows.
-- Run the next line on its own first, then run the CREATE PROCEDURE block.
DROP PROCEDURE IF EXISTS etl.usp_load_dim_depot;

CREATE PROCEDURE etl.usp_load_dim_depot
AS
BEGIN
    DECLARE @rows_changed int;

    MERGE dim.depot AS t
    USING
    (
        SELECT
            CAST(d.depot_id AS int)            AS depot_id,
            CAST(d.depot_name AS varchar(100)) AS depot_name,
            CAST(d.city AS varchar(50))        AS city,
            CAST(d.opened_on AS date)          AS opened_on,
            CAST(ap.area AS varchar(50))       AS area
        FROM {{LAKEHOUSE}}.silver.depots AS d
        LEFT JOIN stg.area_paths AS ap
            ON ap.area_name = d.city
    ) AS s
        ON t.depot_id = s.depot_id
    -- Only touch a row when some value really differs (EXCEPT treats NULL = NULL as equal).
    WHEN MATCHED AND EXISTS (SELECT s.depot_name, s.city, s.opened_on, s.area EXCEPT SELECT t.depot_name, t.city, t.opened_on, t.area) THEN
        UPDATE SET
            t.depot_name = s.depot_name,
            t.city = s.city,
            t.opened_on = s.opened_on,
            t.area = s.area
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (depot_id, depot_name, city, opened_on, area)
        VALUES (s.depot_id, s.depot_name, s.city, s.opened_on, s.area);

    SET @rows_changed = @@ROWCOUNT;

    SELECT @rows_changed AS rows_changed, COUNT(*) AS dim_depot_rows FROM dim.depot;
END;
