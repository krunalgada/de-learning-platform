-- parcels: one row per physical parcel (2491 rows).
CREATE TABLE dbo.parcels
(
    parcel_id   int           NOT NULL,
    shipment_id int           NOT NULL,
    weight_kg   decimal(6, 1) NOT NULL,
    length_cm   int           NOT NULL,
    width_cm    int           NOT NULL,
    height_cm   int           NOT NULL,
    CONSTRAINT pk_parcels PRIMARY KEY CLUSTERED (parcel_id),
    CONSTRAINT fk_parcels_shipments FOREIGN KEY (shipment_id) REFERENCES dbo.shipments (shipment_id),
    CONSTRAINT ck_parcels_weight CHECK (weight_kg > 0),
    CONSTRAINT ck_parcels_size CHECK (length_cm > 0 AND width_cm > 0 AND height_cm > 0)
);
GO

CREATE NONCLUSTERED COLUMNSTORE INDEX ncci_parcels
ON dbo.parcels (shipment_id, weight_kg, length_cm, width_cm, height_cm);
GO

CREATE NONCLUSTERED INDEX ix_parcels_shipment_id ON dbo.parcels (shipment_id);
