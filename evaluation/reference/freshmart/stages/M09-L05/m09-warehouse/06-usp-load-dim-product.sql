-- Type 1 dimension: a changed value overwrites the old one. Safe to run twice: the second run changes 0 rows.
-- Run the next line on its own first, then run the CREATE PROCEDURE block.
DROP PROCEDURE IF EXISTS etl.usp_load_dim_product;

CREATE PROCEDURE etl.usp_load_dim_product
AS
BEGIN
    DECLARE @rows_changed int;

    MERGE dim.product AS t
    USING
    (
        SELECT
            CAST(product_id AS int)            AS product_id,
            CAST(product_name AS varchar(100)) AS product_name,
            CAST(category AS varchar(30))      AS category,
            CAST(is_active AS bit)             AS is_active
        FROM {{LAKEHOUSE}}.silver.products
    ) AS s
        ON t.product_id = s.product_id
    WHEN MATCHED AND EXISTS (SELECT s.product_name, s.category, s.is_active EXCEPT SELECT t.product_name, t.category, t.is_active) THEN
        UPDATE SET
            t.product_name = s.product_name,
            t.category = s.category,
            t.is_active = s.is_active
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (product_id, product_name, category, is_active)
        VALUES (s.product_id, s.product_name, s.category, s.is_active);

    SET @rows_changed = @@ROWCOUNT;

    SELECT @rows_changed AS rows_changed, COUNT(*) AS dim_product_rows FROM dim.product;
END;
