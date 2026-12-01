%%sql
-- The same for the lines of the orders inside the window
MERGE INTO silver.order_lines AS t
USING (
  SELECT
    CAST(l.order_id AS INT) AS order_id,
    CAST(l.line_no AS INT) AS line_no,
    CAST(l.product_id AS INT) AS product_id,
    CAST(l.quantity AS INT) AS quantity,
    CAST(l.unit_price AS DECIMAL(10,2)) AS unit_price
  FROM bronze.order_lines AS l
  JOIN orders_window AS w ON CAST(l.order_id AS INT) = CAST(w.order_id AS INT)
) AS s
ON t.order_id = s.order_id AND t.line_no = s.line_no
WHEN MATCHED AND (
     NOT (t.product_id <=> s.product_id)
  OR NOT (t.quantity <=> s.quantity)
  OR NOT (t.unit_price <=> s.unit_price)
) THEN UPDATE SET *
WHEN NOT MATCHED THEN INSERT *;
