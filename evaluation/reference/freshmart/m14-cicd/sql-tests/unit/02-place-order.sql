-- Unit test: dbo.usp_place_order saves one order with one line, at today's price.
-- Everything happens inside a transaction that is rolled back, so no order is left behind.
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRAN;

DECLARE @price decimal(10, 2) = (SELECT unit_price FROM dbo.products WHERE product_id = 10);
DECLARE @order_id int;

EXEC dbo.usp_place_order @store_id = 26, @customer_id = NULL, @payment_method = N'card',
    @product_id = 10, @quantity = 2, @order_id = @order_id OUTPUT;

IF NOT EXISTS (SELECT 1 FROM dbo.orders WHERE order_id = @order_id AND store_id = 26)
    THROW 50100, N'usp_place_order: the order was not saved for store 26.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.order_lines
               WHERE order_id = @order_id AND product_id = 10 AND quantity = 2 AND unit_price = @price)
    THROW 50100, N'usp_place_order: the order line is missing or has the wrong quantity or price.', 1;

PRINT N'PASS: usp_place_order';
ROLLBACK;
