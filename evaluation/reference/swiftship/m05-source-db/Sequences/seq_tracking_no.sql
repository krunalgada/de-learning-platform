-- seq_tracking_no: hands out the next customer-facing tracking number for a shipment.
-- shipments.tracking_no uses it as its DEFAULT.
CREATE SEQUENCE dbo.seq_tracking_no
    AS int
    START WITH 1
    INCREMENT BY 1
    NO CYCLE;
