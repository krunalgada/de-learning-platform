%%sql
MERGE INTO bronze.orders AS t USING silver.orders AS s ON t.order_id = s.order_id
WHEN NOT MATCHED THEN INSERT *;
