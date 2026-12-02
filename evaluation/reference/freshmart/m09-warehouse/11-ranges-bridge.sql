-- A product can be in many ranges and a range holds many products, so we need a bridge table between them.
-- Run the CREATE TABLE and ALTER TABLE statements once.
CREATE TABLE dim.product_range
(
    range_key  bigint IDENTITY NOT NULL,
    range_id   int         NOT NULL,
    range_name varchar(50) NOT NULL
);

CREATE TABLE dim.product_range_bridge
(
    range_key   bigint NOT NULL,
    product_key bigint NOT NULL
);

ALTER TABLE dim.product_range ADD CONSTRAINT pk_dim_product_range PRIMARY KEY NONCLUSTERED (range_key) NOT ENFORCED;
ALTER TABLE dim.product_range_bridge ADD CONSTRAINT pk_dim_product_range_bridge PRIMARY KEY NONCLUSTERED (range_key, product_key) NOT ENFORCED;

-- The unknown range (key -1), safe to run twice.
SET IDENTITY_INSERT dim.product_range ON;
INSERT INTO dim.product_range (range_key, range_id, range_name)
SELECT -1, -1, 'Unknown'
WHERE NOT EXISTS (SELECT 1 FROM dim.product_range WHERE range_key = -1);
SET IDENTITY_INSERT dim.product_range OFF;

DBCC CHECKIDENT('dim.product_range', RESEED);

-- Run the next line on its own first, then run the CREATE PROCEDURE block.
DROP PROCEDURE IF EXISTS etl.usp_load_product_ranges;

-- The ranges are merged (a dimension is never emptied). The bridge only holds keys, so it is rebuilt each run.
CREATE PROCEDURE etl.usp_load_product_ranges
AS
BEGIN
    DECLARE @ranges_changed int;
    DECLARE @bridge_rows int;

    MERGE dim.product_range AS t
    USING
    (
        SELECT
            CAST(range_id AS int)          AS range_id,
            CAST(range_name AS varchar(50)) AS range_name
        FROM stg.product_ranges
    ) AS s
        ON t.range_id = s.range_id
    WHEN MATCHED AND EXISTS (SELECT s.range_name EXCEPT SELECT t.range_name) THEN
        UPDATE SET t.range_name = s.range_name
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (range_id, range_name)
        VALUES (s.range_id, s.range_name);

    SET @ranges_changed = @@ROWCOUNT;

    TRUNCATE TABLE dim.product_range_bridge;

    INSERT INTO dim.product_range_bridge (range_key, product_key)
    SELECT r.range_key, p.product_key
    FROM stg.product_range_members AS m
    INNER JOIN dim.product_range AS r ON r.range_id = m.range_id
    INNER JOIN dim.product AS p ON p.product_id = m.product_id;

    SET @bridge_rows = @@ROWCOUNT;

    SELECT @ranges_changed AS ranges_changed, @bridge_rows AS bridge_rows, COUNT(*) AS dim_product_range_rows
    FROM dim.product_range;
END;
