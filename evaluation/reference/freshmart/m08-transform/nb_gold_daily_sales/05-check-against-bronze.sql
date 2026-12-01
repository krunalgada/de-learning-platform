%%sql
-- R9: all stores on one day must match the till (bronze)
SELECT
  (SELECT SUM(sales_amount)
     FROM gold.daily_store_sales
     WHERE order_date = DATE '2026-10-15') AS gold_total,
  (SELECT SUM(CAST(l.quantity AS INT) * CAST(l.unit_price AS DECIMAL(10,2)))
     FROM bronze.order_lines AS l
     JOIN bronze.orders AS o ON CAST(l.order_id AS INT) = CAST(o.order_id AS INT)
     WHERE TO_DATE(CAST(o.order_ts AS TIMESTAMP)) = DATE '2026-10-15') AS bronze_total;
