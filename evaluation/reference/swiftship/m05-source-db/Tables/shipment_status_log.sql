-- shipment_status_log: one row each time a shipment's status changes.
-- Filled by the trigger tr_shipments_status_change.
CREATE TABLE dbo.shipment_status_log
(
    log_id      int IDENTITY(1, 1) NOT NULL,
    shipment_id int                NOT NULL,
    old_status  nvarchar(15)       NOT NULL,
    new_status  nvarchar(15)       NOT NULL,
    changed_at  datetime2(0)       NOT NULL CONSTRAINT df_shipment_status_log_changed_at DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT pk_shipment_status_log PRIMARY KEY CLUSTERED (log_id),
    CONSTRAINT fk_shipment_status_log_shipments FOREIGN KEY (shipment_id) REFERENCES dbo.shipments (shipment_id)
);
