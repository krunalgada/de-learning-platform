%%sql
INSERT INTO silver.orders SELECT * FROM bronze.orders;
