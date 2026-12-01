%%sql
-- R2: one store on one day
SELECT store_id, order_date, sales_amount, orders
FROM gold.daily_store_sales
WHERE store_id = 7 AND order_date = DATE '2026-10-15';
