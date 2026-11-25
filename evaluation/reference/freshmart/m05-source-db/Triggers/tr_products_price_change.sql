-- tr_products_price_change: a trigger runs by itself after a table changes.
-- After any UPDATE on products it copies old and new price into price_change_log,
-- but only for rows whose unit_price really changed.
-- "inserted" holds the rows as they are now; "deleted" holds them as they were.
-- An UPDATE can touch many rows at once, so we join the two sets instead of reading one row.
CREATE TRIGGER dbo.tr_products_price_change
ON dbo.products
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    -- If this UPDATE did not touch the unit_price column at all, there is nothing to log: stop here.
    IF NOT UPDATE(unit_price) RETURN;

    INSERT INTO dbo.price_change_log (product_id, old_price, new_price, changed_at)
    SELECT i.product_id, d.unit_price, i.unit_price, SYSUTCDATETIME()
    FROM inserted AS i
    JOIN deleted AS d ON d.product_id = i.product_id
    WHERE i.unit_price <> d.unit_price;
END;
