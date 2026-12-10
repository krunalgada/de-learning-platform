-- Unit test: dbo.usp_book_shipment saves one booked shipment with one parcel.
-- Everything happens inside a transaction that is rolled back, so no booking is left behind.
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRAN;

-- Setup: a booking needs a customer, and the test database has none (publishing loads no customers).
-- The dev database already has customer 1, so the row is only added when it is missing.
IF NOT EXISTS (SELECT 1 FROM dbo.customers WHERE customer_id = 1)
    INSERT INTO dbo.customers (customer_id, first_name, city, account_type, joined_on)
    VALUES (1, N'Test', N'Leeds', N'personal', '2026-01-01');

DECLARE @shipment_id int;

EXEC dbo.usp_book_shipment @customer_id = 1, @route_id = 4, @promised_date = '2027-01-05',
    @weight_kg = 4.0, @length_cm = 30, @width_cm = 20, @height_cm = 10, @shipment_id = @shipment_id OUTPUT;

IF NOT EXISTS (SELECT 1 FROM dbo.shipments
               WHERE shipment_id = @shipment_id AND route_id = 4 AND status = N'booked')
    THROW 50100, N'usp_book_shipment: the shipment was not saved as booked on route 4.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.parcels WHERE shipment_id = @shipment_id AND weight_kg = 4.0)
    THROW 50100, N'usp_book_shipment: the parcel is missing or has the wrong weight.', 1;

PRINT N'PASS: usp_book_shipment';
ROLLBACK;
