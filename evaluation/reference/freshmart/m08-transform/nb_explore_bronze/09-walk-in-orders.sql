%%sql
-- Walk-in orders: no customer_id
SELECT COUNT(*) AS walk_in_orders FROM bronze.orders WHERE customer_id IS NULL;
