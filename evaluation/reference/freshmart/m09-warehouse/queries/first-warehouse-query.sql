-- Run this in your warehouse. {{LAKEHOUSE}}.gold.daily_store_sales is a three-part name:
-- database (the lakehouse), schema, table. It reads the lakehouse without copying it.
SELECT TOP 5 store_id, order_date, sales_amount, orders
FROM {{LAKEHOUSE}}.gold.daily_store_sales
WHERE order_date = '2026-10-15'
ORDER BY sales_amount DESC;

-- All stores on that day, added up.
SELECT SUM(sales_amount) AS all_stores_sales
FROM {{LAKEHOUSE}}.gold.daily_store_sales
WHERE order_date = '2026-10-15';
