%%sql
-- The lines of those orders only
CREATE OR REPLACE TABLE silver.order_lines AS
SELECT
  CAST(order_id AS INT) AS order_id,
  CAST(line_no AS INT) AS line_no,
  CAST(product_id AS INT) AS product_id,
  CAST(quantity AS INT) AS quantity,
  CAST(unit_price AS DECIMAL(10,2)) AS unit_price
FROM bronze.order_lines
WHERE CAST(order_id AS INT) IN (SELECT order_id FROM silver.orders);
