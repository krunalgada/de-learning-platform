-- 08-window-a.sql: WINDOW A. Run one numbered part at a time (select its lines, then Run).
-- Every change here is undone in part 3. This is the only file in M15 that changes a value: by 0.01, and only until part 3.

-- Part 1: start a transaction and raise the price of product 1 by one penny. Leave the transaction OPEN.
BEGIN TRAN;
UPDATE dbo.products SET unit_price = unit_price + 0.01 WHERE product_id = 1;
SELECT product_id, unit_price AS price_inside_window_a FROM dbo.products WHERE product_id = 1;

-- Part 2: go to Window B and run its parts 1 and 2. Come back here when Window B is waiting.

-- Part 3: undo the change. Then check that nothing is left open.
IF @@TRANCOUNT > 0 ROLLBACK TRAN;
SELECT @@TRANCOUNT AS open_transactions_in_window_a; -- must be 0
