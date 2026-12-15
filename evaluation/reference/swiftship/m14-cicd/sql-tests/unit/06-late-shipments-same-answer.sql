-- Unit test: dbo.usp_late_shipments_by_depot counts each late delivered shipment on the route it travelled, for depot 9.
-- Everything happens inside a transaction that is rolled back, so no customer, shipment or parcel is left behind.
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRAN;

-- Setup: one test customer (the id is not used by the seed data).
IF NOT EXISTS (SELECT 1 FROM dbo.customers WHERE customer_id = 900001)
    INSERT INTO dbo.customers (customer_id, first_name, city, account_type, joined_on)
    VALUES (900001, N'Test', N'Leeds', N'personal', '2026-01-01');

-- The report as it is before the test shipments exist: your own work may have made late shipments already, so the test counts the change.
DECLARE @before TABLE (route_id int, to_depot_id int, late_shipments int);
DECLARE @after  TABLE (route_id int, to_depot_id int, late_shipments int);

IF NOT EXISTS (SELECT 1 FROM @before)
    INSERT INTO @before
    EXEC dbo.usp_late_shipments_by_depot @depot_id = 9;

-- Routes 1 and 28 both start at depot 9. Each test shipment was promised for 3 December and delivered on 5 December: late.
DECLARE @shipment_a int = (SELECT ISNULL(MAX(shipment_id), 0) + 1 FROM dbo.shipments);
DECLARE @shipment_b int = @shipment_a + 1;
DECLARE @parcel_a   int = (SELECT ISNULL(MAX(parcel_id), 0) + 1 FROM dbo.parcels);
DECLARE @parcel_b   int = @parcel_a + 1;

IF NOT EXISTS (SELECT 1 FROM dbo.shipments WHERE shipment_id = @shipment_a)
    INSERT INTO dbo.shipments (shipment_id, customer_id, route_id, booked_ts, promised_date, delivered_ts, status)
    VALUES (@shipment_a, 900001, 1, '2026-12-01T09:00:00', '2026-12-03', '2026-12-05T10:00:00', N'delivered');

IF NOT EXISTS (SELECT 1 FROM dbo.shipments WHERE shipment_id = @shipment_b)
    INSERT INTO dbo.shipments (shipment_id, customer_id, route_id, booked_ts, promised_date, delivered_ts, status)
    VALUES (@shipment_b, 900001, 28, '2026-12-01T09:00:00', '2026-12-03', '2026-12-05T10:00:00', N'delivered');

IF NOT EXISTS (SELECT 1 FROM dbo.parcels WHERE parcel_id = @parcel_a)
    INSERT INTO dbo.parcels (parcel_id, shipment_id, weight_kg, length_cm, width_cm, height_cm)
    VALUES (@parcel_a, @shipment_a, 2.0, 30, 20, 10);

IF NOT EXISTS (SELECT 1 FROM dbo.parcels WHERE parcel_id = @parcel_b)
    INSERT INTO dbo.parcels (parcel_id, shipment_id, weight_kg, length_cm, width_cm, height_cm)
    VALUES (@parcel_b, @shipment_b, 3.0, 30, 20, 10);

IF NOT EXISTS (SELECT 1 FROM @after)
    INSERT INTO @after
    EXEC dbo.usp_late_shipments_by_depot @depot_id = 9;

IF (SELECT ISNULL(MAX(late_shipments), 0) FROM @after WHERE route_id = 1)
   <> (SELECT ISNULL(MAX(late_shipments), 0) FROM @before WHERE route_id = 1) + 1
    THROW 50100, N'usp_late_shipments_by_depot: route 1 did not gain one late shipment.', 1;

IF (SELECT ISNULL(MAX(late_shipments), 0) FROM @after WHERE route_id = 28)
   <> (SELECT ISNULL(MAX(late_shipments), 0) FROM @before WHERE route_id = 28) + 1
    THROW 50100, N'usp_late_shipments_by_depot: route 28 did not gain one late shipment.', 1;

PRINT N'PASS: usp_late_shipments_by_depot';
ROLLBACK;
