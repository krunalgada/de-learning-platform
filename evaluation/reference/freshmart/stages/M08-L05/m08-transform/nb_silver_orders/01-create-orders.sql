%%sql
-- silver.orders as it stood on 31 October: real types and customer_type
CREATE OR REPLACE TABLE silver.orders AS
SELECT
  order_id,
  store_id,
  customer_id,
  CASE WHEN customer_id IS NULL THEN 'walk-in' ELSE 'member' END AS customer_type,
  order_ts,
  payment_method
FROM (
  SELECT
    CAST(order_id AS INT) AS order_id,
    CAST(store_id AS INT) AS store_id,
    CAST(customer_id AS INT) AS customer_id,
    CAST(order_ts AS TIMESTAMP) AS order_ts,
    CAST(payment_method AS STRING) AS payment_method
  FROM bronze.orders
) AS typed
WHERE order_ts < TIMESTAMP '2026-11-01 00:00:00';
