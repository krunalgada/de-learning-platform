INSERT INTO dim.store (store_id, store_name)
SELECT store_id, store_name FROM {{LAKEHOUSE}}.silver.stores;
