-- One test shipment: insert, change, delete. No test row is left; only one tracking_no number is used up.
-- The change is to promised_date, not status: a status change would also write a row to shipment_status_log.

-- Remove the test shipment if an earlier run stopped halfway
DELETE FROM dbo.shipments WHERE shipment_id = 900001;

INSERT INTO dbo.shipments (shipment_id, customer_id, route_id, booked_ts, promised_date, status)
VALUES (900001, 110, 4, SYSUTCDATETIME(), CAST(DATEADD(day, 3, SYSUTCDATETIME()) AS date), N'booked');

UPDATE dbo.shipments SET promised_date = DATEADD(day, 1, promised_date) WHERE shipment_id = 900001;

DELETE FROM dbo.shipments WHERE shipment_id = 900001;
