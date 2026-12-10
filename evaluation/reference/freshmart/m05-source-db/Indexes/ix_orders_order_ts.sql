-- Fast lookups by date, such as: WHERE order_ts >= '2026-11-01'
-- Added by hand in the test database first (module M14), then brought into the project so it is kept.
CREATE NONCLUSTERED INDEX ix_orders_order_ts ON dbo.orders (order_ts) ON [PRIMARY];
