-- The fact table is rebuilt every run: empty it, then fill it from silver.sales_lines. Same result each time.
-- (Only fact tables are emptied. A dimension is never truncated: its surrogate keys must stay the same.)
-- Each line gets the customer version that was true on the order date. A walk-in has no customer: key -1.
-- Run the next line on its own first, then run the CREATE PROCEDURE block.
DROP PROCEDURE IF EXISTS etl.usp_load_fact_sales;

CREATE PROCEDURE etl.usp_load_fact_sales
AS
BEGIN
    DECLARE @rows_loaded int;

    TRUNCATE TABLE fact.sales;

    INSERT INTO fact.sales (date_key, store_key, product_key, customer_key, order_id, line_no, quantity, unit_price, line_amount)
    SELECT
        cal.date_key,
        st.store_key,
        pr.product_key,
        ISNULL(cu.customer_key, -1),
        CAST(l.order_id AS int),
        CAST(l.line_no AS int),
        CAST(l.quantity AS int),
        CAST(l.unit_price AS decimal(10, 2)),
        CAST(l.line_amount AS decimal(12, 2))
    FROM {{LAKEHOUSE}}.silver.sales_lines AS l
    INNER JOIN dim.calendar AS cal
        ON cal.calendar_date = l.order_date
    INNER JOIN dim.store AS st
        ON st.store_id = l.store_id
    INNER JOIN dim.product AS pr
        ON pr.product_id = l.product_id
    LEFT JOIN dim.customer AS cu
        ON cu.customer_id = l.customer_id
       AND l.order_date BETWEEN cu.valid_from AND cu.valid_to;

    SET @rows_loaded = @@ROWCOUNT;

    SELECT
        @rows_loaded AS rows_loaded,
        COUNT(*) AS fact_sales_rows,
        SUM(CASE WHEN customer_key = -1 THEN 1 ELSE 0 END) AS unknown_customer_rows,
        SUM(line_amount) AS total_sales
    FROM fact.sales;
END;
