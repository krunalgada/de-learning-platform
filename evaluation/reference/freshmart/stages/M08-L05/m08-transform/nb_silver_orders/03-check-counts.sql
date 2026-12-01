%%sql
-- Check silver: row counts, walk-in orders, and bronze timestamps the cast turned empty
SELECT
  (SELECT COUNT(*) FROM silver.orders) AS orders,
  (SELECT COUNT(*) FROM silver.order_lines) AS order_lines,
  (SELECT COUNT(*) FROM silver.orders WHERE customer_type = 'walk-in') AS walk_in_orders,
  (SELECT COUNT(*) FROM bronze.orders WHERE CAST(order_ts AS TIMESTAMP) IS NULL) AS null_order_ts;
