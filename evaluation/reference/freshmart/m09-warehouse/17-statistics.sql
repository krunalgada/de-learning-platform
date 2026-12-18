-- Statistics tell the warehouse how the values in a column are spread out, so it can choose a good plan.
-- The warehouse makes some by itself. These are for the fact table's join columns, made by hand.
-- Safe to run twice: each one is made only if it is missing.
IF NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'st_sales_date_key' AND object_id = OBJECT_ID('fact.sales'))
    CREATE STATISTICS st_sales_date_key ON fact.sales (date_key) WITH FULLSCAN;

IF NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'st_sales_store_key' AND object_id = OBJECT_ID('fact.sales'))
    CREATE STATISTICS st_sales_store_key ON fact.sales (store_key) WITH FULLSCAN;

IF NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'st_sales_product_key' AND object_id = OBJECT_ID('fact.sales'))
    CREATE STATISTICS st_sales_product_key ON fact.sales (product_key) WITH FULLSCAN;

IF NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'st_sales_customer_key' AND object_id = OBJECT_ID('fact.sales'))
    CREATE STATISTICS st_sales_customer_key ON fact.sales (customer_key) WITH FULLSCAN;

-- Refresh them after a big load
UPDATE STATISTICS fact.sales;
