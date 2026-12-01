%%sql
-- Update orders whose values changed, insert the new ones
MERGE INTO silver.orders AS t
USING (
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
    FROM orders_window
  ) AS typed
) AS s
ON t.order_id = s.order_id
WHEN MATCHED AND (
     NOT (t.store_id <=> s.store_id)
  OR NOT (t.customer_id <=> s.customer_id)
  OR NOT (t.customer_type <=> s.customer_type)
  OR NOT (t.order_ts <=> s.order_ts)
  OR NOT (t.payment_method <=> s.payment_method)
) THEN UPDATE SET *
WHEN NOT MATCHED THEN INSERT *;
