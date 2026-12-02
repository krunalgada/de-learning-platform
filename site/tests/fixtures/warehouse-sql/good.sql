-- A good warehouse script: types, names and writes all follow the Fabric rules.
CREATE TABLE dim.store
(
    store_key  bigint IDENTITY NOT NULL,
    store_id   int          NOT NULL,
    store_name varchar(100) NOT NULL,
    opened_on  datetime2(6) NULL
);

DROP PROCEDURE IF EXISTS etl.usp_load_dim_store;

CREATE PROCEDURE etl.usp_load_dim_store
AS
BEGIN
    -- 'nvarchar' inside a comment or a string is fine: it is not a column type.
    DECLARE @note varchar(50) = 'not nvarchar, not datetime';

    WITH digits AS (SELECT n FROM (VALUES (0), (1), (2)) AS v (n)),
         day_list AS (SELECT d1.n + d2.n AS n FROM digits AS d1 CROSS JOIN digits AS d2)
    SELECT COUNT(*) AS days FROM day_list;

    MERGE dim.store AS t
    USING (SELECT store_id, store_name FROM {{LAKEHOUSE}}.silver.stores) AS s
        ON t.store_id = s.store_id
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (store_id, store_name) VALUES (s.store_id, s.store_name);

    INSERT INTO dim.store (store_id, store_name)
    SELECT -1, 'Unknown'
    WHERE NOT EXISTS (SELECT 1 FROM dim.store WHERE store_id = -1);

    TRUNCATE TABLE fact.sales;
    SELECT COUNT(*) AS store_rows FROM dim.store;
END;
