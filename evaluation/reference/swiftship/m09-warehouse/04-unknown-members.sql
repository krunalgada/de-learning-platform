-- The unknown member: key -1, used when a fact row has no matching dimension row.
-- IDENTITY_INSERT ON lets us choose the key ourselves for these inserts. Safe to run twice (NOT EXISTS).
SET IDENTITY_INSERT dim.depot ON;
INSERT INTO dim.depot (depot_key, depot_id, depot_name, city, opened_on)
SELECT -1, -1, 'Unknown', 'Unknown', CAST('1900-01-01' AS date)
WHERE NOT EXISTS (SELECT 1 FROM dim.depot WHERE depot_key = -1);
SET IDENTITY_INSERT dim.depot OFF;

SET IDENTITY_INSERT dim.route ON;
INSERT INTO dim.route (route_key, route_id, from_depot_id, to_depot_id, distance_km)
SELECT -1, -1, -1, -1, 0
WHERE NOT EXISTS (SELECT 1 FROM dim.route WHERE route_key = -1);
SET IDENTITY_INSERT dim.route OFF;

SET IDENTITY_INSERT dim.customer ON;
INSERT INTO dim.customer (customer_key, customer_id, first_name, city, account_type, valid_from, valid_to, is_current)
SELECT -1, -1, 'Unknown', 'Unknown', 'none', CAST('1900-01-01' AS date), CAST('9999-12-31' AS date), 1
WHERE NOT EXISTS (SELECT 1 FROM dim.customer WHERE customer_key = -1);
SET IDENTITY_INSERT dim.customer OFF;

-- Tell each table to carry on counting from its highest key.
DBCC CHECKIDENT('dim.depot', RESEED);
DBCC CHECKIDENT('dim.route', RESEED);
DBCC CHECKIDENT('dim.customer', RESEED);

SELECT
    (SELECT COUNT(*) FROM dim.depot WHERE depot_key = -1) AS unknown_depots,
    (SELECT COUNT(*) FROM dim.route WHERE route_key = -1) AS unknown_routes,
    (SELECT COUNT(*) FROM dim.customer WHERE customer_key = -1) AS unknown_customers;
