-- Run this in the SQL analytics endpoint of your lakehouse (it can read tables, not change them).
-- Check 1 (R2): store 7 on 2026-10-15, read from the gold table.
SELECT store_id, order_date, sales_amount, orders
FROM gold.daily_store_sales
WHERE store_id = 7
  AND order_date = '2026-10-15';

-- Check 2: the same number, added up again from the silver sales lines.
SELECT store_id, order_date, SUM(line_amount) AS sales_amount, COUNT(DISTINCT order_id) AS orders
FROM silver.sales_lines
WHERE store_id = 7
  AND order_date = '2026-10-15'
GROUP BY store_id, order_date;
