-- Negative test: dbo.usp_book_shipment must refuse a route that does not exist (error 50001).
-- This test passes only when that error happens.
SET NOCOUNT ON;

DECLARE @shipment_id int;
DECLARE @passed bit = 0;

BEGIN TRAN; -- if the procedure wrongly saves the booking, the ROLLBACK below removes it

BEGIN TRY
    EXEC dbo.usp_book_shipment @customer_id = 1, @route_id = -1, @promised_date = '2027-01-05',
        @weight_kg = 4.0, @length_cm = 30, @width_cm = 20, @height_cm = 10, @shipment_id = @shipment_id OUTPUT;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50001
        SET @passed = 1;
    ELSE
        PRINT ERROR_MESSAGE(); -- a different error: show it, the test fails below
END CATCH;

IF @@TRANCOUNT > 0 ROLLBACK;

IF @passed = 0
    THROW 50101, N'usp_book_shipment: expected error 50001 for a route that does not exist.', 1;

PRINT N'PASS: usp_book_shipment refuses an unknown route';
