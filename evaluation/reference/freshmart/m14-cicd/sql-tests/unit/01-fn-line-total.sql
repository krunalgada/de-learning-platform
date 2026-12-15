-- Unit test: dbo.fn_line_total gives quantity times price.
-- It reads a real price, so it still passes after a price change. It leaves no rows behind.
SET NOCOUNT ON;
SET XACT_ABORT ON; -- if the test fails, the transaction is rolled back too

BEGIN TRAN;

-- Arrange: a known input.
DECLARE @price decimal(10, 2) = (SELECT unit_price FROM dbo.products WHERE product_id = 10);

-- Act: call the one thing being tested.
DECLARE @total decimal(12, 2) = dbo.fn_line_total(2, @price);

-- Assert: two of something cost its price twice.
IF @total IS NULL OR @total <> @price + @price
    THROW 50100, N'fn_line_total: 2 of product 10 should cost its price twice.', 1;

PRINT N'PASS: fn_line_total';
ROLLBACK;
