%%sql
-- Make the table once; later runs keep what is already there
CREATE TABLE IF NOT EXISTS silver.orders (
  order_id INT,
  store_id INT,
  customer_id INT,
  customer_type STRING,
  order_ts TIMESTAMP,
  payment_method STRING
);
