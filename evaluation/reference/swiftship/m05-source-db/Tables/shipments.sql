-- shipments: one row per booking (1500 rows), sliced by month on booked_ts.
-- The clustered key must contain the partition column, so the primary key is
-- (shipment_id, booked_ts). parcels needs to point at shipment_id alone, so a
-- second UNIQUE constraint on shipment_id sits on [PRIMARY] for the foreign key.
CREATE TABLE dbo.shipments
(
    shipment_id   int           NOT NULL,
    -- tracking_no: friendly number from the sequence; the generated inserts leave it out.
    tracking_no   int           NOT NULL CONSTRAINT df_shipments_tracking_no DEFAULT (NEXT VALUE FOR dbo.seq_tracking_no),
    customer_id   int           NOT NULL,
    route_id      int           NOT NULL,
    booked_ts     datetime2(0)  NOT NULL,
    promised_date date          NOT NULL,
    -- NULL until the shipment is delivered.
    delivered_ts  datetime2(0)  NULL,
    status        nvarchar(15)  NOT NULL,
    -- handling: optional JSON, for example {"type":"fragile","signature":true}
    handling      nvarchar(max) NULL,
    handling_type AS CAST(JSON_VALUE(handling, '$.type') AS nvarchar(50)),
    CONSTRAINT pk_shipments PRIMARY KEY CLUSTERED (shipment_id, booked_ts) ON ps_shipments_month (booked_ts),
    CONSTRAINT uq_shipments_shipment_id UNIQUE NONCLUSTERED (shipment_id) ON [PRIMARY],
    CONSTRAINT fk_shipments_customers FOREIGN KEY (customer_id) REFERENCES dbo.customers (customer_id),
    CONSTRAINT fk_shipments_routes FOREIGN KEY (route_id) REFERENCES dbo.routes (route_id),
    CONSTRAINT ck_shipments_status CHECK (status IN (N'booked', N'in_transit', N'delivered', N'failed')),
    CONSTRAINT ck_shipments_delivered CHECK (delivered_ts IS NULL OR status = N'delivered'),
    CONSTRAINT ck_shipments_handling_json CHECK (ISJSON(handling) = 1)
) ON ps_shipments_month (booked_ts);
GO

CREATE NONCLUSTERED INDEX ix_shipments_handling_type ON dbo.shipments (handling_type) ON [PRIMARY];
GO

CREATE NONCLUSTERED INDEX ix_shipments_customer_id ON dbo.shipments (customer_id) ON [PRIMARY];
GO

CREATE NONCLUSTERED INDEX ix_shipments_route_id ON dbo.shipments (route_id) ON [PRIMARY];
