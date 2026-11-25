-- usp_book_shipment: books one shipment with one parcel, all or nothing.
CREATE PROCEDURE dbo.usp_book_shipment
    @customer_id   int,
    @route_id      int,
    @promised_date date,
    @weight_kg     decimal(6, 1),
    @length_cm     int,
    @width_cm      int,
    @height_cm     int,
    @shipment_id   int OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    -- XACT_ABORT ON: if any statement fails, SQL Server cancels the whole transaction instead of
    -- leaving a half-saved booking behind.
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- THROW raises our own error: 50001 is a number we chose (custom numbers start at 50000),
        -- 1 is the state, and the text is the message the caller sees.
        IF NOT EXISTS (SELECT 1 FROM dbo.routes WHERE route_id = @route_id)
            THROW 50001, N'That route does not exist.', 1;

        -- SYSUTCDATETIME() = the current date and time in UTC (no time zone or summer-time surprises).
        DECLARE @now datetime2(0) = SYSUTCDATETIME();

        -- New shipment number = highest existing number + 1 (ISNULL gives 0 when the table is empty, so the first is 1).
        -- UPDLOCK + HOLDLOCK lock the table while we read, so two bookings made at the same moment
        -- cannot both pick the same number. The parcel number below works the same way.
        SELECT @shipment_id = ISNULL(MAX(shipment_id), 0) + 1 FROM dbo.shipments WITH (UPDLOCK, HOLDLOCK);

        INSERT INTO dbo.shipments (shipment_id, customer_id, route_id, booked_ts, promised_date, delivered_ts, status)
        VALUES (@shipment_id, @customer_id, @route_id, @now, @promised_date, NULL, N'booked');

        INSERT INTO dbo.parcels (parcel_id, shipment_id, weight_kg, length_cm, width_cm, height_cm)
        SELECT ISNULL(MAX(parcel_id), 0) + 1, @shipment_id, @weight_kg, @length_cm, @width_cm, @height_cm
        FROM dbo.parcels WITH (UPDLOCK, HOLDLOCK);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        -- If the transaction is still open, undo everything, then pass the same error on to the caller.
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
