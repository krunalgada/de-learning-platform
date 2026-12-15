-- Fast lookups by booking date, such as: WHERE booked_ts >= '2026-11-01'
-- Added by hand in the test database first (module M14), then brought into the project so it is kept.
CREATE NONCLUSTERED INDEX ix_shipments_booked_ts ON dbo.shipments (booked_ts) ON [PRIMARY];
