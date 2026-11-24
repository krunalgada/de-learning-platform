-- usp_place_order: records one new order with one line, all or nothing.
-- Example:  DECLARE @id int;
--           EXEC dbo.usp_place_order @store_id = 26, @customer_id = NULL,
--                @payment_method = N'card', @product_id = 10, @quantity = 2, @order_id = @id OUTPUT;
CREATE PROCEDURE dbo.usp_place_order
    @store_id       int,
    @customer_id    int,            -- pass NULL for a walk-in shopper
    @payment_method nvarchar(10),
    @product_id     int,
    @quantity       int,
    @order_id       int OUTPUT      -- the new order's number is handed back here
AS
BEGIN
    SET NOCOUNT ON;
    -- XACT_ABORT ON: if any statement fails, SQL Server cancels the whole transaction instead of
    -- leaving a half-saved order behind.
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @price decimal(10, 2);
        SELECT @price = unit_price FROM dbo.products WHERE product_id = @product_id AND is_active = 1;

        -- THROW raises our own error. 50001 is an error number we chose (custom numbers start at 50000),
        -- 1 is the state, and the text is the message the caller sees.
        IF @price IS NULL
            THROW 50001, N'Product not found or no longer sold.', 1;

        -- New order number = highest existing number + 1 (ISNULL gives 0 when the table is empty, so the first is 1).
        -- UPDLOCK + HOLDLOCK lock the orders table while we read, so two people placing orders
        -- at the same moment cannot both pick the same number.
        SELECT @order_id = ISNULL(MAX(order_id), 0) + 1 FROM dbo.orders WITH (UPDLOCK, HOLDLOCK);

        INSERT INTO dbo.orders (order_id, store_id, customer_id, order_ts, payment_method)
        VALUES (@order_id, @store_id, @customer_id, SYSUTCDATETIME(), @payment_method); -- SYSUTCDATETIME() = the current date and time in UTC (no time zone or summer-time surprises)

        INSERT INTO dbo.order_lines (order_id, line_no, product_id, quantity, unit_price)
        VALUES (@order_id, 1, @product_id, @quantity, @price);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        -- Something failed: undo everything this procedure did, then pass the error on.
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
