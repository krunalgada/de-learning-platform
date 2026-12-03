-- Type 1 dimension, with the department from the category tree (needs 10-add-department.sql and stg.category_paths).
-- Safe to run twice: the second run changes 0 rows.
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
            CAST(p.product_id AS int)            AS product_id,
            CAST(p.product_name AS varchar(100)) AS product_name,
            CAST(p.category AS varchar(30))      AS category,
            CAST(p.is_active AS bit)             AS is_active,
            CAST(cp.department AS varchar(50))   AS department
        FROM {{LAKEHOUSE}}.silver.products AS p
        LEFT JOIN stg.category_paths AS cp
            ON cp.category_name = p.category
    ) AS s
        ON t.product_id = s.product_id
    WHEN MATCHED AND EXISTS (SELECT s.product_name, s.category, s.is_active, s.department EXCEPT SELECT t.product_name, t.category, t.is_active, t.department) THEN
        UPDATE SET
            t.product_name = s.product_name,
            t.category = s.category,
            t.is_active = s.is_active,
            t.department = s.department
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (product_id, product_name, category, is_active, department)
        VALUES (s.product_id, s.product_name, s.category, s.is_active, s.department);

    SET @rows_changed = @@ROWCOUNT;

    SELECT @rows_changed AS rows_changed, COUNT(*) AS dim_product_rows FROM dim.product;
END;
