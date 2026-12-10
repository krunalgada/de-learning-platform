-- Integration test: every table, view, function and procedure of the project exists.
-- It only reads, so it is safe in production. Add a line here when you add an object to the project.
SET NOCOUNT ON;

DECLARE @missing nvarchar(2000);

SELECT @missing = STRING_AGG(expected.name, N', ')
FROM (VALUES
    -- tables
    (N'customers'),
    (N'order_lines'),
    (N'orders'),
    (N'price_change_log'),
    (N'product_categories'),
    (N'product_range_members'),
    (N'product_ranges'),
    (N'products'),
    (N'store_targets'),
    (N'stores'),
    -- views
    (N'v_category_paths'),
    (N'v_daily_store_sales'),
    -- functions
    (N'fn_line_total'),
    (N'fn_store_orders'),
    -- procedures
    (N'usp_place_order'),
    (N'usp_set_store_target'),
    (N'usp_top_customers_by_region')
) AS expected (name)
WHERE NOT EXISTS (SELECT 1 FROM sys.objects AS o
                  WHERE o.schema_id = SCHEMA_ID(N'dbo') AND o.name = expected.name);

IF @missing IS NOT NULL
BEGIN
    DECLARE @message nvarchar(2048) = N'Missing objects: ' + @missing;
    THROW 50102, @message, 1;
END;

PRINT N'PASS: all objects exist';
