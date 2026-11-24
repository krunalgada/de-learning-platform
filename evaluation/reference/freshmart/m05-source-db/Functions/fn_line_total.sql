-- fn_line_total: a scalar function (returns one value). Money for one order line = quantity x price.
-- WITH SCHEMABINDING means: SQL Server refuses to change anything this function depends on while
-- the function exists, so it cannot silently break. (This one uses no tables, so it is mostly a good habit.)
CREATE FUNCTION dbo.fn_line_total (@quantity int, @unit_price decimal(10, 2))
RETURNS decimal(12, 2)
WITH SCHEMABINDING
AS
BEGIN
    RETURN CAST(@quantity * @unit_price AS decimal(12, 2));
END;
