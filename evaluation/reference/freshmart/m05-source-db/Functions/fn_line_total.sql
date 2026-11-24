-- fn_line_total: a scalar function (returns one value). Money for one order line = quantity x price.
-- SCHEMABINDING + no table access makes it cheap and predictable to call from views.
CREATE FUNCTION dbo.fn_line_total (@quantity int, @unit_price decimal(10, 2))
RETURNS decimal(12, 2)
WITH SCHEMABINDING
AS
BEGIN
    RETURN CAST(@quantity * @unit_price AS decimal(12, 2));
END;
