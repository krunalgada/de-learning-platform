-- "A colleague's quick fix": an index added straight to the test database, not through the project.
-- This is how drift starts. Run it in {{SQL_DB_TEST}} only, never in production.
IF DB_NAME() <> N'{{SQL_DB_TEST}}' THROW 50200, N'Wrong database. Connect to {{SQL_DB_TEST}} and run this again.', 1;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ix_orders_order_ts' AND object_id = OBJECT_ID(N'dbo.orders'))
    CREATE NONCLUSTERED INDEX ix_orders_order_ts ON dbo.orders (order_ts) ON [PRIMARY];
