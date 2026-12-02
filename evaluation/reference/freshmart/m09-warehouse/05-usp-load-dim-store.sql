-- Type 1 dimension: a changed value overwrites the old one. Safe to run twice: the second run changes 0 rows.
-- Run the next line on its own first, then run the CREATE PROCEDURE block.
DROP PROCEDURE IF EXISTS etl.usp_load_dim_store;

CREATE PROCEDURE etl.usp_load_dim_store
AS
BEGIN
    DECLARE @rows_changed int;

    MERGE dim.store AS t
    USING
    (
        SELECT
            CAST(store_id AS int)            AS store_id,
            CAST(store_name AS varchar(100)) AS store_name,
            CAST(city AS varchar(50))        AS city,
            CAST(region AS varchar(20))      AS region,
            CAST(opened_on AS date)          AS opened_on
        FROM {{LAKEHOUSE}}.silver.stores
    ) AS s
        ON t.store_id = s.store_id
    -- Only touch a row when some value really differs (EXCEPT treats NULL = NULL as equal).
    WHEN MATCHED AND EXISTS (SELECT s.store_name, s.city, s.region, s.opened_on EXCEPT SELECT t.store_name, t.city, t.region, t.opened_on) THEN
        UPDATE SET
            t.store_name = s.store_name,
            t.city = s.city,
            t.region = s.region,
            t.opened_on = s.opened_on
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (store_id, store_name, city, region, opened_on)
        VALUES (s.store_id, s.store_name, s.city, s.region, s.opened_on);

    SET @rows_changed = @@ROWCOUNT;

    SELECT @rows_changed AS rows_changed, COUNT(*) AS dim_store_rows FROM dim.store;
END;
