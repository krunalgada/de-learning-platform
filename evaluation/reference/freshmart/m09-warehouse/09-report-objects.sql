-- Objects for the report. A view is a saved query; this function is a view that takes parameters.
-- Run each DROP line on its own first, then run the CREATE block under it.
DROP VIEW IF EXISTS rpt.v_sales;

CREATE VIEW rpt.v_sales
AS
SELECT
    f.order_id,
    f.line_no,
    cal.calendar_date,
    cal.year,
    cal.month_number,
    cal.month_name,
    cal.day_name,
    cal.is_weekend,
    st.store_id,
    st.store_name,
    st.region,
    pr.product_id,
    pr.product_name,
    pr.category,
    cu.customer_id,
    cu.first_name,
    cu.loyalty_tier,
    f.quantity,
    f.unit_price,
    f.line_amount
FROM fact.sales AS f
INNER JOIN dim.calendar AS cal ON cal.date_key = f.date_key
INNER JOIN dim.store AS st ON st.store_key = f.store_key
INNER JOIN dim.product AS pr ON pr.product_key = f.product_key
INNER JOIN dim.customer AS cu ON cu.customer_key = f.customer_key;

-- Run this DROP line on its own first, then the CREATE block.
DROP FUNCTION IF EXISTS rpt.fn_store_day_sales;

-- Inline function: one RETURN with a single SELECT. It gives one store's sales on one day.
CREATE FUNCTION rpt.fn_store_day_sales (@store_id int, @day date)
RETURNS TABLE
AS
RETURN
(
    SELECT
        st.store_id,
        cal.calendar_date,
        SUM(f.line_amount) AS sales_amount,
        COUNT(DISTINCT f.order_id) AS orders
    FROM fact.sales AS f
    INNER JOIN dim.store AS st ON st.store_key = f.store_key
    INNER JOIN dim.calendar AS cal ON cal.date_key = f.date_key
    WHERE st.store_id = @store_id
      AND cal.calendar_date = @day
    GROUP BY st.store_id, cal.calendar_date
);

-- Try it: store 7 on 2026-10-15.
SELECT store_id, calendar_date, sales_amount, orders
FROM rpt.fn_store_day_sales(7, '2026-10-15');
