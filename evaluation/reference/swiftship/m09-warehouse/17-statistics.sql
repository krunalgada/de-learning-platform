-- Statistics tell the warehouse how the values in a column are spread out, so it can choose a good plan.
-- The warehouse makes some by itself. These are for the fact table's join columns, made by hand.
-- Safe to run twice: each one is made only if it is missing.
IF NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'st_parcels_date_key' AND object_id = OBJECT_ID('fact.parcels'))
    CREATE STATISTICS st_parcels_date_key ON fact.parcels (date_key) WITH FULLSCAN;

IF NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'st_parcels_depot_key' AND object_id = OBJECT_ID('fact.parcels'))
    CREATE STATISTICS st_parcels_depot_key ON fact.parcels (depot_key) WITH FULLSCAN;

IF NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'st_parcels_route_key' AND object_id = OBJECT_ID('fact.parcels'))
    CREATE STATISTICS st_parcels_route_key ON fact.parcels (route_key) WITH FULLSCAN;

IF NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'st_parcels_customer_key' AND object_id = OBJECT_ID('fact.parcels'))
    CREATE STATISTICS st_parcels_customer_key ON fact.parcels (customer_key) WITH FULLSCAN;

-- Refresh them after a big load
UPDATE STATISTICS fact.parcels;
