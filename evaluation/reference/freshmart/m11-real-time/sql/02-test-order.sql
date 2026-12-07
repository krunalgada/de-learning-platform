-- One test order: insert, change, delete. The database ends as it started.

-- Remove the test order if an earlier run stopped halfway
DELETE FROM dbo.orders WHERE order_id = 900001;

INSERT INTO dbo.orders (order_id, store_id, order_ts, payment_method)
VALUES (900001, 7, SYSUTCDATETIME(), N'card');

UPDATE dbo.orders SET payment_method = N'mobile' WHERE order_id = 900001;

DELETE FROM dbo.orders WHERE order_id = 900001;
