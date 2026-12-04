-- Type 1 dimension, with the department from the category tree and the unit cost from the supplier price lists
-- (needs 10-add-department.sql, stg.category_paths and 12-add-unit-cost.sql).
-- unit_cost is the lowest cost_price any supplier lists for the product, or NULL when no supplier lists it.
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
            CAST(cp.department AS varchar(50))   AS department,
            CAST(sp.unit_cost AS decimal(10, 2)) AS unit_cost
        FROM {{LAKEHOUSE}}.silver.products AS p
        LEFT JOIN stg.category_paths AS cp
            ON cp.category_name = p.category
        -- One row per product, so the MERGE never gets two source rows for one product.
        LEFT JOIN
        (
            SELECT product_id, MIN(cost_price) AS unit_cost
            FROM {{LAKEHOUSE}}.silver.supplier_prices
            GROUP BY product_id
        ) AS sp
            ON sp.product_id = p.product_id
    ) AS s
        ON t.product_id = s.product_id
    -- EXCEPT treats NULL = NULL as equal, so a product with no cost is not updated on every run.
    WHEN MATCHED AND EXISTS (SELECT s.product_name, s.category, s.is_active, s.department, s.unit_cost EXCEPT SELECT t.product_name, t.category, t.is_active, t.department, t.unit_cost) THEN
        UPDATE SET
            t.product_name = s.product_name,
            t.category = s.category,
            t.is_active = s.is_active,
            t.department = s.department,
            t.unit_cost = s.unit_cost
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (product_id, product_name, category, is_active, department, unit_cost)
        VALUES (s.product_id, s.product_name, s.category, s.is_active, s.department, s.unit_cost);

    SET @rows_changed = @@ROWCOUNT;

    SELECT @rows_changed AS rows_changed, COUNT(*) AS dim_product_rows, COUNT(unit_cost) AS products_with_cost FROM dim.product;
END;
