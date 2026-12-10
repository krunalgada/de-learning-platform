-- Negative test: dbo.usp_place_order must refuse a product that does not exist (error 50001).
-- This test passes only when that error happens.
SET NOCOUNT ON;

DECLARE @order_id int;
DECLARE @passed bit = 0;

BEGIN TRAN; -- if the procedure wrongly saves the order, the ROLLBACK below removes it

BEGIN TRY
    EXEC dbo.usp_place_order @store_id = 26, @customer_id = NULL, @payment_method = N'card',
        @product_id = -1, @quantity = 2, @order_id = @order_id OUTPUT;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50001
        SET @passed = 1;
    ELSE
        PRINT ERROR_MESSAGE(); -- a different error: show it, the test fails below
END CATCH;

IF @@TRANCOUNT > 0 ROLLBACK;

IF @passed = 0
    THROW 50101, N'usp_place_order: expected error 50001 for a product that does not exist.', 1;

PRINT N'PASS: usp_place_order refuses an unknown product';
