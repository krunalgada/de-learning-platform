%%sql
-- One partition (folder) per month
SELECT order_month, COUNT(*) AS daily_rows
FROM gold.daily_store_sales
GROUP BY order_month
ORDER BY order_month;
