-- The unknown member: key -1, used when a fact row has no matching dimension row (a walk-in has no customer).
-- IDENTITY_INSERT ON lets us choose the key ourselves for these inserts. Safe to run twice (NOT EXISTS).
SET IDENTITY_INSERT dim.store ON;
INSERT INTO dim.store (store_key, store_id, store_name, city, region, opened_on)
SELECT -1, -1, 'Unknown', 'Unknown', 'Unknown', CAST('1900-01-01' AS date)
WHERE NOT EXISTS (SELECT 1 FROM dim.store WHERE store_key = -1);
SET IDENTITY_INSERT dim.store OFF;

SET IDENTITY_INSERT dim.product ON;
INSERT INTO dim.product (product_key, product_id, product_name, category, is_active)
SELECT -1, -1, 'Unknown', 'Unknown', 0
WHERE NOT EXISTS (SELECT 1 FROM dim.product WHERE product_key = -1);
SET IDENTITY_INSERT dim.product OFF;

SET IDENTITY_INSERT dim.customer ON;
INSERT INTO dim.customer (customer_key, customer_id, first_name, city, loyalty_tier, valid_from, valid_to, is_current)
SELECT -1, -1, 'Unknown', 'Unknown', 'None', CAST('1900-01-01' AS date), CAST('9999-12-31' AS date), 1
WHERE NOT EXISTS (SELECT 1 FROM dim.customer WHERE customer_key = -1);
SET IDENTITY_INSERT dim.customer OFF;

-- Tell each table to carry on counting from its highest key.
DBCC CHECKIDENT('dim.store', RESEED);
DBCC CHECKIDENT('dim.product', RESEED);
DBCC CHECKIDENT('dim.customer', RESEED);

SELECT
    (SELECT COUNT(*) FROM dim.store WHERE store_key = -1) AS unknown_stores,
    (SELECT COUNT(*) FROM dim.product WHERE product_key = -1) AS unknown_products,
    (SELECT COUNT(*) FROM dim.customer WHERE customer_key = -1) AS unknown_customers;
