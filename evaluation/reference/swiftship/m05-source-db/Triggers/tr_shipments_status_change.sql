-- tr_shipments_status_change: after any UPDATE on shipments, log old and new status
-- for rows whose status really changed. Handles many rows at once via inserted/deleted.
CREATE TRIGGER dbo.tr_shipments_status_change
ON dbo.shipments
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    -- If this UPDATE did not touch the status column at all, there is nothing to log: stop here.
    IF NOT UPDATE(status) RETURN;

    INSERT INTO dbo.shipment_status_log (shipment_id, old_status, new_status, changed_at)
    SELECT i.shipment_id, d.status, i.status, SYSUTCDATETIME()
    FROM inserted AS i
    JOIN deleted AS d ON d.shipment_id = i.shipment_id
    WHERE i.status <> d.status;
END;
