-- usp_book_shipment: books one shipment with one parcel, all or nothing.
CREATE PROCEDURE dbo.usp_book_shipment
    @customer_id   int,
    @route_id      int,
    @promised_days int,
    @weight_kg     decimal(6, 1),
    @length_cm     int,
    @width_cm      int,
    @height_cm     int,
    @shipment_id   int OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF @promised_days < 1
            THROW 50001, N'promised_days must be at least 1.', 1;

        DECLARE @now datetime2(0) = SYSUTCDATETIME();

        SELECT @shipment_id = ISNULL(MAX(shipment_id), 0) + 1 FROM dbo.shipments WITH (UPDLOCK, HOLDLOCK);

        INSERT INTO dbo.shipments (shipment_id, customer_id, route_id, booked_ts, promised_date, delivered_ts, status)
        VALUES (@shipment_id, @customer_id, @route_id, @now, CAST(DATEADD(DAY, @promised_days, @now) AS date), NULL, N'booked');

        INSERT INTO dbo.parcels (parcel_id, shipment_id, weight_kg, length_cm, width_cm, height_cm)
        SELECT ISNULL(MAX(parcel_id), 0) + 1, @shipment_id, @weight_kg, @length_cm, @width_cm, @height_cm
        FROM dbo.parcels WITH (UPDLOCK, HOLDLOCK);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
