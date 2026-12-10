-- usp_set_store_target: sets one store's sales target for one month. Running it again changes the target.
-- Example:  EXEC dbo.usp_set_store_target @store_id = 1, @target_month = '2027-01-01', @sales_target = 50000;
CREATE PROCEDURE dbo.usp_set_store_target
    @store_id     int,
    @target_month date,
    @sales_target decimal(12, 2)
AS
BEGIN
    SET NOCOUNT ON;

    -- 50002 is our own error number for "this target makes no sense".
    IF NOT EXISTS (SELECT 1 FROM dbo.stores WHERE store_id = @store_id)
        THROW 50002, N'Store not found.', 1;
    IF @target_month IS NULL OR DAY(@target_month) <> 1
        THROW 50002, N'The target month must be the first day of a month.', 1;

    -- MERGE: update the row if this store and month have one, otherwise insert it.
    -- HOLDLOCK stops two people inserting the same row at the same moment.
    MERGE dbo.store_targets WITH (HOLDLOCK) AS t
    USING (VALUES (@store_id, @target_month, @sales_target)) AS s (store_id, target_month, sales_target)
        ON t.store_id = s.store_id AND t.target_month = s.target_month
    WHEN MATCHED THEN
        UPDATE SET sales_target = s.sales_target
    WHEN NOT MATCHED THEN
        INSERT (store_id, target_month, sales_target) VALUES (s.store_id, s.target_month, s.sales_target);
END;
