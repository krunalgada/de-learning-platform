-- Unit test: dbo.usp_top_customers_by_region returns a customer with the total of their lines, in the North region.
-- Everything happens inside a transaction that is rolled back, so no customer, order or line is left behind.
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRAN;

-- Setup: one test customer (the id is not used by the seed data) and two orders in store 1, which is in the North region.
-- The price of each product is read from dbo.products, never typed here: you may have changed a price in M05.
IF NOT EXISTS (SELECT 1 FROM dbo.customers WHERE customer_id = 900001)
    INSERT INTO dbo.customers (customer_id, first_name, city, loyalty_tier, joined_on)
    VALUES (900001, N'Test', N'Leeds', N'None', '2026-01-01');

DECLARE @price_10 decimal(10, 2) = (SELECT unit_price FROM dbo.products WHERE product_id = 10);
DECLARE @price_20 decimal(10, 2) = (SELECT unit_price FROM dbo.products WHERE product_id = 20);
DECLARE @order_a int = (SELECT ISNULL(MAX(order_id), 0) + 1 FROM dbo.orders);
DECLARE @order_b int = @order_a + 1;

IF NOT EXISTS (SELECT 1 FROM dbo.orders WHERE order_id = @order_a)
    INSERT INTO dbo.orders (order_id, store_id, customer_id, order_ts, payment_method)
    VALUES (@order_a, 1, 900001, SYSUTCDATETIME(), N'card');

IF NOT EXISTS (SELECT 1 FROM dbo.orders WHERE order_id = @order_b)
    INSERT INTO dbo.orders (order_id, store_id, customer_id, order_ts, payment_method)
    VALUES (@order_b, 1, 900001, SYSUTCDATETIME(), N'card');

IF NOT EXISTS (SELECT 1 FROM dbo.order_lines WHERE order_id = @order_a AND line_no = 1)
    INSERT INTO dbo.order_lines (order_id, line_no, product_id, quantity, unit_price)
    VALUES (@order_a, 1, 10, 2, @price_10);

IF NOT EXISTS (SELECT 1 FROM dbo.order_lines WHERE order_id = @order_b AND line_no = 1)
    INSERT INTO dbo.order_lines (order_id, line_no, product_id, quantity, unit_price)
    VALUES (@order_b, 1, 20, 1, @price_20);

DECLARE @expected decimal(12, 2) = dbo.fn_line_total(2, @price_10) + dbo.fn_line_total(1, @price_20);
DECLARE @result TABLE (customer_id int, first_name nvarchar(50), total_spent decimal(12, 2));

-- A top_n larger than the number of customers returns every customer in the region, so the test customer is in the list.
IF NOT EXISTS (SELECT 1 FROM @result)
    INSERT INTO @result
    EXEC dbo.usp_top_customers_by_region @region = N'North', @top_n = 100000;

IF NOT EXISTS (SELECT 1 FROM @result WHERE customer_id = 900001)
    THROW 50100, N'usp_top_customers_by_region: the test customer is missing from the North report.', 1;

IF NOT EXISTS (SELECT 1 FROM @result WHERE customer_id = 900001 AND total_spent = @expected)
    THROW 50100, N'usp_top_customers_by_region: the test customer has the wrong total.', 1;

PRINT N'PASS: usp_top_customers_by_region';
ROLLBACK;
